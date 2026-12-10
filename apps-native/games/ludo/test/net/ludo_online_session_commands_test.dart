// `LudoOnlineMatchSession`'s roll/move commands and game-token re-minting
// (M1). A real `LudoGateway` runs on a fake `LudoHttpTransport` (the gateway
// is a final class, so it is not subclassed or mocked).
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_match_state_source.dart';

import 'ludo_test_support.dart';

LudoNetworkConfig _config() => LudoNetworkConfig(
  apiBaseUri: Uri.parse('https://api.example.test/'),
  environment: 'debug',
);

Map<String, Object?> _matchState({String updatedAt = '2026-01-01T00:00:01Z'}) =>
    {
      'match_id': 'match-1',
      'environment': 'debug',
      'mode': 'classic',
      'status': 'active',
      'players': [
        {
          'seat': 0,
          'subject': 'u0',
          'color': 'red',
          'tokens': [
            for (var i = 0; i < 4; i++) {'id': i, 'path_position': -1},
          ],
          'capture_count': 0,
        },
        {
          'seat': 1,
          'subject': 'u1',
          'color': 'yellow',
          'tokens': [
            for (var i = 0; i < 4; i++) {'id': i, 'path_position': -1},
          ],
          'capture_count': 0,
        },
      ],
      'current_player_index': 0,
      'phase': 'awaiting_move',
      'current_roll': 6,
      'consecutive_sixes': 1,
      'winner_order': <int>[],
      'deadline_at': null,
      'updated_at': updatedAt,
    };

Map<String, Object?> _viewWire() => {
  'match_id': 'match-1',
  'environment': 'debug',
  'match_state': _matchState(),
  'recent_events': <Object?>[],
  'published_at': '2026-01-01T00:00:02Z',
};

final class _NoopSource implements LudoMatchStateSource {
  @override
  Stream<bool> get connected => const Stream.empty();

  @override
  Stream<Never> get states => const Stream.empty();

  @override
  Future<Never> refresh() => throw UnimplementedError();

  @override
  void dispose() {}
}

void main() {
  test(
    'rollDice posts roll_dice with the match id and idempotency key',
    () async {
      final transport = QueueLudoTransport({
        'POST matches/match-1/commands': [
          jsonResponse({'match_state': _matchState(), 'idempotent': false}),
        ],
      });
      final session = LudoOnlineMatchSession(
        gateway: LudoGateway(config: _config(), transport: transport),
        matchId: 'match-1',
        gameToken: 'tok-1',
        localSeat: 0,
        stateSource: _NoopSource(),
      );

      final result = await session.rollDice(idempotencyKey: 'key-roll-1');

      expect(result.matchState.phase.name, 'awaitingMove');
      final (key, body, bearer) = transport.requests.single;
      expect(key, 'POST matches/match-1/commands');
      expect(body, {
        'type': 'roll_dice',
        'idempotency_key': 'key-roll-1',
        'match_id': 'match-1',
      });
      expect(bearer, 'Bearer tok-1');
    },
  );

  test('moveToken posts move_token with token_id', () async {
    final transport = QueueLudoTransport({
      'POST matches/match-1/commands': [
        jsonResponse({'match_state': _matchState(), 'idempotent': true}),
      ],
    });
    final session = LudoOnlineMatchSession(
      gateway: LudoGateway(config: _config(), transport: transport),
      matchId: 'match-1',
      gameToken: 'tok-1',
      localSeat: 0,
      stateSource: _NoopSource(),
    );

    final result = await session.moveToken(tokenId: 3, idempotencyKey: 'k2');

    expect(result.idempotent, isTrue);
    expect(transport.requests.single.$2, {
      'type': 'move_token',
      'idempotency_key': 'k2',
      'match_id': 'match-1',
      'token_id': 3,
    });
  });

  test(
    'a gameTokenProvider is consulted for every command (tokens expire after '
    '300s, so the launch-time token must not be reused forever)',
    () async {
      final transport = QueueLudoTransport({
        'POST matches/match-1/commands': [
          jsonResponse({'match_state': _matchState(), 'idempotent': false}),
          jsonResponse({'match_state': _matchState(), 'idempotent': false}),
          jsonResponse({'match_state': _matchState(), 'idempotent': false}),
        ],
      });
      var minted = 0;
      final session = LudoOnlineMatchSession(
        gateway: LudoGateway(config: _config(), transport: transport),
        matchId: 'match-1',
        gameToken: 'launch-token',
        localSeat: 0,
        stateSource: _NoopSource(),
        gameTokenProvider: () async => 'minted-${++minted}',
      );

      await session.rollDice(idempotencyKey: 'a');
      await session.moveToken(tokenId: 0, idempotencyKey: 'b');
      await session.quit(currentPlayerIndex: 0, turnDeadline: null);

      expect(transport.requests.map((r) => r.$3), [
        'Bearer minted-1',
        'Bearer minted-2',
        'Bearer minted-3',
      ]);
    },
  );

  test('PollingMatchStateSource re-mints the token on every poll', () async {
    final transport = QueueLudoTransport({
      'GET matches/match-1/state': [
        jsonResponse({'match_view': _viewWire()}),
        jsonResponse({'match_view': _viewWire()}),
        jsonResponse({'match_view': _viewWire()}),
      ],
    });
    var minted = 0;
    final source = PollingMatchStateSource(
      gateway: LudoGateway(config: _config(), transport: transport),
      matchId: 'match-1',
      gameToken: 'launch-token',
      gameTokenProvider: () async => 'minted-${++minted}',
      pollInterval: const Duration(hours: 1),
    );
    addTearDown(source.dispose);

    await source.refresh();
    await source.refresh();
    // The constructor's immediate tick plus two explicit refreshes.
    expect(transport.requests.map((r) => r.$3), [
      'Bearer minted-1',
      'Bearer minted-2',
      'Bearer minted-3',
    ]);
  });

  test('ludoNewIdempotencyKey never repeats and keeps its prefix', () {
    final keys = {for (var i = 0; i < 50; i++) ludoNewIdempotencyKey('p')};
    expect(keys, hasLength(50));
    expect(keys.every((key) => key.startsWith('p-')), isTrue);
    // Fits the server's key length expectations comfortably.
    expect(keys.every((key) => utf8.encode(key).length < 128), isTrue);
  });
}
