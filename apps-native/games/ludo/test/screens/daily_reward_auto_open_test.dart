// The daily reward calendar opening by itself from the lobby: once per local
// day, never over another route or dialog, never during onboarding and never
// for a lobby reached through an invite link. Uses the real lobby, gateway
// and state stack over a scripted transport and an in-memory save.
import 'dart:async' show unawaited;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/app.dart' show ludoIdentity;
import 'package:ludo/src/net/ludo_ads.dart' show setLudoAdsForTesting;
import 'package:ludo/src/net/ludo_ads_config.dart';
import 'package:ludo/src/net/ludo_ads_service.dart';
import 'package:ludo/src/net/ludo_deep_link_router.dart';
import 'package:ludo/src/net/ludo_online_client.dart';
import 'package:ludo/src/net/ludo_online_controller.dart';
import 'package:ludo/src/screens/daily_reward_auto_open.dart';
import 'package:ludo/src/screens/daily_reward_screen.dart';
import 'package:ludo/src/screens/home_lobby_screen.dart';
import 'package:ludo/src/state/ludo_daily_reward_prompt_store.dart';
import 'package:ludo/src/state/ludo_profile_settings.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:ludo/src/theme/ludo_theme.dart';
import 'package:platform_core/platform_core.dart';

import '../net/ludo_ads_test_support.dart';
import '../state/ludo_rewards_test_support.dart';

LudoDailyRewardPromptStore _promptStore([SaveStore? saveStore]) =>
    LudoDailyRewardPromptStore(
      saveStore: saveStore ?? MemorySaveStore(),
      appContext: AppContext(
        identity: ludoDailyRewardPromptIdentity,
        environment: AppEnvironment.debug,
        appVersion: '0.1.0',
        sessionId: 'test-session',
      ),
    );

LudoProfileSettings _profile({bool onboarded = true}) => LudoProfileSettings(
  name: 'Rae',
  avatarId: 'red-face',
  onboardingComplete: onboarded,
);

LudoOnlineClient _client(RewardsHarness harness) => LudoOnlineClient(
  gateway: harness.base.gateway,
  authController: harness.base.auth,
  onlineController: LudoOnlineController(
    gateway: harness.base.gateway,
    authController: harness.base.auth,
    telemetry: LudoTelemetry(
      context: runtimeAppContext(identity: ludoIdentity),
    ),
  ),
);

void _phone(WidgetTester tester) {
  tester.view.physicalSize = const Size(1080, 2400);
  tester.view.devicePixelRatio = 2.75;
  addTearDown(tester.view.reset);
}

Future<void> _pumpLobby(
  WidgetTester tester,
  RewardsHarness harness, {
  LudoDailyRewardPromptStore? store,
  LudoProfileSettings? profile,
  Key? key,

  /// Resolve the online client asynchronously, as production does.
  bool loadClient = false,
}) async {
  _phone(tester);
  await tester.pumpWidget(
    MaterialApp(
      theme: buildLudoTheme(),
      home: HomeLobbyScreen(
        key: key,
        profile: profile ?? _profile(),
        onlineClient: loadClient ? null : _client(harness),
        loadOnlineClient: loadClient ? () async => _client(harness) : null,
        wallet: harness.base.wallet,
        dailyReward: harness.daily,
        dailyRewardPromptStore: store ?? _promptStore(),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> _back(WidgetTester tester) async {
  await tester.pageBack();
  await tester.pumpAndSettle();
}

Future<void> _resume(WidgetTester tester) async {
  for (final state in [
    AppLifecycleState.inactive,
    AppLifecycleState.hidden,
    AppLifecycleState.paused,
    AppLifecycleState.hidden,
    AppLifecycleState.inactive,
    AppLifecycleState.resumed,
  ]) {
    tester.binding.handleAppLifecycleStateChanged(state);
  }
  await tester.pumpAndSettle();
}

final _screen = find.byType(DailyRewardScreen);

void main() {
  setUp(() {
    LudoDeepLinkRouter.instance.resetForTesting();
    setLudoAdsForTesting(
      LudoAdsService(
        sdk: FakeRewardedAdSdk(),
        config: LudoAdsConfig.disabled,
        log: (_) {},
      ),
    );
  });
  tearDown(() {
    LudoDeepLinkRouter.instance.resetForTesting();
    setLudoAdsForTesting(null);
  });

  testWidgets('opens the calendar by itself when a reward is claimable', (
    tester,
  ) async {
    await _pumpLobby(tester, RewardsHarness.create());

    expect(_screen, findsOneWidget);
    expect(find.text('Day 3 is ready to claim.'), findsOneWidget);
  });

  testWidgets('dismissing it keeps it shut for the rest of the day, across '
      'a resume and a restart', (tester) async {
    final saveStore = MemorySaveStore();
    final harness = RewardsHarness.create();
    await _pumpLobby(tester, harness, store: _promptStore(saveStore));
    await _back(tester);
    expect(_screen, findsNothing);
    // Still claimable, so only the once-a-day rule is holding it back.
    expect(harness.daily.isClaimable, isTrue);

    await _resume(tester);
    expect(_screen, findsNothing);

    await _pumpLobby(
      tester,
      RewardsHarness.create(),
      store: _promptStore(saveStore),
      key: UniqueKey(),
    );
    expect(_screen, findsNothing);
    expect(find.byKey(const Key('lobby-daily-rewards-badge')), findsOneWidget);
  });

  testWidgets('opens again on a later day', (tester) async {
    final store = _promptStore();
    await store.saveLastShownDay('2000-01-01');

    await _pumpLobby(tester, RewardsHarness.create(), store: store);

    expect(_screen, findsOneWidget);
    expect(await store.lastShownDay(), isNot('2000-01-01'));
  });

  testWidgets('stays shut when today is already claimed', (tester) async {
    final store = _promptStore();
    final harness = RewardsHarness.create(
      script: {
        'GET daily-reward': [
          jsonOk(dailyStatusBody(claimedToday: true, streakDay: 3, nextDay: 4)),
        ],
      },
    );
    await _pumpLobby(tester, harness, store: store);

    expect(_screen, findsNothing);
    expect(await store.lastShownDay(), isNull);
  });

  testWidgets('the store\'s button still opens the calendar from above the '
      'lobby', (tester) async {
    await _pumpLobby(tester, RewardsHarness.create(), loadClient: true);
    await _back(tester);

    // Opening the store waits on real platform channels (which fail and fall
    // back under test), so let real async run.
    await tester.runAsync(() async {
      await tester.tap(find.byKey(const Key('lobby-store-button')));
      await Future<void>.delayed(const Duration(milliseconds: 100));
    });
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('store-free-coins')));
    await tester.pumpAndSettle();

    expect(_screen, findsOneWidget);
  });

  testWidgets('never opens while onboarding is unfinished', (tester) async {
    final store = _promptStore();
    await _pumpLobby(
      tester,
      RewardsHarness.create(),
      store: store,
      profile: _profile(onboarded: false),
    );

    expect(_screen, findsNothing);
    expect(await store.lastShownDay(), isNull);
  });

  testWidgets('waits for a dialog over the lobby to close', (tester) async {
    final harness = RewardsHarness.create();
    harness.transport.failingKeys.add('GET daily-reward');
    await _pumpLobby(tester, harness);
    expect(_screen, findsNothing);

    final lobby = tester.element(find.byType(HomeLobbyScreen));
    unawaited(
      showDialog<void>(
        context: lobby,
        builder: (_) => const AlertDialog(title: Text('Something else')),
      ),
    );
    await tester.pumpAndSettle();
    harness.transport.failingKeys.clear();
    await harness.daily.load();
    await tester.pumpAndSettle();
    expect(_screen, findsNothing);
    expect(find.text('Something else'), findsOneWidget);

    Navigator.of(lobby, rootNavigator: true).pop();
    await tester.pumpAndSettle();
    expect(_screen, findsOneWidget);
  });

  testWidgets('opening it by hand (offline, then retried) does not make it '
      'pop back after closing', (tester) async {
    final harness = RewardsHarness.create();
    harness.transport.failingKeys.add('GET daily-reward');
    await _pumpLobby(tester, harness);

    await tester.tap(find.byKey(const Key('lobby-daily-rewards-button')));
    await tester.pumpAndSettle();
    harness.transport.failingKeys.clear();
    await tester.tap(find.byKey(const Key('daily-reward-retry')));
    await tester.pumpAndSettle();
    expect(find.text('Day 3 is ready to claim.'), findsOneWidget);

    await _back(tester);
    expect(_screen, findsNothing);
  });

  testWidgets('never opens for a lobby reached through a pending invite', (
    tester,
  ) async {
    final store = _promptStore();
    LudoDeepLinkRouter.instance.routeRoomCode('ABC123');

    await _pumpLobby(
      tester,
      RewardsHarness.create(),
      store: store,
      loadClient: true,
    );
    // Close the Join sheet the invite opened: the lobby is showing again.
    Navigator.of(tester.element(find.byType(HomeLobbyScreen))).pop();
    await tester.pumpAndSettle();
    await _resume(tester);

    expect(_screen, findsNothing);
    expect(await store.lastShownDay(), isNull);
  });

  testWidgets('an invite still arriving when the reward loads wins', (
    tester,
  ) async {
    LudoDeepLinkRouter.instance.pollSource = () async {
      LudoDeepLinkRouter.instance.routeRoomCode('ABC123');
    };

    await _pumpLobby(tester, RewardsHarness.create());

    expect(_screen, findsNothing);
  });

  group('LudoDailyRewardAutoOpenController', () {
    test('asks once a local day and remembers it in the save', () async {
      final saveStore = MemorySaveStore();
      var now = DateTime(2026, 12, 12, 23, 59);
      var opened = 0;
      Future<void> ask(LudoDailyRewardAutoOpenController controller) =>
          controller.maybeOpen(canOpen: () => true, open: () => opened++);
      LudoDailyRewardAutoOpenController controller() =>
          LudoDailyRewardAutoOpenController(
            store: _promptStore(saveStore),
            now: () => now,
          );

      final first = controller();
      await ask(first);
      await ask(first);
      await ask(controller());
      expect(opened, 1);

      now = DateTime(2026, 12, 13, 0, 1);
      await ask(first);
      expect(opened, 2);
    });

    test('an invite silences only that day', () async {
      var now = DateTime(2026, 12, 12, 10);
      var opened = 0;
      final controller = LudoDailyRewardAutoOpenController(
        store: _promptStore(),
        now: () => now,
      )..suppressForInvite();
      Future<void> ask() =>
          controller.maybeOpen(canOpen: () => true, open: () => opened++);

      await ask();
      expect(opened, 0);
      now = DateTime(2026, 12, 13, 10);
      await ask();
      expect(opened, 1);
    });
  });
}
