/// Task 24's acceptance case: with no Firebase config present (the normal
/// state of a `flutter test` host process — no platform channel mock for
/// `firebase_core` is installed anywhere in this repo, so a real
/// `Firebase.initializeApp()` call fails exactly as it would on a device
/// with no `google-services.json`/`GoogleService-Info.plist`), the app
/// boots and the still-disabled (task 08) Online/Play-with-Friends lobby
/// tiles show their "unavailable" state with no crash, no hang, and no
/// tappable action.
///
/// Real device verification with and without a fake Firebase config file
/// present is out of scope for a host-run `flutter test` (there is no
/// native Android/iOS Firebase config to vary here) and belongs to this
/// task's on-device verification pass instead; this test proves the
/// *Dart-level* guard (`ensureLudoFirebaseInitialized` never throwing, the
/// app never depending on its result to boot) that guard relies on.
library;

import 'dart:async' show Completer, unawaited;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_online_client.dart';
import 'package:ludo/src/net/ludo_online_controller.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/home_lobby_screen.dart';
import 'package:ludo/src/state/ludo_profile_settings.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';

import '../net/ludo_test_support.dart';
import '../state/ludo_store_test_support.dart';

Widget _wrap(Widget child) =>
    MaterialApp(theme: ThemeData(useMaterial3: true), home: child);

/// Taps a lobby mode tile. The lobby scrolls when the viewport is too short
/// for the tiles (this suite's default 800x600), so bring it into view first.
Future<void> _tapTile(WidgetTester tester, String title) async {
  await tester.ensureVisible(find.text(title));
  await tester.pump();
  await tester.tap(find.text(title));
}

/// Pumps past a continuously-animating widget (a live `FlameGame`, an
/// indeterminate `CircularProgressIndicator`) without ever calling
/// `pumpAndSettle`, which would hang on either — mirrors
/// `game_board_screen_test.dart`'s own `_pumpGame` helper. Each `step`
/// advances the fake-async clock enough to fire any pending
/// `Future.delayed`-based poll tick this test is waiting on.
Future<void> _pumpTicks(
  WidgetTester tester, {
  Duration step = const Duration(milliseconds: 20),
  int times = 10,
}) async {
  for (var i = 0; i < times; i++) {
    await tester.pump(step);
  }
}

/// Wraps a [QueueLudoTransport], holding any `.../join` response until
/// [gate] completes, to observe the in-flight "Joining..." indicator.
final class _GatedJoinTransport implements LudoHttpTransport {
  _GatedJoinTransport(this.inner, this.gate);

  final QueueLudoTransport inner;
  final Completer<LudoHttpResponse> gate;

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
    if (ludoRequestKey(method, uri).endsWith('/join')) return gate.future;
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

/// Holds the response for every request whose key equals [gatedKey] until
/// [gate] completes, to observe an in-flight progress indicator.
final class _GatedKeyTransport implements LudoHttpTransport {
  _GatedKeyTransport(this.inner, this.gatedKey, this.gate);

  final QueueLudoTransport inner;
  final String gatedKey;
  final Completer<LudoHttpResponse> gate;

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
    if (ludoRequestKey(method, uri) == gatedKey) return gate.future;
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

LudoProfileSettings _testProfile() =>
    LudoProfileSettings(name: 'Rae', avatarId: 'red-face');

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
  _FakeUser? _user;

  @override
  LudoFirebaseUser? get currentUser => _user;

  @override
  Future<LudoFirebaseUser> signInAnonymously() async =>
      _user ??= _FakeUser('uid-1');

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

Map<String, Object?> _player({
  required int seat,
  required String subject,
  String color = 'red',
}) => {
  'seat': seat,
  'subject': subject,
  'color': color,
  'tokens': const <Object?>[],
  'capture_count': 0,
};

Map<String, Object?> _matchStateWire({
  String matchId = 'match-1',
  List<Map<String, Object?>>? players,
}) => {
  'match_id': matchId,
  'environment': 'debug',
  'mode': 'classic',
  'status': 'active',
  'players':
      players ??
      [
        _player(seat: 0, subject: 'uid-1', color: 'red'),
        _player(seat: 1, subject: 'uid-2', color: 'yellow'),
      ],
  'current_player_index': 0,
  'phase': 'awaiting_roll',
  'current_roll': null,
  'consecutive_sixes': 0,
  'winner_order': const <Object?>[],
  'deadline_at': null,
  'updated_at': '2026-01-01T00:00:00.000Z',
};

Map<String, Object?> _roomWire({required String status, String? matchId}) => {
  'room_code': 'ABC123',
  'environment': 'debug',
  'owner_subject': 'uid-1',
  'mode': 'classic',
  'seat_target': 2,
  'status': status,
  'match_id': matchId,
  'created_at': '2026-01-01T00:00:00.000Z',
  'expires_at': '2026-01-02T00:00:00.000Z',
};

Map<String, Object?> _ticketWire({
  required String status,
  String? matchedMatchId,
}) => {
  'ticket_id': 'ticket-1',
  'environment': 'debug',
  'subject': 'uid-1',
  'mode': 'classic',
  'seat_target': 2,
  'status': status,
  'matched_match_id': matchedMatchId,
  'created_at': '2026-01-01T00:00:00.000Z',
  'expires_at': '2026-01-01T00:05:00.000Z',
};

/// Builds a test [LudoOnlineClient] on a fast poll interval, wired to
/// [transport] — never a real Firebase channel or the network.
LudoOnlineClient _onlineClient(LudoHttpTransport transport) {
  final gateway = LudoGateway(config: _config(), transport: transport);
  final authController = LudoAuthController(
    gateway: gateway,
    firebaseAuth: _FakeFirebaseAuth(),
    googleSignIn: _FakeGoogleSignIn(),
  );
  return LudoOnlineClient(
    gateway: gateway,
    authController: authController,
    onlineController: LudoOnlineController(
      gateway: gateway,
      authController: authController,
      telemetry: LudoTelemetry(),
      pollInterval: const Duration(milliseconds: 5),
    ),
  );
}

/// `GET wallet`/`GET profile` fixtures for a server with coin tables on: the
/// tier picker is hidden unless the wallet says `coin_tables_enabled`.
Map<String, List<LudoHttpResponse>> _coinTablesOnWallet() => {
  'GET wallet': [
    jsonResponse({'coins': 100000, 'diamonds': 0, 'coin_tables_enabled': true}),
  ],
  'GET profile': [
    jsonResponse({'level': 1, 'xp': 0, 'xpRequiredForNextLevel': 100}),
  ],
};

/// A wallet on [client]'s gateway, as the lobby derives for a resolved client.
LudoWalletState _walletFor(LudoOnlineClient client) => LudoWalletState(
  gateway: client.gateway,
  authController: client.authController,
);

void main() {
  test('ensureLudoFirebaseInitialized degrades to false with no Firebase config, never throwing', () async {
    // No `TestDefaultBinaryMessengerBinding` mock is installed for
    // `plugins.flutter.io/firebase_core` anywhere in this suite, so this
    // call takes the exact "no config present" path a real device build
    // with a missing `google-services.json` would.
    final available = await ensureLudoFirebaseInitialized();
    expect(available, isFalse);
  });

  testWidgets(
    'home lobby boots and shows Online/Play with Friends as unavailable, never crashing',
    (tester) async {
      // Mirrors `main.dart`'s guarded, fire-and-forget bootstrap: nothing
      // in this pump awaits or depends on its result.
      unawaited(ensureLudoFirebaseInitialized());

      await tester.pumpWidget(_wrap(HomeLobbyScreen(profile: _testProfile())));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(find.text('Computer'), findsOneWidget);
      expect(find.text('Pass N Play'), findsOneWidget);
      expect(find.text('Play with Friends'), findsOneWidget);
      expect(find.text('Online'), findsOneWidget);
      expect(find.text('Not available yet'), findsNWidgets(2));
      expect(find.text('Coming soon'), findsNWidgets(2));

      // Tapping either disabled tile does nothing: no navigation, no
      // exception, no pending timers/animations left running.
      await _tapTile(tester, 'Online');
      await tester.pump();
      expect(tester.takeException(), isNull);
      expect(find.byType(HomeLobbyScreen), findsOneWidget);

      await _tapTile(tester, 'Play with Friends');
      await tester.pump();
      expect(tester.takeException(), isNull);
      expect(find.byType(HomeLobbyScreen), findsOneWidget);
    },
  );

  testWidgets('the lobby tiles are enabled once an online client resolves', (
    tester,
  ) async {
    final transport = QueueLudoTransport({});
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          profile: _testProfile(),
          onlineClient: _onlineClient(transport),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Coming soon'), findsNothing);
    expect(find.text('Create or join a room'), findsOneWidget);
    expect(find.text('Random matchmaking'), findsOneWidget);
  });

  testWidgets('joining a room by code reaches the board', (tester) async {
    final transport = QueueLudoTransport({
      'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
      'POST session': [jsonResponse(_sessionResponse())],
      'POST rooms/ABC123/join': [
        jsonResponse({
          'room': _roomWire(status: 'matched', matchId: 'match-1'),
          'match_state': _matchStateWire(),
          'idempotent': false,
        }),
      ],
    });
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          profile: _testProfile(),
          onlineClient: _onlineClient(transport),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await _tapTile(tester, 'Play with Friends');
    await tester.pumpAndSettle();
    await tester.tap(find.text('Join Room'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const Key('friends-setup-code-field')),
      'abc123',
    );
    await tester.tap(find.byKey(const Key('friends-setup-join-button')));
    // Not `pumpAndSettle`: the pushed `GameBoardScreen` hosts a live
    // `FlameGame` that reschedules every frame, so `pumpAndSettle` would
    // hang (mirrors `game_board_screen_test.dart`'s own `_pumpGame`).
    await _pumpTicks(tester);

    expect(find.byType(GameBoardScreen), findsOneWidget);
    expect(
      transport.requests.any((r) => r.$1 == 'POST rooms/ABC123/join'),
      isTrue,
    );
  });

  Future<void> joinWithError(
    WidgetTester tester,
    QueueLudoTransport transport,
  ) async {
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          profile: _testProfile(),
          onlineClient: _onlineClient(transport),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await _tapTile(tester, 'Play with Friends');
    await tester.pumpAndSettle();
    await tester.tap(find.text('Join Room'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const Key('friends-setup-code-field')),
      'abc123',
    );
    await tester.tap(find.byKey(const Key('friends-setup-join-button')));
    await tester.pumpAndSettle();
  }

  testWidgets('joining a full room shows a clear "full or started" message and '
      'dismisses the joining indicator', (tester) async {
    final transport = QueueLudoTransport({
      'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
      'POST session': [jsonResponse(_sessionResponse())],
      'POST rooms/ABC123/join': [
        jsonResponse(
          ludoFixtureError('ludo_match_not_joinable', statusCode: 409),
          statusCode: 409,
        ),
      ],
    });
    await joinWithError(tester, transport);

    expect(find.text('Join failed'), findsWidgets);
    expect(
      find.textContaining('already full or its match has started'),
      findsOneWidget,
    );
    expect(find.byKey(const Key('room-joining-dialog')), findsNothing);
  });

  testWidgets('a join request in flight shows a Joining indicator', (
    tester,
  ) async {
    final gate = Completer<LudoHttpResponse>();
    final transport = _GatedJoinTransport(
      QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
      }),
      gate,
    );
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          profile: _testProfile(),
          onlineClient: _onlineClient(transport),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await _tapTile(tester, 'Play with Friends');
    await tester.pumpAndSettle();
    await tester.tap(find.text('Join Room'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const Key('friends-setup-code-field')),
      'abc123',
    );
    await tester.tap(find.byKey(const Key('friends-setup-join-button')));
    await _pumpTicks(tester);

    expect(find.byKey(const Key('room-joining-dialog')), findsOneWidget);

    gate.complete(
      jsonResponse(
        ludoFixtureError('ludo_room_not_found', statusCode: 404),
        statusCode: 404,
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('room-joining-dialog')), findsNothing);
    expect(find.textContaining("doesn't exist"), findsOneWidget);
  });

  testWidgets('creating a room and waiting reaches the board once it fills', (
    tester,
  ) async {
    final transport = QueueLudoTransport({
      'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
      'POST session': [jsonResponse(_sessionResponse())],
      'POST rooms': [
        jsonResponse({
          'room': _roomWire(status: 'waiting'),
          'invite_link': 'w3dev-ludo://room/ABC123',
          'idempotent': false,
        }),
      ],
      'GET rooms/ABC123': [
        jsonResponse({'room': _roomWire(status: 'waiting')}),
        jsonResponse({
          'room': _roomWire(status: 'matched', matchId: 'match-1'),
        }),
      ],
      'GET matches/match-1': [
        jsonResponse({'match_state': _matchStateWire()}),
      ],
    });
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          profile: _testProfile(),
          onlineClient: _onlineClient(transport),
          shareInviteLink: (_) async {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    await _tapTile(tester, 'Play with Friends');
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('friends-setup-create-button')));
    // Not `pumpAndSettle` from here on: the room-fill wait shows a
    // continuously-animating `CircularProgressIndicator`
    // (`MatchmakingSearchScreen`), and the eventual `GameBoardScreen`
    // hosts a live `FlameGame` — both reschedule every frame, so
    // `pumpAndSettle` would hang on either. Bounded pumps advance the
    // fake clock enough to fire the room-fill poll's `Future.delayed`
    // ticks (5ms interval) instead.
    await _pumpTicks(tester);

    expect(find.byType(GameBoardScreen), findsOneWidget);
  });

  testWidgets(
    'cancelling a matchmaking search sends the cancel call and returns to the lobby',
    (tester) async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'POST matchmaking/tickets': [
          jsonResponse({
            'ticket': _ticketWire(status: 'searching'),
            'idempotent': false,
          }),
        ],
        // Generously over-provisioned: exactly how many poll ticks land
        // before `cancel()` actually takes effect depends on fake-async
        // timing, not this test's business — see `_pumpTicks`'s doc
        // comment above.
        'GET matchmaking/tickets/ticket-1': [
          for (var i = 0; i < 50; i++)
            jsonResponse({'ticket': _ticketWire(status: 'searching')}),
        ],
        'DELETE matchmaking/tickets/ticket-1': [
          jsonResponse({'ticket': _ticketWire(status: 'cancelled')}),
        ],
      });
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            onlineClient: _onlineClient(transport),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await _tapTile(tester, 'Online');
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('online-setup-find-match-button')));
      // Not `pumpAndSettle`: the search screen's `CircularProgressIndicator`
      // animates continuously. A couple of bounded ticks are enough to let
      // the ticket-create call and its first poll land before cancelling.
      await _pumpTicks(tester, times: 4);
      expect(find.text('Finding players...'), findsOneWidget);

      await tester.tap(find.byKey(const Key('matchmaking-cancel-button')));
      await _pumpTicks(tester);

      expect(find.byType(GameBoardScreen), findsNothing);
      expect(find.text('Finding players...'), findsNothing);
      expect(
        transport.requests.any(
          (r) => r.$1 == 'DELETE matchmaking/tickets/ticket-1',
        ),
        isTrue,
      );
    },
  );

  group('create room feedback (ludo-e2e S2)', () {
    Future<void> openCreate(
      WidgetTester tester,
      LudoHttpTransport transport, {
      bool coinTablesOn = false,
    }) async {
      final client = _onlineClient(transport);
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            onlineClient: client,
            wallet: coinTablesOn ? _walletFor(client) : null,
            shareInviteLink: (_) async {},
          ),
        ),
      );
      await tester.pumpAndSettle();
      await _tapTile(tester, 'Play with Friends');
      await tester.pumpAndSettle();
    }

    testWidgets('a create request in flight shows a Creating room dialog, '
        'and a failure shows a themed error instead of the bare lobby', (
      tester,
    ) async {
      final gate = Completer<LudoHttpResponse>();
      final transport = _GatedKeyTransport(
        QueueLudoTransport({
          'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
          'POST session': [jsonResponse(_sessionResponse())],
        }),
        'POST rooms',
        gate,
      );
      await openCreate(tester, transport);
      await tester.tap(find.byKey(const Key('friends-setup-create-button')));
      await _pumpTicks(tester);

      expect(find.byKey(const Key('room-creating-dialog')), findsOneWidget);
      expect(find.text('Creating room...'), findsWidgets);

      gate.complete(
        jsonResponse(
          ludoFixtureError('ludo_unavailable', statusCode: 503),
          statusCode: 503,
        ),
      );
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(find.byKey(const Key('room-creating-dialog')), findsNothing);
      expect(find.text('Create failed'), findsWidgets);
      expect(find.textContaining("Couldn't create the room"), findsOneWidget);

      await tester.tap(find.byKey(const Key('room-create-error-ok-button')));
      await tester.pumpAndSettle();
      expect(find.text('Create failed'), findsNothing);
      expect(find.byType(HomeLobbyScreen), findsOneWidget);
    });

    testWidgets('an unaffordable coin room says so', (tester) async {
      final transport = QueueLudoTransport({
        ..._coinTablesOnWallet(),
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'POST rooms': [
          jsonResponse(
            ludoFixtureError('ludo_insufficient_balance', statusCode: 422),
            statusCode: 422,
          ),
        ],
      });
      await openCreate(tester, transport, coinTablesOn: true);
      await tester.tap(find.byKey(const Key('friends-setup-coin-tier-high')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('friends-setup-create-button')));
      await tester.pumpAndSettle();

      expect(find.textContaining("don't have enough coins"), findsOneWidget);
      final body =
          transport.requests.firstWhere((r) => r.$1 == 'POST rooms').$2 as Map;
      expect(body['coin_tier'], 'high');
    });

    testWidgets('a coin room carries coin_tier and still reaches the board', (
      tester,
    ) async {
      final transport = QueueLudoTransport({
        ..._coinTablesOnWallet(),
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'POST rooms': [
          jsonResponse({
            'room': _roomWire(status: 'waiting'),
            'invite_link': 'w3dev-ludo://room/ABC123',
            'idempotent': false,
          }),
        ],
        'GET rooms/ABC123': [
          jsonResponse({
            'room': _roomWire(status: 'matched', matchId: 'match-1'),
          }),
        ],
        'GET matches/match-1': [
          jsonResponse({'match_state': _matchStateWire()}),
        ],
      });
      await openCreate(tester, transport, coinTablesOn: true);
      await tester.tap(find.byKey(const Key('friends-setup-coin-tier-low')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('friends-setup-create-button')));
      await _pumpTicks(tester);

      expect(find.byType(GameBoardScreen), findsOneWidget);
      final body =
          transport.requests.firstWhere((r) => r.$1 == 'POST rooms').$2 as Map;
      expect(body['coin_tier'], 'low');
    });
  });

  testWidgets('joining a coin room without enough coins explains why', (
    tester,
  ) async {
    final transport = QueueLudoTransport({
      'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
      'POST session': [jsonResponse(_sessionResponse())],
      'POST rooms/ABC123/join': [
        jsonResponse(
          ludoFixtureError('ludo_insufficient_balance', statusCode: 422),
          statusCode: 422,
        ),
      ],
    });
    await joinWithError(tester, transport);

    expect(find.text('Join failed'), findsWidgets);
    expect(find.textContaining("don't have enough coins"), findsOneWidget);
    expect(find.textContaining("Couldn't join that room"), findsNothing);
  });

  testWidgets('joining an old coin room with coin tables off says so', (
    tester,
  ) async {
    final transport = QueueLudoTransport({
      'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
      'POST session': [jsonResponse(_sessionResponse())],
      'POST rooms/ABC123/join': [
        jsonResponse(
          ludoFixtureError('ludo_coin_tables_disabled', statusCode: 403),
          statusCode: 403,
        ),
      ],
    });
    await joinWithError(tester, transport);

    expect(find.text('Join failed'), findsWidgets);
    expect(find.textContaining("Coin tables aren't available"), findsOneWidget);
    expect(find.textContaining('Check your connection'), findsNothing);
  });

  testWidgets('a coin ticket the server retired says coin tables are off', (
    tester,
  ) async {
    final transport = QueueLudoTransport({
      ..._coinTablesOnWallet(),
      'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
      'POST session': [jsonResponse(_sessionResponse())],
      'POST matchmaking/tickets': [
        jsonResponse({
          'ticket': _ticketWire(status: 'searching'),
          'idempotent': false,
        }),
      ],
      'GET matchmaking/tickets/ticket-1': [
        jsonResponse({'ticket': _ticketWire(status: 'expired')}),
      ],
    });
    final client = _onlineClient(transport);
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          profile: _testProfile(),
          onlineClient: client,
          wallet: _walletFor(client),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await _tapTile(tester, 'Online');
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('online-setup-coin-tier-mid')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('online-setup-find-match-button')));
    await _pumpTicks(tester);

    expect(find.byKey(const Key('matchmaking-failed-message')), findsOneWidget);
    expect(find.textContaining("Coin tables aren't available"), findsOneWidget);
    expect(find.textContaining('Check your connection'), findsNothing);
  });

  testWidgets('Online with a coin tier queues at that table', (tester) async {
    final transport = QueueLudoTransport({
      ..._coinTablesOnWallet(),
      'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
      'POST session': [jsonResponse(_sessionResponse())],
      'POST matchmaking/tickets': [
        jsonResponse({
          'ticket': _ticketWire(status: 'searching'),
          'idempotent': false,
        }),
      ],
      'GET matchmaking/tickets/ticket-1': [
        jsonResponse({
          'ticket': _ticketWire(status: 'matched', matchedMatchId: 'match-1'),
        }),
      ],
      'GET matches/match-1': [
        jsonResponse({'match_state': _matchStateWire()}),
      ],
    });
    final client = _onlineClient(transport);
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          profile: _testProfile(),
          onlineClient: client,
          wallet: _walletFor(client),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await _tapTile(tester, 'Online');
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('online-setup-coin-tier-mid')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('online-setup-find-match-button')));
    await _pumpTicks(tester);

    expect(find.byType(GameBoardScreen), findsOneWidget);
    final body =
        transport.requests
                .firstWhere((r) => r.$1 == 'POST matchmaking/tickets')
                .$2
            as Map;
    expect(body['coin_tier'], 'mid');
  });

  testWidgets('a matched search survives a server blip and reaches the board '
      '(no "Couldn\'t reach the server" card)', (tester) async {
    final transport = QueueLudoTransport({
      'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
      'POST session': [jsonResponse(_sessionResponse())],
      'POST matchmaking/tickets': [
        jsonResponse({
          'ticket': _ticketWire(status: 'searching'),
          'idempotent': false,
        }),
      ],
      'GET matchmaking/tickets/ticket-1': [
        jsonResponse(
          ludoFixtureError('ludo_unavailable', statusCode: 503),
          statusCode: 503,
        ),
        for (var i = 0; i < 2; i++)
          jsonResponse({
            'ticket': _ticketWire(status: 'matched', matchedMatchId: 'match-1'),
          }),
      ],
      'GET matches/match-1': [
        jsonResponse(
          ludoFixtureError('ludo_unavailable', statusCode: 500),
          statusCode: 500,
        ),
        jsonResponse({'match_state': _matchStateWire()}),
      ],
    });
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          profile: _testProfile(),
          onlineClient: _onlineClient(transport),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await _tapTile(tester, 'Online');
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('online-setup-find-match-button')));
    await _pumpTicks(tester, times: 20);

    expect(find.text("Couldn't reach the server"), findsNothing);
    expect(find.byType(GameBoardScreen), findsOneWidget);
  });

  testWidgets('returning from an online flow refreshes the wallet', (
    tester,
  ) async {
    final store = StoreHarness.create();
    await tester.pumpWidget(
      _wrap(
        HomeLobbyScreen(
          profile: _testProfile(),
          onlineClient: _onlineClient(QueueLudoTransport({})),
          wallet: store.wallet,
        ),
      ),
    );
    await tester.pumpAndSettle();
    final before = store.transport.requestsFor('GET wallet').length;

    await _tapTile(tester, 'Online');
    await tester.pumpAndSettle();
    // Dismiss the sheet without choosing: the flow ends, the lobby is back.
    await tester.tapAt(const Offset(10, 10));
    await tester.pumpAndSettle();

    // One refresh as the sheet opens (fresh balance for the tier picker),
    // one once the player is back on the lobby.
    expect(store.transport.requestsFor('GET wallet').length, before + 2);
  });
}
