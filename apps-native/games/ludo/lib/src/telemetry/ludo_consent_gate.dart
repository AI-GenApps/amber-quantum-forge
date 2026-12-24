/// The single switch that turns ad-related collection on or off (task 30).
///
/// Nothing ad-related may start until Google's UMP says that no consent is
/// needed: Firebase's `ad_storage` / `ad_user_data` consent signals, and Meta
/// SDK initialization, advertising-ID collection and automatic event
/// logging, plus the install-referrer read.
///
/// The gate is driven by the raw UMP consent status ([LudoUmpStatus]) and
/// NOT by `canRequestAds`: UMP reports `canRequestAds` as true once the form
/// was completed even if the player REFUSED, so it only decides whether an ad
/// may be requested. Only [LudoUmpStatus.notRequired] opens the gate. For
/// `obtained` (answered, choice not parsed), `required` and `unknown` it stays
/// closed, and a later status that is no longer `notRequired` closes it again
/// and tells every attached consumer to stop. No TCF string is parsed.
///
/// The gate has no UI and shows no form: it only listens to the status the
/// existing ads consent flow already reads (`LudoAdsService`), so the consent
/// UX is unchanged.
library;

import 'dart:async';

import '../net/ludo_ads_service.dart' show LudoUmpStatus;
import 'ludo_analytics.dart';
import 'ludo_meta_events.dart';

enum LudoAdConsent { unknown, allowed, denied }

/// Applies one consumer's consent changes strictly in order, without ever
/// letting a native call that does not return block a later change.
///
/// Each call gets [timeout]. When it expires the next change goes out anyway,
/// and when the late call finally completes the latest wanted state is sent
/// again, so a stale "allow" can never end up winning over a newer "deny".
final class _ConsentApplier {
  _ConsentApplier(this._send, this._timeout);

  final Future<void> Function(bool allowed) _send;
  final Duration _timeout;
  bool _latest = false;
  Future<void> _tail = Future<void>.value();

  /// Completes when every change made so far has been sent (or timed out).
  Future<void> get settled => _tail;

  void apply(bool allowed) {
    _latest = allowed;
    _tail = _tail.then((_) => _run(allowed));
  }

  Future<void> _run(bool allowed) async {
    final call = Future<void>.sync(() => _send(allowed));
    try {
      await call.timeout(_timeout);
    } on TimeoutException {
      unawaited(
        call.then((_) => _late(allowed), onError: (Object _) => _late(allowed)),
      );
    } on Object {
      // Consent wiring must never break startup.
    }
  }

  void _late(bool allowed) {
    if (_latest != allowed) apply(_latest);
  }
}

final class LudoAdConsentGate {
  LudoAdConsentGate({this.consentCallTimeout = const Duration(seconds: 10)});

  /// How long one native consent call may take before later changes stop
  /// waiting for it.
  final Duration consentCallTimeout;

  /// The shared instance used in production.
  static final LudoAdConsentGate instance = LudoAdConsentGate();

  LudoAdConsent _state = LudoAdConsent.unknown;

  // Consent changes are applied in the order they were made, one at a time
  // per consumer, so a fast deny/allow can never be reordered; a call that
  // never returns cannot hold a later denial back (see [_ConsentApplier]).
  // The two consumers are independent: a slow Meta start must not hold back
  // Firebase's consent.
  _ConsentApplier? _analyticsApplier;
  _ConsentApplier? _metaApplier;
  final List<FutureOr<void> Function()> _whenAllowed = [];

  LudoAdConsent get state => _state;

  /// Completes when every consent change made so far has reached Firebase.
  Future<void> get analyticsSettled =>
      _analyticsApplier?.settled ?? Future<void>.value();

  /// Completes when every consent change made so far has reached Meta.
  Future<void> get metaSettled => _metaApplier?.settled ?? Future<void>.value();

  /// `true` only when UMP has said no consent is required.
  bool get adsAllowed => _state == LudoAdConsent.allowed;

  /// Attaches the consumers and immediately applies the current state to
  /// them, so a UMP answer that arrived before they were created still
  /// takes effect. Unknown counts as denied.
  void attach({LudoAnalytics? analytics, LudoMetaEvents? meta}) {
    if (analytics != null) {
      _analyticsApplier = _ConsentApplier(
        (allowed) => analytics.setConsent(adRelatedGranted: allowed),
        consentCallTimeout,
      );
    }
    if (meta != null) {
      _metaApplier = _ConsentApplier(meta.setAllowed, consentCallTimeout);
    }
    _apply();
  }

  /// Runs [action] once: now when ads are already allowed, otherwise the
  /// first time the gate opens. Used for work that is ad-related, such as
  /// reading the install referrer. Never throws.
  void whenAllowed(FutureOr<void> Function() action) {
    if (adsAllowed) {
      _run(action);
    } else {
      _whenAllowed.add(action);
    }
  }

  /// Feeds the raw UMP status into the gate. Never throws.
  void onUmpStatus(LudoUmpStatus status) {
    final next = status == LudoUmpStatus.notRequired
        ? LudoAdConsent.allowed
        : LudoAdConsent.denied;
    if (next == _state) return;
    _state = next;
    _apply();
    if (adsAllowed) {
      final pending = List.of(_whenAllowed);
      _whenAllowed.clear();
      pending.forEach(_run);
    }
  }

  void _run(FutureOr<void> Function() action) {
    try {
      unawaited(Future<void>.sync(action).catchError((_) {}));
    } on Object {
      // Never break the caller.
    }
  }

  void _apply() {
    final allowed = adsAllowed;
    _analyticsApplier?.apply(allowed);
    _metaApplier?.apply(allowed);
  }
}
