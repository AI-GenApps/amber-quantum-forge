// ludo-e2e r6 S10: after a kill and relaunch the lobby asks the server for
// the player's own live online match (`GET .../matches/active`) and shows a
// "Continue match" hero that reopens the board through the normal
// match-entry path.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/automation/ludo_automation.dart';
import 'package:ludo/src/net/ludo_active_match_models.dart';
import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_match_models.dart' show LudoMatchStatus;
import 'package:ludo/src/net/ludo_online_client.dart';
import 'package:ludo/src/net/ludo_online_controller.dart';
import 'package:ludo/src/screens/daily_reward_screen.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/home_lobby_screen.dart';
import 'package:ludo/src/state/ludo_profile_settings.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';

import '../net/ludo_test_support.dart';
import '../state/ludo_rewards_test_support.dart';

Widget _wrap(Widget child) =>
    MaterialApp(theme: ThemeData(useMaterial3: true), home: child);

final class _FakeUser implements LudoFirebaseUser {
  @override
  String get uid => 'uid-1';

  @override
  bool get isAnonymous => true;

  @override
  Future<String> getIdToken({bool forceRefresh = false}) async => 'id-token';

  @override
  Set<String> get providerIds => const {};

  @override
  Future<LudoFirebaseUser> linkWithCredential(
    LudoAuthCredential credential,
  ) async => this;
}

final class _FakeFirebaseAuth implements LudoFirebaseAuthGateway {
  final _user = _FakeUser();

  @override
  LudoFirebaseUser? get currentUser => _user;

  @override
  Future<LudoFirebaseUser> signInAnonymously() async => _user;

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

final _authResponses = <String, List<LudoHttpResponse>>{
  'POST api/auth/exchange': [
    jsonResponse({
      'accessToken': 'access-1',
      'refreshToken': 'refresh-1',
      'expiresIn': 21600,
      'tokenType': 'Bearer',
      'user': {'uid': 'uid-1'},
    }),
  ],
  'POST session': [
    jsonResponse({
      'contract_version': 'ludo.v1',
      'game_token': 'game-token-1',
      'app_id': 'ludo',
      'environment': 'debug',
      'subject': 'uid-1',
      'expires_in': 300,
    }),
  ],
};

Map<String, Object?> _activeMatch({
  String status = 'active',
  String? coinTier = 'mid',
  bool yourTurn = true,
  String origin = 'room',
}) => {
  'match_id': 'match-1',
  'mode': 'classic',
  'origin': origin,
  'status': status,
  'seat_count': 2,
  'your_seat': 0,
  'seats': [
    {'seat': 0, 'is_bot': false, 'display_name': null, 'forfeited': false},
    {'seat': 1, 'is_bot': false, 'display_name': null, 'forfeited': false},
  ],
  'coin_tier': coinTier,
  'your_turn': yourTurn,
  'turn_deadline_at': null,
  'updated_at': '2026-12-10T18:00:00.000Z',
};

Map<String, Object?> _player(int seat, String subject, String color) => {
  'seat': seat,
  'subject': subject,
  'color': color,
  'tokens': const <Object?>[],
  'capture_count': 0,
};

Map<String, Object?> _matchStateWire() => {
  'match_id': 'match-1',
  'environment': 'debug',
  'mode': 'classic',
  'status': 'active',
  'players': [_player(0, 'uid-1', 'red'), _player(1, 'uid-2', 'yellow')],
  'current_player_index': 0,
  'phase': 'awaiting_roll',
  'current_roll': null,
  'consecutive_sixes': 0,
  'winner_order': const <Object?>[],
  'deadline_at': null,
  'updated_at': '2026-12-10T18:00:00.000Z',
};

LudoOnlineClient _client(LudoHttpTransport transport) {
  final gateway = LudoGateway(
    config: LudoNetworkConfig(
      apiBaseUri: Uri.parse('https://api.example.test/'),
      environment: 'debug',
    ),
    transport: transport,
  );
  final auth = LudoAuthController(
    gateway: gateway,
    firebaseAuth: _FakeFirebaseAuth(),
    googleSignIn: _FakeGoogleSignIn(),
  );
  return LudoOnlineClient(
    gateway: gateway,
    authController: auth,
    onlineController: LudoOnlineController(
      gateway: gateway,
      authController: auth,
      telemetry: LudoTelemetry(),
    ),
  );
}

QueueLudoTransport _transport(List<List<Map<String, Object?>>> activeLists) =>
    QueueLudoTransport({
      for (final entry in _authResponses.entries) entry.key: [...entry.value],
      'GET matches/active': [
        for (final list in activeLists) jsonResponse({'matches': list}),
      ],
      'GET matches/match-1': [
        jsonResponse({'match_state': _matchStateWire()}),
      ],
    });

Future<void> _pumpLobby(WidgetTester tester, LudoOnlineClient client) async {
  await tester.pumpWidget(
    _wrap(
      HomeLobbyScreen(
        profile: LudoProfileSettings(name: 'Rae', avatarId: 'red-face'),
        onlineClient: client,
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  testWidgets(
    'table checks only in foreground and restores private return controls',
    (tester) async {
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      final transport = _transport([
        [
          {..._activeMatch(coinTier: null), 'friend_table_id': 'table'},
        ],
      ]);
      const path = 'POST friends-tables/match-1/play';
      Map<String, Object?> state(int revision, bool bot) => {
        ..._matchStateWire(),
        'friend_table_id': 'table',
        'your_seat': 0,
        'can_reclaim_seat': bot,
        'friend_controls': {
          'revision': revision,
          'electorate': revision,
          'away': [],
          'bots': [if (bot) 0],
          'votes': [],
          'until': null,
          'answer_by': null,
          'ask_at': 9999999999999,
        },
      };
      LudoHttpResponse view(int revision, bool bot) => jsonResponse({
        'match_view': {
          'match_id': 'match-1',
          'environment': 'debug',
          'match_state': state(revision, bot),
          'recent_events': [],
          'published_at': '2026-12-10T18:00:00.000Z',
        },
      });
      transport.responses['GET matches/match-1'] = [
        jsonResponse({'match_state': state(1, false)}),
      ];
      transport.responses[path] = [
        view(1, false),
        view(1, false),
        view(2, true),
      ];
      await _pumpLobby(tester, _client(transport));
      await tester.tap(find.byKey(const Key('lobby-online-resume')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 350));
      int count() => transport.requests.where((r) => r.$1 == path).length;
      expect(count(), 1);
      await tester.pump(const Duration(seconds: 15));
      expect(count(), 2);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      await tester.pump(const Duration(seconds: 60));
      expect(count(), 2);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 350));
      expect(count(), 3);
      expect(find.text('Take my seat back'), findsOneWidget);
      expect(
        transport.requests.lastWhere((r) => r.$1 == path).$3,
        'Bearer game-token-1',
      );
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );
  tearDown(() => ludoAutomationEnabledOverride = null);

  testWidgets('the daily reward does not open over a match waiting to be '
      'resumed', (tester) async {
    final rewards = RewardsHarness.create();
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          profile: LudoProfileSettings(
            name: 'Rae',
            avatarId: 'red-face',
            onboardingComplete: true,
          ),
          onlineClient: _client(
            _transport([
              [_activeMatch()],
            ]),
          ),
          dailyReward: rewards.daily,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(rewards.daily.isClaimable, isTrue);
    expect(find.byKey(const Key('lobby-online-resume')), findsOneWidget);
    expect(find.byType(DailyRewardScreen), findsNothing);
  });

  group('LudoActiveMatchSummary', () {
    test('decodes the active-matches response', () {
      final list = LudoActiveMatchSummary.listFromWire({
        'matches': [
          _activeMatch(),
          _activeMatch(status: 'waiting', coinTier: null),
        ],
      });
      expect(list, hasLength(2));
      expect(list.first.matchId, 'match-1');
      expect(list.first.coinTier, LudoCoinTier.mid);
      expect(list.first.yourTurn, isTrue);
      expect(list.first.isResumable, isTrue);
      expect(list.last.status, LudoMatchStatus.waiting);
      expect(list.last.isResumable, isFalse);
      expect(list.last.coinTier, isNull);
    });
  });

  group('LudoOnlineController', () {
    test('a fresh client restores table mode and uses the signed-in player for saved tables', () async {
      final transport = _transport([]);
      transport.responses['GET matches/active'] = [
        jsonResponse({
          'friends_table': true,
          'matches': [
            {..._activeMatch(coinTier: null), 'friend_table_id': 'table'},
          ],
        }),
      ];
      transport.responses['GET matches/match-1'] = [
        jsonResponse({
          'match_state': {..._matchStateWire(), 'friend_table_id': 'table'},
        }),
      ];
      transport.responses['POST friends-tables'] = [
        jsonResponse({
          'tables': [
            {
              'id': 'table',
              'members': [
                {'name': 'Rae', 'me': true, 'wins': 2, 'ready': false},
              ],
            },
          ],
        }),
      ];
      final client = _client(transport);
      final controller = client.onlineController;
      final active = (await controller.activeMatches()).single;
      expect(client.gateway.friendsTableEnabled, isTrue);
      expect(active.friendTableId, 'table');
      final ready = await controller.resumeMatch(matchId: active.matchId);
      expect(ready.wireMatchState.friendTableId, 'table');
      expect(
        (await controller.friendsTables({'action': 'list'}))
            .single
            .members
            .single
            .wins,
        2,
      );
      expect(transport.requests.last.$3, 'Bearer game-token-1');
    });

    test('activeMatches reads GET matches/active with a game token', () async {
      final transport = _transport([
        [_activeMatch()],
      ]);
      final matches = await _client(transport).onlineController.activeMatches();
      expect(matches.single.matchId, 'match-1');
      final call = transport.requests.firstWhere(
        (r) => r.$1 == 'GET matches/active',
      );
      expect(call.$3, 'Bearer game-token-1');
    });

    test(
      'resumeMatch builds the same launch result a finished wait does',
      () async {
        final transport = _transport([]);
        final ready = await _client(transport).onlineController
            .resumeMatch(matchId: 'match-1');
        expect(ready.matchId, 'match-1');
        expect(ready.localSeat, 0);
        expect(ready.gameToken, 'game-token-1');
        expect(ready.wireMatchState.players, hasLength(2));
      },
    );
    test('resumeMatch retries once after a transport failure', () async {
      final transport = _FlakyOnce(_transport([]), 'GET matches/match-1');
      final ready = await _client(transport).onlineController
          .resumeMatch(matchId: 'match-1');
      expect(ready.matchId, 'match-1');
      expect(transport.failures, 1);
    });

    test('resumeMatch retries once when minting the game token fails on '
        'the network', () async {
      final transport = _FlakyOnce(_transport([]), 'POST session');
      final ready = await _client(transport).onlineController
          .resumeMatch(matchId: 'match-1');
      expect(ready.matchId, 'match-1');
      expect(transport.failures, 1);
    });

    test('resumeMatch gives up after a second transport failure', () async {
      final transport = _FlakyOnce(
        _transport([]),
        'GET matches/match-1',
        times: 2,
      );
      await expectLater(
        _client(transport).onlineController.resumeMatch(matchId: 'match-1'),
        throwsA(isA<LudoTransportException>()),
      );
      expect(transport.failures, 2);
    });
  });

  group('HomeLobbyScreen continue hero', () {
    testWidgets(
      'restart offers the seat from the lobby response before any private poll',
      (tester) async {
        final transport = _transport([
          [_activeMatch(origin: 'matchmaking', coinTier: null)],
        ]);
        transport.responses['GET matches/match-1'] = [
          jsonResponse({
            'match_state': {
              ..._matchStateWire(),
              'your_seat': 0,
              'can_reclaim_seat': true,
            },
          }),
        ];
        await _pumpLobby(tester, _client(transport));
        await tester.tap(find.byKey(const Key('lobby-online-resume')));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 350));
        expect(find.byType(GameBoardScreen), findsOneWidget);
        expect(find.text('Take my seat back'), findsOneWidget);
        await tester.pumpWidget(const SizedBox.shrink());
      },
    );

    testWidgets('shows a Continue match hero for an active match and opens '
        'its board', (tester) async {
      final semantics = tester.ensureSemantics();
      final transport = _transport([
        [_activeMatch()],
      ]);
      await _pumpLobby(tester, _client(transport));

      expect(find.text('Continue match'), findsOneWidget);
      // Coin tables are off (no `coin_tables_enabled` from the server), so
      // the banner never names a stake.
      expect(
        find.text('Online - Classic - 2 players - Your turn!'),
        findsOneWidget,
      );
      expect(find.textContaining('coin'), findsNothing);
      expect(find.bySemanticsIdentifier(ludoResumeMatchId), findsOneWidget);

      await tester.tap(find.byKey(const Key('lobby-online-resume')));
      for (var i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 20));
      }

      expect(find.byType(GameBoardScreen), findsOneWidget);
      final board = tester.widget<GameBoardScreen>(
        find.byType(GameBoardScreen),
      );
      expect(board.onlineMatch?.matchId, 'match-1');
      expect(board.onlineMatch?.localSeat, 0);
      expect(
        transport.requests.map((r) => r.$1),
        containsAllInOrder(['GET matches/active', 'GET matches/match-1']),
      );
      semantics.dispose();
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('shows no banner when there is no active match, or only a '
        'waiting one', (tester) async {
      await _pumpLobby(
        tester,
        _client(
          _transport([
            [_activeMatch(status: 'waiting')],
          ]),
        ),
      );
      expect(find.text('Continue match'), findsNothing);
    });

    testWidgets('re-checks on app resume', (tester) async {
      final transport = _transport([
        [],
        [_activeMatch(yourTurn: false, coinTier: null)],
      ]);
      await _pumpLobby(tester, _client(transport));
      expect(find.text('Continue match'), findsNothing);

      tester.binding
        ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
        ..handleAppLifecycleStateChanged(AppLifecycleState.hidden)
        ..handleAppLifecycleStateChanged(AppLifecycleState.paused)
        ..handleAppLifecycleStateChanged(AppLifecycleState.hidden)
        ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
        ..handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();

      expect(find.text('Continue match'), findsOneWidget);
      expect(
        find.text('Online - Classic - 2 players - Match in progress'),
        findsOneWidget,
      );
    });

    testWidgets('a failed check shows no banner and no error', (tester) async {
      // No `GET matches/active` fixture: the transport throws.
      final transport = QueueLudoTransport({
        for (final entry in _authResponses.entries) entry.key: [...entry.value],
      });
      await _pumpLobby(tester, _client(transport));
      expect(tester.takeException(), isNull);
      expect(find.text('Continue match'), findsNothing);
    });

    testWidgets('release behavior: the banner has no automation identifier', (
      tester,
    ) async {
      ludoAutomationEnabledOverride = false;
      final semantics = tester.ensureSemantics();
      await _pumpLobby(
        tester,
        _client(
          _transport([
            [_activeMatch()],
          ]),
        ),
      );
      expect(find.text('Continue match'), findsOneWidget);
      expect(find.bySemanticsIdentifier(ludoResumeMatchId), findsNothing);
      semantics.dispose();
    });
  });
}

/// Fails the first [times] requests for [key] with a transport error, then
/// delegates.
final class _FlakyOnce implements LudoHttpTransport {
  _FlakyOnce(this.inner, this.key, {this.times = 1});

  final LudoHttpTransport inner;
  final String key;
  final int times;
  int failures = 0;

  @override
  Future<LudoHttpResponse> send({
    required String method,
    required Uri uri,
    required Map<String, String> headers,
    required Object? body,
    required Duration timeout,
    required int maxRequestBytes,
    required int maxResponseBytes,
  }) {
    if (ludoRequestKey(method, uri) == key && failures < times) {
      failures += 1;
      return Future.error(const LudoTransportException('flaky'));
    }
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
