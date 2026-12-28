import 'dart:async' show Completer;
import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart';

import 'package:ludo/src/net/ludo_online_client.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_last_setup_store.dart';
import 'package:ludo/src/state/ludo_local_save.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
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

  testWidgets('continue hero renders only when summary is non-null', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(HomeLobbyScreen(profile: _testProfile())));
    expect(find.text('Continue match'), findsNothing);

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
    expect(find.text('Continue match'), findsOneWidget);
    expect(find.text('Classic - 2 players - Turn 5'), findsOneWidget);
    // The hero is the one primary action: "Play now" gives way to it.
    expect(find.text('Play now'), findsNothing);
  });

  testWidgets('continue hero invokes onResume when tapped', (tester) async {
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

    await tester.tap(find.text('Continue match'));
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

  group('Play now hero', () {
    LudoLastSetupStore newStore() => LudoLastSetupStore(
      saveStore: MemorySaveStore(),
      appContext: runtimeAppContext(identity: ludoLastSetupIdentity),
    );

    LudoLocalSave newSave([SaveStore? saveStore]) => LudoLocalSave(
      saveStore: saveStore ?? MemorySaveStore(),
      appContext: runtimeAppContext(identity: ludoLocalMatchIdentity),
    );

    LudoTelemetry newTelemetry() => LudoTelemetry(sink: MemoryTelemetrySink());

    List<TelemetryEvent> started(LudoTelemetry telemetry) =>
        (telemetry.sink as MemoryTelemetrySink).events
            .where((event) => event.name == 'ludo_match_started')
            .toList();

    Future<void> pumpLobby(
      WidgetTester tester, {
      LudoLastSetupStore? store,
      LudoLocalSave? save,
      LudoTelemetry? telemetry,
      VoidCallback? onPlayOnline,
    }) async {
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            lastSetupStore: store ?? newStore(),
            localSave: save ?? newSave(),
            telemetry: telemetry,
            diceSeed: 1,
            apiConfigured: false,
            loadOnlineClient: () async => null,
            onPlayOnline: onPlayOnline,
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    /// Pumps through a route push without `pumpAndSettle` (a live Flame game
    /// reschedules a frame forever).
    Future<void> pumpRoute(WidgetTester tester) async {
      for (var i = 0; i < 12; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
    }

    Future<void> leaveBoard(WidgetTester tester) async {
      tester.state<NavigatorState>(find.byType(Navigator).first).pop();
      await pumpRoute(tester);
    }

    final playNow = find.byKey(const Key('lobby-play-now-button'));
    final change = find.byKey(const Key('lobby-play-now-change'));

    Future<LudoLastSetupStore> storeWith(
      LudoSetupMode mode,
      LudoModeSetup setup,
    ) async {
      final store = newStore();
      await store.save(LudoLastSetup.defaults.withMode(mode, setup));
      return store;
    }

    testWidgets('says what it will start: the defaults are vs Computer, '
        'Classic, 4 players, Medium bots', (tester) async {
      final handle = tester.ensureSemantics();
      await pumpLobby(tester);
      expect(find.text('Play now'), findsOneWidget);
      expect(
        find.text('vs Computer - Classic - 4 players - Medium bots'),
        findsOneWidget,
      );
      expect(
        find.bySemanticsLabel(
          'Play now: vs Computer - Classic - 4 players - Medium bots',
        ),
        findsOneWidget,
      );
      for (final finder in [playNow, change]) {
        final size = tester.getSize(finder);
        expect(size.width, greaterThanOrEqualTo(48));
        expect(size.height, greaterThanOrEqualTo(48));
      }
      // The four mode tiles stay.
      for (final title in [
        'Computer',
        'Pass N Play',
        'Play with Friends',
        'Online',
      ]) {
        expect(find.text(title), findsOneWidget);
      }
      handle.dispose();
    });

    testWidgets('the caption follows the remembered setup, per mode', (
      tester,
    ) async {
      await pumpLobby(
        tester,
        store: await storeWith(
          LudoSetupMode.computer,
          LudoModeSetup(
            ruleset: LudoRuleset.quick,
            playerCount: 2,
            botDifficulties: const ['hard', 'medium', 'medium'],
          ),
        ),
      );
      expect(
        find.text('vs Computer - Quick - 2 players - Hard bot'),
        findsOneWidget,
      );

      // A fresh lobby per store (the same screen type would keep its state).
      await tester.pumpWidget(const SizedBox.shrink());
      await pumpLobby(
        tester,
        store: await storeWith(
          LudoSetupMode.passAndPlay,
          LudoModeSetup(ruleset: LudoRuleset.quick),
        ),
      );
      expect(find.text('Pass N Play - Quick - 4 players'), findsOneWidget);

      await tester.pumpWidget(const SizedBox.shrink());
      await pumpLobby(
        tester,
        store: await storeWith(
          LudoSetupMode.computer,
          LudoModeSetup(botDifficulties: const ['easy', 'hard', 'hard']),
        ),
      );
      expect(
        find.text('vs Computer - Classic - 4 players - Mixed bots'),
        findsOneWidget,
      );
    });

    testWidgets('one tap starts the remembered local setup through the same '
        'launch path as the tiles: telemetry, board config', (tester) async {
      final telemetry = newTelemetry();
      await pumpLobby(
        tester,
        telemetry: telemetry,
        store: await storeWith(
          LudoSetupMode.computer,
          LudoModeSetup(
            ruleset: LudoRuleset.quick,
            playerCount: 2,
            botDifficulties: const ['hard', 'medium', 'medium'],
          ),
        ),
      );

      await tester.tap(playNow);
      await pumpRoute(tester);

      expect(find.byType(ModeSetupSheet), findsNothing);
      final board = tester.widget<GameBoardScreen>(
        find.byType(GameBoardScreen),
      );
      expect(board.config.ruleset, LudoRuleset.quick);
      expect(board.config.playerCount, 2);
      expect(board.config.isComputerMatch, isTrue);
      expect(board.config.seats[1].botDifficulty, 'hard');
      expect(board.telemetry, same(telemetry));
      final events = started(telemetry);
      expect(events, hasLength(1));
      expect(events.single.fields['action'], 'vs_computer');
      expect(events.single.fields['rule_version'], 'quick');
      expect(events.single.fields['score'], 2);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('a remembered Pass N Play setup starts as Pass N Play', (
      tester,
    ) async {
      final telemetry = newTelemetry();
      await pumpLobby(
        tester,
        telemetry: telemetry,
        store: await storeWith(
          LudoSetupMode.passAndPlay,
          LudoModeSetup(playerCount: 2),
        ),
      );
      await tester.tap(playNow);
      await pumpRoute(tester);

      final board = tester.widget<GameBoardScreen>(
        find.byType(GameBoardScreen),
      );
      expect(board.config.isComputerMatch, isFalse);
      expect(board.config.playerCount, 2);
      expect(board.config.seats.every((seat) => !seat.isBot), isTrue);
      expect(board.seatIdentities.map((seat) => seat.name), [
        'Player 1',
        'Player 2',
      ]);
      expect(started(telemetry).single.fields['action'], 'pass_and_play');
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('a double tap launches one match, not two', (tester) async {
      final telemetry = newTelemetry();
      await pumpLobby(tester, telemetry: telemetry);

      // Two taps before any frame: the second must be swallowed.
      await tester.tap(playNow);
      await tester.tap(playNow, warnIfMissed: false);
      await pumpRoute(tester);
      expect(find.byType(GameBoardScreen), findsOneWidget);
      expect(started(telemetry), hasLength(1));

      // And with the board already up, backing out leaves exactly the lobby.
      await leaveBoard(tester);
      expect(find.byType(GameBoardScreen), findsNothing);
      expect(find.byType(HomeLobbyScreen), findsOneWidget);
      expect(started(telemetry), hasLength(1));
    });

    testWidgets('Change opens that mode\'s setup page on the remembered '
        'choices, and starting from it is remembered', (tester) async {
      final store = await storeWith(
        LudoSetupMode.computer,
        LudoModeSetup(
          ruleset: LudoRuleset.quick,
          playerCount: 2,
          botDifficulties: const ['hard', 'medium', 'medium'],
        ),
      );
      final telemetry = newTelemetry();
      await pumpLobby(tester, store: store, telemetry: telemetry);

      await tester.tap(change);
      await tester.pumpAndSettle();
      expect(find.byType(ModeSetupSheet), findsOneWidget);
      expect(find.text('Play vs Computer'), findsOneWidget);
      // Nothing started yet.
      expect(started(telemetry), isEmpty);

      // Switch to Classic with 4 easy bots, then Start.
      await tester.tap(find.byKey(const Key('setup-ruleset-classic')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('setup-players-4')));
      await tester.pumpAndSettle();
      final easy = find.byKey(const Key('setup-all-bots-easy'));
      await tester.ensureVisible(easy);
      await tester.pumpAndSettle();
      await tester.tap(easy);
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('mode-setup-start-button')));
      await pumpRoute(tester);

      final board = tester.widget<GameBoardScreen>(
        find.byType(GameBoardScreen),
      );
      expect(board.config.ruleset, LudoRuleset.classic);
      expect(board.config.playerCount, 4);
      expect(started(telemetry), hasLength(1));

      final saved = await store.load();
      expect(saved.computer.ruleset.id, 'classic');
      expect(saved.computer.playerCount, 4);
      expect(saved.computer.botDifficulties, ['easy', 'easy', 'easy']);
      expect(saved.lastLocalMode, LudoSetupMode.computer);

      await leaveBoard(tester);
      await tester.pumpAndSettle();
      expect(
        find.text('vs Computer - Classic - 4 players - Easy bots'),
        findsOneWidget,
      );
    });

    testWidgets('leaving the setup page without starting remembers nothing', (
      tester,
    ) async {
      final store = newStore();
      await pumpLobby(tester, store: store);
      await tester.tap(change);
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('setup-ruleset-quick')));
      await tester.pumpAndSettle();
      await tester.tap(find.byType(BackButton));
      await tester.pumpAndSettle();

      expect(find.byType(HomeLobbyScreen), findsOneWidget);
      expect(await store.load(), LudoLastSetup.defaults);
      expect(
        find.text('vs Computer - Classic - 4 players - Medium bots'),
        findsOneWidget,
      );
    });

    testWidgets('the mode tiles open their page on the remembered choices and '
        'Pass N Play becomes what Play now starts', (tester) async {
      final store = newStore();
      await store.save(
        LudoLastSetup.defaults
            .withMode(
              LudoSetupMode.passAndPlay,
              LudoModeSetup(ruleset: LudoRuleset.quick, playerCount: 2),
            )
            .withMode(LudoSetupMode.computer, LudoLastSetup.defaults.computer),
      );
      // The last local mode is computer: Play now says so.
      await pumpLobby(tester, store: store);
      expect(find.textContaining('vs Computer'), findsOneWidget);

      await tester.tap(find.text('Pass N Play'));
      await tester.pumpAndSettle();
      expect(find.byType(ModeSetupSheet), findsOneWidget);
      // Opened on Quick / 2 players: the seat list has two rows.
      expect(find.text('Red · Player 1'), findsOneWidget);
      expect(find.text('Yellow · Player 2'), findsOneWidget);
      expect(find.text('Green · Player 2'), findsNothing);

      await tester.tap(find.byKey(const Key('mode-setup-start-button')));
      await pumpRoute(tester);
      expect(find.byType(GameBoardScreen), findsOneWidget);
      await leaveBoard(tester);
      await tester.pumpAndSettle();

      expect((await store.load()).lastLocalMode, LudoSetupMode.passAndPlay);
      expect(find.text('Pass N Play - Quick - 2 players'), findsOneWidget);
    });

    testWidgets('never starts an online match', (tester) async {
      var onlineTapped = false;
      final store = newStore();
      // An online setup is remembered, but Play now is local only.
      await store.save(
        LudoLastSetup.defaults.withMode(
          LudoSetupMode.online,
          LudoModeSetup(ruleset: LudoRuleset.quick, playerCount: 2),
        ),
      );
      await pumpLobby(
        tester,
        store: store,
        onPlayOnline: () => onlineTapped = true,
      );
      expect(
        find.text('vs Computer - Classic - 4 players - Medium bots'),
        findsOneWidget,
      );
      await tester.tap(playNow);
      await pumpRoute(tester);
      expect(onlineTapped, isFalse);
      final board = tester.widget<GameBoardScreen>(
        find.byType(GameBoardScreen),
      );
      expect(board.onlineMatch, isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    group('a match to continue', () {
      Future<LudoLocalSave> saveWithUnfinishedMatch([
        SaveStore? saveStore,
      ]) async {
        final save = newSave(saveStore);
        const config = LudoLocalMatchConfig(
          ruleset: LudoRuleset.quick,
          isComputerMatch: true,
          seats: [
            LudoSeatConfig(color: LudoColor.red, isBot: false),
            LudoSeatConfig(
              color: LudoColor.yellow,
              isBot: true,
              botDifficulty: 'easy',
            ),
          ],
        );
        await save.save(
          LudoLocalMatchSave(
            state: LudoMatchState.initial(
              ruleset: config.ruleset,
              subjects: const ['local-0', 'bot-1'],
            ),
            config: config,
            seatIdentities: const [
              LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
              LudoSeatIdentity(name: 'Bot 1', avatarId: 'yellow-face'),
            ],
          ),
        );
        return save;
      }

      testWidgets('the hero becomes Continue match and does not offer to '
          'start over', (tester) async {
        final telemetry = newTelemetry();
        await pumpLobby(
          tester,
          telemetry: telemetry,
          save: await saveWithUnfinishedMatch(),
        );

        expect(find.text('Continue match'), findsOneWidget);
        expect(find.text('Play now'), findsNothing);
        expect(find.text('vs Computer - Quick - 2 players'), findsOneWidget);
        expect(change, findsNothing);
        expect(playNow, findsNothing);

        await tester.tap(find.byKey(const Key('lobby-continue-button')));
        await pumpRoute(tester);
        // Resuming rebuilds the saved state, and is not a new match.
        expect(find.byType(GameBoardScreen), findsOneWidget);
        expect(started(telemetry), isEmpty);
        await tester.pumpWidget(const SizedBox.shrink());
      });

      testWidgets('a tap before the saved match was found cannot discard it', (
        tester,
      ) async {
        final gate = Completer<void>();
        final inner = MemorySaveStore();
        final telemetry = newTelemetry();
        await saveWithUnfinishedMatch(inner);
        await pumpLobby(
          tester,
          telemetry: telemetry,
          save: newSave(_GatedSaveStore(inner, gate.future)),
        );
        // The first read has not returned, so the hero cannot say what it
        // would start yet — but it can be pressed.
        expect(find.text('Play now'), findsOneWidget);
        expect(find.textContaining('vs Computer'), findsNothing);

        await tester.tap(playNow);
        await tester.pump();
        gate.complete();
        await tester.pumpAndSettle();

        expect(find.byType(GameBoardScreen), findsNothing);
        expect(started(telemetry), isEmpty);
        expect(find.text('Continue match'), findsOneWidget);
        expect(find.text('Play now'), findsNothing);
      });

      testWidgets('a match left unfinished turns the hero into Continue match '
          'when the player comes back', (tester) async {
        final inner = MemorySaveStore();
        final save = newSave(inner);
        await pumpLobby(tester, save: save);
        expect(find.text('Play now'), findsOneWidget);

        await tester.tap(playNow);
        await pumpRoute(tester);
        // Mid-match the board persists its state; stand in for that.
        await saveWithUnfinishedMatch(inner);
        await leaveBoard(tester);
        await tester.pumpAndSettle();

        expect(find.text('Continue match'), findsOneWidget);
        expect(find.text('Play now'), findsNothing);
      });
    });

    group('short viewports and large text', () {
      const cases = [
        (Size(844, 390), 1.0),
        (Size(667, 375), 1.0),
        (Size(375, 667), 3.0),
        (Size(320, 568), 2.0),
      ];
      for (final (size, scale) in cases) {
        testWidgets(
          'at ${size.width.toInt()}x${size.height.toInt()} and text scale '
          '$scale the lobby scrolls and every tile is reachable at a usable '
          'height',
          (tester) async {
            tester.view.physicalSize = size;
            tester.view.devicePixelRatio = 1.0;
            addTearDown(tester.view.reset);
            await tester.pumpWidget(
              MaterialApp(
                theme: ThemeData(useMaterial3: true),
                builder: (context, child) => MediaQuery(
                  data: MediaQuery.of(context)
                      .copyWith(textScaler: TextScaler.linear(scale)),
                  child: child!,
                ),
                home: HomeLobbyScreen(
                  profile: _testProfile(),
                  lastSetupStore: newStore(),
                  localSave: newSave(),
                ),
              ),
            );
            await tester.pumpAndSettle();
            expect(tester.takeException(), isNull);

            final scrollable = find.byType(Scrollable);
            expect(
              tester
                  .state<ScrollableState>(scrollable)
                  .position
                  .maxScrollExtent,
              greaterThan(0),
              reason: 'too short for the tiles at a usable size: must scroll',
            );
            final screen = Offset.zero & size;
            for (final title in [
              'Computer',
              'Pass N Play',
              'Play with Friends',
              'Online',
            ]) {
              await tester.scrollUntilVisible(
                find.text(title),
                80,
                scrollable: scrollable,
              );
              await tester.pump();
              final text = tester.getRect(find.text(title));
              expect(
                screen.contains(text.topLeft) &&
                    screen.contains(text.bottomRight),
                isTrue,
                reason: '$title at $text is outside $screen',
              );
              final tile = tester.getSize(
                find
                    .ancestor(
                      of: find.text(title),
                      matching: find.byType(LudoPanel),
                    )
                    .first,
              );
              expect(tile.height, greaterThanOrEqualTo(100), reason: title);
              expect(tile.width, greaterThanOrEqualTo(48), reason: title);
            }
            expect(tester.takeException(), isNull);
          },
        );
      }
    });

    group('layout', () {
      for (final size in const [Size(360, 640), Size(430, 932)]) {
        for (final scale in const [1.0, 1.3]) {
          testWidgets(
            'fits ${size.width.toInt()}x${size.height.toInt()} at text scale '
            '$scale with all four tiles on screen and nothing to scroll',
            (tester) async {
              tester.view.physicalSize = size;
              tester.view.devicePixelRatio = 1.0;
              addTearDown(tester.view.reset);
              final harness = RewardsHarness.create();
              await tester.pumpWidget(
                MaterialApp(
                  theme: ThemeData(useMaterial3: true),
                  builder: (context, child) => MediaQuery(
                    data: MediaQuery.of(context)
                        .copyWith(textScaler: TextScaler.linear(scale)),
                    child: child!,
                  ),
                  home: HomeLobbyScreen(
                    profile: _testProfile(),
                    lastSetupStore: newStore(),
                    localSave: newSave(),
                    wallet: harness.base.wallet,
                    dailyReward: harness.daily,
                  ),
                ),
              );
              await tester.pumpAndSettle();

              expect(tester.takeException(), isNull);
              // Everything fits, so today's fill layout stays: nothing
              // to scroll.
              expect(
                tester
                    .state<ScrollableState>(find.byType(Scrollable))
                    .position
                    .maxScrollExtent,
                0,
              );
              final screen = Offset.zero & size;
              for (final title in [
                'Play now',
                'Computer',
                'Pass N Play',
                'Play with Friends',
                'Online',
              ]) {
                final rect = tester.getRect(find.text(title));
                expect(
                  screen.contains(rect.topLeft) &&
                      screen.contains(rect.bottomRight),
                  isTrue,
                  reason: '$title at $rect is outside $screen',
                );
              }
            },
          );
        }
      }
    });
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

/// A save store whose first read waits on [gate], standing in for a slow
/// disk: the lobby must not decide what "Play now" does until it returns.
final class _GatedSaveStore implements SaveStore {
  _GatedSaveStore(this.inner, this.gate);

  final MemorySaveStore inner;
  final Future<void> gate;
  var _gated = true;

  @override
  Future<SaveEnvelope?> read(AppContext context) async {
    if (_gated) {
      await gate;
      _gated = false;
    }
    return inner.read(context);
  }

  @override
  Future<void> write(AppContext context, SaveEnvelope envelope) =>
      inner.write(context, envelope);

  @override
  Future<void> delete(AppContext context) => inner.delete(context);
}
