// Tests for task 26's `LudoOnlineController`: room create/join, room-fill
// polling, and matchmaking search (matched, cancelled, and bot-filled
// outcomes) — all against `QueueLudoTransport`, never the network or a
// real auth controller's Firebase dependency (the underlying
// `LudoAuthController` is driven by the same fake Firebase gateways
// `ludo_auth_controller_test.dart` uses).
import 'package:flutter_test/flutter_test.dart';
import 'package:platform_core/platform_core.dart'
    show Clock, FixedClock, MemoryTelemetrySink;

import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_match_models.dart';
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
  Future<LudoFirebaseUser> linkWithGoogleCredential({
    required String googleIdToken,
    required String googleAccessToken,
  }) async => this;
}

final class _FakeFirebaseAuth implements LudoFirebaseAuthGateway {
  _FakeUser? _user;

  @override
  LudoFirebaseUser? get currentUser => _user;

  @override
  Future<LudoFirebaseUser> signInAnonymously() async =>
      _user ??= _FakeUser('uid-1');
}

final class _FakeGoogleSignIn implements LudoGoogleSignInGateway {
  @override
  Future<LudoGoogleSignInResult?> signIn() async => null;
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

Map<String, Object?> _sessionResponse({String token = 'game-token-1'}) => {
  'contract_version': 'ludo.v1',
  'game_token': token,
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

/// Builds a controller wired to [transport], authenticating (guest,
/// `uid-1`) lazily on its first gateway call, exactly as production does.
LudoOnlineController _controller(
  LudoHttpTransport transport, {
  MemoryTelemetrySink? sink,
  Clock? authClock,
  int maxTransientFailures = 5,
}) {
  final gateway = LudoGateway(config: _config(), transport: transport);
  final authController = LudoAuthController(
    gateway: gateway,
    firebaseAuth: _FakeFirebaseAuth(),
    googleSignIn: _FakeGoogleSignIn(),
    clock: authClock,
  );
  return LudoOnlineController(
    gateway: gateway,
    authController: authController,
    telemetry: LudoTelemetry(
      clock: FixedClock(DateTime.utc(2026, 1, 1, 12)),
      sink: sink ?? MemoryTelemetrySink(),
    ),
    pollInterval: const Duration(milliseconds: 5),
    maxTransientFailures: maxTransientFailures,
  );
}

/// A clock a test moves by hand, driving the auth controller's token-expiry
/// logic without sleeping.
final class _MutableClock implements Clock {
  _MutableClock(this._now);

  DateTime _now;

  void advance(Duration by) => _now = _now.add(by);

  @override
  DateTime now() => _now;
}

/// Wraps a [QueueLudoTransport] to (a) throw [LudoTransportException] for
/// the first [transportFailures] attempts of a key, and (b) run [onRequest]
/// for every attempt (used to advance a fake clock mid-wait).
final class _ScriptedTransport implements LudoHttpTransport {
  _ScriptedTransport(
    this.inner, {
    Map<String, int>? transportFailures,
    this.onRequest,
  }) : transportFailures = {...?transportFailures};

  final QueueLudoTransport inner;
  final Map<String, int> transportFailures;
  final void Function(String key)? onRequest;
  final attempts = <String, int>{};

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
    final key = ludoRequestKey(method, uri);
    attempts[key] = (attempts[key] ?? 0) + 1;
    onRequest?.call(key);
    final remaining = transportFailures[key] ?? 0;
    if (remaining > 0) {
      transportFailures[key] = remaining - 1;
      throw const LudoTransportException('connection reset');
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

LudoHttpResponse _serverError() => jsonResponse(
  ludoFixtureError('ludo_internal', statusCode: 503),
  statusCode: 503,
);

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

  test('startMatchmaking records ludo_bot_fill_triggered when a bot seat is present', () async {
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
                subject: 'bot:11111111-1111-1111-1111-111111111111',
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

    final botFillEvent = sink.events.firstWhere(
      (e) => e.name == 'ludo_bot_fill_triggered',
    );
    expect(botFillEvent.fields['score'], 1);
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

  group('wait robustness', () {
    test('a room wait that outlives the game token still completes, minting a fresh token', () async {
      final clock = _MutableClock(DateTime.utc(2026, 1, 1, 12));
      final inner = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [
          jsonResponse(_sessionResponse(token: 'game-token-1')),
          jsonResponse(_sessionResponse(token: 'game-token-2')),
        ],
        'GET rooms/ABC123': [
          jsonResponse({'room': _roomWire(status: 'waiting')}),
          jsonResponse({'room': _roomWire(status: 'waiting')}),
          jsonResponse({
            'room': _roomWire(status: 'matched', matchId: 'match-1'),
          }),
        ],
        'GET matches/match-1': [
          jsonResponse({'match_state': _matchStateWire()}),
        ],
      });
      // Each room poll "takes" 200 simulated seconds: the third poll lands
      // 400s in, past the 300s game-token TTL.
      final transport = _ScriptedTransport(
        inner,
        onRequest: (key) {
          if (key == 'GET rooms/ABC123') {
            clock.advance(const Duration(seconds: 200));
          }
        },
      );
      final controller = _controller(transport, authClock: clock);

      final ready = await controller.awaitRoomFilled(roomCode: 'ABC123').result;

      expect(ready.gameToken, 'game-token-2');
      final roomPolls = inner.requests.where((r) => r.$1 == 'GET rooms/ABC123');
      expect(roomPolls.map((r) => r.$3), [
        'Bearer game-token-1',
        'Bearer game-token-1',
        'Bearer game-token-2',
      ]);
      final matchFetch = inner.requests.singleWhere(
        (r) => r.$1 == 'GET matches/match-1',
      );
      expect(matchFetch.$3, 'Bearer game-token-2');
    });

    test(
      'a matchmaking search that outlives the game token still completes',
      () async {
        final clock = _MutableClock(DateTime.utc(2026, 1, 1, 12));
        final inner = QueueLudoTransport({
          'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
          'POST session': [
            jsonResponse(_sessionResponse(token: 'game-token-1')),
            jsonResponse(_sessionResponse(token: 'game-token-2')),
          ],
          'POST matchmaking/tickets': [
            jsonResponse({
              'ticket': _ticketWire(status: 'searching'),
              'idempotent': false,
            }),
          ],
          'GET matchmaking/tickets/ticket-1': [
            jsonResponse({'ticket': _ticketWire(status: 'searching')}),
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
        final transport = _ScriptedTransport(
          inner,
          onRequest: (key) {
            if (key == 'GET matchmaking/tickets/ticket-1') {
              clock.advance(const Duration(seconds: 400));
            }
          },
        );
        final controller = _controller(transport, authClock: clock);

        final ready = await controller
            .startMatchmaking(mode: LudoMode.classic, seatTarget: 2)
            .result;

        expect(ready.gameToken, 'game-token-2');
      },
    );

    test('a single transient failure (transport error, then a 503) does not fail the wait', () async {
      final inner = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'GET rooms/ABC123': [
          _serverError(),
          jsonResponse({
            'room': _roomWire(status: 'matched', matchId: 'match-1'),
          }),
        ],
        'GET matches/match-1': [
          jsonResponse({'match_state': _matchStateWire()}),
        ],
      });
      final transport = _ScriptedTransport(
        inner,
        transportFailures: {'GET rooms/ABC123': 1},
      );
      final controller = _controller(transport);

      final ready = await controller.awaitRoomFilled(roomCode: 'ABC123').result;

      expect(ready.matchId, 'match-1');
      // 1 transport error + 1 503 + 1 success.
      expect(transport.attempts['GET rooms/ABC123'], 3);
    });

    test('N consecutive transient failures fail the wait', () async {
      final inner = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
      });
      final transport = _ScriptedTransport(
        inner,
        transportFailures: {'GET rooms/ABC123': 100},
      );
      final controller = _controller(transport, maxTransientFailures: 3);

      final wait = controller.awaitRoomFilled(roomCode: 'ABC123');

      await expectLater(wait.result, throwsA(isA<LudoTransportException>()));
      expect(transport.attempts['GET rooms/ABC123'], 3);
    });

    test(
      'a definitive 404 fails the wait immediately without retrying',
      () async {
        final inner = QueueLudoTransport({
          'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
          'POST session': [jsonResponse(_sessionResponse())],
          'GET rooms/ABC123': [
            jsonResponse(
              ludoFixtureError('ludo_room_not_found', statusCode: 404),
              statusCode: 404,
            ),
          ],
        });
        final transport = _ScriptedTransport(inner);
        final controller = _controller(transport);

        final wait = controller.awaitRoomFilled(roomCode: 'ABC123');

        await expectLater(
          wait.result,
          throwsA(
            isA<LudoApiException>().having((e) => e.statusCode, 'status', 404),
          ),
        );
        expect(transport.attempts['GET rooms/ABC123'], 1);
      },
    );

    test(
      'a matchmaking poll survives one transient failure on the ticket read',
      () async {
        final inner = QueueLudoTransport({
          'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
          'POST session': [jsonResponse(_sessionResponse())],
          'POST matchmaking/tickets': [
            jsonResponse({
              'ticket': _ticketWire(status: 'searching'),
              'idempotent': false,
            }),
          ],
          'GET matchmaking/tickets/ticket-1': [
            _serverError(),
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
        final transport = _ScriptedTransport(inner);
        final controller = _controller(transport);

        final ready = await controller
            .startMatchmaking(mode: LudoMode.classic, seatTarget: 2)
            .result;

        expect(ready.matchId, 'match-1');
        // Still exactly one ticket was opened.
        expect(transport.attempts['POST matchmaking/tickets'], 1);
      },
    );

    test('a failure after the room matched resumes into the match via active-match', () async {
      final inner = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'GET rooms/ABC123': [
          for (var i = 0; i < 2; i++)
            jsonResponse({
              'room': _roomWire(status: 'matched', matchId: 'match-1'),
            }),
        ],
        'GET matches/match-1': [_serverError(), _serverError()],
        'GET active-match': [
          jsonResponse({'match_state': _matchStateWire()}),
        ],
      });
      final transport = _ScriptedTransport(inner);
      final controller = _controller(transport, maxTransientFailures: 2);

      final wait = controller.awaitRoomFilled(roomCode: 'ABC123');
      final ready = await wait.result;

      expect(ready.matchId, 'match-1');
      expect(ready.localSeat, 0);
      expect(wait.matchedMatchId, 'match-1');
    });

    test('a failed wait can be retried and then completes', () async {
      final inner = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [jsonResponse(_sessionResponse())],
        'GET rooms/ABC123': [
          _serverError(),
          jsonResponse({
            'room': _roomWire(status: 'matched', matchId: 'match-1'),
          }),
        ],
        'GET matches/match-1': [
          jsonResponse({'match_state': _matchStateWire()}),
        ],
      });
      final transport = _ScriptedTransport(inner);
      final controller = _controller(transport, maxTransientFailures: 1);

      final wait = controller.awaitRoomFilled(roomCode: 'ABC123');
      await expectLater(wait.result, throwsA(isA<LudoApiException>()));

      wait.retry();
      final ready = await wait.result;
      expect(ready.matchId, 'match-1');
    });

    test(
      'fetchActiveMatch returns the seated match, or null when there is none',
      () async {
        final inner = QueueLudoTransport({
          'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
          'POST session': [jsonResponse(_sessionResponse())],
          'GET active-match': [
            jsonResponse({'match_state': _matchStateWire()}),
            jsonResponse({'match_state': null}),
          ],
        });
        final controller = _controller(_ScriptedTransport(inner));

        final active = await controller.fetchActiveMatch();
        expect(active?.matchId, 'match-1');
        expect(active?.localSeat, 0);
        expect(active?.gameToken, 'game-token-1');
        expect(await controller.fetchActiveMatch(), isNull);
      },
    );
  });
}
