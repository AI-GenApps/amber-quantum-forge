/// What `GameBoardScreen` hands the seat pods: who is "You", whose level is
/// shown and the "+1" pop from the events. The online countdown is covered by
/// `game_board_screen_test.dart`.
library;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_preview_online.dart';
import 'package:ludo/src/screens/board_layouts/board_layout_chrome.dart';
import 'package:ludo/src/screens/board_layouts/corner_pods_pod.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_local_save.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart';

const _vsComputer = LudoLocalMatchConfig(
  ruleset: LudoRuleset.classic,
  isComputerMatch: true,
  seats: [
    LudoSeatConfig(color: LudoColor.red, isBot: false),
    LudoSeatConfig(color: LudoColor.green, isBot: true, botDifficulty: 'easy'),
    LudoSeatConfig(color: LudoColor.yellow, isBot: true, botDifficulty: 'easy'),
    LudoSeatConfig(color: LudoColor.blue, isBot: true, botDifficulty: 'easy'),
  ],
);

const _passAndPlay = LudoLocalMatchConfig(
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
  LudoSeatIdentity(name: 'Aarav', avatarId: 'red-face'),
  LudoSeatIdentity(name: 'Riya', avatarId: 'green-face'),
  LudoSeatIdentity(name: 'Max', avatarId: 'yellow-face'),
  LudoSeatIdentity(name: 'Zed', avatarId: 'blue-face'),
];

/// A wallet that has (or has not) synced, with a level to show.
final class _Wallet extends LudoWalletState {
  _Wallet({required this.synced, required this.shownLevel})
    : super(gateway: _client.gateway, authController: _client.authController);

  static final _client = createLudoPreviewOnlineClient();

  final bool synced;
  final int shownLevel;

  @override
  bool get hasSynced => synced;

  @override
  int get level => shownLevel;
}

Future<void> _pump(
  WidgetTester tester, {
  LudoLocalMatchConfig config = _vsComputer,
  LudoWalletState? wallet,
  LudoMatchState? initialState,
  bool autoMove = false,
}) async {
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      home: GameBoardScreen(
        config: config,
        seatIdentities: _ids,
        soundSettings: LudoSoundSettings(),
        diceSeed: 7,
        reducedMotion: ReducedMotionSetting(enabled: true),
        boardLayout: LudoBoardLayoutSetting(),
        botTurnDelay: Duration.zero,
        autoMove: autoMove,
        walletState: wallet,
        initialState: initialState,
        localSave: LudoLocalSave(
          saveStore: MemorySaveStore(),
          appContext: runtimeAppContext(identity: ludoLocalMatchIdentity),
        ),
        telemetry: LudoTelemetry(sink: MemoryTelemetrySink()),
      ),
    ),
  );
  for (var i = 0; i < 4; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

Map<LudoColor, LudoSeatPodData> _pods(WidgetTester tester) => {
  for (final pod in tester.widgetList<SeatPod>(find.byType(SeatPod)))
    pod.data.color: pod.data,
};

void main() {
  testWidgets('vs the computer: only the human is "You", and a synced wallet '
      'gives only them a level', (tester) async {
    await _pump(tester, wallet: _Wallet(synced: true, shownLevel: 9));

    final pods = _pods(tester);
    expect(pods[LudoColor.red]!.isYou, isTrue);
    expect(pods[LudoColor.red]!.level, 9);
    for (final bot in [LudoColor.green, LudoColor.yellow, LudoColor.blue]) {
      expect(pods[bot]!.isYou, isFalse, reason: bot.name);
      expect(pods[bot]!.level, isNull, reason: 'opponent levels are unknown');
    }
    expect(find.byKey(const Key('pod-level-badge')), findsOneWidget);
  });

  testWidgets('no level badge before the wallet has synced, or without a '
      'wallet', (tester) async {
    await _pump(tester, wallet: _Wallet(synced: false, shownLevel: 4));
    expect(_pods(tester)[LudoColor.red]!.level, isNull);
    expect(find.byKey(const Key('pod-level-badge')), findsNothing);

    await _pump(tester);
    expect(_pods(tester)[LudoColor.red]!.level, isNull);
    expect(find.byKey(const Key('pod-level-badge')), findsNothing);
  });

  testWidgets('Pass N Play has several local seats: nobody is "You" and no '
      'level shows', (tester) async {
    await _pump(
      tester,
      config: _passAndPlay,
      wallet: _Wallet(synced: true, shownLevel: 9),
    );
    final pods = _pods(tester);
    expect(pods.values.every((pod) => pod.isLocal), isTrue);
    expect(pods.values.any((pod) => pod.isYou), isFalse);
    expect(pods.values.any((pod) => pod.level != null), isFalse);
    expect(find.byKey(const Key('pod-you-chip')), findsNothing);
    expect(find.byKey(const Key('pod-level-badge')), findsNothing);
  });

  testWidgets('bringing a token home earns that pod a "+1" pop', (
    tester,
  ) async {
    final base = LudoMatchState.initial(
      ruleset: LudoRuleset.classic,
      subjects: const ['local-0', 'bot-1', 'bot-2', 'bot-3'],
    );
    // Red's lead token is one step from home; a roll of 1 finishes it.
    final state = base.copyWith(
      players: [
        base.players[0].copyWith(
          tokens: [
            const LudoToken(id: 0, pathPosition: 56),
            for (var i = 1; i < 4; i++) LudoToken(id: i, pathPosition: -1),
          ],
        ),
        ...base.players.sublist(1),
      ],
      currentPlayerIndex: 0,
      phase: LudoMatchPhase.awaitingMove,
      currentRoll: 1,
    );
    await _pump(tester, initialState: state, autoMove: true);
    for (var i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    final red = _pods(tester)[LudoColor.red]!;
    expect(red.tokensHome, 1);
    expect(red.popSerial, 1);
    expect(red.popKind, LudoPodPopKind.home);
    for (final other in [LudoColor.green, LudoColor.yellow, LudoColor.blue]) {
      expect(_pods(tester)[other]!.popSerial, 0, reason: other.name);
    }
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump();
  });
}
