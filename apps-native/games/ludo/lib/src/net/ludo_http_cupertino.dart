/// iOS [LudoHttpTransport] backed by `NSURLSession` (`package:cupertino_http`).
///
/// Why not `dart:io` on iOS (ludo-e2e r8): on the test iPhone's Wi-Fi the
/// same unauthenticated GET, sent from the same app at the same moment, took
/// 0.26-1.35 s through `NSURLSession` but 0.26-9.5 s through `dart:io`'s
/// `HttpClient`, with the slow ones clustered at TCP retransmission-backoff
/// steps (~1.2/2.5/3.9/7.4/9.5 s). The server answered every one in
/// ~40 ms. `NSURLSession` speaks HTTP/2 (and HTTP/3 where offered) over the
/// OS network stack, which recovers from packet loss far better than an
/// HTTP/1.1 `dart:io` socket, so every gateway call on iOS goes through it.
///
/// Same contract as [DartIoLudoHttpTransport]: a hard total deadline that
/// really aborts the request, a response size cap, transport failures as
/// [LudoTransportException], and the background/foreground pool swap.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:io' show Platform;

import 'package:cupertino_http/cupertino_http.dart';
import 'package:http/http.dart' as http;

import 'ludo_http.dart';
import 'ludo_net_log.dart';

/// The transport the app uses by default: `NSURLSession` on iOS, `dart:io`
/// everywhere else (Android, and host-side tests).
LudoHttpTransport createDefaultLudoHttpTransport() =>
    Platform.isIOS ? CupertinoLudoHttpTransport() : DartIoLudoHttpTransport();

final class CupertinoLudoHttpTransport
    implements LudoHttpTransport, LudoConnectionLifecycle {
  CupertinoLudoHttpTransport({http.Client Function()? clientFactory})
    : _clientFactory = clientFactory ?? _defaultClient {
    _pool = _Pool(_clientFactory());
  }

  /// A request slower than this logs its phase breakdown.
  static const slowRequestThreshold = Duration(seconds: 2);

  /// Negotiated protocol per request (`h2 reused`), for the slow-request log.
  static final _protocolOf = Expando<String>('ludo-http-protocol');

  static http.Client _defaultClient() {
    final config = URLSessionConfiguration.ephemeralSessionConfiguration()
      // Our own per-request deadline (at most 30 s) is the real limit; this
      // is longer so NSURLSession never races it with a different error.
      ..timeoutIntervalForRequest = const Duration(seconds: 60)
      // dart:io never stores or replays cookies; keep that behaviour.
      ..httpShouldSetCookies = false
      ..httpCookieAcceptPolicy =
          NSHTTPCookieAcceptPolicy.NSHTTPCookieAcceptPolicyNever
      // Fail fast offline instead of silently waiting for a network.
      ..waitsForConnectivity = false
      // Game state must never come from a cache.
      ..requestCachePolicy =
          NSURLRequestCachePolicy.NSURLRequestReloadIgnoringLocalCacheData;
    return CupertinoClient.fromSessionConfiguration(
      config,
      onMetrics: ludoNetLogEnabled
          ? (request, task, metrics) {
              final last = metrics.transactionMetrics.lastOrNull;
              if (last == null) return;
              _protocolOf[request] =
                  '${last.networkProtocolName ?? '?'}'
                  '${last.reusedConnection ? ' reused' : ' new'}';
            }
          : null,
    );
  }

  final http.Client Function() _clientFactory;
  late _Pool _pool;
  final _retiredPools = <_Pool>[];
  final _inFlight = <_CupertinoCall>{};

  @override
  void onAppBackgrounded() {
    _retiredPools.add(_pool);
    _pool = _Pool(_clientFactory());
    ludoNetLog('http backgrounded in-flight=${_inFlight.length}');
  }

  @override
  void onAppForegrounded() {
    if (_retiredPools.isEmpty) return;
    final retired = _retiredPools.toList();
    _retiredPools.clear();
    var aborted = 0;
    for (final call in _inFlight.toList()) {
      // Pre-background requests, and any request whose deadline passed
      // while iOS had the process suspended (its timer was frozen too).
      if (!retired.contains(call.pool) && !call.overdue) continue;
      aborted += 1;
      call.fail(
        const LudoTransportException('Request aborted: app was backgrounded'),
      );
    }
    for (final pool in retired) {
      pool.retire();
    }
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
    final pool = _pool;
    final call = _CupertinoCall(pool, '$method ${uri.path}', timeout);
    final request =
        http.AbortableRequest(method, uri, abortTrigger: call.abortTrigger)
          ..followRedirects = false
          ..headers.addAll(headers);
    if (encodedBody != null) request.bodyBytes = encodedBody;
    _inFlight.add(call);
    pool.active += 1;
    final deadline = Timer(timeout, () {
      call.fail(
        LudoTransportException(
          'Request timed out after ${timeout.inMilliseconds}ms '
          '(during ${call.phase})',
        ),
      );
    });
    unawaited(
      _run(call, request, maxResponseBytes).then(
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
      if (call.elapsed >= slowRequestThreshold || call.failure != null) {
        final protocol = _protocolOf[request];
        ludoNetLog(
          'http ${call.label} ${call.describeTimings()}'
          '${protocol == null ? '' : ' proto=$protocol'}',
        );
      }
    });
  }

  Future<LudoHttpResponse> _run(
    _CupertinoCall call,
    http.AbortableRequest request,
    int maxResponseBytes,
  ) async {
    try {
      call.phase = 'headers';
      final response = await call.pool.client.send(request);
      call.mark('headers');
      call.phase = 'body';
      final bytes = <int>[];
      await for (final chunk in response.stream) {
        bytes.addAll(chunk);
        if (bytes.length > maxResponseBytes) {
          throw const LudoTransportException('Response body is too large');
        }
      }
      call.mark('body');
      return LudoHttpResponse(
        statusCode: response.statusCode,
        body: utf8.decode(bytes),
        headers: {
          for (final entry in response.headers.entries)
            entry.key.toLowerCase(): entry.value,
        },
      );
    } finally {
      call.pool.settle();
    }
  }

  /// Requests currently in flight. Exposed for tests only.
  int get inFlightCountForTest => _inFlight.length;

  void close() {
    for (final call in _inFlight.toList()) {
      call.fail(const LudoTransportException('Transport closed'));
    }
    _pool.retire();
    for (final pool in _retiredPools) {
      pool.retire();
    }
    _retiredPools.clear();
  }
}

/// One `NSURLSession`. `CupertinoClient.close` throws while it still has
/// running tasks, so a retired pool closes only once its last request has
/// settled.
final class _Pool {
  _Pool(this.client);

  final http.Client client;
  int active = 0;
  bool _retired = false;
  bool _closed = false;

  void retire() {
    _retired = true;
    _maybeClose();
  }

  void settle() {
    active -= 1;
    _maybeClose();
  }

  void _maybeClose() {
    if (!_retired || _closed || active > 0) return;
    _closed = true;
    // Every request settles only after the package has dropped its native
    // task, so `close` (which refuses while tasks run) should not throw. If
    // it ever does, the NSURLSession stays alive (it retains its delegate
    // until invalidated): log it so a regression is visible.
    scheduleMicrotask(() {
      try {
        client.close();
      } on StateError catch (error) {
        ludoNetLog('http session close refused: $error');
      }
    });
  }
}

/// One in-flight request: completes exactly once (response, failure or
/// deadline). A failure fires the request's abort trigger, which cancels the
/// underlying `NSURLSessionTask`.
final class _CupertinoCall {
  _CupertinoCall(this.pool, this.label, this.timeout);

  final _Pool pool;
  final String label;
  final Duration timeout;
  final _completer = Completer<LudoHttpResponse>();
  final _abort = Completer<void>();
  final _watch = Stopwatch()..start();
  final _marks = <String, int>{};
  String phase = 'queued';
  LudoTransportException? failure;

  Future<LudoHttpResponse> get future => _completer.future;
  Future<void> get abortTrigger => _abort.future;
  bool get isDone => _completer.isCompleted;
  Duration get elapsed => _watch.elapsed;

  /// Elapsed time has reached the timeout (e.g. the deadline timer was
  /// frozen while iOS suspended the app).
  bool get overdue => _watch.elapsed >= timeout;

  void mark(String name) => _marks[name] = _watch.elapsedMilliseconds;

  void succeed(LudoHttpResponse response) {
    if (!isDone) _completer.complete(response);
  }

  void fail(LudoTransportException error) {
    if (isDone) return;
    failure = error;
    _completer.completeError(error);
    if (!_abort.isCompleted) _abort.complete();
  }

  String describeTimings() => [
    for (final entry in _marks.entries) '${entry.key}@${entry.value}ms',
    'total=${_watch.elapsedMilliseconds}ms',
    if (failure != null) 'failed-in=$phase',
  ].join(' ');
}
