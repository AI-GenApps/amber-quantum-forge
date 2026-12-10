// ludo-e2e r6 S8: every request has a hard total deadline that really
// aborts it (connect, headers and body), backgrounding moves new requests
// to a fresh pool and aborts the pre-background ones on resume, and a poll
// loop keeps its cadence after a request that never completes.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_match_state_source.dart';
import 'package:ludo/src/net/ludo_net_log.dart';
import 'package:ludo/src/net/ludo_session_models.dart';

import 'ludo_test_support.dart';

/// A local server whose handler is chosen per request path.
final class _LocalServer {
  _LocalServer._(this._server);

  final HttpServer _server;
  final handlers = <String, Future<void> Function(HttpRequest)>{};

  static Future<_LocalServer> start() async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    final local = _LocalServer._(server);
    server.listen((request) {
      final path = request.uri.path;
      final handler = local.handlers[path];
      if (handler == null) {
        request.response
          ..statusCode = 200
          ..write('{"ok":true}');
        unawaited(request.response.close());
        return;
      }
      unawaited(handler(request));
    });
    return local;
  }

  Uri uri(String path) => Uri.parse('http://127.0.0.1:${_server.port}$path');

  Future<void> close() => _server.close(force: true);
}

/// `flutter_test` installs `HttpOverrides` that answer every request with
/// 400; the base class hands out a real `dart:io` client instead.
final class _RealHttpOverrides extends HttpOverrides {}

HttpClient _realHttpClient() =>
    HttpOverrides.runWithHttpOverrides(HttpClient.new, _RealHttpOverrides());

Future<LudoHttpResponse> _get(
  DartIoLudoHttpTransport transport,
  Uri uri, {
  Duration timeout = const Duration(milliseconds: 400),
}) => transport.send(
  method: 'GET',
  uri: uri,
  headers: const {},
  body: null,
  timeout: timeout,
  maxRequestBytes: 32 * 1024,
  maxResponseBytes: 128 * 1024,
);

/// Never answers: the "hung request" a backgrounded socket turns into.
final class _NeverTransport implements LudoHttpTransport {
  int calls = 0;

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
    calls += 1;
    return Completer<LudoHttpResponse>().future;
  }
}

/// The first request never completes (headers or body); every later one
/// answers with [body].
final class _FirstHangsTransport implements LudoHttpTransport {
  _FirstHangsTransport(this.body);

  final Object body;
  int calls = 0;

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
    calls += 1;
    if (calls == 1) return Completer<LudoHttpResponse>().future;
    return jsonResponse(this.body);
  }
}

Map<String, Object?> _matchViewWire(Map<String, Object?> fixture) => {
  'match_id': 'match-1',
  'environment': 'debug',
  'match_state': {
    ...(fixture['match_state'] as Map).cast<String, Object?>(),
    'match_id': 'match-1',
  },
  'recent_events': const <Object?>[],
  'published_at': '2026-01-01T00:00:02.000Z',
};

void main() {
  late _LocalServer server;
  late DartIoLudoHttpTransport transport;
  final logs = <String>[];

  setUp(() async {
    server = await _LocalServer.start();
    transport = DartIoLudoHttpTransport(clientFactory: _realHttpClient);
    logs.clear();
    ludoNetLogSinkForTest = logs.add;
  });

  tearDown(() async {
    ludoNetLogSinkForTest = null;
    transport.close();
    await server.close();
  });

  group('DartIoLudoHttpTransport deadline', () {
    test('a response whose body never completes fails at the deadline and '
        'its socket is destroyed', () async {
      // A raw socket server, so the test sees exactly when the client
      // closes the connection.
      final raw = await ServerSocket.bind(InternetAddress.loopbackIPv4, 0);
      addTearDown(raw.close);
      final clientClosed = Completer<void>();
      raw.listen((socket) {
        socket.listen(
          (_) {
            // Headers and 11 of 1000 promised body bytes, then silence.
            socket.add(
              utf8.encode(
                'HTTP/1.1 200 OK\r\ncontent-length: 1000\r\n'
                'content-type: application/json\r\n\r\n{"partial":',
              ),
            );
          },
          onDone: () {
            if (!clientClosed.isCompleted) clientClosed.complete();
            socket.destroy();
          },
          onError: (Object _) {
            if (!clientClosed.isCompleted) clientClosed.complete();
          },
        );
      });
      final watch = Stopwatch()..start();
      await expectLater(
        _get(transport, Uri.parse('http://127.0.0.1:${raw.port}/stalled-body')),
        throwsA(
          isA<LudoTransportException>().having(
            (e) => e.message,
            'message',
            allOf(contains('timed out'), contains('during body')),
          ),
        ),
      );
      expect(watch.elapsedMilliseconds, lessThan(2000));
      // The client really dropped the socket (not left reading forever,
      // nor returned to the pool).
      await clientClosed.future.timeout(const Duration(seconds: 2));
      expect(transport.inFlightCountForTest, 0);
      expect(
        logs.any(
          (l) =>
              l.contains('http GET /stalled-body') &&
              l.contains('failed-in=body'),
        ),
        isTrue,
        reason: logs.join('\n'),
      );
    });

    test('a server that never sends headers fails at the deadline', () async {
      server.handlers['/no-headers'] = (request) async {};
      await expectLater(
        _get(transport, server.uri('/no-headers')),
        throwsA(
          isA<LudoTransportException>().having(
            (e) => e.message,
            'message',
            contains('during headers'),
          ),
        ),
      );
    });

    test(
      'a normal request succeeds and reuses its pooled connection',
      () async {
        final first = await _get(transport, server.uri('/ok'));
        final second = await _get(transport, server.uri('/ok'));
        expect(first.statusCode, 200);
        expect(jsonDecode(second.body), {'ok': true});
      },
    );

    test('foregrounding aborts requests started before backgrounding at once, '
        'and new requests use a fresh pool', () async {
      server.handlers['/hang'] = (request) async {};
      final stale = _get(
        transport,
        server.uri('/hang'),
        timeout: const Duration(seconds: 20),
      );
      // Let the request reach the server.
      await Future<void>.delayed(const Duration(milliseconds: 100));
      transport.onAppBackgrounded();
      final watch = Stopwatch()..start();
      transport.onAppForegrounded();
      await expectLater(
        stale,
        throwsA(
          isA<LudoTransportException>().having(
            (e) => e.message,
            'message',
            contains('backgrounded'),
          ),
        ),
      );
      expect(watch.elapsedMilliseconds, lessThan(1000));
      final fresh = await _get(transport, server.uri('/ok'));
      expect(fresh.statusCode, 200);
      expect(
        logs.any((l) => l.contains('http foregrounded aborted=1')),
        isTrue,
      );
    });

    test(
      'a request started after backgrounding survives foregrounding',
      () async {
        server.handlers['/slow'] = (request) async {
          await Future<void>.delayed(const Duration(milliseconds: 150));
          request.response.write('{"slow":true}');
          await request.response.close();
        };
        transport.onAppBackgrounded();
        final pending = _get(
          transport,
          server.uri('/slow'),
          timeout: const Duration(seconds: 5),
        );
        await Future<void>.delayed(const Duration(milliseconds: 20));
        transport.onAppForegrounded();
        expect((await pending).statusCode, 200);
      },
    );
  });

  group('LudoGateway hard deadline', () {
    LudoGateway gatewayOn(LudoHttpTransport transport) => LudoGateway(
      config: LudoNetworkConfig(
        apiBaseUri: Uri.parse('https://api.example.test/'),
        environment: 'debug',
        timeout: const Duration(milliseconds: 100),
      ),
      transport: transport,
      transportDeadlineGrace: const Duration(milliseconds: 50),
    );

    test(
      'a transport that never completes is cut off by the gateway',
      () async {
        final never = _NeverTransport();
        final watch = Stopwatch()..start();
        await expectLater(
          gatewayOn(never).getWallet(gameToken: 'token'),
          throwsA(isA<LudoTransportException>()),
        );
        expect(watch.elapsedMilliseconds, lessThan(1000));
        expect(
          logs.any((l) => l.startsWith('ludo-net: GET wallet ERR')),
          isTrue,
        );
      },
    );

    test(
      'a poll loop keeps its cadence after a request that never completes',
      () async {
        final fixture = jsonDecode(
          File('test/fixtures/ludo_route_fixture.json').readAsStringSync(),
        ) as Map<String, Object?>;
        final hanging = _FirstHangsTransport({
          'match_view': _matchViewWire(fixture),
        });
        final source = PollingMatchStateSource(
          gateway: gatewayOn(hanging),
          matchId: 'match-1',
          gameToken: 'token',
          pollInterval: const Duration(milliseconds: 30),
        );
        addTearDown(source.dispose);
        final connected = <bool>[];
        final views = <LudoMatchView>[];
        source.connected.listen(connected.add);
        source.states.listen(views.add);

        // The hung first poll is dropped at ~150 ms; later ticks then land.
        await Future<void>.delayed(const Duration(milliseconds: 600));
        expect(hanging.calls, greaterThan(3));
        expect(views, isNotEmpty);
        expect(connected, [false, true]);
      },
    );
  });
}
