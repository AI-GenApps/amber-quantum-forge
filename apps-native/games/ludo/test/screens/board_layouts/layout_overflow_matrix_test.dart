/// Pumps the REAL `GameBoardScreen` in every board layout across small/normal/
/// large phones, system bars and larger text, with long bot names and a long
/// feed line, and fails on any framework error (RenderFlex overflow, layout
/// assertions). Real fonts are loaded by `test/flutter_test_config.dart`.
library;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_local_save.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:ludo/src/widgets/dice_zone.dart';
import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart';

const _twoPlayers = LudoLocalMatchConfig(
  ruleset: LudoRuleset.quick,
  isComputerMatch: true,
  seats: [
    LudoSeatConfig(color: LudoColor.red, isBot: false),
    LudoSeatConfig(color: LudoColor.yellow, isBot: true, botDifficulty: 'easy'),
  ],
);

const _fourPlayers = LudoLocalMatchConfig(
  ruleset: LudoRuleset.classic,
  isComputerMatch: true,
  seats: [
    LudoSeatConfig(color: LudoColor.red, isBot: false),
    LudoSeatConfig(color: LudoColor.green, isBot: true, botDifficulty: 'easy'),
    LudoSeatConfig(color: LudoColor.yellow, isBot: true, botDifficulty: 'easy'),
    LudoSeatConfig(color: LudoColor.blue, isBot: true, botDifficulty: 'easy'),
  ],
);

const _longNames = [
  'You',
  'Bartholomew the Magnificent',
  'Wolfeschlegelstein Hausen',
  'Maximilian Konstantinopolis',
];

List<LudoSeatIdentity> _identities(int count) => [
  for (var i = 0; i < count; i++)
    LudoSeatIdentity(
      name: _longNames[i],
      avatarId: const ['red-face', 'yellow-face', 'green-face', 'blue-face'][i],
    ),
];

typedef _Screen = ({String name, Size size, double padTop, double padBottom});

const _screens = <_Screen>[
  (name: '320x568', size: Size(320, 568), padTop: 0, padBottom: 0),
  (name: '360x640 bars', size: Size(360, 640), padTop: 24, padBottom: 48),
  (name: '360x640', size: Size(360, 640), padTop: 0, padBottom: 0),
  (name: '430x932', size: Size(430, 932), padTop: 0, padBottom: 0),
];

Future<void> _pump(WidgetTester tester, [int frames = 6]) async {
  for (var i = 0; i < frames; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

void _runCase(LudoBoardLayout layout, bool four, _Screen screen, double scale) {
  final label = '${layout.name} ${four ? 4 : 2}p ${screen.name} text x$scale';
  testWidgets(label, (tester) async {
    final errors = <String>[];
    final previous = FlutterError.onError;
    FlutterError.onError = (details) {
      final text = details.toString(minLevel: DiagnosticLevel.debug);
      final overflow = RegExp(r'overflowed by [0-9.]+ pixels on the \w+')
          .firstMatch(text)
          ?.group(0);
      final where = RegExp(r'([a-z_]+\.dart:[0-9]+)')
          .allMatches(text)
          .map((m) => m.group(0))
          .toSet()
          .join(',');
      errors.add('${overflow ?? details.exceptionAsString()} @ $where');
    };
    addTearDown(() => FlutterError.onError = previous);

    tester.view.physicalSize = screen.size;
    tester.view.devicePixelRatio = 1;
    final padding = FakeViewPadding(
      top: screen.padTop,
      bottom: screen.padBottom,
    );
    tester.view.padding = padding;
    tester.view.viewPadding = padding;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      MaterialApp(
        home: MediaQuery.withClampedTextScaling(
          minScaleFactor: scale,
          maxScaleFactor: scale,
          child: GameBoardScreen(
            config: four ? _fourPlayers : _twoPlayers,
            seatIdentities: _identities(four ? 4 : 2),
            soundSettings: LudoSoundSettings(),
            diceSeed: 7,
            reducedMotion: ReducedMotionSetting(enabled: true),
            boardLayout: LudoBoardLayoutSetting(layout: layout),
            // Long enough that the first bot step's feed line (which names
            // the long-named bot) stays on screen while it is measured.
            botTurnDelay: const Duration(milliseconds: 400),
            localSave: LudoLocalSave(
              saveStore: MemorySaveStore(),
              appContext: runtimeAppContext(identity: ludoLocalMatchIdentity),
            ),
            telemetry: LudoTelemetry(sink: MemoryTelemetrySink()),
          ),
        ),
      ),
    );
    await _pump(tester);

    // Human roll, then let the long-named bots play so the feed line carries
    // their names.
    final zone = find.byType(DiceZone);
    if (zone.evaluate().isNotEmpty && tester.widget<DiceZone>(zone).enabled) {
      tester.widget<DiceZone>(zone).onRoll();
    }
    await _pump(tester, 12);

    FlutterError.onError = previous;
    if (errors.isNotEmpty) fail(errors.toSet().join(' | '));
  });
}

void main() {
  for (final layout in LudoBoardLayout.values) {
    for (final four in const [false, true]) {
      for (final screen in _screens) {
        for (final scale in [
          1.0,
          1.3,
          if (layout == LudoBoardLayout.cornerPods) 2.0,
        ]) {
          _runCase(layout, four, screen, scale);
        }
      }
    }
  }
}
