// The two requests the relay client adds to `LudoGateway` (epic 33,
// milestone 7), and the launcher that ties them to a match.
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_relay_source.dart';
import 'package:ludo/src/net/ludo_wire_json.dart';

import 'ludo_relay_test_support.dart';
import 'ludo_test_support.dart';

LudoNetworkConfig _config() => LudoNetworkConfig(
  apiBaseUri: Uri.parse('https://api.example.test/'),
  environment: 'debug',
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('LudoGateway relay requests', () {
    test(
      'createRelayToken posts to the shared route with the API token',
      () async {
        final transport = QueueLudoTransport({
          'POST api/games/ludo/matches/match-1/relay-token': [
            jsonResponse({
              'token': 'relay-token',
              'url': 'wss://relay.example.test/v1/ws',
              'protocol': 'match.v1',
              'expiresAt': '2026-01-01T00:10:00.000Z',
            }),
          ],
        });
        final gateway = LudoGateway(config: _config(), transport: transport);

        final token = await gateway.createRelayToken(
          matchId: 'match-1',
          apiAccessToken: 'api-token',
        );

        expect(token.token, 'relay-token');
        expect(token.url, 'wss://relay.example.test/v1/ws');
        expect(token.expiresAt, DateTime.utc(2026, 1, 1, 0, 10));
        expect(transport.requests.single.$3, 'Bearer api-token');
      },
    );

    test('createRelayToken surfaces 503 (relay off) as an API error', () async {
      final transport = QueueLudoTransport({
        'POST api/games/ludo/matches/match-1/relay-token': [
          jsonResponse({'error': 'relay_disabled'}, statusCode: 503),
        ],
      });
      final gateway = LudoGateway(config: _config(), transport: transport);

      await expectLater(
        gateway.createRelayToken(matchId: 'match-1', apiAccessToken: 't'),
        throwsA(
          isA<LudoApiException>().having((e) => e.statusCode, 'status', 503),
        ),
      );
    });

    test('createRelayToken escapes the match id in the path', () async {
      final transport = QueueLudoTransport({
        'POST api/games/ludo/matches/a%2Fb/relay-token': [
          jsonResponse({'token': 't', 'url': 'wss://relay.example.test/v1/ws'}),
        ],
      });
      final gateway = LudoGateway(config: _config(), transport: transport);

      await gateway.createRelayToken(matchId: 'a/b', apiAccessToken: 't');

      expect(transport.requests, hasLength(1));
    });

    test('getAppMetadata reads the public config without a token', () async {
      final transport = QueueLudoTransport({
        'GET api/config/app-metadata': [
          jsonResponse({
            'match_relay': {'wsUrl': 'wss://relay.example.test/v1/ws'},
          }),
        ],
      });
      final gateway = LudoGateway(config: _config(), transport: transport);

      final metadata = await gateway.getAppMetadata();

      expect((metadata['match_relay'] as Map)['wsUrl'], isNotNull);
      expect(transport.requests.single.$3, isNull);
    });
  });

  group('LudoRelayLauncher', () {
    test('wraps a state source, asking the API for a token with the API access '
        'token', () async {
      final transport = QueueLudoTransport({
        'GET api/config/app-metadata': [
          jsonResponse({
            'match_relay': {'wsUrl': 'wss://relay.example.test/v1/ws'},
          }),
        ],
        'POST api/games/ludo/matches/match-1/relay-token': [
          jsonResponse({
            'token': 'rt',
            'url': 'wss://relay.example.test/v1/ws',
          }),
        ],
      });
      final sockets = FakeSocketFactory();
      final launcher = LudoRelayLauncher(
        gateway: LudoGateway(config: _config(), transport: transport),
        apiAccessTokenProvider: () async => 'api-token',
        socketFactory: sockets.call,
      );
      final base = FakeBaseSource();

      final source = launcher.wrap(base, matchId: 'match-1');
      addTearDown(source.dispose);
      await pumpEventQueue();

      expect(sockets.sockets, hasLength(1));
      expect(sockets.sockets.single.protocols, ['match.v1', 'bearer.rt']);
      expect(transport.requests.map((r) => (r.$1, r.$3)), [
        ('GET api/config/app-metadata', null),
        ('POST api/games/ludo/matches/match-1/relay-token', 'Bearer api-token'),
      ]);
    });

    test('never opens a ws:// socket outside a debug build, nor to a remote '
        'host in one', () async {
      for (final (allowInsecure, host) in [
        (false, 'localhost:8080'),
        (true, 'relay.example.test'),
      ]) {
        final url = 'ws://$host/v1/ws';
        final transport = QueueLudoTransport({
          'GET api/config/app-metadata': [
            jsonResponse({
              'match_relay': {'wsUrl': url},
            }),
          ],
          'POST api/games/ludo/matches/match-1/relay-token': [
            jsonResponse({'token': 'rt', 'url': url}),
          ],
        });
        final sockets = FakeSocketFactory();
        final launcher = LudoRelayLauncher(
          gateway: LudoGateway(config: _config(), transport: transport),
          apiAccessTokenProvider: () async => 'api-token',
          allowInsecure: allowInsecure,
          socketFactory: sockets.call,
        );

        final source = launcher.wrap(FakeBaseSource(), matchId: 'match-1');
        addTearDown(source.dispose);
        await pumpEventQueue();

        expect(sockets.sockets, isEmpty, reason: url);
      }
    });

    test('a debug build may open ws:// to a loopback host', () async {
      const url = 'ws://localhost:8080/v1/ws';
      final transport = QueueLudoTransport({
        'GET api/config/app-metadata': [
          jsonResponse({
            'match_relay': {'wsUrl': url},
          }),
        ],
        'POST api/games/ludo/matches/match-1/relay-token': [
          jsonResponse({'token': 'rt', 'url': url}),
        ],
      });
      final sockets = FakeSocketFactory();
      final launcher = LudoRelayLauncher(
        gateway: LudoGateway(config: _config(), transport: transport),
        apiAccessTokenProvider: () async => 'api-token',
        allowInsecure: true,
        socketFactory: sockets.call,
      );

      final source = launcher.wrap(FakeBaseSource(), matchId: 'match-1');
      addTearDown(source.dispose);
      await pumpEventQueue();

      expect(sockets.sockets.single.url.toString(), url);
    });

    test('opens no socket when the server has no relay', () async {
      final transport = QueueLudoTransport({
        'GET api/config/app-metadata': [jsonResponse(<String, Object?>{})],
      });
      final sockets = FakeSocketFactory();
      final launcher = LudoRelayLauncher(
        gateway: LudoGateway(config: _config(), transport: transport),
        apiAccessTokenProvider: () async => 'api-token',
        socketFactory: sockets.call,
      );

      final source = launcher.wrap(FakeBaseSource(), matchId: 'match-1');
      addTearDown(source.dispose);
      await pumpEventQueue();

      expect(sockets.sockets, isEmpty);
      expect(transport.requests, hasLength(1));
    });
  });
}
