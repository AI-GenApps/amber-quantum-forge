import 'package:flame/game.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_skin.dart';
import 'package:ludo/src/game/ludo_game.dart';
import 'package:ludo/src/screens/board_layouts/board_layout_registry.dart';
import 'package:ludo/src/screens/board_layouts/corner_pods_pod.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/widgets/dice_zone.dart';
import 'package:ludo_rules/ludo_rules.dart';

const _fourPlayers = LudoLocalMatchConfig(
  ruleset: LudoRuleset.classic,
  isComputerMatch: false,
  seats: [
    LudoSeatConfig(color: LudoColor.red, isBot: false),
    LudoSeatConfig(color: LudoColor.green, isBot: false),
    LudoSeatConfig(color: LudoColor.yellow, isBot: false),
    LudoSeatConfig(color: LudoColor.blue, isBot: false),
  ],
);

const _ids = [
  LudoSeatIdentity(name: 'Ravi', avatarId: 'red-face'),
  LudoSeatIdentity(name: 'Maya', avatarId: 'green-spark'),
  LudoSeatIdentity(name: 'Theo', avatarId: 'yellow-face'),
  LudoSeatIdentity(name: 'Ana', avatarId: 'blue-spark'),
];

/// A fresh state whose seats carry [colors] (the engine assigns colours by
/// seat order, but online seats can be any colour).
LudoMatchState _stateWith(LudoRuleset ruleset, List<LudoColor> colors) {
  final base = LudoMatchState.initial(
    ruleset: ruleset,
    subjects: [for (var i = 0; i < colors.length; i++) 'local-$i'],
  );
  return base.copyWith(
    players: [
      for (var i = 0; i < colors.length; i++)
        LudoPlayerState(
          seat: i,
          subject: base.players[i].subject,
          color: colors[i],
          tokens: base.players[i].tokens,
        ),
    ],
  );
}

Future<void> _pumpGame(WidgetTester tester) async {
  for (var i = 0; i < 6; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

LudoGame _game(WidgetTester tester) => tester
    .widget<GameWidget<LudoGame>>(find.byType(GameWidget<LudoGame>))
    .game!;

Future<void> _pumpScreen(
  WidgetTester tester, {
  required LudoLocalMatchConfig config,
  required List<LudoSeatIdentity> ids,
  LudoMatchState? initialState,
  LudoBoardLayoutSetting? layout,
}) async {
  await tester.pumpWidget(
    MaterialApp(
      theme: ThemeData(useMaterial3: true),
      home: GameBoardScreen(
        config: config,
        seatIdentities: ids,
        soundSettings: LudoSoundSettings(),
        diceSeed: 1,
        reducedMotion: ReducedMotionSetting(enabled: true),
        initialState: initialState,
        boardLayout: layout,
      ),
    ),
  );
  await _pumpGame(tester);
}

Finder _pod(String corner) => find.byKey(ValueKey('seat-pod-$corner'));

void main() {
  const corners = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'];

  testWidgets('4 players: four seat pods, none empty, one per corner', (
    tester,
  ) async {
    await _pumpScreen(tester, config: _fourPlayers, ids: _ids);

    expect(find.byType(SeatPod), findsNWidgets(4));
    expect(find.text('Empty seat'), findsNothing);
    for (final corner in corners) {
      expect(_pod(corner), findsOneWidget);
    }
    // Pass-and-play never rotates the board and dims nothing.
    expect(_game(tester).view.quarterTurns, 0);
    expect(_game(tester).dimmedColors, isEmpty);
    // Red (seat 0) sits at its own, unrotated, top-left corner.
    expect(
      find.descendant(of: _pod('topLeft'), matching: find.text('Ravi')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: _pod('bottomLeft'), matching: find.text('Ana')),
      findsOneWidget,
    );
  });

  testWidgets('2 players: both players plus two "Empty seat" pods in the same '
      'corners, empty yards dimmed', (tester) async {
    const config = LudoLocalMatchConfig(
      ruleset: LudoRuleset.quick,
      isComputerMatch: false,
      seats: [
        LudoSeatConfig(color: LudoColor.red, isBot: false),
        LudoSeatConfig(color: LudoColor.yellow, isBot: false),
      ],
    );
    await _pumpScreen(
      tester,
      config: config,
      ids: [_ids[0], _ids[2]],
      initialState: _stateWith(LudoRuleset.quick, [
        LudoColor.red,
        LudoColor.yellow,
      ]),
    );

    expect(find.byType(SeatPod), findsNWidgets(4));
    expect(find.text('Empty seat'), findsNWidgets(2));
    // The same corners as the 4-player layout.
    expect(
      find.descendant(of: _pod('topLeft'), matching: find.text('Ravi')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: _pod('bottomRight'), matching: find.text('Theo')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: _pod('topRight'), matching: find.text('Empty seat')),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: _pod('bottomLeft'),
        matching: find.text('Empty seat'),
      ),
      findsOneWidget,
    );
    expect(_game(tester).dimmedColors, {LudoColor.green, LudoColor.blue});
  });

  testWidgets('only the active pod shows the countdown ring', (tester) async {
    await _pumpScreen(tester, config: _fourPlayers, ids: _ids);

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    expect(
      find.descendant(
        of: _pod('topLeft'),
        matching: find.byType(CircularProgressIndicator),
      ),
      findsOneWidget,
    );
    expect(find.text('Your turn'), findsOneWidget);
  });

  testWidgets('the dock roll button rolls and feeds the pod and the feed', (
    tester,
  ) async {
    await _pumpScreen(tester, config: _fourPlayers, ids: _ids);

    expect(tester.widget<DiceZone>(find.byType(DiceZone)).enabled, isTrue);
    expect(find.byKey(const Key('pod-last-roll')), findsNothing);
    await tester.tap(find.byType(DiceZone));
    await _pumpGame(tester);

    // Classic needs a six to leave the yard; seed 1 rolls a 4, so the turn
    // passes and Ravi's pod now shows its last roll.
    expect(
      find.descendant(
        of: _pod('topLeft'),
        matching: find.byKey(const Key('pod-last-roll')),
      ),
      findsOneWidget,
    );
    expect(find.byKey(const Key('board-feed')), findsOneWidget);
  });

  testWidgets('switching the setting at runtime re-skins the live game', (
    tester,
  ) async {
    final layout = LudoBoardLayoutSetting();
    await _pumpScreen(tester, config: _fourPlayers, ids: _ids, layout: layout);
    final game = _game(tester);
    expect(game.skin, LudoBoardSkin.cornerPods);

    layout.value = LudoBoardLayout.orbitArena;
    await _pumpGame(tester);

    expect(game.skin, LudoBoardSkin.orbitArena);
    expect(skinFor(LudoBoardLayout.orbitArena), LudoBoardSkin.orbitArena);
    // Same live game, still one board, still four pods.
    expect(identical(_game(tester), game), isTrue);
    expect(find.byType(GameWidget<LudoGame>), findsOneWidget);
    for (final corner in LudoScreenCorner.values) {
      expect(find.byKey(ValueKey('seat-pod-${corner.name}')), findsOneWidget);
    }
    expect(tester.takeException(), isNull);

    layout.value = LudoBoardLayout.astralDiamond;
    await _pumpGame(tester);
    expect(game.skin, LudoBoardSkin.astralDiamond);
    expect(game.view.diamond, isTrue);
    expect(game.view.quarterTurns, 0);
  });

  testWidgets('vs computer with the human on green: green at bottom-left and '
      'the game view turned to match', (tester) async {
    const config = LudoLocalMatchConfig(
      ruleset: LudoRuleset.classic,
      isComputerMatch: true,
      seats: [
        LudoSeatConfig(color: LudoColor.green, isBot: false),
        LudoSeatConfig(
          color: LudoColor.red,
          isBot: true,
          botDifficulty: 'easy',
        ),
        LudoSeatConfig(
          color: LudoColor.yellow,
          isBot: true,
          botDifficulty: 'easy',
        ),
        LudoSeatConfig(
          color: LudoColor.blue,
          isBot: true,
          botDifficulty: 'easy',
        ),
      ],
    );
    await _pumpScreen(
      tester,
      config: config,
      ids: const [
        LudoSeatIdentity(name: 'You', avatarId: 'green-face'),
        LudoSeatIdentity(name: 'Bot 1', avatarId: 'red-spark'),
        LudoSeatIdentity(name: 'Bot 2', avatarId: 'yellow-spark'),
        LudoSeatIdentity(name: 'Bot 3', avatarId: 'blue-face'),
      ],
      initialState: _stateWith(LudoRuleset.classic, [
        LudoColor.green,
        LudoColor.red,
        LudoColor.yellow,
        LudoColor.blue,
      ]),
    );

    expect(_game(tester).view.quarterTurns, 2);
    expect(
      find.descendant(of: _pod('bottomLeft'), matching: find.text('You')),
      findsOneWidget,
    );
    // Red, 2 turns on, is at bottom-right.
    expect(
      find.descendant(of: _pod('bottomRight'), matching: find.text('Bot 1')),
      findsOneWidget,
    );
  });
}
