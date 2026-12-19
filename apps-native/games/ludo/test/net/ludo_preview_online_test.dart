// Tests for task 26x's debug-only online preview mode
// (`ludo_preview_online.dart`): every scripted transition below still runs
// on a real `Timer` (never a manual/fake-clock tick, per this task's own
// Context/Decisions) — these tests just use millisecond-scale delays
// instead of the real device-walkthrough pacing so each case stays fast.
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_gateway.dart' show LudoCoinTier;
import 'package:ludo/src/net/ludo_match_models.dart' show LudoMode;
import 'package:ludo/src/net/ludo_match_state_source.dart';
import 'package:ludo/src/net/ludo_ads_config.dart';
import 'package:ludo/src/net/ludo_ads_service.dart';
import 'package:ludo/src/net/ludo_preview_online.dart';
import 'package:ludo/src/net/ludo_preview_rewards.dart';
import 'package:ludo/src/net/ludo_preview_store.dart';
import 'package:ludo/src/net/ludo_purchases_gateway.dart';
import 'package:ludo/src/net/ludo_wire_json.dart';
import 'package:ludo/src/state/ludo_daily_reward_state.dart';
import 'package:ludo/src/state/ludo_inventory_state.dart' show LudoCurrency;
import 'package:ludo/src/state/ludo_rewarded_ads_state.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';

const _fastDelay = Duration(milliseconds: 30);

void main() {
  test('creating a room, waiting, and having a simulated friend join reaches '
      'a ready match', () async {
    final client = createLudoPreviewOnlineClient(
      roomFillDelay: _fastDelay,
      matchmakingDelay: _fastDelay,
    );
    final created = await client.onlineController.createRoom(
      mode: LudoMode.fromWire('classic'),
      seatTarget: 2,
    );
    expect(created.roomCode, isNotEmpty);
    expect(created.inviteLink, contains(created.roomCode));

    final wait = client.onlineController.awaitRoomFilled(
      roomCode: created.roomCode,
    );
    final ready = await wait.result;
    expect(ready.wireMatchState.players, hasLength(2));
    expect(ready.localSeat, 0);
  });

  test('preview mode accepts a coin-tier room and search (the debug '
      'preview stays usable with the new tier selector)', () async {
    final client = createLudoPreviewOnlineClient(
      roomFillDelay: _fastDelay,
      matchmakingDelay: _fastDelay,
    );
    final created = await client.onlineController.createRoom(
      mode: LudoMode.fromWire('classic'),
      seatTarget: 2,
      coinTier: LudoCoinTier.low,
    );
    final room = await client.onlineController
        .awaitRoomFilled(roomCode: created.roomCode)
        .result;
    expect(room.wireMatchState.players, hasLength(2));

    final searched = await client.onlineController
        .startMatchmaking(
          mode: LudoMode.fromWire('classic'),
          seatTarget: 2,
          coinTier: LudoCoinTier.mid,
        )
        .result;
    expect(searched.wireMatchState.players, hasLength(2));
  });

  test('joining an unknown room code surfaces the not-found error', () async {
    final client = createLudoPreviewOnlineClient();
    await expectLater(
      client.onlineController.joinRoom(roomCode: ludoPreviewInvalidRoomCode),
      throwsA(
        isA<LudoApiException>().having(
          (e) => e.code,
          'code',
          'ludo_room_not_found',
        ),
      ),
    );
  });

  test(
    'joining the scripted expired room code surfaces the expired error',
    () async {
      final client = createLudoPreviewOnlineClient();
      await expectLater(
        client.onlineController.joinRoom(roomCode: ludoPreviewExpiredRoomCode),
        throwsA(
          isA<LudoApiException>().having(
            (e) => e.code,
            'code',
            'ludo_room_expired',
          ),
        ),
      );
    },
  );

  test('joining a fresh room code reaches a ready 2-seat match', () async {
    final client = createLudoPreviewOnlineClient();
    final ready = await client.onlineController.joinRoom(roomCode: 'FRESH01');
    expect(ready.wireMatchState.players, hasLength(2));
  });

  test('a matchmaking search resolves to a ready match after the scripted '
      'delay, either with a human opponent or a bot-filled seat', () async {
    final client = createLudoPreviewOnlineClient(
      roomFillDelay: _fastDelay,
      matchmakingDelay: _fastDelay,
    );
    final wait = client.onlineController.startMatchmaking(
      mode: LudoMode.fromWire('classic'),
      seatTarget: 4,
    );
    final ready = await wait.result;
    expect(ready.wireMatchState.players, hasLength(4));
  });

  test('a cancelled matchmaking search never resolves as matched', () async {
    final client = createLudoPreviewOnlineClient(
      roomFillDelay: _fastDelay,
      matchmakingDelay: _fastDelay,
    );
    final wait = client.onlineController.startMatchmaking(
      mode: LudoMode.fromWire('classic'),
      seatTarget: 4,
    );
    await wait.cancel();
    await expectLater(wait.result, throwsA(isA<StateError>()));
  });

  test('a preview match\'s /state polling delivers turn hand-offs and a '
      'one-time disconnect/reconnect blip (task 26x)', () async {
    // Regression coverage for the bug this task's own device walkthrough
    // surfaced: `_getMatchView` previously returned its view fields at
    // the response body's top level instead of nested under a
    // `match_view` key, so `LudoGateway.getMatchView` threw on *every*
    // poll — silently, since `PollingMatchStateSource._tick` swallows
    // fetch failures — meaning a preview match's board never actually
    // received a single live `/state` update (no turn hand-off, no
    // server-driven timer deadline) after its initial snapshot. This
    // test drives `createLudoMatchStateSource` (the same factory
    // `home_lobby_screen.dart` uses for a real online match) against the
    // preview transport directly, so a regression here fails loudly
    // instead of being swallowed again.
    final client = createLudoPreviewOnlineClient(
      roomFillDelay: _fastDelay,
      matchmakingDelay: _fastDelay,
      pollInterval: const Duration(milliseconds: 15),
    );
    final wait = client.onlineController.startMatchmaking(
      mode: LudoMode.fromWire('classic'),
      seatTarget: 2,
    );
    final ready = await wait.result;

    final source = createLudoMatchStateSource(
      gateway: client.gateway,
      appId: 'ludo',
      environment: 'debug',
      matchId: ready.matchId,
      gameToken: ready.gameToken,
      pollInterval: const Duration(milliseconds: 15),
    );
    addTearDown(source.dispose);

    final connectedEvents = <bool>[];
    final connectedSub = source.connected.listen(connectedEvents.add);
    addTearDown(connectedSub.cancel);

    var sawTurnAdvance = false;
    final firstPlayerIndex = ready.wireMatchState.currentPlayerIndex;
    final statesSub = source.states.listen((view) {
      if (view.matchState.currentPlayerIndex != firstPlayerIndex) {
        sawTurnAdvance = true;
      }
    });
    addTearDown(statesSub.cancel);

    // pollCount 5 triggers the blip, 6 the second failure, 7 recovers;
    // pollCount 3/6/9... advance the turn. Polls never overlap (a tick is
    // skipped while one is in flight) and each preview response takes
    // ~120ms, so this wait covers ~10 polls.
    await Future<void>.delayed(const Duration(milliseconds: 1500));

    expect(
      sawTurnAdvance,
      isTrue,
      reason:
          'a live /state update must actually reach the board — this is '
          'exactly what silently never happened before the match_view '
          'wrapper fix',
    );
    expect(
      connectedEvents,
      [false, true],
      reason:
          'exactly one disconnect/reconnect blip, never a permanent '
          'reconnecting state',
    );
  });

  group('preview store routes (task 26g)', () {
    test('lists the catalog, buys with coins, then rejects an unaffordable '
        'second purchase', () async {
      final client = createLudoPreviewOnlineClient();
      final token = await client.authController.ensureGameToken();

      final inventory = await client.gateway.getInventory(gameToken: token);
      expect(
        inventory.catalog.map((item) => item.itemId),
        contains('dice_gold'),
      );
      expect(
        inventory.inventory.map((item) => item.itemId),
        contains('dice_default'),
      );
      expect(inventory.iapProducts, isNotEmpty);
      final before = await client.gateway.getWallet(gameToken: token);
      expect(before.coins, 2400);

      final bought = await client.gateway.purchaseInventoryItem(
        itemId: 'dice_gold',
        currency: 'coins',
        idempotencyKey: 'preview-1',
        gameToken: token,
      );
      expect(bought.coins, 900);
      final after = await client.gateway.getWallet(gameToken: token);
      expect(after.coins, 900);
      final owned = await client.gateway.getInventory(gameToken: token);
      expect(owned.inventory.map((item) => item.itemId), contains('dice_gold'));

      await expectLater(
        client.gateway.purchaseInventoryItem(
          itemId: 'dice_marble',
          currency: 'coins',
          idempotencyKey: 'preview-2',
          gameToken: token,
        ),
        throwsA(
          isA<LudoApiException>().having(
            (e) => e.code,
            'code',
            'ludo_insufficient_balance',
          ),
        ),
      );
      expect((await client.gateway.getWallet(gameToken: token)).coins, 900);
    });

    test('the preview RevenueCat stand-in lists offers but never completes a '
        'purchase', () async {
      const gateway = PreviewLudoPurchasesGateway();
      final packages = await gateway.getPackages();
      expect(packages, isNotEmpty);
      expect(
        await gateway.purchase(packages.first),
        LudoStorePurchaseStatus.cancelled,
      );
    });
  });

  group('rewards preview (task 26h)', () {
    test('the daily reward calendar starts at day 3, claims once and exposes '
        'the claim through the real gateway', () async {
      final client = createLudoPreviewOnlineClient();
      final token = await client.authController.ensureGameToken();
      final before = await client.gateway.getDailyRewardStatus(
        gameToken: token,
      );
      expect(before.claimedToday, isFalse);
      expect(before.streakDay, 2);
      expect(before.nextDay, 3);
      final wallet = await client.gateway.getWallet(gameToken: token);

      final claim = await client.gateway.claimDailyReward(gameToken: token);
      expect(claim.streakDay, 3);
      expect(claim.coinsGranted, 300);
      expect(claim.coins, wallet.coins + 300);

      final after = await client.gateway.getDailyRewardStatus(gameToken: token);
      expect(after.claimedToday, isTrue);
      expect(after.nextDay, 4);
      await expectLater(
        client.gateway.claimDailyReward(gameToken: token),
        throwsA(
          isA<LudoApiException>().having(
            (e) => e.code,
            'code',
            'ludo_daily_reward_already_claimed',
          ),
        ),
      );
    });

    test('a watched test ad is credited by the preview server only after the '
        'reward is earned, within the daily cap', () async {
      final client = createLudoPreviewOnlineClient();
      final token = await client.authController.ensureGameToken();
      final start = (await client.gateway.getWallet(gameToken: token)).coins;
      final sdk = PreviewServerCreditAdSdk(_EarningSdk());
      final ad = await sdk.load(
        adUnitId: 'u',
        ssvUserId: 's',
        customData: 'coins',
      );

      // Nothing is credited until the ad is actually watched to its reward.
      expect((await client.gateway.getWallet(gameToken: token)).coins, start);
      expect(await ad!.show(), isTrue);
      expect(
        (await client.gateway.getWallet(gameToken: token)).coins,
        start + 100,
      );
      final status = await client.gateway.getRewardedAdsStatus(
        gameToken: token,
      );
      expect(status.coins.claimedToday, 1);
      expect(status.coins.remaining, 4);

      // Past the cap (5 coin ads) nothing more is credited.
      for (var i = 0; i < 6; i++) {
        final next = await sdk.load(
          adUnitId: 'u',
          ssvUserId: 's',
          customData: 'coins',
        );
        await next!.show();
        await client.gateway.getRewardedAdsStatus(gameToken: token);
      }
      final capped = await client.gateway.getRewardedAdsStatus(
        gameToken: token,
      );
      expect(capped.coins.claimedToday, 5);
      expect(
        (await client.gateway.getWallet(gameToken: token)).coins,
        start + 500,
      );
    });

    test(
      'the device walkthrough through the real states: claim day 3 '
      '(2400 to 2700), a coin ad (2800), two diamond ads (60 to 65 to 70) '
      'then the diamond limit blocks a third ad without opening the SDK '
      '(task 26h device defect: counters after ads were never verified)',
      () async {
        final client = createLudoPreviewOnlineClient();
        final wallet = LudoWalletState(
          gateway: client.gateway,
          authController: client.authController,
        );
        final daily = LudoDailyRewardState(
          gateway: client.gateway,
          authController: client.authController,
          walletState: wallet,
        );
        final sdk = _CountingEarningSdk();
        final ads = LudoRewardedAdsState(
          gateway: client.gateway,
          authController: client.authController,
          walletState: wallet,
          ads: LudoAdsService(
            sdk: PreviewServerCreditAdSdk(sdk),
            config: LudoAdsConfig.resolve(isDebug: true, isAndroid: true),
            log: (_) {},
          ),
          pollAttempts: 3,
          delay: (_) async {},
        );

        await wallet.refresh();
        expect((wallet.coins, wallet.diamonds), (2400, 60));
        await daily.load();
        expect(await daily.claim(), isTrue);
        expect((wallet.coins, wallet.diamonds), (2700, 60));

        await ads.load();
        expect(ads.unit(LudoCurrency.coins)!.remaining, 5);
        expect(ads.unit(LudoCurrency.diamonds)!.remaining, 2);

        expect(
          await ads.watch(LudoCurrency.coins),
          LudoAdWatchOutcome.credited,
        );
        expect((wallet.coins, wallet.diamonds), (2800, 60));
        expect(ads.unit(LudoCurrency.coins)!.remaining, 4);

        expect(
          await ads.watch(LudoCurrency.diamonds),
          LudoAdWatchOutcome.credited,
        );
        expect((wallet.coins, wallet.diamonds), (2800, 65));
        expect(ads.unit(LudoCurrency.diamonds)!.remaining, 1);

        expect(
          await ads.watch(LudoCurrency.diamonds),
          LudoAdWatchOutcome.credited,
        );
        expect((wallet.coins, wallet.diamonds), (2800, 70));
        expect(ads.unit(LudoCurrency.diamonds)!.remaining, 0);
        expect(ads.unit(LudoCurrency.coins)!.remaining, 4);

        final loadsBefore = sdk.loads;
        expect(
          await ads.watch(LudoCurrency.diamonds),
          LudoAdWatchOutcome.dailyLimitReached,
        );
        expect(sdk.loads, loadsBefore, reason: 'no ad is requested at the cap');
        expect((wallet.coins, wallet.diamonds), (2800, 70));
      },
    );
  });
}

final class _CountingEarningSdk extends _EarningSdk {
  int loads = 0;

  @override
  Future<LudoRewardedAdHandle?> load({
    required String adUnitId,
    required String ssvUserId,
    required String customData,
  }) {
    loads += 1;
    return super.load(
      adUnitId: adUnitId,
      ssvUserId: ssvUserId,
      customData: customData,
    );
  }
}

final class _EarningSdk implements LudoRewardedAdSdk {
  @override
  Future<LudoConsentOutcome> gatherConsent({
    required bool showFormIfRequired,
  }) async => LudoConsentOutcome.canRequestAds;

  @override
  Future<LudoUmpStatus> umpStatus() async => LudoUmpStatus.unknown;

  @override
  Future<void> initialize() async {}

  @override
  Future<LudoRewardedAdHandle?> load({
    required String adUnitId,
    required String ssvUserId,
    required String customData,
  }) async => _EarningAd();
}

final class _EarningAd implements LudoRewardedAdHandle {
  @override
  Future<bool> show({void Function()? onShown}) async {
    onShown?.call();
    return true;
  }

  @override
  void dispose() {}
}
