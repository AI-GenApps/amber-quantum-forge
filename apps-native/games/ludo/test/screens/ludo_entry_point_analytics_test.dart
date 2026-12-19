// Task 30 on the redesigned entry points (Play now, the lobby's Store button,
// the results "Play again"): each emits its first-session step through the
// production runtime exactly once. The runtime is started once for the file
// (a singleton the screens read), over an in-memory install state, so each
// once-per-install step can be asserted in turn.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/widgets/dice_zone.dart';
import 'package:ludo/src/screens/home_lobby_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/screens/results_screen.dart';
import 'package:ludo/src/state/ludo_last_setup_store.dart';
import 'package:ludo/src/state/ludo_local_save.dart';
import 'package:ludo/src/state/ludo_profile_settings.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/telemetry/ludo_analytics_runtime.dart';
import 'package:ludo/src/telemetry/ludo_meta_events.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart';

import '../telemetry/ludo_analytics_test_support.dart';

Widget _wrap(Widget child) =>
    MaterialApp(theme: ThemeData(useMaterial3: true), home: child);

LudoProfileSettings _profile() =>
    LudoProfileSettings(name: 'Rae', avatarId: 'red-face');

Future<void> _pumpRoute(WidgetTester tester) async {
  for (var i = 0; i < 12; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

void main() {
  final target = RecordingAnalytics();

  List<Object?> steps() => [
    for (final e in target.events)
      if (e.$1 == 'ludo_first_session_step') e.$2['step'],
  ];

  List<String> names() => [for (final e in target.events) e.$1];

  setUpAll(() async {
    final runtime = LudoAnalyticsRuntime.instance;
    runtime.installTelemetrySink();
    await runtime.start(
      firebaseAvailable: true,
      isAndroid: true,
      maySend: true,
      state: memoryAnalyticsState(),
      analytics: target,
      meta: const NullMetaEvents(),
    );
    for (var i = 0; i < 4; i++) {
      await Future<void>.delayed(Duration.zero);
    }
  });

  tearDownAll(() => LudoTelemetry.defaultSinkFactory = MemoryTelemetrySink.new);

  Future<void> pumpLobby(WidgetTester tester) async {
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          profile: _profile(),
          lastSetupStore: LudoLastSetupStore(
            saveStore: MemorySaveStore(),
            appContext: runtimeAppContext(identity: ludoLastSetupIdentity),
          ),
          localSave: LudoLocalSave(
            saveStore: MemorySaveStore(),
            appContext: runtimeAppContext(identity: ludoLocalMatchIdentity),
          ),
          diceSeed: 1,
          apiConfigured: false,
          loadOnlineClient: () async => null,
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('the lobby reaching the screen logs home_reached once, even '
      'across a rebuild', (tester) async {
    await pumpLobby(tester);
    await pumpLobby(tester);

    expect(steps().where((s) => s == 'home_reached'), hasLength(1));
  });

  testWidgets('Play now logs ludo_match_started and mode_chosen exactly once', (
    tester,
  ) async {
    await pumpLobby(tester);
    final before = names().where((n) => n == 'ludo_match_started').length;

    await tester.tap(find.byKey(const Key('lobby-play-now-button')));
    await tester.tap(
      find.byKey(const Key('lobby-play-now-button')),
      warnIfMissed: false,
    );
    await _pumpRoute(tester);

    expect(find.byType(GameBoardScreen), findsOneWidget);
    expect(names().where((n) => n == 'ludo_match_started').length - before, 1);
    expect(
      target.logged,
      anyElement(
        equals(
          ev('ludo_match_started', {
            'mode': 'vs_computer',
            'ruleset': 'classic',
            'seat_count': 4,
          }),
        ),
      ),
    );
    expect(steps().where((s) => s == 'mode_chosen'), hasLength(1));

    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('the human\'s first roll on the board logs first_roll once', (
    tester,
  ) async {
    await tester.pumpWidget(
      _wrap(
        GameBoardScreen(
          config: LudoLocalMatchConfig(
            ruleset: LudoRuleset.quick,
            isComputerMatch: true,
            seats: const [
              LudoSeatConfig(color: LudoColor.red, isBot: false),
              LudoSeatConfig(
                color: LudoColor.yellow,
                isBot: true,
                botDifficulty: 'easy',
              ),
            ],
          ),
          seatIdentities: const [
            LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
            LudoSeatIdentity(name: 'Bot', avatarId: 'yellow-face'),
          ],
          soundSettings: LudoSoundSettings(),
          diceSeed: 1,
          reducedMotion: ReducedMotionSetting(enabled: true),
        ),
      ),
    );
    await _pumpRoute(tester);
    expect(steps().where((s) => s == 'first_roll'), isEmpty);

    await tester.tap(find.byType(DiceZone));
    await _pumpRoute(tester);

    expect(steps().where((s) => s == 'first_roll'), hasLength(1));
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump();
  });

  testWidgets('the lobby Store button logs store_opened once per open', (
    tester,
  ) async {
    await pumpLobby(tester);

    await tester.tap(find.byKey(const Key('lobby-store-button')));
    await tester.pumpAndSettle();
    expect(find.text('Store unavailable'), findsOneWidget);
    expect(steps().where((s) => s == 'store_opened'), hasLength(1));

    // A second visit is not a second funnel step.
    tester.state<NavigatorState>(find.byType(Navigator).first).pop();
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('lobby-store-button')));
    await tester.pumpAndSettle();
    expect(steps().where((s) => s == 'store_opened'), hasLength(1));
  });

  testWidgets('results Play again logs rematch_tapped and still rematches', (
    tester,
  ) async {
    var rematches = 0;
    await tester.pumpWidget(
      _wrap(
        ResultsScreen(
          state: LudoMatchState.initial(
            ruleset: LudoRuleset.quick,
            subjects: const ['local-0', 'bot-1'],
          ).copyWith(phase: LudoMatchPhase.finished, winnerOrder: const [0]),
          config: LudoLocalMatchConfig(
            ruleset: LudoRuleset.quick,
            isComputerMatch: true,
            seats: const [
              LudoSeatConfig(color: LudoColor.red, isBot: false),
              LudoSeatConfig(
                color: LudoColor.yellow,
                isBot: true,
                botDifficulty: 'easy',
              ),
            ],
          ),
          seatIdentities: const [
            LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
            LudoSeatIdentity(name: 'Bot', avatarId: 'yellow-face'),
          ],
          soundSettings: LudoSoundSettings(),
          reducedMotion: ReducedMotionSetting(enabled: true),
          localSeat: 0,
          onRematch: () => rematches++,
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('results-rematch-button')));
    await tester.pump();
    await tester.pump();

    expect(rematches, 1);
    expect(steps().where((s) => s == 'rematch_tapped'), hasLength(1));
  });
}
