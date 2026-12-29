// Task 26e verification fix: `_submitMatchXp` (the code that decides "if
// levelsGained > 0, show the level-up celebration") was previously only
// covered by (a) `LudoLevelUpCelebration`'s isolated reduced-motion golden
// (never touches `_submitMatchXp`) and (b) `LudoWalletState.
// applyXpClaimResult`'s unit test (tests state mutation, not celebration
// triggering). This file drives `GameBoardScreen` itself — with a real
// `walletState`/`gateway`/`authController` wired to a fixture HTTP
// transport, never the network — to a finished, level-crossing match and
// asserts the celebration actually shows exactly once.
import 'dart:async';

import 'package:ludo/src/net/friends_table.dart';
import 'package:ludo/src/screens/friends_table_widgets.dart';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart'
    show
        SaveStore,
        SaveEnvelope,
        AppContext,
        MemorySaveStore,
        runtimeAppContext;

import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_match_state_source.dart';
import 'package:ludo/src/net/ludo_session_models.dart' show LudoMatchView;
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/results_screen.dart' show ResultsScreen;
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_offline_xp_queue.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart' show LudoMatchVariant;

import '../net/ludo_test_support.dart';

final class _FakeUser implements LudoFirebaseUser {
  _FakeUser(this.uid);

  @override
  final String uid;

  @override
  bool isAnonymous = true;

  @override
  Future<String> getIdToken({bool forceRefresh = false}) async =>
      'id-token-for-$uid';

  @override
  Set<String> get providerIds => const {};

  @override
  Future<LudoFirebaseUser> linkWithCredential(
    LudoAuthCredential credential,
  ) async => this;
}

final class _FakeFirebaseAuth implements LudoFirebaseAuthGateway {
  _FakeUser? user;
  bool offline = false;

  @override
  LudoFirebaseUser? get currentUser => user;

  @override
  Future<LudoFirebaseUser> signInAnonymously() async => offline
      ? throw const LudoFirebaseUnavailableException()
      : user ??= _FakeUser('uid-1');

  @override
  Future<LudoFirebaseUser> signInWithCredential(
    LudoAuthCredential credential,
  ) => signInAnonymously();

  @override
  Future<void> signOut() async {}
}

final class _FakeGoogleSignIn implements LudoGoogleSignInGateway {
  @override
  Future<LudoGoogleSignInResult?> signIn() async => null;

  @override
  Future<void> signOut() async {}
}

/// Minimal [LudoMatchStateSource] test double (mirrors
/// `game_board_screen_test.dart`'s private `_FakeMatchStateSource`, which
/// isn't importable from here): [emit] pushes a view directly onto
/// [states], driving `_applyOnlineView` -> `_maybeNavigateToResults` ->
/// `_submitMatchXp` the same way a real server push would.
final class _FakeMatchStateSource implements LudoMatchStateSource {
  final _controller = StreamController<LudoMatchView>.broadcast();
  final _connectedController = StreamController<bool>.broadcast();

  @override
  Stream<LudoMatchView> get states => _controller.stream;

  @override
  Stream<bool> get connected => _connectedController.stream;

  void emit(LudoMatchView view) => _controller.add(view);

  @override
  Future<LudoMatchView> refresh() async =>
      throw StateError('refresh() unused in this test');

  @override
  void dispose() {
    unawaited(_controller.close());
    unawaited(_connectedController.close());
  }
}

/// Wraps a [QueueLudoTransport], holding every `xp/claim` request until
/// [releaseClaim] completes, so a test can finish the claim only after the
/// board screen that started it has been replaced and disposed.
final class _GatedClaimTransport implements LudoHttpTransport {
  _GatedClaimTransport(this.inner);

  final QueueLudoTransport inner;
  final _gate = Completer<void>();

  void releaseClaim() => _gate.complete();

  @override
  Future<LudoHttpResponse> send({
    required String method,
    required Uri uri,
    required Map<String, String> headers,
    required Object? body,
    required Duration timeout,
    required int maxRequestBytes,
    required int maxResponseBytes,
  }) async {
    if (ludoRequestKey(method, uri) == 'POST xp/claim') await _gate.future;
    return inner.send(
      method: method,
      uri: uri,
      headers: headers,
      body: body,
      timeout: timeout,
      maxRequestBytes: maxRequestBytes,
      maxResponseBytes: maxResponseBytes,
    );
  }
}

LudoNetworkConfig _config() => LudoNetworkConfig(
  apiBaseUri: Uri.parse('https://api.example.test/'),
  environment: 'debug',
);

Map<String, Object?> _exchangeResponse() => {
  'accessToken': 'access-1',
  'refreshToken': 'refresh-1',
  'expiresIn': 21600,
  'tokenType': 'Bearer',
  'user': {
    'uid': 'uid-1',
    'email': null,
    'displayName': null,
    'photoURL': null,
  },
};

Map<String, Object?> _sessionResponse() => {
  'contract_version': 'ludo.v1',
  'game_token': 'game-token-1',
  'app_id': 'ludo',
  'environment': 'debug',
  'subject': 'uid-1',
  'expires_in': 300,
};

/// A finished, seat-0-wins `match_view` wire map: seat 0 has all four
/// tokens home (path position 57, the Quick ruleset's home slot), seat 1
/// has none — a legitimately-finished state, not a hand-waved phase flag.
Map<String, Object?> _finishedMatchViewWire() => {
  'match_id': 'match-1',
  'environment': 'debug',
  'match_state': {
    'match_id': 'match-1',
    'environment': 'debug',
    'mode': 'quick',
    'status': 'finished',
    'players': [
      {
        'seat': 0,
        'subject': 'local-0',
        'color': 'red',
        'tokens': [
          {'id': 0, 'path_position': 57},
          {'id': 1, 'path_position': 57},
          {'id': 2, 'path_position': 57},
          {'id': 3, 'path_position': 57},
        ],
        'capture_count': 1,
      },
      {
        'seat': 1,
        'subject': 'local-1',
        'color': 'yellow',
        'tokens': [
          {'id': 0, 'path_position': -1},
          {'id': 1, 'path_position': -1},
          {'id': 2, 'path_position': -1},
          {'id': 3, 'path_position': -1},
        ],
        'capture_count': 0,
      },
    ],
    'current_player_index': 0,
    'phase': 'finished',
    'current_roll': null,
    'consecutive_sixes': 0,
    'winner_order': [0],
    'deadline_at': null,
    'updated_at': '2026-01-01T00:00:02.000Z',
  },
  'recent_events': const <Object?>[],
  'published_at': '2026-01-01T00:00:02.000Z',
};

LudoLocalMatchConfig _twoPlayerConfig() => const LudoLocalMatchConfig(
  ruleset: LudoRuleset.quick,
  isComputerMatch: false,
  seats: [
    LudoSeatConfig(color: LudoColor.red, isBot: false),
    LudoSeatConfig(color: LudoColor.yellow, isBot: false),
  ],
);

const _identities = [
  LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
  LudoSeatIdentity(name: 'Friend', avatarId: 'yellow-face'),
];

Widget _wrap(Widget child) =>
    MaterialApp(theme: ThemeData(useMaterial3: true), home: child);

/// Pumps enough frames for the `unawaited(_submitMatchXp())` chain (a
/// handful of awaited fixture-transport round trips, never a real delay)
/// and the results-screen push/celebration dialog push to fully settle,
/// without ever calling `pumpAndSettle` — a live `FlameGame` anywhere in
/// the tree reschedules a frame every tick, which would hang it forever.
Future<void> _pumpUntilSettled(WidgetTester tester) async {
  for (var i = 0; i < 30; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

final class _FailingStore implements SaveStore {
  @override
  Future<void> delete(AppContext context) async {}
  @override
  Future<SaveEnvelope?> read(AppContext context) async => null;
  @override
  Future<void> write(AppContext context, SaveEnvelope envelope) async =>
      throw StateError('disk full');
}

void main() {
  for (final size in [
    const Size(320, 568),
    const Size(390, 844),
    const Size(844, 390),
  ]) {
    for (final scale in [1.0, 2.0]) {
      for (final seat in [0, 1, 2, 3]) {
        testWidgets(
          'resumed table seat $seat at $size x$scale never queues or sends XP',
          (tester) async {
            tester.view.devicePixelRatio = 1;
            tester.view.physicalSize = size;
            addTearDown(tester.view.reset);
            final colors = ludoSeatColors(4);
            final config = LudoLocalMatchConfig(
              ruleset: LudoRuleset.classic,
              isComputerMatch: false,
              seats: [
                for (final color in colors)
                  LudoSeatConfig(color: color, isBot: false),
              ],
            );
            final identities = [
              for (final (i, color) in colors.indexed)
                LudoSeatIdentity(
                  name: i == seat ? 'You' : 'Player $i',
                  avatarId: '${color.name}-face',
                ),
            ];
            final transport = QueueLudoTransport({});
            final gateway = LudoGateway(
              config: _config(),
              transport: transport,
            );
            final auth = LudoAuthController(
              gateway: gateway,
              firebaseAuth: _FakeFirebaseAuth(),
              googleSignIn: _FakeGoogleSignIn(),
            );
            final wallet = LudoWalletState(
              gateway: gateway,
              authController: auth,
            );
            final queue = LudoOfflineXpQueue(
              saveStore: MemorySaveStore(),
              appContext: runtimeAppContext(
                identity: ludoOfflineXpQueueIdentity,
              ),
            );
            final source = _FakeMatchStateSource();
            final wire = _finishedMatchViewWire();
            final state = wire['match_state'] as Map<String, Object?>;
            state['friend_table_id'] = 'table';
            state['mode'] = 'classic';
            final players = state['players'] as List<Object?>;
            state['players'] = [
              for (final (i, color) in colors.indexed)
                {
                  ...(players[i == 0 ? 0 : 1] as Map<String, Object?>),
                  'seat': i,
                  'color': color.name,
                  'subject': 'local-$i',
                },
            ];
            state['winner_order'] = [0, 1, 2, 3];
            final view = LudoMatchView.fromWire(wire);
            final session = LudoOnlineMatchSession(
              friendTableId: view.matchState.friendTableId,
              gateway: gateway,
              matchId: 'match-1',
              gameToken: 'game-token-1',
              localSeat: seat,
              stateSource: source,
            );
            await tester.pumpWidget(
              MaterialApp(
                builder: (context, child) => MediaQuery(
                  data: MediaQueryData(
                    size: size,
                    textScaler: TextScaler.linear(scale),
                  ),
                  child: child!,
                ),
                home: GameBoardScreen(
                  tableScore: FriendsScore(
                    call: (_) async => [
                      FriendsTable.fromWire({
                        'id': 'id',
                        'games': 1,
                        'members': [
                          for (final (i, identity) in identities.indexed)
                            {
                              'name': identity.name,
                              'wins': i == 0 ? 1 : 0,
                              'ready': false,
                              'me': seat == i,
                            },
                        ],
                      }),
                    ],
                    id: 'id',
                  ),
                  tableRematch: () {},
                  config: config,
                  seatIdentities: identities,
                  soundSettings: LudoSoundSettings(),
                  initialState: LudoMatchState.initial(
                    ruleset: config.ruleset,
                    subjects: const [
                      'local-0',
                      'local-1',
                      'local-2',
                      'local-3',
                    ],
                  ),
                  onlineMatch: session,
                  onlineVariant: LudoMatchVariant.room,
                  walletState: wallet,
                  gateway: gateway,
                  authController: auth,
                  offlineXpQueue: queue,
                ),
              ),
            );
            await tester.pump();
            expect(
              find.textContaining('Fair dice, rolled by the server'),
              findsNothing,
            );
            expect(find.text('Just for fun, no XP'), findsOneWidget);
            source.emit(view);
            await _pumpUntilSettled(tester);
            expect(find.text('Just for fun, no XP'), findsOneWidget);
            expect(
              tester.widget<ResultsScreen>(find.byType(ResultsScreen)).xpClaim,
              isNull,
            );
            expect(await queue.load(), isNull);
            expect(transport.requests, isEmpty);
          },
        );
      }
    }
  }
  for (final failed in [false, true]) {
    testWidgets('first match fully offline, failed save=$failed', (
      tester,
    ) async {
      final transport = QueueLudoTransport({});
      final gateway = LudoGateway(config: _config(), transport: transport);
      final authController = LudoAuthController(
        gateway: gateway,
        firebaseAuth: _FakeFirebaseAuth()..offline = true,
        googleSignIn: _FakeGoogleSignIn(),
      );
      final walletState = LudoWalletState(
        gateway: gateway,
        authController: authController,
      );
      final offlineXpQueue = LudoOfflineXpQueue(
        saveStore: failed ? _FailingStore() : MemorySaveStore(),
        appContext: runtimeAppContext(identity: ludoOfflineXpQueueIdentity),
      );

      final fakeSource = _FakeMatchStateSource();
      final onlineMatch = LudoOnlineMatchSession(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token-1',
        localSeat: 0,
        stateSource: fakeSource,
      );

      await tester.pumpWidget(
        _wrap(
          GameBoardScreen(
            config: _twoPlayerConfig(),
            seatIdentities: _identities,
            soundSettings: LudoSoundSettings(),
            initialState: LudoMatchState.initial(
              ruleset: _twoPlayerConfig().ruleset,
              subjects: const ['local-0', 'local-1'],
            ),
            onlineMatch: onlineMatch,
            onlineVariant: LudoMatchVariant.online,
            walletState: walletState,
            gateway: gateway,
            authController: authController,
            offlineXpQueue: offlineXpQueue,
          ),
        ),
      );
      await tester.pump();

      fakeSource.emit(LudoMatchView.fromWire(_finishedMatchViewWire()));
      await _pumpUntilSettled(tester);

      if (failed) {
        expect(find.text('Could not confirm or save XP'), findsOneWidget);
        expect(find.textContaining('XP saved'), findsNothing);
      } else {
        expect((await offlineXpQueue.load())?.xpDelta, 100);
        expect(find.textContaining('XP saved'), findsOneWidget);
      }
    });
  }

  testWidgets(
    'an XP claim crossing a level boundary shows the level-up celebration '
    'exactly once',
    (tester) async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'POST xp/claim': [
          jsonResponse({
            'idempotent': false,
            'xp': 100,
            'level': 2,
            'xpRequiredForNextLevel': 300,
            'levelsGained': 1,
          }),
        ],
        // The post-claim `LudoWalletState.refresh()` `_submitMatchXp`
        // performs to learn the reward it should show — coins rise from
        // this wallet's starting 0 to 250, a real server-credited delta,
        // never a fabricated or hand-rolled amount.
        'GET wallet': [
          jsonResponse({'coins': 250, 'diamonds': 0}),
        ],
        'GET profile': [
          jsonResponse({'level': 2, 'xp': 100, 'xpRequiredForNextLevel': 300}),
        ],
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final authController = LudoAuthController(
        gateway: gateway,
        firebaseAuth: _FakeFirebaseAuth(),
        googleSignIn: _FakeGoogleSignIn(),
      );
      final walletState = LudoWalletState(
        gateway: gateway,
        authController: authController,
      );
      final offlineXpQueue = LudoOfflineXpQueue(
        saveStore: MemorySaveStore(),
        appContext: runtimeAppContext(identity: ludoOfflineXpQueueIdentity),
      );

      final fakeSource = _FakeMatchStateSource();
      final onlineMatch = LudoOnlineMatchSession(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token-1',
        localSeat: 0,
        stateSource: fakeSource,
      );

      await tester.pumpWidget(
        _wrap(
          GameBoardScreen(
            config: _twoPlayerConfig(),
            seatIdentities: _identities,
            soundSettings: LudoSoundSettings(),
            initialState: LudoMatchState.initial(
              ruleset: _twoPlayerConfig().ruleset,
              subjects: const ['local-0', 'local-1'],
            ),
            onlineMatch: onlineMatch,
            onlineVariant: LudoMatchVariant.online,
            walletState: walletState,
            gateway: gateway,
            authController: authController,
            offlineXpQueue: offlineXpQueue,
          ),
        ),
      );
      await tester.pump();

      fakeSource.emit(LudoMatchView.fromWire(_finishedMatchViewWire()));
      await _pumpUntilSettled(tester);

      // Exactly one celebration for this one level crossing: each of
      // these texts is rendered by exactly one `LudoLevelUpCelebration`
      // instance, never duplicated by a double-fire of
      // `_maybeNavigateToResults`/`_submitMatchXp` (guarded by
      // `_matchFinishedRecorded`).
      expect(find.text('LEVEL UP!'), findsOneWidget);
      expect(find.text('Level 2'), findsOneWidget);
      expect(find.text('+250 coins'), findsOneWidget);
      expect(walletState.level, 2);
      expect(walletState.coins, 250);
    },
  );

  testWidgets(
    'an XP claim that completes after the board was replaced by the results '
    'screen still reaches the shared wallet and the results XP line',
    (tester) async {
      final transport = _GatedClaimTransport(
        QueueLudoTransport({
          'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
          'POST session': [jsonResponse(_sessionResponse())],
          'POST xp/claim': [
            jsonResponse({
              'idempotent': false,
              'xp': 150,
              'level': 2,
              'xpRequiredForNextLevel': 300,
              'levelsGained': 0,
            }),
          ],
          'GET wallet': [
            jsonResponse({'coins': 0, 'diamonds': 0}),
          ],
          'GET profile': [
            jsonResponse({
              'level': 2,
              'xp': 150,
              'xpRequiredForNextLevel': 300,
            }),
          ],
        }),
      );
      final gateway = LudoGateway(config: _config(), transport: transport);
      final authController = LudoAuthController(
        gateway: gateway,
        firebaseAuth: _FakeFirebaseAuth(),
        googleSignIn: _FakeGoogleSignIn(),
      );
      final walletState = LudoWalletState(
        gateway: gateway,
        authController: authController,
      );
      final offlineXpQueue = LudoOfflineXpQueue(
        saveStore: MemorySaveStore(),
        appContext: runtimeAppContext(identity: ludoOfflineXpQueueIdentity),
      );
      final fakeSource = _FakeMatchStateSource();
      final onlineMatch = LudoOnlineMatchSession(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token-1',
        localSeat: 0,
        stateSource: fakeSource,
      );

      await tester.pumpWidget(
        _wrap(
          GameBoardScreen(
            config: _twoPlayerConfig(),
            seatIdentities: _identities,
            soundSettings: LudoSoundSettings(),
            initialState: LudoMatchState.initial(
              ruleset: _twoPlayerConfig().ruleset,
              subjects: const ['local-0', 'local-1'],
            ),
            onlineMatch: onlineMatch,
            onlineVariant: LudoMatchVariant.online,
            walletState: walletState,
            gateway: gateway,
            authController: authController,
            offlineXpQueue: offlineXpQueue,
          ),
        ),
      );
      await tester.pump();

      fakeSource.emit(LudoMatchView.fromWire(_finishedMatchViewWire()));
      // Long enough for the route transition to finish, which disposes the
      // board screen; the claim is still held by the gate.
      await _pumpUntilSettled(tester);

      expect(find.byType(ResultsScreen), findsOneWidget);
      expect(find.byType(GameBoardScreen), findsNothing);
      expect(find.text('Adding +100 XP…'), findsOneWidget);
      expect(walletState.xp, 0);
      // An online match's results are personal (local seat 0 won) and offer
      // Home only: a "Play again" here would start an offline match.
      final results = tester.widget<ResultsScreen>(find.byType(ResultsScreen));
      expect(results.localSeat, 0);
      expect(results.isOnline, isTrue);
      expect(results.matchDuration, isNull);
      expect(find.text('You win!'), findsOneWidget);
      expect(find.byKey(const Key('results-rematch-button')), findsNothing);
      expect(find.byKey(const Key('results-home-button')), findsOneWidget);

      transport.releaseClaim();
      await _pumpUntilSettled(tester);

      expect(walletState.xp, 150);
      expect(walletState.xpRequiredForNextLevel, 300);
      expect(find.byKey(const Key('results-xp-line')), findsOneWidget);
      expect(find.text('+100 XP'), findsOneWidget);
      // The level bar ends on the wallet's real values, read after the claim
      // settled: 150 lifetime XP is 50 into level 2 (which starts at 100).
      // The wallet had never synced, so the bar has no animated start.
      expect(find.text('50 / 300 XP to level 3'), findsOneWidget);
    },
  );
}
