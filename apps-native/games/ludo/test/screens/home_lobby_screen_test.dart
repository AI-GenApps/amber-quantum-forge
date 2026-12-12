import 'dart:async' show Completer;
import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:ludo/src/net/ludo_online_client.dart';
import 'package:ludo/src/screens/daily_reward_screen.dart';
import 'package:ludo/src/screens/home_lobby_screen.dart';
import 'package:ludo/src/screens/settings_screen.dart';
import 'package:ludo/src/state/ludo_settings_scope.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/widgets/ludo_board_layout_picker.dart';
import 'package:ludo/src/state/ludo_profile_settings.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/widgets/ludo_panel.dart';

import '../state/ludo_rewards_test_support.dart';

Widget _wrap(Widget child) =>
    MaterialApp(theme: ThemeData(useMaterial3: true), home: child);

/// A profile test seam so every test below renders the lobby header
/// synchronously instead of racing this screen's own async production
/// load.
LudoProfileSettings _testProfile() =>
    LudoProfileSettings(name: 'Rae', avatarId: 'red-face');

void main() {
  testWidgets('the header settings button opens Settings with the shared '
      'board layout panel', (tester) async {
    final setting = LudoBoardLayoutSetting();
    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData(useMaterial3: true),
        builder: (context, child) => LudoSettingsScope(
          boardLayout: setting,
          soundSettings: LudoSoundSettings(),
          reducedMotion: ReducedMotionSetting(),
          child: child ?? const SizedBox.shrink(),
        ),
        home: HomeLobbyScreen(profile: _testProfile()),
      ),
    );

    await tester.tap(find.byKey(const Key('lobby-settings-button')));
    await tester.pumpAndSettle();

    expect(find.byType(SettingsScreen), findsOneWidget);
    expect(find.byType(LudoBoardLayoutPanel), findsOneWidget);
    expect(find.text('Board layout'), findsOneWidget);
  });

  testWidgets('renders all four entry cards', (tester) async {
    await tester.pumpWidget(_wrap(HomeLobbyScreen(profile: _testProfile())));

    expect(find.text('Computer'), findsOneWidget);
    expect(find.text('Pass N Play'), findsOneWidget);
    expect(find.text('Play with Friends'), findsOneWidget);
    expect(find.text('Online'), findsOneWidget);
    // Two "coming soon" badges: Play with Friends and Online.
    expect(find.text('Coming soon'), findsNWidgets(2));
  });

  testWidgets('tapping Computer invokes onPlayComputer', (tester) async {
    var tapped = false;
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          onPlayComputer: () => tapped = true,
          profile: _testProfile(),
        ),
      ),
    );

    await tester.tap(find.text('Computer'));
    await tester.pump();

    expect(tapped, isTrue);
  });

  testWidgets('tapping Pass N Play invokes onPlayPassAndPlay', (tester) async {
    var tapped = false;
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          onPlayPassAndPlay: () => tapped = true,
          profile: _testProfile(),
        ),
      ),
    );

    await tester.tap(find.text('Pass N Play'));
    await tester.pump();

    expect(tapped, isTrue);
  });

  testWidgets('Play with Friends is visibly disabled and not tappable', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(HomeLobbyScreen(profile: _testProfile())));

    final cardFinder = find.ancestor(
      of: find.text('Play with Friends'),
      matching: find.byType(Opacity),
    );
    final opacity = tester.widget<Opacity>(cardFinder.first);
    expect(opacity.opacity, lessThan(1.0));

    final inkWell = tester.widget<InkWell>(
      find
          .ancestor(
            of: find.text('Play with Friends'),
            matching: find.byType(InkWell),
          )
          .first,
    );
    expect(inkWell.onTap, isNull);

    // No navigator push happens on tap since the disabled tile has no
    // handler; tapping it must be a silent no-op, not a crash or route.
    await tester.tap(find.text('Play with Friends'), warnIfMissed: false);
    await tester.pump();
    expect(find.byType(HomeLobbyScreen), findsOneWidget);
  });

  testWidgets('Online is visibly disabled and not tappable', (tester) async {
    await tester.pumpWidget(_wrap(HomeLobbyScreen(profile: _testProfile())));

    final cardFinder = find.ancestor(
      of: find.text('Online'),
      matching: find.byType(Opacity),
    );
    final opacity = tester.widget<Opacity>(cardFinder.first);
    expect(opacity.opacity, lessThan(1.0));

    final inkWell = tester.widget<InkWell>(
      find
          .ancestor(of: find.text('Online'), matching: find.byType(InkWell))
          .first,
    );
    expect(inkWell.onTap, isNull);
  });

  testWidgets('resume affordance renders only when summary is non-null', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(HomeLobbyScreen(profile: _testProfile())));
    expect(find.textContaining('Resume'), findsNothing);

    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          resumableMatch: const LudoResumableMatchSummary(
            mode: LudoResumableMatchMode.computer,
            description: 'Classic - 2 players - Turn 5',
          ),
          profile: _testProfile(),
        ),
      ),
    );
    expect(find.textContaining('Resume'), findsOneWidget);
    expect(find.text('Classic - 2 players - Turn 5'), findsOneWidget);
  });

  testWidgets('resume affordance invokes onResume when tapped', (tester) async {
    var tapped = false;
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          resumableMatch: const LudoResumableMatchSummary(
            mode: LudoResumableMatchMode.passAndPlay,
            description: 'Quick - 4 players - Turn 2',
          ),
          onResume: () => tapped = true,
          profile: _testProfile(),
        ),
      ),
    );

    await tester.tap(find.textContaining('Resume'));
    await tester.pump();

    expect(tapped, isTrue);
  });

  testWidgets('every entry card exposes a Semantics label with its state', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(_wrap(HomeLobbyScreen(profile: _testProfile())));

    expect(find.bySemanticsLabel('Computer'), findsOneWidget);
    expect(find.bySemanticsLabel('Pass N Play'), findsOneWidget);
    expect(
      find.bySemanticsLabel('Play with Friends, coming soon, unavailable'),
      findsOneWidget,
    );
    expect(
      find.bySemanticsLabel('Online, coming soon, unavailable'),
      findsOneWidget,
    );

    final friendsSemantics = tester.getSemantics(
      find.bySemanticsLabel('Play with Friends, coming soon, unavailable'),
    );
    expect(friendsSemantics.flagsCollection.isEnabled, Tristate.isFalse);

    final computerSemantics = tester.getSemantics(
      find.bySemanticsLabel('Computer'),
    );
    expect(computerSemantics.flagsCollection.isButton, isTrue);

    handle.dispose();
  });

  testWidgets('every entry card meets the 48dp minimum tap target', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(HomeLobbyScreen(profile: _testProfile())));

    for (final title in [
      'Computer',
      'Pass N Play',
      'Play with Friends',
      'Online',
    ]) {
      final size = tester.getSize(find.widgetWithText(LudoPanel, title).first);
      expect(size.width, greaterThanOrEqualTo(48.0));
      expect(size.height, greaterThanOrEqualTo(48.0));
    }
  });

  testWidgets(
    'lobby content fills a tall viewport without a dominant empty region '
    'below the mode tiles',
    (tester) async {
      // A tall phone aspect ratio close to the reference physical device
      // (1080x2400), where the empty-area regression was found: the
      // Material-default `ListView` used to size its children to their
      // intrinsic (aspect-ratio-based) height and leave roughly the bottom
      // half of a screen this tall as bare, contentless background.
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);

      await tester.pumpWidget(_wrap(HomeLobbyScreen(profile: _testProfile())));
      await tester.pumpAndSettle();

      final screenHeight = tester.view.physicalSize.height;

      // The bottom-most edge of the four-tile grid (found via the lowest
      // `LudoPanel` on screen — the mode tiles are the only panels this
      // deep once no resume card is shown) must land within a small
      // fraction of the viewport's actual bottom edge. A large gap here
      // means the grid stopped short and left a dominant empty region,
      // which is exactly what this test guards against.
      final panelFinder = find.byType(LudoPanel);
      var maxBottom = 0.0;
      for (var i = 0; i < tester.widgetList(panelFinder).length; i++) {
        final bottom = tester.getBottomLeft(panelFinder.at(i)).dy;
        if (bottom > maxBottom) maxBottom = bottom;
      }

      // Allow for the outer 16px page padding plus safe-area insets; a
      // "large empty area" regression leaves hundreds of logical pixels
      // of bare background below the content, far more than this margin.
      const allowedGapFromBottom = 32.0;
      expect(
        maxBottom,
        greaterThan(screenHeight - allowedGapFromBottom),
        reason:
            'The lowest LudoPanel (the mode tile grid) ends at $maxBottom '
            'but the viewport is $screenHeight tall — the lobby content '
            'does not fill the viewport and leaves a large empty region.',
      );
    },
  );

  testWidgets('the header Store button invokes onOpenStore with a labelled '
      '48dp+ tap target', (tester) async {
    final handle = tester.ensureSemantics();
    var opened = false;
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          profile: _testProfile(),
          onOpenStore: () => opened = true,
        ),
      ),
    );

    final button = find.byKey(const Key('lobby-store-button'));
    expect(button, findsOneWidget);
    expect(find.bySemanticsLabel('Store'), findsOneWidget);
    final size = tester.getSize(button);
    expect(size.width, greaterThanOrEqualTo(48));
    expect(size.height, greaterThanOrEqualTo(48));

    await tester.tap(button);
    await tester.pump();

    expect(opened, isTrue);
    handle.dispose();
  });

  testWidgets('with no online client the default Store button opens the '
      '"Store unavailable" screen', (tester) async {
    await tester.pumpWidget(_wrap(HomeLobbyScreen(profile: _testProfile())));

    await tester.tap(find.byKey(const Key('lobby-store-button')));
    await tester.pumpAndSettle();

    expect(find.text('Store unavailable'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  group('daily rewards button (task 26h)', () {
    testWidgets('is hidden only when the build has no API to reach', (
      tester,
    ) async {
      await tester.pumpWidget(
        _wrap(HomeLobbyScreen(profile: _testProfile(), apiConfigured: false)),
      );
      expect(find.byKey(const Key('lobby-daily-rewards-button')), findsNothing);
    });

    testWidgets('shows without an online client and opens the calendar in its '
        'offline state', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 2.75;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            loadOnlineClient: () async => null,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('lobby-daily-rewards-badge')), findsNothing);

      await tester.tap(find.byKey(const Key('lobby-daily-rewards-button')));
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('daily-reward-calendar')), findsOneWidget);
      expect(find.text('Rewards need an online connection.'), findsOneWidget);
      expect(find.byKey(const Key('daily-reward-day-7')), findsOneWidget);
      expect(find.byKey(const Key('daily-reward-claim')), findsNothing);
      // Nothing to retry against, and no ad to offer.
      expect(find.byKey(const Key('daily-reward-retry')), findsNothing);
      expect(find.byKey(const Key('free-rewards-panel')), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('a tap before the online client resolves waits for it', (
      tester,
    ) async {
      final client = Completer<LudoOnlineClient?>();
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            loadOnlineClient: () => client.future,
          ),
        ),
      );

      await tester.tap(find.byKey(const Key('lobby-daily-rewards-button')));
      await tester.pump();
      expect(find.byType(DailyRewardScreen), findsNothing);

      client.complete(null);
      await tester.pumpAndSettle();
      expect(find.byType(DailyRewardScreen), findsOneWidget);
    });

    testWidgets('shows a badge while a reward is claimable and opens the '
        'rewards screen on tap', (tester) async {
      final handle = tester.ensureSemantics();
      final harness = RewardsHarness.create();
      await harness.daily.load();
      var opened = false;
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            dailyReward: harness.daily,
            onOpenDailyRewards: () => opened = true,
          ),
        ),
      );

      final button = find.byKey(const Key('lobby-daily-rewards-button'));
      expect(button, findsOneWidget);
      expect(
        find.byKey(const Key('lobby-daily-rewards-badge')),
        findsOneWidget,
      );
      expect(
        find.bySemanticsLabel('Daily rewards, reward ready to claim'),
        findsOneWidget,
      );
      final size = tester.getSize(button);
      expect(size.width, greaterThanOrEqualTo(48));
      expect(size.height, greaterThanOrEqualTo(48));

      await tester.tap(button);
      await tester.pump();
      expect(opened, isTrue);
      handle.dispose();
    });

    testWidgets('has no badge once today is claimed', (tester) async {
      final harness = RewardsHarness.create(
        script: {
          'GET daily-reward': [
            jsonOk(
              dailyStatusBody(claimedToday: true, streakDay: 3, nextDay: 4),
            ),
          ],
        },
      );
      await harness.daily.load();
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(profile: _testProfile(), dailyReward: harness.daily),
        ),
      );

      expect(
        find.byKey(const Key('lobby-daily-rewards-button')),
        findsOneWidget,
      );
      expect(find.byKey(const Key('lobby-daily-rewards-badge')), findsNothing);
    });
  });

  group('wallet freshness (ludo-e2e S11 finding 4)', () {
    testWidgets('returning to the foreground re-syncs wallet and rewards', (
      tester,
    ) async {
      final harness = RewardsHarness.create();
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            wallet: harness.base.wallet,
            dailyReward: harness.daily,
          ),
        ),
      );
      await tester.pumpAndSettle();
      final wallets = harness.transport.requestsFor('GET wallet').length;
      final rewards = harness.transport.requestsFor('GET daily-reward').length;
      expect(wallets, 1, reason: 'lobby entry refresh');

      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      await tester.pumpAndSettle();
      expect(harness.transport.requestsFor('GET wallet'), hasLength(wallets));

      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();

      expect(
        harness.transport.requestsFor('GET wallet'),
        hasLength(wallets + 1),
      );
      expect(
        harness.transport.requestsFor('GET daily-reward'),
        hasLength(rewards + 1),
      );
    });

    testWidgets('a server-side grant shows up in the header after resume', (
      tester,
    ) async {
      final harness = RewardsHarness.create(
        script: {
          'GET wallet': [
            jsonOk({'coins': 0, 'diamonds': 0}),
            jsonOk({'coins': 6000, 'diamonds': 0}),
          ],
        },
      );
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            wallet: harness.base.wallet,
            dailyReward: harness.daily,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(harness.base.wallet.coins, 0);

      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();

      expect(harness.base.wallet.coins, 6000);
    });

    testWidgets('no refresh after the lobby is disposed', (tester) async {
      final harness = RewardsHarness.create();
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            wallet: harness.base.wallet,
            dailyReward: harness.daily,
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.pumpWidget(const SizedBox.shrink());
      final wallets = harness.transport.requestsFor('GET wallet').length;

      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();

      expect(harness.transport.requestsFor('GET wallet'), hasLength(wallets));
    });
  });
}
