/// The production [LudoRewardedAdSdk]: Google's `google_mobile_ads` plugin and
/// its UMP consent API (task 26h). Kept out of `ludo_ads_service.dart` so the
/// orchestration logic and its tests never import the platform plugin.
///
/// Only Android and iOS are supported by the plugin; on any other platform
/// (and in widget tests) [isSupportedPlatform] is `false` and callers fall
/// back to a build with no ads.
library;

import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show debugPrint;
import 'package:google_mobile_ads/google_mobile_ads.dart';

import 'ludo_ads_service.dart';

bool get isSupportedPlatform {
  try {
    return Platform.isAndroid || Platform.isIOS;
  } on Object {
    return false;
  }
}

bool get isAndroidPlatform {
  try {
    return Platform.isAndroid;
  } on Object {
    return false;
  }
}

/// One paid-ad callback from the AdMob SDK, reduced to what analytics needs.
final class LudoPaidAdEvent {
  const LudoPaidAdEvent({
    required this.value,
    required this.currency,
    required this.adSource,
    required this.adUnitId,
  });

  /// Estimated revenue in currency units (AdMob reports micros).
  final double value;

  /// ISO 4217 code, e.g. `USD`.
  final String currency;
  final String? adSource;
  final String? adUnitId;
}

/// Converts AdMob's `onPaidEvent` arguments (revenue in micros) to a
/// [LudoPaidAdEvent], or `null` when there is nothing to report (zero,
/// negative or non-finite revenue, or no currency).
LudoPaidAdEvent? ludoPaidAdEvent({
  required double valueMicros,
  required String currencyCode,
  String? adSource,
  String? adUnitId,
}) {
  final value = valueMicros / 1000000;
  final currency = currencyCode.trim();
  if (!value.isFinite || value <= 0 || currency.isEmpty) return null;
  return LudoPaidAdEvent(
    value: value,
    currency: currency.toUpperCase(),
    adSource: adSource,
    adUnitId: adUnitId,
  );
}

/// Maps UMP's [ConsentStatus] onto [LudoUmpStatus]. Only `notRequired` is
/// "no consent needed"; `obtained` means the form was completed (whatever the
/// player chose), `required` means unanswered, and anything else is unknown.
LudoUmpStatus ludoUmpStatusFrom(ConsentStatus status) => switch (status) {
  ConsentStatus.notRequired => LudoUmpStatus.notRequired,
  ConsentStatus.obtained => LudoUmpStatus.obtained,
  ConsentStatus.required => LudoUmpStatus.required,
  ConsentStatus.unknown => LudoUmpStatus.unknown,
};

final class GoogleLudoRewardedAdSdk implements LudoRewardedAdSdk {
  const GoogleLudoRewardedAdSdk({this.onPaid});

  /// Called for every estimated-revenue event of a rewarded ad (AdMob only
  /// sends these for allowlisted accounts). Failures are swallowed.
  final void Function(LudoPaidAdEvent event)? onPaid;

  @override
  Future<LudoConsentOutcome> gatherConsent({
    required bool showFormIfRequired,
  }) async {
    final info = ConsentInformation.instance;
    final updated = Completer<bool>();
    // No age signal is collected anywhere in the app, so users are not
    // tagged as under the age of consent (see ludo_ads_service.dart).
    info.requestConsentInfoUpdate(
      ConsentRequestParameters(tagForUnderAgeOfConsent: false),
      () => updated.complete(true),
      (error) => updated.complete(false),
    );
    final ok = await updated.future;
    if (!ok) {
      // A cached "can request ads" answer still holds offline.
      return await info.canRequestAds()
          ? LudoConsentOutcome.canRequestAds
          : LudoConsentOutcome.unavailable;
    }
    if (showFormIfRequired) {
      final dismissed = Completer<void>();
      await ConsentForm.loadAndShowConsentFormIfRequired((_) {
        if (!dismissed.isCompleted) dismissed.complete();
      });
      await dismissed.future;
    }
    return await info.canRequestAds()
        ? LudoConsentOutcome.canRequestAds
        : LudoConsentOutcome.consentDeclined;
  }

  @override
  Future<LudoUmpStatus> umpStatus() async {
    try {
      return ludoUmpStatusFrom(
        await ConsentInformation.instance.getConsentStatus(),
      );
    } on Object {
      return LudoUmpStatus.unknown;
    }
  }

  @override
  Future<void> initialize() async {
    final status = await MobileAds.instance.initialize();
    final adapters = status.adapterStatuses.entries
        .map(
          (e) =>
              '${e.key}=${e.value.state.name} '
              '(latency=${e.value.latency}ms, "${e.value.description}")',
        )
        .join(', ');
    debugPrint('[LudoAds] sdk initialized adapters: $adapters');
  }

  @override
  Future<LudoRewardedAdHandle?> load({
    required String adUnitId,
    required String ssvUserId,
    required String customData,
  }) {
    final completer = Completer<LudoRewardedAdHandle?>();
    unawaited(
      RewardedAd.load(
        adUnitId: adUnitId,
        request: const AdRequest(),
        rewardedAdLoadCallback: RewardedAdLoadCallback(
          onAdLoaded: (ad) {
            unawaited(
              ad
                  .setServerSideOptions(
                    ServerSideVerificationOptions(
                      userId: ssvUserId,
                      customData: customData,
                    ),
                  )
                  .then<void>((_) {}, onError: (Object _) {})
                  .whenComplete(() {
                    _watchPaidEvents(ad);
                    if (!completer.isCompleted) {
                      completer.complete(_GoogleRewardedAdHandle(ad));
                    }
                  }),
            );
          },
          onAdFailedToLoad: (error) {
            if (!completer.isCompleted) {
              completer.completeError(
                LudoAdLoadException(
                  code: error.code,
                  domain: error.domain,
                  message: error.message,
                ),
              );
            }
          },
        ),
      ),
    );
    return completer.future;
  }
}

extension on GoogleLudoRewardedAdSdk {
  void _watchPaidEvents(RewardedAd ad) {
    final onPaid = this.onPaid;
    if (onPaid == null) return;
    ad.onPaidEvent = (paidAd, valueMicros, precision, currencyCode) {
      try {
        final event = ludoPaidAdEvent(
          valueMicros: valueMicros,
          currencyCode: currencyCode,
          adSource:
              paidAd.responseInfo?.loadedAdapterResponseInfo?.adSourceName,
          adUnitId: paidAd.adUnitId,
        );
        if (event != null) onPaid(event);
      } on Object {
        // Analytics must never break the ad flow.
      }
    };
  }
}

final class _GoogleRewardedAdHandle implements LudoRewardedAdHandle {
  _GoogleRewardedAdHandle(this._ad);

  final RewardedAd _ad;

  @override
  Future<bool> show({void Function()? onShown}) {
    final done = Completer<bool>();
    var earned = false;
    _ad.fullScreenContentCallback = FullScreenContentCallback<RewardedAd>(
      onAdShowedFullScreenContent: (_) {
        try {
          onShown?.call();
        } on Object {
          // Analytics must never break the ad flow.
        }
      },
      onAdDismissedFullScreenContent: (_) {
        if (!done.isCompleted) done.complete(earned);
      },
      onAdFailedToShowFullScreenContent: (_, _) {
        if (!done.isCompleted) done.complete(false);
      },
    );
    unawaited(
      _ad.show(onUserEarnedReward: (_, _) => earned = true).catchError((
        Object _,
      ) {
        if (!done.isCompleted) done.complete(false);
      }),
    );
    return done.future;
  }

  @override
  void dispose() => _ad.dispose();
}
