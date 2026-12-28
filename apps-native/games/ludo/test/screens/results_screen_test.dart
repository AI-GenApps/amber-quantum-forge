import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo_rules/ludo_rules.dart';

import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/screens/results_screen.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';

LudoLocalMatchConfig _twoPlayerConfig({bool computer = true}) =>
    LudoLocalMatchConfig(
      ruleset: LudoRuleset.quick,
      isComputerMatch: computer,
      seats: [
        const LudoSeatConfig(color: LudoColor.red, isBot: false),
        LudoSeatConfig(
          color: LudoColor.yellow,
          isBot: computer,
          botDifficulty: computer ? 'easy' : null,
        ),
      ],
    );

LudoLocalMatchConfig _fourPlayerConfig({bool computer = true}) =>
    LudoLocalMatchConfig(
      ruleset: LudoRuleset.classic,
      isComputerMatch: computer,
      seats: [
        const LudoSeatConfig(color: LudoColor.red, isBot: false),
        LudoSeatConfig(
          color: LudoColor.green,
          isBot: computer,
          botDifficulty: computer ? 'easy' : null,
        ),
        LudoSeatConfig(
          color: LudoColor.yellow,
          isBot: computer,
          botDifficulty: computer ? 'easy' : null,
        ),
        LudoSeatConfig(
          color: LudoColor.blue,
          isBot: computer,
          botDifficulty: computer ? 'easy' : null,
        ),
      ],
    );

const _identities = [
  LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
  LudoSeatIdentity(name: 'Bot', avatarId: 'yellow-face'),
];

const _fourIdentities = [
  LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
  LudoSeatIdentity(name: 'Bot 1', avatarId: 'green-face'),
  LudoSeatIdentity(name: 'Bot 2', avatarId: 'yellow-face'),
  LudoSeatIdentity(name: 'Bot 3', avatarId: 'blue-face'),
];

/// A terminal state where seat 1 finished first (seat 0 is last), built
/// directly via `copyWith` rather than playing a full match out.
LudoMatchState _finishedState() {
  final initial = LudoMatchState.initial(
    ruleset: LudoRuleset.quick,
    subjects: const ['local-0', 'bot-1'],
  );
  return initial.copyWith(
    phase: LudoMatchPhase.finished,
    winnerOrder: const [1],
  );
}

/// A four-seat terminal state with the given finish [order] (all four seats).
LudoMatchState _fourSeatFinished(List<int> order) => LudoMatchState.initial(
  ruleset: LudoRuleset.classic,
  subjects: const ['local-0', 'bot-1', 'bot-2', 'bot-3'],
).copyWith(phase: LudoMatchPhase.finished, winnerOrder: order);

Widget _wrap(Widget child) =>
    MaterialApp(theme: ThemeData(useMaterial3: true), home: child);

ResultsScreen _screen({
  LudoMatchState? state,
  LudoLocalMatchConfig? config,
  List<LudoSeatIdentity> identities = _identities,
  int? localSeat,
  bool isOnline = false,
  Duration? matchDuration,
  int? xpDelta,
  Future<LudoXpClaimResult?>? xpClaim,
  LudoWalletProgress? xpBefore,
  LudoWalletState? walletState,
  bool reduced = true,
  VoidCallback? onHome,
  VoidCallback? onRematch,
  int? rematchDiceSeed,
}) => ResultsScreen(
  state: state ?? _finishedState(),
  config: config ?? _twoPlayerConfig(),
  seatIdentities: identities,
  soundSettings: LudoSoundSettings(),
  reducedMotion: ReducedMotionSetting(enabled: reduced),
  localSeat: localSeat,
  isOnline: isOnline,
  matchDuration: matchDuration,
  xpDelta: xpDelta,
  xpClaim: xpClaim,
  xpBefore: xpBefore,
  walletState: walletState,
  onHome: onHome,
  onRematch: onRematch,
  rematchDiceSeed: rematchDiceSeed,
);

final class _NeverTransport implements LudoHttpTransport {
  @override
  Future<LudoHttpResponse> send({
    required String method,
    required Uri uri,
    required Map<String, String> headers,
    required Object? body,
    required Duration timeout,
    required int maxRequestBytes,
    required int maxResponseBytes,
  }) => throw UnimplementedError('results tests never reach the network');
}

final class _UnusedFirebaseAuth implements LudoFirebaseAuthGateway {
  @override
  LudoFirebaseUser? get currentUser => null;

  @override
  Future<LudoFirebaseUser> signInAnonymously() => throw UnimplementedError();

  @override
  Future<LudoFirebaseUser> signInWithCredential(
    LudoAuthCredential credential,
  ) => signInAnonymously();

  @override
  Future<void> signOut() async {}
}

final class _UnusedGoogleSignIn implements LudoGoogleSignInGateway {
  @override
  Future<LudoGoogleSignInResult?> signIn() => throw UnimplementedError();

  @override
  Future<void> signOut() async {}
}

/// A wallet that never touches the network: its values are set directly,
/// the way `applyXpClaimResult` / `applyWalletSnapshot` do after a claim.
LudoWalletState _wallet({int coins = 0, int diamonds = 0}) {
  final gateway = LudoGateway(
    config: LudoNetworkConfig(
      apiBaseUri: Uri.parse('https://api.example.test/'),
      environment: 'debug',
    ),
    transport: _NeverTransport(),
  );
  final wallet = LudoWalletState(
    gateway: gateway,
    authController: LudoAuthController(
      gateway: gateway,
      firebaseAuth: _UnusedFirebaseAuth(),
      googleSignIn: _UnusedGoogleSignIn(),
    ),
  );
  wallet.applyWalletSnapshot(coins: coins, diamonds: diamonds);
  return wallet;
}

/// The server's XP span per level (from `xpRequiredForLevel`).
const _levelSpan = {1: 100, 2: 300, 4: 920};

/// A wallet before the claim. `xp` is LIFETIME XP, as the server sends it.
LudoWalletProgress _before({
  bool known = true,
  int level = 1,
  int xp = 20,
  int? xpRequired,
  int coins = 100,
  int diamonds = 5,
}) => LudoWalletProgress(
  known: known,
  level: level,
  xp: xp,
  xpRequired: xpRequired ?? _levelSpan[level]!,
  coins: coins,
  diamonds: diamonds,
);

String? _text(WidgetTester tester, String key) =>
    tester.widget<Text>(find.byKey(Key(key))).data;

void main() {
  group('finish order and podium', () {
    testWidgets('renders both seats on a podium, winner on the right', (
      tester,
    ) async {
      await tester.pumpWidget(_wrap(_screen()));
      await tester.pumpAndSettle();

      expect(find.text('1st'), findsOneWidget);
      expect(find.text('2nd'), findsOneWidget);
      expect(find.text('3rd'), findsNothing);
      // Seat 1 won: it stands to the right of (and higher than) seat 0.
      final winner = tester.getRect(
        find.byKey(const ValueKey('results-rank-1')),
      );
      final second = tester.getRect(
        find.byKey(const ValueKey('results-rank-0')),
      );
      expect(winner.center.dx, greaterThan(second.center.dx));
      expect(find.byKey(const Key('results-rank-list')), findsOneWidget);
    });

    testWidgets('four seats: podium of three, 4th place as a pill row', (
      tester,
    ) async {
      await tester.pumpWidget(
        _wrap(
          _screen(
            state: _fourSeatFinished(const [2, 1, 3, 0]),
            config: _fourPlayerConfig(),
            identities: _fourIdentities,
            localSeat: 0,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('1st'), findsOneWidget);
      expect(find.text('2nd'), findsOneWidget);
      expect(find.text('3rd'), findsOneWidget);
      expect(find.text('4th'), findsOneWidget);
      // Winner (seat 2) is in the middle: left of seat 3, right of seat 1.
      final x = {
        for (final seat in [0, 1, 2, 3])
          seat: tester.getCenter(find.byKey(ValueKey('results-rank-$seat'))).dx,
      };
      expect(x[1]!, lessThan(x[2]!));
      expect(x[2]!, lessThan(x[3]!));
      // 4th place (seat 0) sits below the podium.
      expect(
        tester.getTopLeft(find.byKey(const ValueKey('results-rank-0'))).dy,
        greaterThan(
          tester.getBottomLeft(find.byKey(const ValueKey('results-rank-2'))).dy,
        ),
      );
    });

    testWidgets('keeps ordinal semantics on every rank', (tester) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _wrap(
          _screen(
            state: _fourSeatFinished(const [2, 1, 3, 0]),
            config: _fourPlayerConfig(),
            identities: _fourIdentities,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.bySemanticsLabel('1st place: Bot 2'), findsOneWidget);
      expect(find.bySemanticsLabel('2nd place: Bot 1'), findsOneWidget);
      expect(find.bySemanticsLabel('3rd place: Bot 3'), findsOneWidget);
      expect(find.bySemanticsLabel('4th place: You'), findsOneWidget);
      handle.dispose();
    });

    testWidgets('names the Quick win reason', (tester) async {
      await tester.pumpWidget(_wrap(_screen()));
      await tester.pumpAndSettle();
      expect(find.text('Home token + capture'), findsOneWidget);

      await tester.pumpWidget(
        _wrap(
          _screen(
            state: _fourSeatFinished(const [0, 1, 2]),
            config: _fourPlayerConfig(),
            identities: _fourIdentities,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('results-quick-win-reason')), findsNothing);
    });
  });

  group('personal header', () {
    Future<void> pumpHeader(
      WidgetTester tester, {
      required List<int> order,
      int? localSeat,
      List<LudoSeatIdentity> identities = _fourIdentities,
    }) async {
      await tester.pumpWidget(
        _wrap(
          _screen(
            state: _fourSeatFinished(order),
            config: _fourPlayerConfig(),
            identities: identities,
            localSeat: localSeat,
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    testWidgets('winner sees "You win!"', (tester) async {
      await pumpHeader(tester, order: const [0, 1, 2], localSeat: 0);
      expect(_text(tester, 'results-headline'), 'You win!');
      expect(find.byKey(const Key('results-subtitle')), findsNothing);
    });

    testWidgets('second and third name their place', (tester) async {
      await pumpHeader(tester, order: const [1, 0, 2], localSeat: 0);
      expect(_text(tester, 'results-headline'), 'You finished 2nd');
      expect(_text(tester, 'results-subtitle'), 'Bot 1 won this match');

      await pumpHeader(tester, order: const [1, 2, 0], localSeat: 0);
      expect(_text(tester, 'results-headline'), 'You finished 3rd');
    });

    testWidgets('last place is kind', (tester) async {
      await pumpHeader(tester, order: const [1, 2, 3], localSeat: 0);
      expect(_text(tester, 'results-headline'), 'Good game!');
    });

    testWidgets('a two-player loss is last place too', (tester) async {
      await tester.pumpWidget(_wrap(_screen(localSeat: 0)));
      await tester.pumpAndSettle();
      expect(_text(tester, 'results-headline'), 'Good game!');
    });

    testWidgets('an online local seat other than 0 is honoured', (
      tester,
    ) async {
      await pumpHeader(tester, order: const [2, 0, 1], localSeat: 2);
      expect(_text(tester, 'results-headline'), 'You win!');
      expect(
        find.byKey(const ValueKey('results-you-marker-2')),
        findsOneWidget,
      );
    });

    testWidgets('Pass N Play names the winner and marks nobody as You', (
      tester,
    ) async {
      await pumpHeader(
        tester,
        order: const [1, 0, 2],
        identities: const [
          LudoSeatIdentity(name: 'Player 1', avatarId: 'red-face'),
          LudoSeatIdentity(name: 'Player 2', avatarId: 'green-face'),
          LudoSeatIdentity(name: 'Player 3', avatarId: 'yellow-face'),
          LudoSeatIdentity(name: 'Player 4', avatarId: 'blue-face'),
        ],
      );
      expect(_text(tester, 'results-headline'), 'Player 2 wins!');
      expect(find.byKey(const Key('results-subtitle')), findsNothing);
      for (var seat = 0; seat < 4; seat++) {
        expect(find.byKey(ValueKey('results-you-marker-$seat')), findsNothing);
      }
      expect(find.text('YOU'), findsNothing);
    });

    testWidgets('the local avatar is marked You when its name is not', (
      tester,
    ) async {
      await pumpHeader(
        tester,
        order: const [1, 0, 2],
        localSeat: 0,
        identities: const [
          LudoSeatIdentity(name: 'Asha', avatarId: 'red-face'),
          LudoSeatIdentity(name: 'Bot 1', avatarId: 'green-face'),
          LudoSeatIdentity(name: 'Bot 2', avatarId: 'yellow-face'),
          LudoSeatIdentity(name: 'Bot 3', avatarId: 'blue-face'),
        ],
      );
      expect(find.text('YOU'), findsOneWidget);
      expect(
        find.byKey(const ValueKey('results-you-marker-0')),
        findsOneWidget,
      );
    });
  });

  group('actions', () {
    testWidgets('Play again pushes a fresh GameBoardScreen with the same '
        'config', (tester) async {
      final config = _twoPlayerConfig();
      await tester.pumpWidget(
        _wrap(_screen(config: config, rematchDiceSeed: 1)),
      );
      await tester.pumpAndSettle();

      expect(find.text('Play again'), findsOneWidget);
      expect(find.byType(GameBoardScreen), findsNothing);
      await tester.tap(find.byKey(const Key('results-rematch-button')));
      for (var i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }

      expect(find.byType(ResultsScreen), findsNothing);
      expect(find.byType(GameBoardScreen), findsOneWidget);
      final board = tester.widget<GameBoardScreen>(
        find.byType(GameBoardScreen),
      );
      expect(board.config, same(config));
      expect(board.config.seats.length, 2);
    });

    testWidgets('Home pops back to the route below', (tester) async {
      var homeCalled = false;
      await tester.pumpWidget(
        _wrap(
          Builder(
            builder: (context) => ElevatedButton(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => _screen(onHome: () => homeCalled = true),
                ),
              ),
              child: const Text('open'),
            ),
          ),
        ),
      );

      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
      expect(find.byType(ResultsScreen), findsOneWidget);

      await tester.tap(find.byKey(const Key('results-home-button')));
      await tester.pumpAndSettle();

      expect(homeCalled, isTrue);
    });

    testWidgets(
      'an online match offers Home as the only action, no local rematch',
      (tester) async {
        var homeCalled = false;
        await tester.pumpWidget(
          _wrap(
            _screen(
              localSeat: 0,
              isOnline: true,
              onHome: () => homeCalled = true,
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('results-rematch-button')), findsNothing);
        expect(find.text('Play again'), findsNothing);
        expect(find.byKey(const Key('results-home-button')), findsOneWidget);
        await tester.tap(find.byKey(const Key('results-home-button')));
        expect(homeCalled, isTrue);
      },
    );

    testWidgets(
      'every interactive control has a Semantics label and 48dp+ tap target',
      (tester) async {
        final handle = tester.ensureSemantics();
        await tester.pumpWidget(_wrap(_screen()));
        await tester.pumpAndSettle();

        for (final label in ['Home', 'Play again']) {
          final finder = find.bySemanticsLabel(label);
          expect(finder, findsOneWidget, reason: label);
          final semantics = tester.getSemantics(finder);
          expect(semantics.flagsCollection.isButton, isTrue);
          final size = tester.getSize(finder);
          expect(size.width, greaterThanOrEqualTo(48.0));
          expect(size.height, greaterThanOrEqualTo(48.0));
        }

        handle.dispose();
      },
    );

    testWidgets('the online Home button is labelled and 48dp+ too', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(_wrap(_screen(isOnline: true)));
      await tester.pumpAndSettle();

      final finder = find.bySemanticsLabel('Home');
      expect(finder, findsOneWidget);
      expect(tester.getSemantics(finder).flagsCollection.isButton, isTrue);
      expect(tester.getSize(finder).height, greaterThanOrEqualTo(48.0));
      handle.dispose();
    });
  });

  group('stats row', () {
    testWidgets('shows mode, match time and your tokens home', (tester) async {
      await tester.pumpWidget(
        _wrap(
          _screen(
            localSeat: 0,
            matchDuration: const Duration(minutes: 6, seconds: 5),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('results-stats-row')), findsOneWidget);
      expect(find.text('Quick'), findsOneWidget);
      expect(find.text('6:05'), findsOneWidget);
      expect(find.text('Match time'), findsOneWidget);
      expect(find.text('Your tokens home'), findsOneWidget);
      expect(find.text('0/4'), findsOneWidget);
    });

    testWidgets('leaves the time out when it is not known', (tester) async {
      await tester.pumpWidget(_wrap(_screen(localSeat: 0)));
      await tester.pumpAndSettle();
      expect(find.text('Match time'), findsNothing);
    });

    testWidgets('Pass N Play reports the winner\'s tokens', (tester) async {
      await tester.pumpWidget(_wrap(_screen()));
      await tester.pumpAndSettle();
      expect(find.text('Winner home'), findsOneWidget);
      expect(find.text('Your tokens home'), findsNothing);
    });
  });

  group('entrance animation', () {
    testWidgets('plays once and settles when motion is on', (tester) async {
      await tester.pumpWidget(_wrap(_screen(reduced: false)));
      // Mid-entrance the screen is already built and nothing has thrown.
      await tester.pump(const Duration(milliseconds: 200));
      expect(find.byKey(const Key('results-rank-list')), findsOneWidget);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
    });

    testWidgets('is skipped under reduced motion', (tester) async {
      await tester.pumpWidget(_wrap(_screen()));
      // One frame is enough: the podium is already fully risen.
      final step = tester.getRect(find.text('1st'));
      await tester.pumpAndSettle(const Duration(milliseconds: 1));
      expect(tester.getRect(find.text('1st')), step);
    });
  });

  group('rewards card', () {
    const applied = LudoXpClaimResult(
      idempotent: false,
      xp: 60,
      level: 1,
      xpRequiredForNextLevel: 100,
      levelsGained: 0,
    );

    testWidgets('is hidden when no claim is wired', (tester) async {
      await tester.pumpWidget(_wrap(_screen()));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('results-xp-line')), findsNothing);
      expect(find.byKey(const Key('results-xp-bar')), findsNothing);
    });

    testWidgets('shows progress while pending, then the applied XP', (
      tester,
    ) async {
      final claim = Completer<LudoXpClaimResult?>();
      final wallet = _wallet()..applyXpClaimResult(applied);
      await tester.pumpWidget(
        _wrap(
          _screen(
            xpDelta: 40,
            xpClaim: claim.future,
            xpBefore: _before(),
            walletState: wallet,
          ),
        ),
      );
      await tester.pump();
      expect(find.text('Adding +40 XP…'), findsOneWidget);
      // The bar waits where the wallet was before the claim.
      expect(_text(tester, 'results-xp-numbers'), '20 / 100 XP to level 2');

      claim.complete(applied);
      await tester.pumpAndSettle();
      expect(find.text('+40 XP'), findsOneWidget);
      expect(_text(tester, 'results-xp-numbers'), '60 / 100 XP to level 2');
    });

    testWidgets('counts up to this match\'s XP, not the wallet difference', (
      tester,
    ) async {
      // The claim flushed this match together with earlier saved ones: the
      // wallet moved from 20 to 160 XP into the level but this match is worth
      // 40.
      final wallet = _wallet()
        ..applyXpClaimResult(
          const LudoXpClaimResult(
            idempotent: false,
            xp: 1140,
            level: 4,
            xpRequiredForNextLevel: 920,
            levelsGained: 0,
          ),
        );
      await tester.pumpWidget(
        _wrap(
          _screen(
            reduced: false,
            xpDelta: 40,
            xpClaim: Future.value(
              const LudoXpClaimResult(
                idempotent: false,
                xp: 1140,
                level: 4,
                xpRequiredForNextLevel: 920,
                levelsGained: 0,
              ),
            ),
            xpBefore: _before(level: 4, xp: 1000),
            walletState: wallet,
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));
      final mid = _text(tester, 'results-xp-line')!;
      final midValue = int.parse(RegExp(r'\d+').firstMatch(mid)!.group(0)!);
      expect(midValue, inInclusiveRange(1, 39));

      await tester.pumpAndSettle();
      expect(_text(tester, 'results-xp-line'), '+40 XP');
      expect(_text(tester, 'results-xp-numbers'), '160 / 920 XP to level 5');
      expect(
        _text(tester, 'results-xp-extra'),
        'Includes 100 XP from earlier saved matches',
      );
    });

    testWidgets('names the level reached and the level-up bonus', (
      tester,
    ) async {
      const levelled = LudoXpClaimResult(
        idempotent: false,
        xp: 160,
        level: 2,
        xpRequiredForNextLevel: 300,
        levelsGained: 1,
      );
      final wallet = _wallet(coins: 150, diamonds: 5)
        ..applyXpClaimResult(levelled);
      await tester.pumpWidget(
        _wrap(
          _screen(
            xpDelta: 100,
            xpClaim: Future.value(levelled),
            xpBefore: _before(xp: 60),
            walletState: wallet,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('+100 XP - Level 2!'), findsOneWidget);
      expect(_text(tester, 'results-xp-numbers'), '60 / 300 XP to level 3');
      expect(find.text('Level-up bonus'), findsOneWidget);
      expect(find.text('+50 coins'), findsOneWidget);
      // No diamonds changed, none are claimed.
      expect(find.textContaining('diamonds'), findsNothing);
    });

    double barFill(WidgetTester tester) => tester
        .widget<FractionallySizedBox>(
          find.descendant(
            of: find.byKey(const Key('results-xp-bar')),
            matching: find.byType(FractionallySizedBox),
          ),
        )
        .widthFactor!;

    int badgeLevel(WidgetTester tester) => int.parse(
      tester
          .widgetList<Text>(
            find.descendant(
              of: find.byKey(const Key('results-level-badge')),
              matching: find.byType(Text),
            ),
          )
          .last
          .data!,
    );

    Future<void> pumpClaim(
      WidgetTester tester, {
      required LudoWalletProgress before,
      required LudoXpClaimResult result,
      int delta = 100,
      bool reduced = true,
    }) async {
      await tester.pumpWidget(
        _wrap(
          _screen(
            reduced: reduced,
            xpDelta: delta,
            xpClaim: Future.value(result),
            xpBefore: before,
            walletState: _wallet()..applyXpClaimResult(result),
          ),
        ),
      );
    }

    testWidgets('just reaching level 2 (100 lifetime XP) shows an empty bar', (
      tester,
    ) async {
      await pumpClaim(
        tester,
        before: _before(xp: 60),
        result: const LudoXpClaimResult(
          idempotent: false,
          xp: 100,
          level: 2,
          xpRequiredForNextLevel: 300,
          levelsGained: 1,
        ),
        delta: 40,
      );
      await tester.pumpAndSettle();

      expect(_text(tester, 'results-xp-numbers'), '0 / 300 XP to level 3');
      expect(barFill(tester), 0);
      expect(badgeLevel(tester), 2);
    });

    testWidgets('40 XP into level 4 fills 40 / 920 of the bar', (tester) async {
      await pumpClaim(
        tester,
        // 980 lifetime XP is the very start of level 4.
        before: _before(level: 4, xp: 980),
        result: const LudoXpClaimResult(
          idempotent: false,
          xp: 1020,
          level: 4,
          xpRequiredForNextLevel: 920,
          levelsGained: 0,
        ),
        delta: 40,
      );
      await tester.pumpAndSettle();

      expect(_text(tester, 'results-xp-numbers'), '40 / 920 XP to level 5');
      expect(barFill(tester), closeTo(40 / 920, 0.0001));
      expect(badgeLevel(tester), 4);
      expect(find.byKey(const Key('results-xp-extra')), findsNothing);
    });

    testWidgets('a pending claim at level 4 shows the real start, not full', (
      tester,
    ) async {
      await tester.pumpWidget(
        _wrap(
          _screen(
            xpDelta: 40,
            xpClaim: Completer<LudoXpClaimResult?>().future,
            xpBefore: _before(level: 4, xp: 1020),
            walletState: _wallet(),
          ),
        ),
      );
      await tester.pump();
      expect(_text(tester, 'results-xp-numbers'), '40 / 920 XP to level 5');
      expect(barFill(tester), closeTo(40 / 920, 0.0001));
    });

    testWidgets('a multi-level jump sweeps through each level and lands true', (
      tester,
    ) async {
      // An offline batch of saved matches lifts level 1 (60 XP) to level 4
      // (1020 lifetime XP, 40 into it); this match is worth 100 of that.
      await pumpClaim(
        tester,
        before: _before(xp: 60),
        reduced: false,
        result: const LudoXpClaimResult(
          idempotent: false,
          xp: 1020,
          level: 4,
          xpRequiredForNextLevel: 920,
          levelsGained: 3,
        ),
      );
      final seen = <int>{};
      for (var i = 0; i < 30; i++) {
        await tester.pump(const Duration(milliseconds: 100));
        if (find
            .byKey(const Key('results-level-badge'))
            .evaluate()
            .isNotEmpty) {
          seen.add(badgeLevel(tester));
        }
      }
      await tester.pumpAndSettle();

      expect(seen, containsAll([1, 2, 3, 4]));
      expect(badgeLevel(tester), 4);
      expect(_text(tester, 'results-xp-numbers'), '40 / 920 XP to level 5');
      expect(barFill(tester), closeTo(40 / 920, 0.0001));
      expect(find.text('+100 XP - Level 4!'), findsOneWidget);
      // 1020 - 60 lifetime XP moved; 100 is this match, the rest was saved.
      expect(
        _text(tester, 'results-xp-extra'),
        'Includes 860 XP from earlier saved matches',
      );
    });

    testWidgets('shows no x / y and no bar when the server curve differs', (
      tester,
    ) async {
      // The server says level 4 spans 1000 XP; this app's curve says 920.
      await pumpClaim(
        tester,
        before: _before(level: 4, xp: 1000, xpRequired: 1000),
        result: const LudoXpClaimResult(
          idempotent: false,
          xp: 1140,
          level: 4,
          xpRequiredForNextLevel: 1000,
          levelsGained: 0,
        ),
        delta: 40,
      );
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('results-xp-bar')), findsNothing);
      expect(find.byKey(const Key('results-xp-numbers')), findsNothing);
      // The level and this match's XP are still true, so they stay.
      expect(badgeLevel(tester), 4);
      expect(find.text('+40 XP'), findsOneWidget);
    });

    testWidgets('shows no coins when the wallet had not synced yet', (
      tester,
    ) async {
      const levelled = LudoXpClaimResult(
        idempotent: false,
        xp: 160,
        level: 2,
        xpRequiredForNextLevel: 300,
        levelsGained: 1,
      );
      final wallet = _wallet(coins: 250)..applyXpClaimResult(levelled);
      await tester.pumpWidget(
        _wrap(
          _screen(
            xpDelta: 100,
            xpClaim: Future.value(levelled),
            xpBefore: _before(known: false, level: 1, xp: 0, coins: 0),
            walletState: wallet,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('+100 XP - Level 2!'), findsOneWidget);
      expect(find.byKey(const Key('results-levelup-bonus')), findsNothing);
      // The end value is still read from the wallet, drawn without a fill
      // animation because there is no real start.
      expect(_text(tester, 'results-xp-numbers'), '60 / 300 XP to level 3');
    });

    testWidgets('never shows coins for a match that did not level up', (
      tester,
    ) async {
      final wallet = _wallet(coins: 900)..applyXpClaimResult(applied);
      await tester.pumpWidget(
        _wrap(
          _screen(
            xpDelta: 40,
            xpClaim: Future.value(applied),
            xpBefore: _before(),
            walletState: wallet,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('results-levelup-bonus')), findsNothing);
      expect(find.textContaining('coins'), findsNothing);
    });

    testWidgets('says the XP is saved when the claim could not be sent', (
      tester,
    ) async {
      await tester.pumpWidget(
        _wrap(
          _screen(
            xpDelta: 40,
            xpClaim: Future.value(null),
            xpBefore: _before(),
            walletState: _wallet(),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(
        find.text('+40 XP saved, it will be added when you are online'),
        findsOneWidget,
      );
      // The bar stays at the wallet's last known value: nothing was added.
      expect(_text(tester, 'results-xp-numbers'), '20 / 100 XP to level 2');
      expect(find.byKey(const Key('results-levelup-bonus')), findsNothing);
    });

    testWidgets('draws no bar when the wallet start is unknown', (
      tester,
    ) async {
      await tester.pumpWidget(
        _wrap(
          _screen(
            xpDelta: 40,
            xpClaim: Future.value(null),
            xpBefore: _before(known: false),
            walletState: _wallet(),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('results-xp-bar')), findsNothing);
      expect(
        find.text('+40 XP saved, it will be added when you are online'),
        findsOneWidget,
      );
    });

    testWidgets('Pass N Play says which seat the XP goes to', (tester) async {
      await tester.pumpWidget(
        _wrap(
          _screen(
            config: _twoPlayerConfig(computer: false),
            xpDelta: 40,
            xpClaim: Future.value(applied),
            xpBefore: _before(),
            walletState: _wallet()..applyXpClaimResult(applied),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(
        _text(tester, 'results-xp-credited-to'),
        'Credited to the Red seat',
      );

      await tester.pumpWidget(
        _wrap(
          _screen(
            localSeat: 0,
            xpDelta: 40,
            xpClaim: Future.value(applied),
            xpBefore: _before(),
            walletState: _wallet()..applyXpClaimResult(applied),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('results-xp-credited-to')), findsNothing);
    });
  });

  group('layout', () {
    Future<void> pumpAt(
      WidgetTester tester,
      Size size, {
      double textScale = 1.0,
    }) async {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
      final wallet = _wallet(coins: 150)
        ..applyXpClaimResult(
          const LudoXpClaimResult(
            idempotent: false,
            xp: 160,
            level: 2,
            xpRequiredForNextLevel: 300,
            levelsGained: 1,
          ),
        );
      await tester.pumpWidget(
        MaterialApp(
          theme: ThemeData(useMaterial3: true),
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(textScale)),
            child: child!,
          ),
          home: _screen(
            state: _fourSeatFinished(const [1, 2, 3, 0]),
            config: _fourPlayerConfig(),
            identities: const [
              LudoSeatIdentity(
                name: 'A long player name',
                avatarId: 'red-face',
              ),
              LudoSeatIdentity(name: 'Bot 1', avatarId: 'green-face'),
              LudoSeatIdentity(name: 'Bot 2', avatarId: 'yellow-face'),
              LudoSeatIdentity(name: 'Bot 3', avatarId: 'blue-face'),
            ],
            localSeat: 0,
            matchDuration: const Duration(minutes: 12, seconds: 40),
            xpDelta: 100,
            xpClaim: Future.value(
              const LudoXpClaimResult(
                idempotent: false,
                xp: 160,
                level: 2,
                xpRequiredForNextLevel: 300,
                levelsGained: 1,
              ),
            ),
            xpBefore: _before(xp: 60),
            walletState: wallet,
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    testWidgets('fits 390x844 without scrolling', (tester) async {
      await pumpAt(tester, const Size(390, 844));
      expect(tester.takeException(), isNull);
      final scrollable = tester.state<ScrollableState>(
        find.descendant(
          of: find.byKey(const Key('results-scroll')),
          matching: find.byType(Scrollable),
        ),
      );
      expect(scrollable.position.maxScrollExtent, 0);
    });

    testWidgets('scrolls at 360x640 with text scale 1.3, actions stay pinned', (
      tester,
    ) async {
      await pumpAt(tester, const Size(360, 640), textScale: 1.3);
      expect(tester.takeException(), isNull);
      final scrollable = tester.state<ScrollableState>(
        find.descendant(
          of: find.byKey(const Key('results-scroll')),
          matching: find.byType(Scrollable),
        ),
      );
      expect(scrollable.position.maxScrollExtent, greaterThan(0));
      // The action row never scrolls away.
      expect(
        tester
            .getBottomLeft(find.byKey(const Key('results-rematch-button')))
            .dy,
        lessThanOrEqualTo(640),
      );
      // Everything is reachable.
      await tester.drag(
        find.byKey(const Key('results-scroll')),
        const Offset(0, -2000),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('results-stats-row')), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('fits 430x932', (tester) async {
      await pumpAt(tester, const Size(430, 932));
      expect(tester.takeException(), isNull);
    });
  });
}
