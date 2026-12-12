/// Opens [DailyRewardScreen] (task 26h) from the lobby with the shared
/// [LudoDailyRewardState] the lobby badge also reads.
library;

import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';

import '../net/ludo_ads.dart';
import '../net/ludo_ads_service.dart';
import '../net/ludo_online_client.dart';
import '../net/ludo_online_preview_mode.dart' show LudoOnlinePreviewMode;
import '../net/ludo_preview_rewards.dart' show PreviewServerCreditAdSdk;
import '../state/ludo_daily_reward_state.dart';
import '../state/ludo_rewarded_ads_state.dart';
import '../state/ludo_wallet_state.dart';
import '../state/reduced_motion_setting.dart';
import '../widgets/ludo_account_actions.dart';
import 'daily_reward_screen.dart';

/// The ads service the rewards screen uses. In the armed debug online
/// preview there is no real backend to verify an ad, so a decorator makes the
/// preview server credit the reward after a genuinely watched test ad; every
/// other build uses [ludoAds] unchanged.
LudoAdsService resolveRewardsAdsService() {
  final ads = ludoAds;
  if (kDebugMode && LudoOnlinePreviewMode.isArmed) {
    return LudoAdsService(
      sdk: PreviewServerCreditAdSdk(ads.sdk),
      config: ads.config,
    );
  }
  return ads;
}

/// Opens the calendar. Without an online client (nothing to claim against)
/// it opens in its offline state.
Future<void> openLudoDailyRewards(
  BuildContext context, {
  LudoOnlineClient? onlineClient,
  LudoWalletState? walletState,
  LudoDailyRewardState? dailyReward,
  ReducedMotionSetting? reducedMotion,
  LudoAdsService? adsService,
}) async {
  final online =
      onlineClient != null && walletState != null && dailyReward != null;
  final ads = online
      ? LudoRewardedAdsState(
          gateway: onlineClient.gateway,
          authController: onlineClient.authController,
          walletState: walletState,
          ads: adsService ?? resolveRewardsAdsService(),
        )
      : null;
  await Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (routeContext) => DailyRewardScreen(
        dailyReward: online ? dailyReward : null,
        ads: ads,
        walletState: walletState,
        reducedMotion: reducedMotion,
        // The same sign-in the Settings screen offers.
        onSignIn: onlineClient == null
            ? null
            : () => showLudoSignInSheet(
                routeContext,
                onlineClient.authController,
              ),
      ),
    ),
  );
  // The calendar may have changed (claimed) while the screen was open.
  await dailyReward?.load();
}
