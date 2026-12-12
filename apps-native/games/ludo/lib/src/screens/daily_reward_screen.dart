/// The daily reward calendar and free rewarded ads (task 26h).
///
/// The 7-day calendar, the streak day, the day-7 diamond bonus and any
/// Vortex Pass bonus all come from the server (`GET daily-reward` and
/// `POST daily-reward/claim`); this screen only renders them. The "watch ad"
/// rows show a rewarded ad and then wait for the server to credit it, so the
/// client never grants currency itself; where ads are not configured the
/// whole offer is hidden.
///
/// When the server cannot be asked (offline, signed out, or no online client
/// at all) the calendar still shows, with that state in place of the claim
/// button.
library;

import 'dart:async';

import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';

import '../net/ludo_gateway.dart' show LudoDailyRewardClaimResult;
import '../net/ludo_rewards_models.dart';
import '../state/ludo_daily_reward_state.dart';
import '../state/ludo_inventory_state.dart' show LudoCurrency;
import '../state/ludo_rewarded_ads_state.dart';
import '../state/ludo_wallet_state.dart';
import '../state/reduced_motion_setting.dart';
import '../theme/ludo_background_painter.dart';
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import '../widgets/ludo_3d_button.dart';
import '../widgets/ludo_daily_reward_widgets.dart';
import '../widgets/ludo_panel.dart';
import '../widgets/ludo_store_cards.dart' show groupedNumber;
import '../widgets/ludo_wallet_hud.dart';

const _minTapTarget = 48.0;

class DailyRewardScreen extends StatefulWidget {
  const DailyRewardScreen({
    super.key,
    required this.dailyReward,
    this.ads,
    this.walletState,
    this.reducedMotion,
    this.onSignIn,
    this.autoLoad = true,
  });

  /// `null` when this build has no online client: the screen then shows the
  /// offline state.
  final LudoDailyRewardState? dailyReward;

  /// Runs the app's sign-in flow from the "Sign in to claim" button; `null`
  /// hides the button.
  final Future<void> Function()? onSignIn;

  /// `null`, or a service with no ads configured, hides the free-rewards
  /// section.
  final LudoRewardedAdsState? ads;

  /// The wallet whose balances the HUD row shows; `null` hides the row.
  final LudoWalletState? walletState;
  final ReducedMotionSetting? reducedMotion;

  /// Test seam: skip the initial `load()` calls on pre-loaded states.
  final bool autoLoad;

  @override
  State<DailyRewardScreen> createState() => _DailyRewardScreenState();
}

class _DailyRewardScreenState extends State<DailyRewardScreen> {
  String? _message;
  bool _messageIsError = false;
  bool _signingIn = false;

  @override
  void initState() {
    super.initState();
    if (widget.autoLoad) {
      // load() notifies its listeners synchronously (it flips isLoading), and
      // the lobby's reward button listens to the same state. Notifying from
      // initState would mark that button dirty in the middle of this route's
      // build ("setState() or markNeedsBuild() called during build", seen on
      // the device), so the first load starts after the first frame.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _reload();
      });
    }
  }

  void _reload() {
    unawaited(widget.dailyReward?.load());
    final ads = widget.ads;
    if (ads != null && ads.isAvailable) unawaited(ads.load());
  }

  Future<void> _signIn() async {
    final signIn = widget.onSignIn;
    if (signIn == null || _signingIn) return;
    setState(() {
      _signingIn = true;
      _message = null;
    });
    try {
      await signIn();
    } on Object {
      _say('Could not sign in. Please try again.', error: true);
    } finally {
      if (mounted) {
        setState(() => _signingIn = false);
        _reload();
      }
    }
  }

  void _say(String message, {bool error = false}) {
    if (!mounted) return;
    setState(() {
      _message = message;
      _messageIsError = error;
    });
  }

  Future<void> _claim() async {
    final dailyReward = widget.dailyReward;
    if (dailyReward == null) return;
    final ok = await dailyReward.claim();
    if (ok) {
      final claim = dailyReward.lastClaim;
      if (claim != null) _say(_claimSummary(claim));
    } else {
      final error = dailyReward.errorMessage;
      if (error != null) _say(error, error: true);
    }
  }

  String _claimSummary(LudoDailyRewardClaimResult claim) {
    final parts = <String>[
      '+${groupedNumber(claim.coinsGranted)} coins',
      if (claim.diamondsGranted > 0) '+${claim.diamondsGranted} diamonds',
    ];
    final bonus = claim.passBonusApplied
        ? ' (includes your Vortex Pass bonus)'
        : '';
    return 'Day ${claim.streakDay} reward claimed: ${parts.join(' and ')}'
        '$bonus.';
  }

  /// The SDK's error code in debug builds only, so a device run shows why a
  /// load failed without a logcat; release builds show nothing extra.
  String _debugDetail(LudoRewardedAdsState ads) {
    final detail = ads.lastFailureDetail;
    if (!kDebugMode || detail == null) return '';
    return ' ($detail)';
  }

  Future<void> _watch(LudoCurrency type) async {
    final ads = widget.ads;
    if (ads == null) return;
    final noun = type.wire;
    final outcome = await ads.watch(type);
    switch (outcome) {
      case LudoAdWatchOutcome.credited:
        _say('Reward received! Your $noun balance is updated.');
      case LudoAdWatchOutcome.rewardPending:
        _say(
          'Thanks for watching! Your reward is on its way and will appear '
          'shortly.',
        );
      case LudoAdWatchOutcome.dismissedNoReward:
        _say('Watch the whole ad to earn the reward.', error: true);
      case LudoAdWatchOutcome.noAdAvailable:
        _say(
          'No ad is available right now. Try again soon.${_debugDetail(ads)}',
          error: true,
        );
      case LudoAdWatchOutcome.adNetworkError:
        _say(
          'Could not reach the ad network. Check your connection and try '
          'again.${_debugDetail(ads)}',
          error: true,
        );
      case LudoAdWatchOutcome.adEngineUnavailable:
        _say(
          'Ads cannot start on this device. Update Google Play services and '
          'Android System WebView, then try again.${_debugDetail(ads)}',
          error: true,
        );
      case LudoAdWatchOutcome.consentRequired:
        _say('Ads need your privacy choice before they can show.', error: true);
      case LudoAdWatchOutcome.dailyLimitReached:
        _say('Daily limit reached. Come back tomorrow.', error: true);
      case LudoAdWatchOutcome.unavailable:
        _say('Rewarded ads are not available in this build.', error: true);
      case LudoAdWatchOutcome.offline:
        _say('You are offline. Connect to watch ads.', error: true);
      case LudoAdWatchOutcome.busy:
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Daily Rewards')),
      body: LudoBackground(
        child: SafeArea(
          child: ListView(
            padding: const EdgeInsets.all(LudoThemeTokens.spaceMd),
            children: [
              if (widget.walletState != null)
                Align(
                  alignment: Alignment.centerRight,
                  child: LudoWalletHud(
                    wallet: widget.walletState!,
                    reducedMotion: widget.reducedMotion,
                  ),
                ),
              if (_message != null) _messageBanner(),
              const SizedBox(height: LudoThemeTokens.spaceSm),
              AnimatedBuilder(
                animation: Listenable.merge([?widget.dailyReward]),
                builder: (context, _) => _calendarPanel(),
              ),
              if (widget.ads case final ads? when ads.isAvailable)
                AnimatedBuilder(
                  animation: Listenable.merge([ads, ?widget.dailyReward]),
                  builder: (context, _) =>
                      widget.dailyReward?.isSignedOut ?? false
                      ? const SizedBox.shrink()
                      : Padding(
                          padding: const EdgeInsets.only(
                            top: LudoThemeTokens.spaceMd,
                          ),
                          child: _adsPanel(ads),
                        ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _calendarPanel() {
    final state = widget.dailyReward;
    final signedOut = state?.isSignedOut ?? false;
    final offline = state == null || state.isOffline;
    final status = signedOut ? null : state?.status;
    if (status == null && !signedOut && !offline) {
      return const LudoPanel(
        child: Center(
          child: Padding(
            padding: EdgeInsets.all(LudoThemeTokens.spaceMd),
            child: CircularProgressIndicator(),
          ),
        ),
      );
    }
    final live = !signedOut && !offline;
    return LudoPanel(
      key: const Key('daily-reward-calendar'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Daily reward',
            style: LudoTextStyles.displaySmall,
            textAlign: TextAlign.center,
          ),
          if (live && status != null) ...[
            const SizedBox(height: LudoThemeTokens.spaceXs),
            Text(
              status.claimedToday
                  ? 'Claimed for today. Come back tomorrow for day '
                        '${status.nextDay}.'
                  : 'Day ${status.nextDay} is ready to claim.',
              textAlign: TextAlign.center,
              style: LudoTextStyles.body,
            ),
          ],
          const SizedBox(height: LudoThemeTokens.spaceMd),
          _calendarGrid(status),
          if (status != null) ...[
            const SizedBox(height: LudoThemeTokens.spaceMd),
            _passNote(status),
          ],
          const SizedBox(height: LudoThemeTokens.spaceMd),
          if (signedOut)
            ..._signedOutNotice()
          else if (offline)
            ..._offlineNotice(state)
          else if (status != null)
            _claimButton(state, status),
        ],
      ),
    );
  }

  /// The seven day tiles. Without a server [status] they show the bundled
  /// preview amounts, all as upcoming: the streak is unknown.
  Widget _calendarGrid(LudoDailyRewardStatus? status) {
    return LayoutBuilder(
      builder: (context, constraints) {
        const gap = LudoThemeTokens.spaceSm;
        final tileWidth = ((constraints.maxWidth - gap * 3) / 4)
            .floorToDouble();
        return Wrap(
          alignment: WrapAlignment.center,
          spacing: gap,
          runSpacing: gap,
          children: [
            for (final day
                in status?.calendar ?? ludoDailyRewardPreviewCalendar)
              LudoDailyRewardTile(
                day: day,
                width: tileWidth,
                state: status == null
                    ? LudoDayTileState.upcoming
                    : _tileState(status, day.day),
                bonusPercent: status != null && status.passActive
                    ? status.passBonusPercent
                    : 0,
              ),
          ],
        );
      },
    );
  }

  List<Widget> _offlineNotice(LudoDailyRewardState? state) => [
    Text(
      'Rewards need an online connection.',
      textAlign: TextAlign.center,
      style: LudoTextStyles.body,
    ),
    // Without an online client there is nothing to retry.
    if (state != null) ...[
      const SizedBox(height: LudoThemeTokens.spaceSm),
      Center(child: _retryButton(state.load)),
    ],
  ];

  List<Widget> _signedOutNotice() => [
    if (widget.onSignIn != null)
      ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _minTapTarget),
        child: Ludo3dButton(
          key: const Key('daily-reward-sign-in'),
          semanticLabel: 'Sign in to claim',
          color: LudoThemeTokens.gold,
          onPressed: _signingIn ? null : () => unawaited(_signIn()),
          child: Center(
            child: _signingIn
                ? const SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(strokeWidth: 3),
                  )
                : Text(
                    'Sign in to claim',
                    style: LudoTextStyles.bodyStrong.copyWith(
                      color: LudoThemeTokens.textOutline,
                    ),
                  ),
          ),
        ),
      )
    else
      Text(
        'Sign in to claim',
        textAlign: TextAlign.center,
        style: LudoTextStyles.body,
      ),
  ];

  LudoDayTileState _tileState(LudoDailyRewardStatus status, int day) {
    if (status.claimedToday) {
      return day <= status.streakDay
          ? LudoDayTileState.claimed
          : LudoDayTileState.upcoming;
    }
    if (day == status.nextDay) return LudoDayTileState.today;
    return day < status.nextDay && status.streakDay > 0
        ? LudoDayTileState.claimed
        : LudoDayTileState.upcoming;
  }

  Widget _passNote(LudoDailyRewardStatus status) {
    final text = status.passActive
        ? 'Vortex Pass active: +${status.passBonusPercent}% on every '
              'daily reward.'
        : 'Vortex Pass members get +${status.passBonusPercent}% on every '
              'daily reward.';
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(
          Icons.workspace_premium,
          size: 20,
          color: status.passActive
              ? LudoThemeTokens.gold
              : LudoThemeTokens.textOnDark,
        ),
        const SizedBox(width: LudoThemeTokens.spaceXs),
        Flexible(
          child: Text(
            text,
            key: const Key('daily-reward-pass-note'),
            style: LudoTextStyles.caption,
          ),
        ),
      ],
    );
  }

  Widget _claimButton(
    LudoDailyRewardState state,
    LudoDailyRewardStatus status,
  ) {
    final enabled = !status.claimedToday && !state.isClaiming;
    final label = status.claimedToday
        ? 'Claimed today'
        : 'Claim day ${status.nextDay} reward';
    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: _minTapTarget),
      child: Ludo3dButton(
        key: const Key('daily-reward-claim'),
        semanticLabel: status.claimedToday
            ? 'Daily reward already claimed today'
            : 'Claim daily reward',
        color: enabled
            ? LudoThemeTokens.gold
            : LudoThemeTokens.backgroundMidBlue,
        onPressed: enabled ? () => unawaited(_claim()) : null,
        child: Center(
          child: state.isClaiming
              ? const SizedBox(
                  width: 22,
                  height: 22,
                  child: CircularProgressIndicator(strokeWidth: 3),
                )
              : Text(
                  label,
                  style: LudoTextStyles.bodyStrong.copyWith(
                    color: enabled
                        ? LudoThemeTokens.textOutline
                        : LudoThemeTokens.textOnDark,
                  ),
                ),
        ),
      ),
    );
  }

  Widget _adsPanel(LudoRewardedAdsState ads) {
    final enabled = ads.watching == null;
    return LudoPanel(
      key: const Key('free-rewards-panel'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Free rewards',
            style: LudoTextStyles.displaySmall,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: LudoThemeTokens.spaceXs),
          Text(
            'Watch a short video to earn currency.',
            textAlign: TextAlign.center,
            style: LudoTextStyles.caption,
          ),
          const SizedBox(height: LudoThemeTokens.spaceMd),
          for (final type in LudoCurrency.values) ...[
            LudoWatchAdRow(
              currency: type,
              unit: ads.unit(type),
              watching: ads.watching == type,
              enabled: enabled,
              onWatch: () => unawaited(_watch(type)),
            ),
            if (type != LudoCurrency.values.last)
              const SizedBox(height: LudoThemeTokens.spaceSm),
          ],
        ],
      ),
    );
  }

  Widget _retryButton(Future<void> Function() onRetry) {
    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: _minTapTarget),
      child: Ludo3dButton(
        key: const Key('daily-reward-retry'),
        semanticLabel: 'Retry loading rewards',
        onPressed: () => unawaited(onRetry()),
        child: Text(
          'Retry',
          style: LudoTextStyles.bodyStrong.copyWith(
            color: LudoThemeTokens.textOutline,
          ),
        ),
      ),
    );
  }

  Widget _messageBanner() {
    return Padding(
      padding: const EdgeInsets.only(top: LudoThemeTokens.spaceSm),
      child: Semantics(
        liveRegion: true,
        label: _message,
        excludeSemantics: true,
        child: Container(
          key: const Key('daily-reward-message'),
          width: double.infinity,
          padding: const EdgeInsets.all(LudoThemeTokens.spaceSm),
          decoration: BoxDecoration(
            color:
                (_messageIsError
                        ? LudoThemeTokens.seatRed
                        : LudoThemeTokens.seatGreen)
                    .withValues(alpha: 0.3),
            borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
            border: Border.all(
              color: _messageIsError
                  ? LudoThemeTokens.seatRed
                  : LudoThemeTokens.seatGreen,
              width: 2,
            ),
          ),
          child: Text(
            _message!,
            textAlign: TextAlign.center,
            style: LudoTextStyles.body,
          ),
        ),
      ),
    );
  }
}
