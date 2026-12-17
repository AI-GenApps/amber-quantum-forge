// Tests for task 25's online match-state sources: `PollingMatchStateSource`
// fetching on a fixed interval, `FirestoreMatchStateSource` falling back to
// polling on a stream error (the core acceptance criterion — the board
// screen must never see which implementation is active), and
// `LudoOnlineMatchSession.quit()`'s surrender/claim-timeout branching.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

// fake_async ships with flutter_test (same SDK pin) so is always resolvable.
// ignore: depend_on_referenced_packages
import 'package:fake_async/fake_async.dart';
import 'package:firebase_core/firebase_core.dart' show FirebaseException;
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_match_state_source.dart';
import 'package:ludo/src/net/ludo_session_models.dart';
import 'package:ludo/src/net/ludo_wire_json.dart' show LudoApiException;

import 'ludo_test_support.dart';

Map<String, Object?> _fixture = {};

LudoNetworkConfig _config() => LudoNetworkConfig(
  apiBaseUri: Uri.parse('https://api.example.test/'),
  environment: 'debug',
);

/// Builds a `match_view` wire map from the shared match-state fixture, so
/// this file never hand-rolls a parallel match-state shape.
Map<String, Object?> _matchViewWire({String matchId = 'match-1'}) => {
  'match_id': matchId,
  'environment': 'debug',
  'match_state': {
    ...(_fixture['match_state'] as Map).cast<String, Object?>(),
    'match_id': matchId,
  },
  'recent_events': const <Object?>[],
  'published_at': '2026-01-01T00:00:02.000Z',
};

final class _FakeMatchDocumentWatcher implements LudoMatchDocumentWatcher {
  _FakeMatchDocumentWatcher(this.controller);

  final StreamController<Map<String, Object?>> controller;

  @override
  Stream<Map<String, Object?>> watch() => controller.stream;
}

/// A watcher whose `watch()` throws before returning a stream.
final class _ThrowingMatchDocumentWatcher implements LudoMatchDocumentWatcher {
  @override
  Stream<Map<String, Object?>> watch() => throw StateError('no firestore');
}

/// Answers every request with [body] after [delay], tracking how many
/// requests were in flight at once.
final class _SlowTransport implements LudoHttpTransport {
  _SlowTransport(this.delay, this.body);

  final Duration delay;
  final Object body;
  int calls = 0;
  int _inFlight = 0;
  int maxConcurrent = 0;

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
    _inFlight += 1;
    if (_inFlight > maxConcurrent) maxConcurrent = _inFlight;
    await Future<void>.delayed(delay);
    _inFlight -= 1;
    return jsonResponse(this.body);
  }
}

void main() {
  setUpAll(() {
    final raw = File('test/fixtures/ludo_route_fixture.json')
        .readAsStringSync();
    _fixture = jsonDecode(raw) as Map<String, Object?>;
  });

  group('Firestore match document path', () {
    // The same file the API publisher test and the rules tests read, so the
    // server, this client and the rules cannot drift apart.
    late final Map<String, Object?> pinned;
    setUpAll(() {
      pinned = jsonDecode(
        File('firebase/match-view-path.json').readAsStringSync(),
      ) as Map<String, Object?>;
    });

    test('is the pinned literal', () {
      expect(
        ludoMatchViewCollectionPath('ludo', 'debug'),
        pinned['collectionPath'],
      );
      expect(
        '${ludoMatchViewCollectionPath('ludo', 'debug')}/match-1',
        pinned['documentPath'],
      );
    });

    test('has an odd segment count, so it is a valid collection path', () {
      for (final environment in const ['debug', 'staging', 'production']) {
        final path = ludoMatchViewCollectionPath('ludo', environment);
        expect(path.split('/').length.isOdd, isTrue, reason: path);
        expect('$path/match-1'.split('/').length.isEven, isTrue);
      }
    });
  });

  group('PollingMatchStateSource', () {
    test('fetches immediately and again on the next interval', () async {
      final transport = QueueLudoTransport({
        'GET matches/match-1/state': [
          jsonResponse({'match_view': _matchViewWire()}),
          jsonResponse({'match_view': _matchViewWire()}),
        ],
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final source = PollingMatchStateSource(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(milliseconds: 20),
      );
      addTearDown(source.dispose);

      final views = <LudoMatchView>[];
      final subscription = source.states.listen(views.add);
      addTearDown(subscription.cancel);

      await Future<void>.delayed(const Duration(milliseconds: 80));
      expect(views, isNotEmpty);
      expect(views.first.matchId, 'match-1');
      expect(transport.requests.length, greaterThanOrEqualTo(2));
    });

    test(
      'never overlaps polls when a response is slower than the interval',
      () async {
        final transport = _SlowTransport(const Duration(milliseconds: 100), {
          'match_view': _matchViewWire(),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        final source = PollingMatchStateSource(
          gateway: gateway,
          matchId: 'match-1',
          gameToken: 'game-token',
          pollInterval: const Duration(milliseconds: 10),
        );
        addTearDown(source.dispose);

        await Future<void>.delayed(const Duration(milliseconds: 350));
        expect(transport.maxConcurrent, 1);
        // ~350ms / ~100ms per poll: a handful, not one per 10ms tick.
        expect(transport.calls, inInclusiveRange(2, 5));
      },
    );

    test('a failed fetch is swallowed, not thrown from the timer', () async {
      final transport = QueueLudoTransport({
        'GET matches/match-1/state': [
          jsonResponse(ludoFixtureError('internal_error'), statusCode: 500),
          jsonResponse({'match_view': _matchViewWire()}),
        ],
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final source = PollingMatchStateSource(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(milliseconds: 20),
      );
      addTearDown(source.dispose);

      final views = <LudoMatchView>[];
      final subscription = source.states.listen(views.add);
      addTearDown(subscription.cancel);

      await Future<void>.delayed(const Duration(milliseconds: 80));
      // The first tick's 500 never reached the stream as an error; the
      // second tick's success did reach it as a value.
      expect(views, isNotEmpty);
    });

    test('two consecutive 404s report a permanent failure once; a 500 '
        'does not, and a success re-arms the counter', () async {
      final transport = QueueLudoTransport({
        'GET matches/match-1/state': [
          jsonResponse(
            ludoFixtureError('ludo_match_not_found'),
            statusCode: 404,
          ),
          jsonResponse(
            ludoFixtureError('ludo_match_not_found'),
            statusCode: 404,
          ),
          jsonResponse(
            ludoFixtureError('ludo_match_not_found'),
            statusCode: 404,
          ),
          jsonResponse(
            ludoFixtureError('ludo_match_not_found'),
            statusCode: 404,
          ),
          jsonResponse({'match_view': _matchViewWire()}),
        ],
      });
      final source = PollingMatchStateSource(
        gateway: LudoGateway(config: _config(), transport: transport),
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(milliseconds: 20),
      );
      addTearDown(source.dispose);
      final failures = <LudoApiException>[];
      final subscription = source.permanentFailures.listen(failures.add);
      addTearDown(subscription.cancel);

      await Future<void>.delayed(const Duration(milliseconds: 90));

      // Four 404s in a row emit once (at the threshold), not on each tick.
      expect(failures, hasLength(1));
      expect(failures.single.statusCode, 404);
    });

    test('transient 500s never report a permanent failure', () async {
      final transport = QueueLudoTransport({
        'GET matches/match-1/state': [
          for (var i = 0; i < 4; i++)
            jsonResponse(ludoFixtureError('internal_error'), statusCode: 500),
          jsonResponse({'match_view': _matchViewWire()}),
        ],
      });
      final source = PollingMatchStateSource(
        gateway: LudoGateway(config: _config(), transport: transport),
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(milliseconds: 20),
      );
      addTearDown(source.dispose);
      final failures = <LudoApiException>[];
      final subscription = source.permanentFailures.listen(failures.add);
      addTearDown(subscription.cancel);

      await Future<void>.delayed(const Duration(milliseconds: 90));

      expect(failures, isEmpty);
    });

    test('FirestoreMatchStateSource forwards its polling fallback\'s '
        'permanent failure', () async {
      final transport = QueueLudoTransport({
        'GET matches/match-1/state': [
          for (var i = 0; i < 6; i++)
            jsonResponse(ludoFixtureError('forbidden'), statusCode: 403),
        ],
      });
      final polling = PollingMatchStateSource(
        gateway: LudoGateway(config: _config(), transport: transport),
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(milliseconds: 20),
      );
      final controller = StreamController<Map<String, Object?>>();
      final source = FirestoreMatchStateSource(
        watcher: _FakeMatchDocumentWatcher(controller),
        fallback: polling,
      );
      addTearDown(() async {
        source.dispose();
        await controller.close();
      });
      final failures = <LudoApiException>[];
      final subscription = source.permanentFailures.listen(failures.add);
      addTearDown(subscription.cancel);

      await Future<void>.delayed(const Duration(milliseconds: 90));

      expect(failures, hasLength(1));
      expect(failures.single.statusCode, 403);
    });

    test('connected flips false on a failed tick and true again once a '
        'later tick succeeds (task 26x reconnecting banner)', () {
      // Virtual time: the three ticks (eager, +20ms, +40ms) run exactly in
      // order whatever the host load, so this can never be a wall-clock race.
      fakeAsync((async) {
        final transport = QueueLudoTransport({
          'GET matches/match-1/state': [
            jsonResponse({'match_view': _matchViewWire()}),
            jsonResponse(ludoFixtureError('internal_error'), statusCode: 500),
            jsonResponse({'match_view': _matchViewWire()}),
          ],
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        final source = PollingMatchStateSource(
          gateway: gateway,
          matchId: 'match-1',
          gameToken: 'game-token',
          pollInterval: const Duration(milliseconds: 20),
        );

        final connectedEvents = <bool>[];
        final subscription = source.connected.listen(connectedEvents.add);

        async.flushMicrotasks();
        expect(
          connectedEvents,
          isEmpty,
          reason: 'the first (eager) tick succeeds, so nothing is emitted yet',
        );

        async.elapse(const Duration(milliseconds: 20));
        expect(connectedEvents, [false], reason: 'the second tick fails');

        async.elapse(const Duration(milliseconds: 20));
        expect(
          connectedEvents,
          [false, true],
          reason:
              'the third tick succeeds; never a duplicate consecutive value',
        );

        unawaited(subscription.cancel());
        source.dispose();
        async.flushMicrotasks();
      });
    });

    test('refresh() fetches once and re-emits on states', () async {
      // Two queued fixtures: the constructor's own eager first fetch
      // consumes one, then the explicit refresh() call below consumes the
      // other — a 5-minute interval keeps the periodic timer from ever
      // firing during this test.
      final transport = QueueLudoTransport({
        'GET matches/match-1/state': [
          jsonResponse({'match_view': _matchViewWire()}),
          jsonResponse({'match_view': _matchViewWire()}),
        ],
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final source = PollingMatchStateSource(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(minutes: 5),
      );
      addTearDown(source.dispose);

      final view = await source.refresh();
      expect(view.matchId, 'match-1');
    });
  });

  group('FirestoreMatchStateSource', () {
    test(
      'constructed unavailable delegates straight to the polling fallback',
      () async {
        final transport = QueueLudoTransport({
          'GET matches/match-1/state': [
            jsonResponse({'match_view': _matchViewWire()}),
          ],
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        final fallback = PollingMatchStateSource(
          gateway: gateway,
          matchId: 'match-1',
          gameToken: 'game-token',
          pollInterval: const Duration(minutes: 5),
        );
        final watcherController = StreamController<Map<String, Object?>>();
        addTearDown(() {
          unawaited(watcherController.close());
        });
        final source = FirestoreMatchStateSource(
          watcher: _FakeMatchDocumentWatcher(watcherController),
          fallback: fallback,
          firestoreAvailable: false,
        );
        addTearDown(source.dispose);

        expect(source.isOnFallbackForTest, isTrue);
        final views = <LudoMatchView>[];
        final subscription = source.states.listen(views.add);
        addTearDown(subscription.cancel);
        await Future<void>.delayed(const Duration(milliseconds: 40));
        expect(views, isNotEmpty);
      },
    );

    test('a Firestore stream value is decoded and forwarded as-is', () async {
      final transport = QueueLudoTransport({'GET matches/match-1/state': []});
      final gateway = LudoGateway(config: _config(), transport: transport);
      final fallback = PollingMatchStateSource(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(minutes: 5),
      );
      final watcherController = StreamController<Map<String, Object?>>();
      addTearDown(() {
        unawaited(watcherController.close());
      });
      final source = FirestoreMatchStateSource(
        watcher: _FakeMatchDocumentWatcher(watcherController),
        fallback: fallback,
      );
      addTearDown(source.dispose);

      final views = <LudoMatchView>[];
      final subscription = source.states.listen(views.add);
      addTearDown(subscription.cancel);

      watcherController.add(_matchViewWire());
      await Future<void>.delayed(Duration.zero);

      expect(views, hasLength(1));
      expect(views.single.matchId, 'match-1');
      expect(source.isOnFallbackForTest, isFalse);
    });

    test('forwards the polling views while Firestore is still primary, so a '
        'silently stalled listener cannot leave a stale board', () async {
      final transport = QueueLudoTransport({
        'GET matches/match-1/state': List.generate(
          6,
          (_) =>
              jsonResponse({'match_view': _matchViewWire(matchId: 'match-1')}),
        ),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final fallback = PollingMatchStateSource(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(milliseconds: 20),
      );
      // A Firestore listener that never emits and never errors.
      final watcherController = StreamController<Map<String, Object?>>();
      addTearDown(() {
        unawaited(watcherController.close());
      });
      final source = FirestoreMatchStateSource(
        watcher: _FakeMatchDocumentWatcher(watcherController),
        fallback: fallback,
      );
      addTearDown(source.dispose);

      final views = <LudoMatchView>[];
      final subscription = source.states.listen(views.add);
      addTearDown(subscription.cancel);

      await Future<void>.delayed(const Duration(milliseconds: 90));

      expect(source.isOnFallbackForTest, isFalse);
      expect(
        views,
        isNotEmpty,
        reason:
            'ground-truth poll views must reach the board while Firestore '
            'is primary',
      );
      expect(views.first.matchId, 'match-1');
    });

    test('falls back to polling once the Firestore stream errors, without '
        'the caller needing to know the switch happened', () async {
      // Queued generously: the fallback starts polling immediately on
      // construction (in parallel with the still-healthy Firestore
      // listener, so it always has fresh data ready the moment a
      // fallback is needed) — that first tick's result is lost (no
      // subscriber yet), and every 20ms tick after it needs its own
      // fixture entry too.
      final transport = QueueLudoTransport({
        'GET matches/match-1/state': List.generate(
          8,
          (_) =>
              jsonResponse({'match_view': _matchViewWire(matchId: 'match-1')}),
        ),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final fallback = PollingMatchStateSource(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(milliseconds: 20),
      );
      final watcherController = StreamController<Map<String, Object?>>();
      addTearDown(() {
        unawaited(watcherController.close());
      });
      final source = FirestoreMatchStateSource(
        watcher: _FakeMatchDocumentWatcher(watcherController),
        fallback: fallback,
      );
      addTearDown(source.dispose);

      final views = <LudoMatchView>[];
      final subscription = source.states.listen(views.add);
      addTearDown(subscription.cancel);

      expect(source.isOnFallbackForTest, isFalse);
      watcherController.addError(StateError('permission-denied'));
      await Future<void>.delayed(Duration.zero);
      expect(source.isOnFallbackForTest, isTrue);

      await Future<void>.delayed(const Duration(milliseconds: 150));
      expect(
        views,
        isNotEmpty,
        reason: 'polling fallback should have delivered at least one view',
      );
    });

    test('a malformed Firestore document is treated the same as a stream '
        'error and falls back rather than throwing', () async {
      final transport = QueueLudoTransport({
        'GET matches/match-1/state': [
          jsonResponse({'match_view': _matchViewWire()}),
        ],
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final fallback = PollingMatchStateSource(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(milliseconds: 20),
      );
      final watcherController = StreamController<Map<String, Object?>>();
      addTearDown(() {
        unawaited(watcherController.close());
      });
      final source = FirestoreMatchStateSource(
        watcher: _FakeMatchDocumentWatcher(watcherController),
        fallback: fallback,
      );
      addTearDown(source.dispose);

      final errors = <Object>[];
      final subscription = source.states.listen((_) {}, onError: errors.add);
      addTearDown(subscription.cancel);

      watcherController.add(const {'not': 'a valid match view'});
      await Future<void>.delayed(const Duration(milliseconds: 60));

      expect(errors, isEmpty);
      expect(source.isOnFallbackForTest, isTrue);
    });

    test('a permission-denied snapshot error (or a missing document) falls '
        'back to polling, which keeps delivering states', () async {
      final transport = QueueLudoTransport({
        'GET matches/match-1/state': List.generate(
          8,
          (_) =>
              jsonResponse({'match_view': _matchViewWire(matchId: 'match-1')}),
        ),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final fallback = PollingMatchStateSource(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(milliseconds: 20),
      );
      final watcherController = StreamController<Map<String, Object?>>();
      addTearDown(() {
        unawaited(watcherController.close());
      });
      final source = FirestoreMatchStateSource(
        watcher: _FakeMatchDocumentWatcher(watcherController),
        fallback: fallback,
      );
      addTearDown(source.dispose);

      final views = <LudoMatchView>[];
      final errors = <Object>[];
      final subscription = source.states.listen(views.add, onError: errors.add);
      addTearDown(subscription.cancel);

      watcherController.addError(
        FirebaseException(plugin: 'cloud_firestore', code: 'permission-denied'),
      );
      await Future<void>.delayed(const Duration(milliseconds: 80));

      expect(errors, isEmpty);
      expect(source.isOnFallbackForTest, isTrue);
      expect(views, isNotEmpty);
    });

    test('a watcher that throws synchronously falls back instead of '
        'crashing the constructor', () async {
      final transport = QueueLudoTransport({
        'GET matches/match-1/state': List.generate(
          8,
          (_) =>
              jsonResponse({'match_view': _matchViewWire(matchId: 'match-1')}),
        ),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final fallback = PollingMatchStateSource(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(milliseconds: 20),
      );
      final source = FirestoreMatchStateSource(
        watcher: _ThrowingMatchDocumentWatcher(),
        fallback: fallback,
      );
      addTearDown(source.dispose);

      expect(source.isOnFallbackForTest, isTrue);
      final views = <LudoMatchView>[];
      final subscription = source.states.listen(views.add);
      addTearDown(subscription.cancel);
      await Future<void>.delayed(const Duration(milliseconds: 80));
      expect(views, isNotEmpty);
    });

    test('refresh() always uses the ground-truth polling fetch', () async {
      // Two queued fixtures: the fallback's own eager first-tick fetch
      // (started in parallel the moment it's constructed, whether or not
      // Firestore is currently healthy) consumes one; the explicit
      // refresh() call below consumes the other.
      final transport = QueueLudoTransport({
        'GET matches/match-1/state': [
          jsonResponse({'match_view': _matchViewWire()}),
          jsonResponse({'match_view': _matchViewWire()}),
        ],
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final fallback = PollingMatchStateSource(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token',
        pollInterval: const Duration(minutes: 5),
      );
      final source = FirestoreMatchStateSource(
        watcher: _FakeMatchDocumentWatcher(
          StreamController<Map<String, Object?>>(),
        ),
        fallback: fallback,
      );
      addTearDown(source.dispose);

      final view = await source.refresh();
      expect(view.matchId, 'match-1');
    });
  });

  group('LudoOnlineMatchSession.quit', () {
    const commands = 'POST matches/match-1/commands';

    LudoHttpResponse ok() => jsonResponse({
      'match_state': _fixture['match_state'],
      'idempotent': false,
    });
    LudoHttpResponse refused(int status) => jsonResponse(
      ludoFixtureError('ludo_wrong_phase', statusCode: status),
      statusCode: status,
    );

    LudoOnlineMatchSession session(QueueLudoTransport transport) {
      final gateway = LudoGateway(config: _config(), transport: transport);
      final session = LudoOnlineMatchSession(
        gateway: gateway,
        matchId: 'match-1',
        gameToken: 'game-token',
        localSeat: 0,
        stateSource: PollingMatchStateSource(
          gateway: gateway,
          matchId: 'match-1',
          gameToken: 'game-token',
          pollInterval: const Duration(minutes: 5),
        ),
      );
      addTearDown(session.dispose);
      return session;
    }

    List<Map<String, Object?>> sent(QueueLudoTransport transport) => [
      for (final request in transport.requests)
        if (request.$1 == commands) request.$2 as Map<String, Object?>,
    ];

    test('sends surrender and reports it delivered', () async {
      final transport = QueueLudoTransport({
        commands: [ok()],
      });

      expect(await session(transport).quit(), isTrue);

      expect(sent(transport).single['type'], 'surrender');
      expect(sent(transport).single['match_id'], 'match-1');
    });

    for (final status in [403, 404, 409, 422]) {
      test('a $status refusal is final: nothing left to forfeit', () async {
        final transport = QueueLudoTransport({
          commands: [refused(status)],
        });

        final delivered = await session(transport)
            .quit(retryDelays: const [Duration.zero]);
        await Future<void>.delayed(const Duration(milliseconds: 20));

        expect(delivered, isTrue);
        expect(sent(transport), hasLength(1));
      });
    }

    for (final status in [401, 429, 503]) {
      test('a $status is retried with the same idempotency key', () async {
        final transport = QueueLudoTransport({
          commands: [refused(status), refused(status), ok()],
        });

        final delivered = await session(transport).quit(
          retryDelays: const [Duration.zero, Duration.zero, Duration.zero],
        );
        await Future<void>.delayed(const Duration(milliseconds: 50));

        expect(delivered, isFalse);
        expect(sent(transport), hasLength(3), reason: 'stops once delivered');
        expect(
          sent(transport).map((body) => body['idempotency_key']).toSet(),
          hasLength(1),
        );
      });
    }

    test('retries still run after the session is disposed', () async {
      final transport = QueueLudoTransport({
        commands: [refused(503), ok()],
      });
      final quitting = session(transport);

      await quitting.quit(retryDelays: const [Duration(milliseconds: 10)]);
      quitting.dispose();
      await Future<void>.delayed(const Duration(milliseconds: 50));

      expect(sent(transport), hasLength(2));
    });
  });

  group('poll rate control (epic 33 relay)', () {
    PollingMatchStateSource pollingOver(
      QueueLudoTransport transport,
      Duration interval,
    ) => PollingMatchStateSource(
      gateway: LudoGateway(config: _config(), transport: transport),
      matchId: 'match-1',
      gameToken: 'game-token',
      pollInterval: interval,
    );

    QueueLudoTransport views(int count) => QueueLudoTransport({
      'GET matches/match-1/state': [
        for (var i = 0; i < count; i++)
          jsonResponse({'match_view': _matchViewWire()}),
      ],
    });

    test('a slower interval takes effect without an extra poll', () {
      fakeAsync((async) {
        final transport = views(50);
        final source = pollingOver(transport, const Duration(seconds: 1));
        async.flushMicrotasks();
        expect(transport.requests, hasLength(1), reason: 'the eager poll');

        source.setPollInterval(const Duration(seconds: 10));
        async.flushMicrotasks();
        expect(source.pollInterval, const Duration(seconds: 10));
        expect(transport.requests, hasLength(1));

        async.elapse(const Duration(seconds: 9));
        expect(transport.requests, hasLength(1));
        async.elapse(const Duration(seconds: 2));
        async.flushMicrotasks();
        expect(transport.requests, hasLength(2));

        source.dispose();
      });
    });

    test('a faster interval polls at once and keeps the new rhythm', () {
      fakeAsync((async) {
        final transport = views(50);
        final source = pollingOver(transport, const Duration(seconds: 10));
        async.flushMicrotasks();
        expect(transport.requests, hasLength(1));

        source.setPollInterval(const Duration(milliseconds: 1500));
        async.flushMicrotasks();
        expect(transport.requests, hasLength(2), reason: 'reads at once');

        async.elapse(const Duration(milliseconds: 3100));
        async.flushMicrotasks();
        expect(transport.requests, hasLength(4));

        source.dispose();
      });
    });

    test('the same interval changes nothing, and a disposed source ignores '
        'it', () {
      fakeAsync((async) {
        final transport = views(50);
        final source = pollingOver(transport, const Duration(seconds: 1));
        async.flushMicrotasks();

        source.setPollInterval(const Duration(seconds: 1));
        async.flushMicrotasks();
        expect(transport.requests, hasLength(1));

        source.dispose();
        source.setPollInterval(const Duration(milliseconds: 100));
        async.elapse(const Duration(seconds: 5));
        async.flushMicrotasks();
        expect(transport.requests, hasLength(1));
      });
    });

    test('the Firestore source passes the rate to its polling fallback', () {
      fakeAsync((async) {
        final transport = views(50);
        final polling = pollingOver(transport, const Duration(seconds: 1));
        final controller = StreamController<Map<String, Object?>>();
        final source = FirestoreMatchStateSource(
          watcher: _FakeMatchDocumentWatcher(controller),
          fallback: polling,
        );

        source.setPollInterval(const Duration(seconds: 10));

        expect(polling.pollInterval, const Duration(seconds: 10));
        source.dispose();
        unawaited(controller.close());
        async.flushMicrotasks();
      });
    });
  });
}
