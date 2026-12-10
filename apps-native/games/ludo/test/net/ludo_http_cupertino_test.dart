import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_http_cupertino.dart';

/// A fake `http.Client` that honours `Abortable.abortTrigger` the way
/// `CupertinoClient` does (the pending send fails with
/// [http.RequestAbortedException]).
final class _FakeClient extends http.BaseClient {
  _FakeClient(this.handler);

  final Future<http.StreamedResponse> Function(http.BaseRequest request)
  handler;
  final requests = <http.BaseRequest>[];
  final aborted = <http.BaseRequest>[];
  int closeCount = 0;

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) {
    requests.add(request);
    final result = Completer<http.StreamedResponse>();
    if (request case http.Abortable(:final abortTrigger?)) {
      unawaited(
        abortTrigger.whenComplete(() {
          aborted.add(request);
          if (!result.isCompleted) {
            result.completeError(http.RequestAbortedException(request.url));
          }
        }),
      );
    }
    unawaited(
      handler(request).then(
        (r) {
          if (!result.isCompleted) result.complete(r);
        },
        onError: (Object e, StackTrace s) {
          if (!result.isCompleted) result.completeError(e, s);
        },
      ),
    );
    return result.future;
  }

  @override
  void close() => closeCount += 1;
}

http.StreamedResponse _json(
  int status,
  Object body, {
  Map<String, String>? headers,
}) => http.StreamedResponse(
  Stream.value(utf8.encode(jsonEncode(body))),
  status,
  headers: headers ?? const {},
);

Future<LudoHttpResponse> _send(
  LudoHttpTransport transport, {
  String method = 'GET',
  Object? body,
  Duration timeout = const Duration(seconds: 5),
  int maxRequestBytes = 32 * 1024,
  int maxResponseBytes = 128 * 1024,
}) => transport.send(
  method: method,
  uri: Uri.parse('https://example.test/api/games/ludo/debug/x'),
  headers: {
    'Authorization': 'Bearer t',
    if (body != null) 'Content-Type': 'application/json',
  },
  body: body,
  timeout: timeout,
  maxRequestBytes: maxRequestBytes,
  maxResponseBytes: maxResponseBytes,
);

void main() {
  test(
    'returns status, body and lower-cased headers; sends the request as given',
    () async {
      final client = _FakeClient(
        (_) async => _json(
          201,
          {'ok': true},
          headers: {'Server-Timing': 'total;dur=12'},
        ),
      );
      final transport = CupertinoLudoHttpTransport(clientFactory: () => client);

      final response = await _send(transport, method: 'POST', body: {'a': 1});

      expect(response.statusCode, 201);
      expect(jsonDecode(response.body), {'ok': true});
      expect(response.headers['server-timing'], 'total;dur=12');
      final sent = client.requests.single as http.Request;
      expect(sent.method, 'POST');
      expect(sent.followRedirects, isFalse);
      expect(sent.headers['Authorization'], 'Bearer t');
      expect(jsonDecode(utf8.decode(sent.bodyBytes)), {'a': 1});
      expect(transport.inFlightCountForTest, 0);
    },
  );

  test('the deadline fails the call and aborts the native request', () async {
    final client = _FakeClient(
      (_) => Completer<http.StreamedResponse>().future,
    );
    final transport = CupertinoLudoHttpTransport(clientFactory: () => client);

    await expectLater(
      _send(transport, timeout: const Duration(milliseconds: 30)),
      throwsA(
        isA<LudoTransportException>().having(
          (e) => e.message,
          'message',
          contains('timed out after 30ms (during headers)'),
        ),
      ),
    );
    await pumpEventQueue();
    expect(client.aborted, hasLength(1));
    expect(transport.inFlightCountForTest, 0);
  });

  test('a body over the cap fails as a transport error', () async {
    final client = _FakeClient(
      (_) async => http.StreamedResponse(
        Stream.fromIterable([List.filled(800, 1), List.filled(800, 1)]),
        200,
      ),
    );
    final transport = CupertinoLudoHttpTransport(clientFactory: () => client);

    await expectLater(
      _send(transport, maxResponseBytes: 1024),
      throwsA(
        isA<LudoTransportException>().having(
          (e) => e.message,
          'message',
          contains('too large'),
        ),
      ),
    );
  });

  test('a request body over the cap never reaches the client', () async {
    final client = _FakeClient((_) async => _json(200, {}));
    final transport = CupertinoLudoHttpTransport(clientFactory: () => client);

    await expectLater(
      _send(
        transport,
        method: 'POST',
        body: {'x': 'y' * 2000},
        maxRequestBytes: 1024,
      ),
      throwsA(isA<LudoTransportException>()),
    );
    expect(client.requests, isEmpty);
  });

  test('client errors map to LudoTransportException', () async {
    final client = _FakeClient(
      (request) async => throw http.ClientException('offline', request.url),
    );
    final transport = CupertinoLudoHttpTransport(clientFactory: () => client);

    await expectLater(
      _send(transport),
      throwsA(
        isA<LudoTransportException>().having(
          (e) => e.message,
          'message',
          contains('offline'),
        ),
      ),
    );
  });

  test('backgrounding moves new requests to a fresh session; foregrounding '
      'aborts the old ones and closes the old session', () async {
    final clients = <_FakeClient>[];
    final transport = CupertinoLudoHttpTransport(
      clientFactory: () {
        final index = clients.length;
        final client = _FakeClient(
          (_) => index == 0
              ? Completer<http.StreamedResponse>().future
              : Future.value(_json(200, {'fresh': true})),
        );
        clients.add(client);
        return client;
      },
    );

    final stale = _send(transport);
    transport.onAppBackgrounded();
    expect(clients, hasLength(2));
    final fresh = await _send(transport);
    expect(jsonDecode(fresh.body), {'fresh': true});
    expect(clients[1].requests, hasLength(1));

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
    // The abort and the retired session's close land on later turns.
    await pumpEventQueue();
    expect(clients[0].aborted, hasLength(1));
    expect(clients[0].closeCount, 1);
    expect(clients[1].closeCount, 0);
    expect(transport.inFlightCountForTest, 0);
  });

  test('close fails in-flight calls and closes every session', () async {
    final client = _FakeClient(
      (_) => Completer<http.StreamedResponse>().future,
    );
    final transport = CupertinoLudoHttpTransport(clientFactory: () => client);

    final pending = _send(transport);
    transport.close();
    await expectLater(pending, throwsA(isA<LudoTransportException>()));
    await pumpEventQueue();
    expect(client.closeCount, 1);
  });

  test('the default transport off iOS is dart:io', () {
    expect(createDefaultLudoHttpTransport(), isA<DartIoLudoHttpTransport>());
  });
}
