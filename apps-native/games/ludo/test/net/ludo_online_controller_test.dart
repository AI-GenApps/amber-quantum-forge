// Tests for task 26's `LudoOnlineController`: room create/join, room-fill
// polling, and matchmaking search (matched, cancelled, and bot-filled
// outcomes) — all against `QueueLudoTransport`, never the network or a
// real auth controller's Firebase dependency (the underlying
// `LudoAuthController` is driven by the same fake Firebase gateways
// `ludo_auth_controller_test.dart` uses).
import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:platform_core/platform_core.dart'
    show FixedClock, MemoryTelemetrySink;

import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_match_models.dart';
import 'package:ludo/src/net/ludo_net_log.dart';
import 'package:ludo/src/net/ludo_online_controller.dart';
import 'package:ludo/src/net/ludo_wire_json.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';

import 'ludo_test_support.dart';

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

Map<String, Object?> _sessionResponse({
  String gameToken = 'game-token-1',
  int expiresIn = 300,
}) => {
  'contract_version': 'ludo.v1',
  'game_token': gameToken,
  'app_id': 'ludo',
  'environment': 'debug',
  'subject': 'uid-1',
  'expires_in': expiresIn,
};

/// Session responses whose token is already inside the auth controller's
/// 30s refresh margin, so every `ensureGameToken` call mints a fresh one —
/// standing in for a wait that outlives the 300s game-token lifetime.
List<LudoHttpResponse> _shortLivedSessions(int count) => [
  for (var i = 1; i <= count; i++)
    jsonResponse(_sessionResponse(gameToken: 'game-token-$i', expiresIn: 30)),
];

LudoHttpResponse _apiError(String code, int status) => jsonResponse(
  ludoFixtureError(code, statusCode: status),
  statusCode: status,
);

List<String?> _bearersFor(QueueLudoTransport transport, String key) => [
  for (final request in transport.requests)
    if (request.$1 == key) request.$3,
];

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
  String status = 'active',
  int? yourSeat,
}) => {
  if (yourSeat != null) 'your_seat': yourSeat,
  'match_id': matchId,
  'environment': 'debug',
  'mode': 'classic',
  'status': status,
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

/// Holds every `POST matchmaking/tickets` response until [releaseCreate]
/// completes, standing in for a create still on the wire when the user taps
/// Cancel (the server pairs inline, so it may come back matched).
///
/// The ticket lookup-by-key path carries the client's generated key, so it
/// is recorded in [lookedUpKeys] and served from the fixed fixture key
/// `GET matchmaking/tickets/by-key/KEY`. With [loseCreateResponse] the
/// create reaches the server (its fixture is consumed) but the client sees
/// a transport timeout instead of the response.
final class _GatedCreateTransport implements LudoHttpTransport {
  _GatedCreateTransport(
    Map<String, List<LudoHttpResponse>> responses, {
    this.loseCreateResponse = false,
  }) : _inner = QueueLudoTransport(responses);

  final QueueLudoTransport _inner;
  final bool loseCreateResponse;
  final lookedUpKeys = <String>[];

  List<(String, Object?, String?)> get requests => _inner.requests;

  List<Object?> get createKeys => [
    for (final request in requests)
      if (request.$1 == 'POST matchmaking/tickets')
        (request.$2 as Map)['idempotency_key'],
  ];

  final releaseCreate = Completer<void>();
  final createSent = Completer<void>();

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
    final isCreate = ludoRequestKey(method, uri) == 'POST matchmaking/tickets';
    if (isCreate) {
      if (!createSent.isCompleted) createSent.complete();
      await releaseCreate.future;
    }
    var target = uri;
    const byKey = '/matchmaking/tickets/by-key/';
    final at = uri.path.indexOf(byKey);
    if (at >= 0) {
      lookedUpKeys.add(
        Uri.decodeComponent(uri.path.substring(at + byKey.length)),
      );
      target = uri.replace(
        path: '${uri.path.substring(0, at + byKey.length)}KEY',
      );
    }
    final response = await _inner.send(
      method: method,
      uri: target,
      headers: headers,
      body: body,
      timeout: timeout,
      maxRequestBytes: maxRequestBytes,
      maxResponseBytes: maxResponseBytes,
    );
    if (isCreate && loseCreateResponse) {
      throw const LudoTransportException('timed out');
    }
    return response;
  }
}

/// Builds a controller wired to [transport], authenticating (guest,
/// `uid-1`) lazily on its first gateway call, exactly as production does.
LudoOnlineController _controller(
  LudoHttpTransport transport, {
  MemoryTelemetrySink? sink,
  int transientFailureBudget = 5,
}) {
  final gateway = LudoGateway(config: _config(), transport: transport);
  final authController = LudoAuthController(
    gateway: gateway,
    firebaseAuth: _FakeFirebaseAuth(),
    googleSignIn: _FakeGoogleSignIn(),
  );
  return LudoOnlineController(
    gateway: gateway,
    authController: authController,
    telemetry: LudoTelemetry(
      clock: FixedClock(DateTime.utc(2026, 1, 1, 12)),
      sink: sink ?? MemoryTelemetrySink(),
    ),
    pollInterval: const Duration(milliseconds: 5),
    transientFailureBudget: transientFailureBudget,
  );
}

void main() {
  test('createRoom decodes the room and records ludo_room_created', () async {
    final sink = MemoryTelemetrySink();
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
    });
    final controller = _controller(transport, sink: sink);

    final created = await controller.createRoom(
      mode: LudoMode.classic,
      seatTarget: 2,
    );
    expect(created.roomCode, 'ABC123');
    expect(created.inviteLink, 'w3dev-ludo://room/ABC123');
    expect(sink.events.single.name, 'ludo_room_created');
    expect(sink.events.single.fields['rule_version'], 'classic');
    expect(sink.events.single.fields['score'], 2);
  });

  test('joinRoom decodes the match and records ludo_room_joined', () async {
    final sink = MemoryTelemetrySink();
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
    final controller = _controller(transport, sink: sink);

    final ready = await controller.joinRoom(roomCode: 'ABC123');
    expect(ready.matchId, 'match-1');
    expect(ready.localSeat, 0);
    expect(sink.events.single.name, 'ludo_room_joined');
  });

  test(
    'joinRoom finds the local seat by your_seat, not by the subject',
    () async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'POST rooms/ABC123/join': [
          jsonResponse({
            'room': _roomWire(status: 'matched', matchId: 'match-1'),
            // The own-seat subject is deliberately not the signed-in uid: only
            // `your_seat` says which seat is ours.
            'match_state': _matchStateWire(
              yourSeat: 1,
              players: [
                _player(seat: 0, subject: 'seat_0000000000000000'),
                _player(
                  seat: 1,
                  subject: 'seat_1111111111111111',
                  color: 'yellow',
                ),
              ],
            ),
            'idempotent': false,
          }),
        ],
      });
      final controller = _controller(transport);

      final ready = await controller.joinRoom(roomCode: 'ABC123');
      expect(ready.localSeat, 1);
    },
  );

  test(
    'joinRoom sends the profile name as display_name, and nothing when absent',
    () async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'POST rooms/ABC123/join': [
          for (var i = 0; i < 2; i++)
            jsonResponse({
              'room': _roomWire(status: 'matched', matchId: 'match-1'),
              'match_state': _matchStateWire(),
              'idempotent': false,
            }),
        ],
        'POST rooms': [
          jsonResponse({
            'room': _roomWire(status: 'waiting'),
            'invite_link': 'w3dev-ludo://room/ABC123',
            'idempotent': false,
          }),
        ],
      });
      final controller = _controller(transport);

      await controller.joinRoom(roomCode: 'ABC123', profileName: 'Asha');
      await controller.joinRoom(roomCode: 'ABC123');
      await controller.createRoom(
        mode: LudoMode.classic,
        seatTarget: 2,
        profileName: 'Asha',
      );
      final joinBodies = [
        for (final request in transport.requests)
          if (request.$1 == 'POST rooms/ABC123/join') request.$2,
      ];
      expect(joinBodies.first, containsPair('display_name', 'Asha'));
      expect(joinBodies.last, isNot(contains('display_name')));
      final createRequest = transport.requests.firstWhere(
        (request) => request.$1 == 'POST rooms',
      );
      final createBody = createRequest.$2;
      expect(createBody, containsPair('display_name', 'Asha'));
    },
  );

  test(
    'awaitRoomFilled polls until matched, then fetches match state',
    () async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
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
      final controller = _controller(transport);

      final wait = controller.awaitRoomFilled(roomCode: 'ABC123');
      final ready = await wait.result;
      expect(ready.matchId, 'match-1');
      expect(ready.localSeat, 0);
    },
  );

  test('startMatchmaking records ludo_matchmaking_started, then matched with no bot fill', () async {
    final sink = MemoryTelemetrySink();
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
        jsonResponse({'ticket': _ticketWire(status: 'searching')}),
        jsonResponse({
          'ticket': _ticketWire(status: 'matched', matchedMatchId: 'match-1'),
        }),
      ],
      'GET matches/match-1': [
        jsonResponse({'match_state': _matchStateWire()}),
      ],
    });
    final controller = _controller(transport, sink: sink);

    final wait = controller.startMatchmaking(
      mode: LudoMode.classic,
      seatTarget: 2,
    );
    final ready = await wait.result;
    expect(ready.matchId, 'match-1');
    expect(ready.localSeat, 0);

    final names = sink.events.map((e) => e.name).toList();
    expect(names, ['ludo_matchmaking_started', 'ludo_matchmaking_matched']);
    expect(names, isNot(contains('ludo_bot_fill_triggered')));
  });

  test('startMatchmaking records no client-side bot fill: the server reports bot_filled', () async {
    final sink = MemoryTelemetrySink();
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
        jsonResponse({
          'ticket': _ticketWire(status: 'matched', matchedMatchId: 'match-1'),
        }),
      ],
      'GET matches/match-1': [
        jsonResponse({
          'match_state': _matchStateWire(
            players: [
              _player(seat: 0, subject: 'uid-1', color: 'red'),
              _player(
                seat: 1,
                subject: 'seat_1111111111111111',
                color: 'yellow',
              ),
            ],
          ),
        }),
      ],
    });
    final controller = _controller(transport, sink: sink);

    final wait = controller.startMatchmaking(
      mode: LudoMode.classic,
      seatTarget: 2,
    );
    await wait.result;

    // The seat is opaque to the client, which cannot tell a bot from a
    // human; bot fills are counted by the server's own telemetry.
    expect(
      sink.events.map((e) => e.name),
      isNot(contains('ludo_bot_fill_triggered')),
    );
  });

  test('cancelling a matchmaking search sends the cancel gateway call and leaves no orphaned ticket', () async {
    final transport = QueueLudoTransport({
      'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
      'POST session': [jsonResponse(_sessionResponse())],
      'POST matchmaking/tickets': [
        jsonResponse({
          'ticket': _ticketWire(status: 'searching'),
          'idempotent': false,
        }),
      ],
      // Generously over-provisioned: real timing (this test uses a real
      // 5ms poll interval, not fake-async) means exactly how many poll
      // ticks land before `cancel()` takes effect can vary under load —
      // that variance isn't this test's business, only that the cancel
      // call is made and no exception escapes.
      'GET matchmaking/tickets/ticket-1': [
        for (var i = 0; i < 50; i++)
          jsonResponse({'ticket': _ticketWire(status: 'searching')}),
      ],
      'DELETE matchmaking/tickets/ticket-1': [
        jsonResponse({'ticket': _ticketWire(status: 'cancelled')}),
      ],
    });
    final controller = _controller(transport);

    final wait = controller.startMatchmaking(
      mode: LudoMode.classic,
      seatTarget: 2,
    );
    // Give the ticket-create call (and its first poll tick) a moment to
    // land before cancelling, mirroring a user tapping Cancel mid-search.
    await Future<void>.delayed(const Duration(milliseconds: 20));
    await wait.cancel();

    await expectLater(wait.result, throwsA(isA<StateError>()));
    expect(
      transport.requests.any(
        (r) => r.$1 == 'DELETE matchmaking/tickets/ticket-1',
      ),
      isTrue,
    );
  });

  group('resilient waits (ludo-e2e S2/S11)', () {
    test('awaitRoomFilled re-mints the game token on every poll', () async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': _shortLivedSessions(3),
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
      final controller = _controller(transport);

      final ready = await controller.awaitRoomFilled(roomCode: 'ABC123').result;

      expect(_bearersFor(transport, 'GET rooms/ABC123'), [
        'Bearer game-token-1',
        'Bearer game-token-2',
      ]);
      expect(ready.gameToken, 'game-token-2');
      expect(_bearersFor(transport, 'GET matches/match-1'), [
        'Bearer game-token-2',
      ]);
    });

    test(
      'awaitRoomFilled rides out 503/401/429 blips and still matches',
      () async {
        final transport = QueueLudoTransport({
          'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
          'POST session': [jsonResponse(_sessionResponse())],
          'GET rooms/ABC123': [
            _apiError('ludo_unavailable', 503),
            _apiError('unauthorized', 401),
            _apiError('rate_limited', 429),
            jsonResponse({'room': _roomWire(status: 'waiting')}),
            jsonResponse({
              'room': _roomWire(status: 'matched', matchId: 'match-1'),
            }),
            // The match fetch after `matched` is retried too: the room is
            // re-read (still matched) before the second fetch.
            jsonResponse({
              'room': _roomWire(status: 'matched', matchId: 'match-1'),
            }),
          ],
          'GET matches/match-1': [
            _apiError('ludo_unavailable', 503),
            jsonResponse({'match_state': _matchStateWire()}),
          ],
        });
        final controller = _controller(transport);

        final ready = await controller
            .awaitRoomFilled(roomCode: 'ABC123')
            .result;
        expect(ready.matchId, 'match-1');
        expect(ready.localSeat, 0);
      },
    );

    test(
      'awaitRoomFilled gives up after the consecutive-failure budget',
      () async {
        final transport = QueueLudoTransport({
          'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
          'POST session': [jsonResponse(_sessionResponse())],
          'GET rooms/ABC123': [
            for (var i = 0; i < 3; i++) _apiError('ludo_unavailable', 503),
          ],
        });
        final controller = _controller(transport, transientFailureBudget: 3);

        await expectLater(
          controller.awaitRoomFilled(roomCode: 'ABC123').result,
          throwsA(
            isA<LudoApiException>().having((e) => e.statusCode, 'status', 503),
          ),
        );
        expect(_bearersFor(transport, 'GET rooms/ABC123'), hasLength(3));
      },
    );

    test('a successful poll resets the failure budget', () async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'GET rooms/ABC123': [
          _apiError('ludo_unavailable', 503),
          _apiError('ludo_unavailable', 503),
          jsonResponse({'room': _roomWire(status: 'waiting')}),
          _apiError('ludo_unavailable', 503),
          _apiError('ludo_unavailable', 503),
          jsonResponse({
            'room': _roomWire(status: 'matched', matchId: 'match-1'),
          }),
        ],
        'GET matches/match-1': [
          jsonResponse({'match_state': _matchStateWire()}),
        ],
      });
      final controller = _controller(transport, transientFailureBudget: 3);

      final ready = await controller.awaitRoomFilled(roomCode: 'ABC123').result;
      expect(ready.matchId, 'match-1');
    });

    test('a definitive 404 fails the room wait at once', () async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'GET rooms/ABC123': [
          _apiError('ludo_room_not_found', 404),
          jsonResponse({'room': _roomWire(status: 'waiting')}),
        ],
      });
      final controller = _controller(transport);

      await expectLater(
        controller.awaitRoomFilled(roomCode: 'ABC123').result,
        throwsA(
          isA<LudoApiException>().having(
            (e) => e.code,
            'code',
            'ludo_room_not_found',
          ),
        ),
      );
      expect(_bearersFor(transport, 'GET rooms/ABC123'), hasLength(1));
    });

    test('startMatchmaking re-mints the token per poll and tolerates a 500 '
        'and a failed match fetch', () async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': _shortLivedSessions(6),
        'POST matchmaking/tickets': [
          jsonResponse({
            'ticket': _ticketWire(status: 'searching'),
            'idempotent': false,
          }),
        ],
        'GET matchmaking/tickets/ticket-1': [
          _apiError('internal_error', 500),
          jsonResponse({
            'ticket': _ticketWire(status: 'matched', matchedMatchId: 'match-1'),
          }),
          jsonResponse({
            'ticket': _ticketWire(status: 'matched', matchedMatchId: 'match-1'),
          }),
        ],
        'GET matches/match-1': [
          _apiError('ludo_unavailable', 503),
          jsonResponse({'match_state': _matchStateWire()}),
        ],
      });
      final controller = _controller(transport);

      final ready = await controller
          .startMatchmaking(mode: LudoMode.classic, seatTarget: 2)
          .result;

      expect(ready.matchId, 'match-1');
      // Exactly one ticket: the create is never repeated once it landed.
      expect(_bearersFor(transport, 'POST matchmaking/tickets'), hasLength(1));
      final pollBearers = _bearersFor(
        transport,
        'GET matchmaking/tickets/ticket-1',
      );
      expect(pollBearers, hasLength(3));
      expect(pollBearers.toSet(), hasLength(3));
      expect(ready.gameToken, isNot('game-token-1'));
    });

    test('a timed-out ticket create is retried with the same idempotency '
        'key', () async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'POST matchmaking/tickets': [
          _apiError('ludo_unavailable', 503),
          jsonResponse({
            'ticket': _ticketWire(status: 'searching'),
            'idempotent': true,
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
      final controller = _controller(transport);

      await controller
          .startMatchmaking(mode: LudoMode.classic, seatTarget: 2)
          .result;

      final keys = [
        for (final request in transport.requests)
          if (request.$1 == 'POST matchmaking/tickets')
            (request.$2 as Map)['idempotency_key'],
      ];
      expect(keys, hasLength(2));
      expect(keys.toSet(), hasLength(1));
    });

    test('ludoIsTransientWaitError classifies retryable vs definitive', () {
      LudoApiException api(int status) => LudoApiException(
        statusCode: status,
        code: 'x',
        message: 'x',
        diagnosticId: 'x',
      );
      expect(
        ludoIsTransientWaitError(const LudoTransportException('t')),
        isTrue,
      );
      for (final status in [401, 408, 429, 500, 502, 503]) {
        expect(
          ludoIsTransientWaitError(api(status)),
          isTrue,
          reason: '$status',
        );
      }
      for (final status in [400, 403, 404, 409, 422]) {
        expect(
          ludoIsTransientWaitError(api(status)),
          isFalse,
          reason: '$status',
        );
      }
      expect(
        ludoIsTransientWaitError(
          const LudoAuthFailure(LudoAuthFailureReason.network, 'down'),
        ),
        isTrue,
      );
      expect(
        ludoIsTransientWaitError(
          const LudoAuthFailure(LudoAuthFailureReason.firebaseUnavailable, 'x'),
        ),
        isFalse,
      );
      expect(ludoIsTransientWaitError(StateError('not seated')), isFalse);
      expect(
        ludoIsTransientWaitError(const LudoProtocolException('bad')),
        isFalse,
      );
    });
  });

  test('createRoom and startMatchmaking forward the coin tier; free play '
      'omits it', () async {
    final transport = QueueLudoTransport({
      'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
      'POST session': [jsonResponse(_sessionResponse())],
      'POST rooms': [
        for (var i = 0; i < 2; i++)
          jsonResponse({
            'room': _roomWire(status: 'waiting'),
            'invite_link': 'w3dev-ludo://room/ABC123',
            'idempotent': false,
          }),
      ],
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
    final controller = _controller(transport);

    final staked = await controller.createRoom(
      mode: LudoMode.classic,
      seatTarget: 2,
      coinTier: LudoCoinTier.low,
    );
    expect(staked.coinTier, LudoCoinTier.low);
    await controller.createRoom(mode: LudoMode.classic, seatTarget: 2);
    await controller
        .startMatchmaking(
          mode: LudoMode.classic,
          seatTarget: 2,
          coinTier: LudoCoinTier.mid,
        )
        .result;

    final roomBodies = [
      for (final request in transport.requests)
        if (request.$1 == 'POST rooms') request.$2 as Map,
    ];
    expect(roomBodies[0]['coin_tier'], 'low');
    expect(roomBodies[1].containsKey('coin_tier'), isFalse);
    final ticketBody =
        transport.requests
                .firstWhere((r) => r.$1 == 'POST matchmaking/tickets')
                .$2
            as Map;
    expect(ticketBody['coin_tier'], 'mid');
  });

  group('board latency (ludo-e2e r4)', () {
    test('a room reported matched waits for its match to leave waiting '
        'before launching', () async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'GET rooms/ABC123': [
          for (var i = 0; i < 2; i++)
            jsonResponse({
              'room': _roomWire(status: 'matched', matchId: 'match-1'),
            }),
        ],
        'GET matches/match-1': [
          // The room row has its match id before the joiner's seat lands.
          jsonResponse({
            'match_state': _matchStateWire(
              status: 'waiting',
              players: [_player(seat: 0, subject: 'uid-1')],
            ),
          }),
          jsonResponse({'match_state': _matchStateWire()}),
        ],
      });
      final controller = _controller(transport);

      final ready = await controller.awaitRoomFilled(roomCode: 'ABC123').result;

      expect(ready.wireMatchState.status, LudoMatchStatus.active);
      expect(ready.wireMatchState.players, hasLength(2));
      expect(
        transport.requests.where((r) => r.$1 == 'GET matches/match-1'),
        hasLength(2),
      );
    });

    test(
      'cancel still ends the wait when the cancel call itself fails',
      () async {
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
            for (var i = 0; i < 50; i++)
              jsonResponse({'ticket': _ticketWire(status: 'searching')}),
          ],
          'DELETE matchmaking/tickets/ticket-1': [
            _apiError('ludo_unavailable', 503),
          ],
        });
        final controller = _controller(transport);
        final wait = controller.startMatchmaking(
          mode: LudoMode.classic,
          seatTarget: 2,
        );
        await Future<void>.delayed(const Duration(milliseconds: 20));

        await wait.cancel();

        await expectLater(
          wait.result,
          throwsA(
            isA<StateError>().having((e) => e.message, 'message', 'cancelled'),
          ),
        );
      },
    );

    test(
      'cancelling a ticket the server already matched joins that match',
      () async {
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
            jsonResponse({'ticket': _ticketWire(status: 'searching')}),
            // The cancel's follow-up read sees the match.
            jsonResponse({
              'ticket': _ticketWire(
                status: 'matched',
                matchedMatchId: 'match-1',
              ),
            }),
            for (var i = 0; i < 50; i++)
              jsonResponse({'ticket': _ticketWire(status: 'searching')}),
          ],
          'DELETE matchmaking/tickets/ticket-1': [
            _apiError('ludo_ticket_not_cancellable', 409),
          ],
          'GET matches/match-1': [
            jsonResponse({'match_state': _matchStateWire()}),
          ],
        });
        final controller = _controller(transport);
        final wait = controller.startMatchmaking(
          mode: LudoMode.classic,
          seatTarget: 2,
        );
        // Let the create and the first poll land, then cancel.
        while (!transport.requests.any(
          (r) => r.$1 == 'GET matchmaking/tickets/ticket-1',
        )) {
          await Future<void>.delayed(const Duration(milliseconds: 1));
        }

        await wait.cancel();

        final ready = await wait.result;
        expect(ready.matchId, 'match-1');
        expect(ready.localSeat, 0);
      },
    );

    test('a create that returns after cancel has its ticket cancelled on the '
        'server', () async {
      final transport = _GatedCreateTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'POST matchmaking/tickets': [
          jsonResponse({
            'ticket': _ticketWire(status: 'searching'),
            'idempotent': false,
          }),
        ],
        'DELETE matchmaking/tickets/ticket-1': [
          jsonResponse({'ticket': _ticketWire(status: 'cancelled')}),
        ],
      });
      final controller = _controller(transport);
      final wait = controller.startMatchmaking(
        mode: LudoMode.classic,
        seatTarget: 2,
        coinTier: LudoCoinTier.low,
      );
      await transport.createSent.future;

      final cancelling = wait.cancel();
      transport.releaseCreate.complete();
      await cancelling;

      await expectLater(
        wait.result,
        throwsA(
          isA<StateError>().having((e) => e.message, 'message', 'cancelled'),
        ),
      );
      expect(
        transport.requests.map((r) => r.$1),
        contains('DELETE matchmaking/tickets/ticket-1'),
      );
      // The ticket was never polled after the cancel.
      expect(
        transport.requests.map((r) => r.$1),
        isNot(contains('GET matchmaking/tickets/ticket-1')),
      );
    });

    test('a create that comes back already matched after cancel adopts the '
        'paid seat instead of abandoning it', () async {
      final transport = _GatedCreateTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'POST matchmaking/tickets': [
          jsonResponse({
            'ticket': _ticketWire(status: 'matched', matchedMatchId: 'match-1'),
            'idempotent': false,
          }),
        ],
        'DELETE matchmaking/tickets/ticket-1': [
          _apiError('ludo_ticket_not_cancellable', 409),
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
      final controller = _controller(transport);
      final wait = controller.startMatchmaking(
        mode: LudoMode.classic,
        seatTarget: 2,
        coinTier: LudoCoinTier.low,
      );
      await transport.createSent.future;

      final cancelling = wait.cancel();
      transport.releaseCreate.complete();
      await cancelling;

      final ready = await wait.result;
      expect(ready.matchId, 'match-1');
      expect(ready.localSeat, 0);
    });

    test('a create that fails after cancel and never landed ends the wait as '
        'cancelled', () async {
      final transport = _GatedCreateTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'POST matchmaking/tickets': [_apiError('ludo_unavailable', 503)],
        'GET matchmaking/tickets/by-key/KEY': [
          _apiError('ludo_ticket_not_found', 404),
        ],
      });
      final controller = _controller(transport);
      final wait = controller.startMatchmaking(
        mode: LudoMode.classic,
        seatTarget: 2,
      );
      await transport.createSent.future;

      final cancelling = wait.cancel();
      transport.releaseCreate.complete();
      await cancelling;

      await expectLater(
        wait.result,
        throwsA(
          isA<StateError>().having((e) => e.message, 'message', 'cancelled'),
        ),
      );
      expect(transport.lookedUpKeys, transport.createKeys);
      expect(
        transport.requests.map((r) => r.$1),
        isNot(contains('DELETE matchmaking/tickets/ticket-1')),
      );
    });

    group('a create whose response was lost, then cancel', () {
      _GatedCreateTransport lostCreate(
        Map<String, List<LudoHttpResponse>> more,
      ) => _GatedCreateTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        // The create lands on the server; the device only sees a timeout.
        'POST matchmaking/tickets': [
          jsonResponse({
            'ticket': _ticketWire(status: 'searching'),
            'idempotent': false,
          }),
        ],
        ...more,
      }, loseCreateResponse: true);

      Future<LudoOnlineWait> cancelAfterLostCreate(
        _GatedCreateTransport transport,
      ) async {
        final controller = _controller(transport);
        final wait = controller.startMatchmaking(
          mode: LudoMode.classic,
          seatTarget: 2,
          coinTier: LudoCoinTier.low,
        );
        await transport.createSent.future;
        final cancelling = wait.cancel();
        transport.releaseCreate.complete();
        await cancelling;
        return wait;
      }

      test('looks the ticket up by key and cancels it on the server', () async {
        final transport = lostCreate({
          'GET matchmaking/tickets/by-key/KEY': [
            jsonResponse({'ticket': _ticketWire(status: 'searching')}),
          ],
          'DELETE matchmaking/tickets/ticket-1': [
            jsonResponse({'ticket': _ticketWire(status: 'cancelled')}),
          ],
        });

        final wait = await cancelAfterLostCreate(transport);

        await expectLater(
          wait.result,
          throwsA(
            isA<StateError>().having((e) => e.message, 'message', 'cancelled'),
          ),
        );
        expect(transport.lookedUpKeys, hasLength(1));
        expect(transport.lookedUpKeys, transport.createKeys);
        expect(
          transport.requests.map((r) => r.$1),
          contains('DELETE matchmaking/tickets/ticket-1'),
        );
      });

      test(
        'adopts the match on 409 when the lost create already paired',
        () async {
          final matched = _ticketWire(
            status: 'matched',
            matchedMatchId: 'match-1',
          );
          final transport = lostCreate({
            'GET matchmaking/tickets/by-key/KEY': [
              jsonResponse({'ticket': matched}),
            ],
            'DELETE matchmaking/tickets/ticket-1': [
              _apiError('ludo_ticket_not_cancellable', 409),
            ],
            'GET matchmaking/tickets/ticket-1': [
              jsonResponse({'ticket': matched}),
            ],
            'GET matches/match-1': [
              jsonResponse({'match_state': _matchStateWire()}),
            ],
          });

          final wait = await cancelAfterLostCreate(transport);

          final ready = await wait.result;
          expect(ready.matchId, 'match-1');
          expect(ready.localSeat, 0);
          expect(transport.lookedUpKeys, transport.createKeys);
        },
      );

      test('ends as cancelled when the create never landed (404)', () async {
        final transport = lostCreate({
          'GET matchmaking/tickets/by-key/KEY': [
            _apiError('ludo_ticket_not_found', 404),
          ],
        });

        final wait = await cancelAfterLostCreate(transport);

        await expectLater(
          wait.result,
          throwsA(
            isA<StateError>().having((e) => e.message, 'message', 'cancelled'),
          ),
        );
        expect(
          transport.requests.map((r) => r.$1),
          isNot(contains('DELETE matchmaking/tickets/ticket-1')),
        );
      });
    });

    test(
      'every gateway request and wait transition logs a ludo-net line',
      () async {
        final lines = <String>[];
        final previousSink = ludoNetLogSinkForTest;
        ludoNetLogSinkForTest = lines.add;
        addTearDown(() => ludoNetLogSinkForTest = previousSink);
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
            jsonResponse({
              'ticket': _ticketWire(
                status: 'matched',
                matchedMatchId: 'match-1',
              ),
            }),
          ],
          'GET matches/match-1': [
            jsonResponse({'match_state': _matchStateWire()}),
          ],
        });
        final controller = _controller(transport);

        await controller
            .startMatchmaking(mode: LudoMode.classic, seatTarget: 2)
            .result;

        expect(
          lines,
          containsAllInOrder([
            matches(RegExp(r'^ludo-net: POST api/auth/exchange 200 \d+ms$')),
            matches(RegExp(r'^ludo-net: POST matchmaking/tickets 200 \d+ms$')),
            startsWith('ludo-net: state searching ticket=ticket-1'),
            matches(
              RegExp(r'^ludo-net: GET matchmaking/tickets/ticket-1 200 \d+ms$'),
            ),
            matches(RegExp(r'^ludo-net: GET matches/match-1 200 \d+ms$')),
            startsWith('ludo-net: state matched match=match-1 seat=0'),
          ]),
        );
      },
    );
  });
}
