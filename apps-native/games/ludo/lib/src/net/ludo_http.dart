/// Low-level HTTP transport for the Ludo gateway (task 24).
///
/// Deliberately mirrors `merge_relay`'s `DartIoMergeRelayHttpTransport`
/// pattern (`apps-native/games/merge_relay/lib/src/network/
/// merge_relay_http.dart`): a small `dart:io`-based transport behind an
/// interface, so tests inject a fake transport and never touch the
/// network. No `package:http` dependency is needed.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'ludo_net_log.dart';

/// A single HTTP request/response transport, swappable in tests.
abstract interface class LudoHttpTransport {
  Future<LudoHttpResponse> send({
    required String method,
    required Uri uri,
    required Map<String, String> headers,
    required Object? body,
    required Duration timeout,
    required int maxRequestBytes,
    required int maxResponseBytes,
  });
}

/// A decoded HTTP response: status code, raw body, and lower-cased headers.
final class LudoHttpResponse {
  const LudoHttpResponse({
    required this.statusCode,
    required this.body,
    this.headers = const {},
  });

  final int statusCode;
  final String body;
  final Map<String, String> headers;
}

/// Thrown for transport-level failures (timeout, connection refused, body
/// too large) — never for a well-formed HTTP error response, which the
/// gateway decodes into a [LudoApiException] instead.
final class LudoTransportException implements Exception {
  const LudoTransportException(this.message);

  final String message;

  @override
  String toString() => 'LudoTransportException: $message';
}

/// Optional capability of a [LudoHttpTransport]: reacts to the app being
/// backgrounded and foregrounded. Kept apart from [LudoHttpTransport] so
/// test fakes need not implement it; `LudoNetLifecycle` checks
/// `transport is LudoConnectionLifecycle`.
abstract interface class LudoConnectionLifecycle {
  /// The app is going to the background. New requests from now on use a
  /// fresh connection pool; requests already in flight keep running.
  void onAppBackgrounded();

  /// The app is back in the foreground. Every request started before the
  /// last [onAppBackgrounded] is aborted at once (its socket most likely
  /// died while the process was suspended) and the old pool is closed.
  void onAppForegrounded();
}

/// Production [LudoHttpTransport] backed by `dart:io`'s [HttpClient].
///
/// Every request has a hard total deadline (connect, headers *and* body)
/// that really aborts it: the request is aborted and its socket destroyed,
/// so a stalled response never holds a pooled connection or a caller's
/// poll loop beyond `timeout` (ludo-e2e r6 S8).
///
/// Dart timers do not run while iOS has the process suspended, so a
/// request in flight when the app is backgrounded only fails once the app
/// comes back (logged as `ERR 41553ms`/`86966ms`: the time spent in the
/// background, not a 41 s network stall). Its pooled socket is usually dead
/// by then, and so are the pool's idle ones, whose idle timers were frozen
/// too. [onAppBackgrounded]/[onAppForegrounded] therefore move new requests
/// to a fresh pool and abort the pre-background ones on resume.
final class DartIoLudoHttpTransport
    implements LudoHttpTransport, LudoConnectionLifecycle {
  DartIoLudoHttpTransport({HttpClient Function()? clientFactory})
    : _clientFactory = clientFactory ?? HttpClient.new {
    _client = _newClient();
  }

  /// Upper bound on DNS + TCP + TLS for a new connection, below the
  /// request deadline so a black-holed connect fails as a connect error.
  static const connectionTimeout = Duration(seconds: 6);

  /// How long an unused pooled connection is kept. Short, because server
  /// and NAT idle timers close keep-alive sockets the client does not
  /// notice, and polls (every 1-1.5 s) keep a live socket warm anyway.
  static const idleTimeout = Duration(seconds: 5);

  /// A request slower than this logs its phase breakdown.
  static const slowRequestThreshold = Duration(seconds: 2);

  final HttpClient Function() _clientFactory;
  late HttpClient _client;
  final _retiredClients = <HttpClient>[];
  final _inFlight = <_LudoHttpCall>{};
  final _seenLocalPorts = <int>{};

  HttpClient _newClient() => _clientFactory()
    ..connectionTimeout = connectionTimeout
    ..idleTimeout = idleTimeout;

  @override
  void onAppBackgrounded() {
    _retiredClients.add(_client);
    _client = _newClient();
    _seenLocalPorts.clear();
    ludoNetLog('http backgrounded in-flight=${_inFlight.length}');
  }

  @override
  void onAppForegrounded() {
    if (_retiredClients.isEmpty) return;
    final retired = _retiredClients.toSet();
    var aborted = 0;
    for (final call in _inFlight.toList()) {
      // Pre-background requests, and any request whose deadline passed
      // while iOS had the process suspended (its timer was frozen too).
      if (!retired.contains(call.client) && !call.overdue) continue;
      aborted += 1;
      call.fail(
        const LudoTransportException('Request aborted: app was backgrounded'),
      );
    }
    for (final client in retired) {
      client.close(force: true);
    }
    _retiredClients.clear();
    ludoNetLog(
      'http foregrounded aborted=$aborted pools-closed=${retired.length}',
    );
  }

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
    final encodedBody = body == null ? null : utf8.encode(jsonEncode(body));
    if (encodedBody != null && encodedBody.length > maxRequestBytes) {
      return Future.error(
        const LudoTransportException('Request body is too large'),
      );
    }
    final call = _LudoHttpCall(_client, '$method ${uri.path}', timeout);
    _inFlight.add(call);
    final deadline = Timer(timeout, () {
      call.fail(
        LudoTransportException(
          'Request timed out after ${timeout.inMilliseconds}ms '
          '(during ${call.phase})',
        ),
      );
    });
    unawaited(
      _run(call, method, uri, headers, encodedBody, maxResponseBytes).then(
        call.succeed,
        onError: (Object error, StackTrace _) => call.fail(
          error is LudoTransportException
              ? error
              : LudoTransportException('Request failed: $error'),
        ),
      ),
    );
    return call.future.whenComplete(() {
      deadline.cancel();
      _inFlight.remove(call);
      final elapsed = call.elapsed;
      if (call.failure != null || elapsed >= slowRequestThreshold) {
        ludoNetLog('http ${call.label} ${call.describeTimings()}');
      }
    });
  }

  Future<LudoHttpResponse> _run(
    _LudoHttpCall call,
    String method,
    Uri uri,
    Map<String, String> headers,
    List<int>? encodedBody,
    int maxResponseBytes,
  ) async {
    call.phase = 'connect';
    final request = await call.client.openUrl(method, uri);
    call.mark('open');
    if (!call.attach(request)) {
      throw const LudoTransportException('Request aborted');
    }
    request.followRedirects = false;
    headers.forEach(request.headers.set);
    if (encodedBody != null) {
      request.contentLength = encodedBody.length;
      request.add(encodedBody);
    }
    call.phase = 'headers';
    final response = await request.close();
    call.mark('headers');
    final port = response.connectionInfo?.localPort;
    if (port != null) call.reused = !_seenLocalPorts.add(port);
    call.phase = 'body';
    final bytes = <int>[];
    final bodyDone = Completer<void>();
    void finish([Object? error]) {
      if (bodyDone.isCompleted) return;
      error == null ? bodyDone.complete() : bodyDone.completeError(error);
    }

    late final StreamSubscription<List<int>> subscription;
    subscription = response.listen(
      (chunk) {
        bytes.addAll(chunk);
        if (bytes.length > maxResponseBytes) {
          unawaited(subscription.cancel());
          finish(const LudoTransportException('Response body is too large'));
        }
      },
      onError: (Object error) => finish(error),
      onDone: finish,
      cancelOnError: true,
    );
    call.attachBody(response, subscription, finish);
    await bodyDone.future;
    call.mark('body');
    final responseHeaders = <String, String>{};
    response.headers.forEach((name, values) {
      responseHeaders[name.toLowerCase()] = values.join(',');
    });
    return LudoHttpResponse(
      statusCode: response.statusCode,
      body: utf8.decode(bytes),
      headers: responseHeaders,
    );
  }

  /// Requests currently in flight. Exposed for tests only.
  int get inFlightCountForTest => _inFlight.length;

  void close() {
    for (final call in _inFlight.toList()) {
      call.fail(const LudoTransportException('Transport closed'));
    }
    _client.close(force: true);
    for (final client in _retiredClients) {
      client.close(force: true);
    }
    _retiredClients.clear();
  }
}

/// One in-flight request: completes exactly once (response, failure or
/// deadline) and, on failure, aborts the underlying [HttpClientRequest] so
/// its socket is destroyed instead of left reading a stalled body.
final class _LudoHttpCall {
  _LudoHttpCall(this.client, this.label, this.timeout);

  final HttpClient client;
  final String label;
  final Duration timeout;
  final _completer = Completer<LudoHttpResponse>();
  final _watch = Stopwatch()..start();
  final _marks = <String, int>{};
  HttpClientRequest? _request;
  HttpClientResponse? _response;
  StreamSubscription<List<int>>? _body;
  void Function([Object? error])? _endBody;
  String phase = 'queued';
  bool? reused;
  LudoTransportException? failure;

  Future<LudoHttpResponse> get future => _completer.future;
  bool get isDone => _completer.isCompleted;
  Duration get elapsed => _watch.elapsed;

  /// Elapsed time has reached the timeout (e.g. the deadline timer was
  /// frozen while iOS suspended the app).
  bool get overdue => _watch.elapsed >= timeout;

  void mark(String name) => _marks[name] = _watch.elapsedMilliseconds;

  /// Records the request once open; `false` (and the request is aborted)
  /// if the call already failed while connecting.
  bool attach(HttpClientRequest request) {
    if (isDone) {
      request.abort();
      return false;
    }
    _request = request;
    return true;
  }

  /// Records the body read in progress, so [fail] can tear it down.
  void attachBody(
    HttpClientResponse response,
    StreamSubscription<List<int>> body,
    void Function([Object? error]) endBody,
  ) {
    _response = response;
    _body = body;
    _endBody = endBody;
  }

  void succeed(LudoHttpResponse response) {
    if (!isDone) _completer.complete(response);
  }

  void fail(LudoTransportException error) {
    if (isDone) return;
    failure = error;
    _completer.completeError(error);
    final response = _response;
    if (response == null) {
      // Connecting or awaiting headers: aborting destroys the connection.
      _request?.abort(error);
      return;
    }
    // Mid-body, `abort` is a no-op (the response already arrived), so the
    // socket is detached from the pool and destroyed by hand: a stalled
    // body must never go back into the pool or keep a reader alive.
    unawaited(
      response.detachSocket().then(
        (socket) => socket.destroy(),
        onError: (Object _) {},
      ),
    );
    unawaited(_body?.cancel());
    _endBody?.call(error);
  }

  String describeTimings() {
    final parts = [
      for (final entry in _marks.entries) '${entry.key}@${entry.value}ms',
      'total=${_watch.elapsedMilliseconds}ms',
      if (reused != null) reused! ? 'conn=reused' : 'conn=new',
      if (failure != null) 'failed-in=$phase',
    ];
    return parts.join(' ');
  }
}

/// Static per-environment gateway configuration (base URL, timeouts, byte
/// caps). Mirrors `MergeRelayNetworkConfig`.
final class LudoNetworkConfig {
  LudoNetworkConfig({
    required Uri apiBaseUri,
    required this.environment,
    this.timeout = const Duration(seconds: 10),
    this.maxRequestBytes = 32 * 1024,
    this.maxResponseBytes = 128 * 1024,
    this.allowInsecureLocalDebug = false,
  }) : apiBaseUri = _normalizeBaseUri(apiBaseUri) {
    if (!{'debug', 'staging', 'production'}.contains(environment)) {
      throw ArgumentError.value(environment, 'environment');
    }
    if (timeout <= Duration.zero || timeout > const Duration(seconds: 30)) {
      throw ArgumentError.value(timeout, 'timeout');
    }
    if (maxRequestBytes < 1024 || maxRequestBytes > 256 * 1024) {
      throw ArgumentError.value(maxRequestBytes, 'maxRequestBytes');
    }
    if (maxResponseBytes < 1024 || maxResponseBytes > 1024 * 1024) {
      throw ArgumentError.value(maxResponseBytes, 'maxResponseBytes');
    }
    final insecure = this.apiBaseUri.scheme == 'http';
    if (insecure &&
        !(allowInsecureLocalDebug &&
            environment == 'debug' &&
            _isLocalHost(this.apiBaseUri.host))) {
      throw ArgumentError.value(apiBaseUri, 'apiBaseUri');
    }
    if (this.apiBaseUri.scheme != 'https' && !insecure) {
      throw ArgumentError.value(apiBaseUri, 'apiBaseUri');
    }
  }

  final Uri apiBaseUri;
  final String environment;
  final Duration timeout;
  final int maxRequestBytes;
  final int maxResponseBytes;
  final bool allowInsecureLocalDebug;

  /// Resolves a path relative to the API base, e.g. `endpoint('api/auth/exchange')`
  /// or, via [gameEndpoint], `api/games/ludo/<environment>/<suffix>`. The base
  /// is the deployed host (`https://host/`): the web app serves the whole API
  /// under `/api/` and strips that prefix before the Hono routes see it.
  Uri endpoint(String path) => apiBaseUri.resolve(path);

  /// Resolves `api/games/ludo/<environment>/<suffix>`: the public URL of
  /// `packages/api/src/games/ludo/routes.ts`'s mount path (`/games/ludo`)
  /// behind the web app's `/api` prefix, the same one sign-in uses.
  Uri gameEndpoint(String suffix) =>
      apiBaseUri.resolve('api/games/ludo/$environment/$suffix');
}

Uri _normalizeBaseUri(Uri value) {
  if (value.userInfo.isNotEmpty ||
      value.query.isNotEmpty ||
      value.fragment.isNotEmpty) {
    throw ArgumentError.value(value, 'apiBaseUri');
  }
  final path = value.path.endsWith('/') ? value.path : '${value.path}/';
  return value.replace(path: path);
}

bool _isLocalHost(String host) =>
    host == 'localhost' || host == '127.0.0.1' || host == '::1';
