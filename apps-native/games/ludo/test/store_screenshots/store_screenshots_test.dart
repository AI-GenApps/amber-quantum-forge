/// Capture-only test that renders the real Ludo Vortex screens headlessly
/// and writes phone-sized PNGs for the Google Play listing. It is skipped
/// unless `--dart-define=STORE_SHOTS=true` is passed, so a normal
/// `flutter test` run is unaffected. Regenerate with
/// `.agents/resources/2026-12-14/ludo-play-listing/screenshots/build.sh`
/// (see the README there), or directly:
///
/// ```text
/// cd apps-native/games/ludo
/// flutter test test/store_screenshots/store_screenshots_test.dart \
///   --dart-define=STORE_SHOTS=true
/// ```
///
/// Every screen is the real widget, fed deterministic in-memory state (no
/// network, no devices). Coin tables are off in v1, so no screen here shows
/// coin stakes, and the shop is never opened. Output is 1080x1920 (a
/// 360x640 logical viewport at devicePixelRatio 3).
library;

import 'dart:async';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo_rules/ludo_rules.dart';

import 'package:ludo/src/net/ludo_match_models.dart' show LudoMode;
import 'package:ludo/src/net/ludo_preview_online.dart'
    show createLudoPreviewOnlineClient;
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/home_lobby_screen.dart';
import 'package:ludo/src/screens/matchmaking_search_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/screens/pass_and_play_interstitial.dart';
import 'package:ludo/src/screens/results_screen.dart';
import 'package:ludo/src/state/ludo_profile_settings.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/theme/ludo_theme.dart';

const _enabled = bool.fromEnvironment('STORE_SHOTS');

/// Where the raw (uncaptioned) PNGs land. Relative to the package dir, which
/// is the working directory of `flutter test`.
const _outDir = String.fromEnvironment(
  'STORE_SHOTS_OUT',
  defaultValue: '../../../.agents/resources/2026-12-14/ludo-play-listing/raw',
);

// 360x640 logical at 3x = 1080x1920 (9:16).
const _logical = Size(360, 640);
const _pixelRatio = 3.0;

final _shotKey = GlobalKey();

Widget _frame(Widget app) => RepaintBoundary(key: _shotKey, child: app);

Widget _materialApp(Widget home) => MaterialApp(
  debugShowCheckedModeBanner: false,
  theme: buildLudoTheme(),
  home: home,
);

void _usePhoneView(WidgetTester tester) {
  tester.view.physicalSize = Size(
    _logical.width * _pixelRatio,
    _logical.height * _pixelRatio,
  );
  tester.view.devicePixelRatio = _pixelRatio;
  // A phone's status bar and gesture bar, so SafeArea-padded screens sit
  // where they do on a device (the bars themselves are not drawn).
  tester.view.padding = const FakeViewPadding(
    top: 24 * _pixelRatio,
    bottom: 12 * _pixelRatio,
  );
  tester.view.viewPadding = const FakeViewPadding(
    top: 24 * _pixelRatio,
    bottom: 12 * _pixelRatio,
  );
  addTearDown(tester.view.reset);
}

/// The real app registers Material's icon font; the test binding does not,
/// which would render every `Icon` as a tofu square.
Future<void> _loadMaterialIcons() async {
  final root = Platform.environment['FLUTTER_ROOT'];
  final candidates = [
    if (root != null)
      '$root/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf',
    '${Platform.environment['HOME']}/flutter/bin/cache/artifacts/'
        'material_fonts/MaterialIcons-Regular.otf',
  ];
  final file = candidates
      .map(File.new)
      .firstWhere(
        (f) => f.existsSync(),
        orElse: () => throw StateError(
          'MaterialIcons-Regular.otf not found; set FLUTTER_ROOT',
        ),
      );
  final loader = FontLoader('MaterialIcons')
    ..addFont(Future.value(ByteData.sublistView(file.readAsBytesSync())));
  await loader.load();
}

/// Lets real-async work (asset bundle reads, image codecs) finish, then
/// pumps the resulting frames. `pumpAndSettle` cannot be used: the lobby
/// background and the live `FlameGame` keep scheduling frames.
Future<void> _settle(WidgetTester tester, {int rounds = 6}) async {
  for (var i = 0; i < rounds; i++) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 120)),
    );
    for (var j = 0; j < 4; j++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }
}

Future<void> _capture(WidgetTester tester, String name) async {
  await tester.runAsync(() async {
    final boundary =
        _shotKey.currentContext!.findRenderObject()! as RenderRepaintBoundary;
    final image = await boundary.toImage(pixelRatio: _pixelRatio);
    final data = await image.toByteData(format: ui.ImageByteFormat.png);
    final file = File('$_outDir/$name.png')..createSync(recursive: true);
    file.writeAsBytesSync(data!.buffer.asUint8List());
    // ignore: avoid_print
    print('store-shot: ${file.path} ${image.width}x${image.height}');
    image.dispose();
  });
}

/// The routine `startLudoLocalMatch` resolves a real save through
/// `path_provider`, which a test run never services; fail fast instead.
void _mockMissingPathProvider() {
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMethodCallHandler(
        const MethodChannel('plugins.flutter.io/path_provider'),
        (call) async => throw MissingPluginException(),
      );
}

LudoProfileSettings _profile() =>
    LudoProfileSettings(name: 'Alex', avatarId: 'red-face');

Widget _lobby({
  VoidCallback? onPlayComputer,
  VoidCallback? onPlayPassAndPlay,
}) => HomeLobbyScreen(
  profile: _profile(),
  // The preview online client is the app's in-memory fake: it turns the
  // Play with Friends and Online tiles on without touching a network.
  onlineClient: createLudoPreviewOnlineClient(),
  apiConfigured: false,
  onPlayComputer: onPlayComputer,
  onPlayPassAndPlay: onPlayPassAndPlay,
);

LudoPlayerState _withTokens(LudoPlayerState player, List<int> positions) =>
    player.copyWith(
      tokens: [
        for (var i = 0; i < positions.length; i++)
          LudoToken(id: i, pathPosition: positions[i]),
      ],
    );

/// A lively mid-game 4-player Classic match: tokens out on the shared track
/// for every colour, one already in a home stretch, red to move with a 4
/// rolled (so the legal tokens and the dice are both showing).
LudoMatchState _midGameState() {
  final base = LudoMatchState.initial(
    ruleset: LudoRuleset.classic,
    subjects: const ['local-0', 'bot-1', 'bot-2', 'bot-3'],
  );
  return base.copyWith(
    players: [
      _withTokens(base.players[0], const [-1, 8, 33, 51]),
      _withTokens(base.players[1], const [-1, 14, 27, 3]),
      _withTokens(base.players[2], const [0, 22, 41, -1]),
      _withTokens(base.players[3], const [-1, 36, 9, 18]),
    ],
    currentPlayerIndex: 0,
    phase: LudoMatchPhase.awaitingMove,
    currentRoll: 4,
  );
}

const _fourSeatsVsBots = LudoLocalMatchConfig(
  ruleset: LudoRuleset.classic,
  isComputerMatch: true,
  seats: [
    LudoSeatConfig(color: LudoColor.red, isBot: false),
    LudoSeatConfig(
      color: LudoColor.green,
      isBot: true,
      botDifficulty: 'medium',
    ),
    LudoSeatConfig(
      color: LudoColor.yellow,
      isBot: true,
      botDifficulty: 'medium',
    ),
    LudoSeatConfig(color: LudoColor.blue, isBot: true, botDifficulty: 'medium'),
  ],
);

const _fourSeatsPassAndPlay = LudoLocalMatchConfig(
  ruleset: LudoRuleset.classic,
  isComputerMatch: false,
  seats: [
    LudoSeatConfig(color: LudoColor.red, isBot: false),
    LudoSeatConfig(color: LudoColor.green, isBot: false),
    LudoSeatConfig(color: LudoColor.yellow, isBot: false),
    LudoSeatConfig(color: LudoColor.blue, isBot: false),
  ],
);

const _vsBotsIdentities = [
  LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
  LudoSeatIdentity(name: 'Bot 1', avatarId: 'green-face'),
  LudoSeatIdentity(name: 'Bot 2', avatarId: 'yellow-face'),
  LudoSeatIdentity(name: 'Bot 3', avatarId: 'blue-face'),
];

const _passAndPlayIdentities = [
  LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
  LudoSeatIdentity(name: 'Player 2', avatarId: 'green-face'),
  LudoSeatIdentity(name: 'Player 3', avatarId: 'yellow-face'),
  LudoSeatIdentity(name: 'Player 4', avatarId: 'blue-face'),
];

/// Opens a setup sheet over the real lobby (as the app does) with its
/// debug-only "All Bots Demo" button scrolled out of view: that button is
/// compiled in under `kDebugMode`, which a test run always is, but a
/// release build never shows it. The sheet's height is trimmed to end just
/// below the Start button.
Future<void> _showSetupSheet(
  WidgetTester tester, {
  required bool isComputerMatch,
  int? playerCount,
}) async {
  BuildContext? lobbyContext;
  await tester.pumpWidget(
    _frame(
      _materialApp(
        Builder(
          builder: (context) {
            lobbyContext = context;
            return _lobby(onPlayComputer: () {}, onPlayPassAndPlay: () {});
          },
        ),
      ),
    ),
  );
  await _settle(tester);

  double? maxHeight;
  Future<void> open() async {
    unawaited(
      showModalBottomSheet<LudoLocalMatchConfig>(
        context: lobbyContext!,
        isScrollControlled: true,
        backgroundColor: Colors.transparent,
        builder: (_) => ConstrainedBox(
          constraints: BoxConstraints(maxHeight: maxHeight ?? double.infinity),
          child: ModeSetupSheet(isComputerMatch: isComputerMatch),
        ),
      ),
    );
    await _settle(tester, rounds: 2);
    if (playerCount != null) {
      await tester.tap(find.text('$playerCount'));
      await _settle(tester, rounds: 1);
    }
  }

  // Pass 1 measures; pass 2 re-opens at the trimmed height.
  await open();
  final debugButton = find.byKey(const Key('mode-setup-all-bots-demo-button'));
  if (debugButton.evaluate().isNotEmpty) {
    // The scrollable's content column, uncapped by the viewport.
    final content = tester
        .getSize(
          find
              .descendant(
                of: find.byType(ModeSetupSheet),
                matching: find.byType(Column),
              )
              .first,
        )
        .height;
    final trim = tester.getSize(debugButton).height + 12 - 8;
    // Everything in the sheet that is not the scrollable's content: the
    // panel's padding and border, the outer padding and the safe area.
    maxHeight = _sheetChrome(tester) + content - trim;
    Navigator.of(tester.element(find.byType(ModeSetupSheet))).pop();
    await _settle(tester, rounds: 2);
    await open();
  }
}

double _sheetChrome(WidgetTester tester) {
  final scroll = find.descendant(
    of: find.byType(ModeSetupSheet),
    matching: find.byType(SingleChildScrollView),
  );
  final sheet = tester.getSize(find.byType(ModeSetupSheet)).height;
  final viewport = tester.getSize(scroll).height;
  return sheet - viewport;
}

void main() {
  setUpAll(() async {
    if (!_enabled) return;
    await _loadMaterialIcons();
  });
  setUp(_mockMissingPathProvider);

  testWidgets('01 home lobby', (tester) async {
    _usePhoneView(tester);
    await tester.pumpWidget(_frame(_materialApp(_lobby())));
    await _settle(tester);
    await _capture(tester, '01-home-lobby');
  }, skip: !_enabled);

  testWidgets('02 four-player board mid-game', (tester) async {
    _usePhoneView(tester);
    await tester.pumpWidget(
      _frame(
        _materialApp(
          GameBoardScreen(
            config: _fourSeatsVsBots,
            seatIdentities: _vsBotsIdentities,
            soundSettings: LudoSoundSettings(),
            initialState: _midGameState(),
            diceSeed: 1,
            autoMove: false,
            reducedMotion: ReducedMotionSetting(enabled: true),
            // Keep the bots idle so the frame is the human's turn.
            botTurnDelay: const Duration(hours: 1),
          ),
        ),
      ),
    );
    // The Flame board loads its layers asynchronously and reschedules a
    // frame forever, so give it real time and plenty of frames.
    await _settle(tester, rounds: 10);
    await _capture(tester, '02-board-four-players');
    // Tear the game down so no timers outlive the test.
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(hours: 2));
  }, skip: !_enabled);

  testWidgets('03 vs Computer setup', (tester) async {
    _usePhoneView(tester);
    await _showSetupSheet(tester, isComputerMatch: true);
    await _capture(tester, '03-vs-computer-setup');
  }, skip: !_enabled);

  testWidgets('04 Pass N Play hand-over', (tester) async {
    _usePhoneView(tester);
    await tester.pumpWidget(
      _frame(
        _materialApp(
          PassAndPlayInterstitial(
            playerName: 'Player 2',
            avatarId: 'green-face',
            onContinue: (_) {},
          ),
        ),
      ),
    );
    await _settle(tester, rounds: 3);
    await _capture(tester, '04-pass-and-play-handover');
  }, skip: !_enabled);

  testWidgets('05 play with friends room code', (tester) async {
    _usePhoneView(tester);
    // Never resolves while we capture: a genuinely "waiting" state.
    final controller = createLudoPreviewOnlineClient(
      matchmakingDelay: const Duration(minutes: 10),
      roomFillDelay: const Duration(minutes: 10),
    ).onlineController;
    final wait = controller.startMatchmaking(
      mode: LudoMode.classic,
      seatTarget: 4,
    );
    await tester.pumpWidget(
      _frame(
        _materialApp(
          Scaffold(
            body: MatchmakingSearchScreen(
              wait: wait,
              title: 'Waiting for friends...',
              roomCode: 'K7P2QM',
              inviteLink: 'w3dev-ludo://room/K7P2QM',
              shareInviteLink: (_) async {},
            ),
          ),
        ),
      ),
    );
    for (var i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 220));
    }
    await _settle(tester, rounds: 2);
    await _capture(tester, '05-friends-room-code');
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(minutes: 11));
  }, skip: !_enabled);

  testWidgets('06 results', (tester) async {
    _usePhoneView(tester);
    final finished = LudoMatchState.initial(
      ruleset: LudoRuleset.classic,
      subjects: const ['local-0', 'local-1', 'local-2', 'local-3'],
    ).copyWith(phase: LudoMatchPhase.finished, winnerOrder: const [1, 3, 0]);
    await tester.pumpWidget(
      _frame(
        _materialApp(
          ResultsScreen(
            state: finished,
            config: _fourSeatsPassAndPlay,
            seatIdentities: _passAndPlayIdentities,
            soundSettings: LudoSoundSettings(),
            reducedMotion: ReducedMotionSetting(enabled: true),
            onHome: () {},
            onRematch: () {},
          ),
        ),
      ),
    );
    await _settle(tester, rounds: 4);
    await _capture(tester, '06-results');
  }, skip: !_enabled);
}
