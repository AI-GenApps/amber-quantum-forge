// The relay socket of one match (epic 33, milestone 7): join and resume,
// backoff, token refresh, liveness, and the app lifecycle, on virtual time
// with a scripted socket.
// fake_async ships with flutter_test (same SDK pin) so is always resolvable.
// ignore: depend_on_referenced_packages
import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_relay_connection.dart';
import 'package:ludo/src/net/ludo_relay_wire.dart';

import 'ludo_relay_test_support.dart';

final class _Harness {
  _Harness(this.async) {
    connection = LudoRelayConnection(
      grants: grants,
      socketFactory: sockets.call,
      onEvent: events.add,
      onResync: () => resyncs += 1,
      onHealthChanged: health.add,
      onUnavailable: () => unavailable += 1,
      random: ZeroRandom(),
    );
  }

  final FakeAsync async;
  final grants = FakeGrants();
  final sockets = FakeSocketFactory();
  final events = <LudoRelayEvent>[];
  final health = <bool>[];
  int resyncs = 0;
  int unavailable = 0;
  late final LudoRelayConnection connection;

  void start() {
    connection.start();
    async.flushMicrotasks();
  }

  FakeLudoRelaySocket get socket => sockets.latest!;
}

void main() {
  group('ludoRelayBackoff', () {
    test('doubles from one second and stops at thirty', () {
      expect(
        [for (var n = 1; n <= 8; n++) ludoRelayBackoff(n).inSeconds],
        [1, 2, 4, 8, 16, 30, 30, 30],
      );
    });
  });

  group('joining', () {
    test('offers match.v1 and the bearer token, then joins from seq 0', () {
      fakeAsync((async) {
        final harness = _Harness(async)..start();

        expect(harness.socket.url.toString(), 'wss://relay.example.test/v1/ws');
        expect(harness.socket.protocols, ['match.v1', 'bearer.token-1']);
        harness.socket.open();
        async.flushMicrotasks();
        expect(harness.socket.sentOfType('join'), [
          {'type': 'join', 'lastSeq': 0},
        ]);
        expect(harness.connection.isHealthy, isFalse);

        harness.connection.stop();
      });
    });

    test('hello makes the link healthy and asks for the HTTP snapshot', () {
      fakeAsync((async) {
        final harness = _Harness(async)..start();

        harness.socket.join();
        async.flushMicrotasks();

        expect(harness.connection.isHealthy, isTrue);
        expect(harness.health, [true]);
        expect(harness.resyncs, 1);

        harness.connection.stop();
      });
    });

    test('forwards events, drops ones at or below the last seq, and reads the '
        'snapshot on resync_required', () {
      fakeAsync((async) {
        final harness = _Harness(async)..start();
        harness.socket.join(seq: 100);
        async.flushMicrotasks();

        harness.socket
          ..receive({
            'type': 'event',
            'seq': 101,
            'payload': {'a': 1},
          })
          ..receive({
            'type': 'event',
            'seq': 101,
            'payload': {'a': 2},
          })
          ..receive({
            'type': 'event',
            'seq': 99,
            'payload': {'a': 3},
          })
          ..receive({
            'type': 'event',
            'seq': 102,
            'payload': {'a': 4},
          });
        async.flushMicrotasks();
        expect(harness.events.map((event) => event.seq), [101, 102]);

        harness.socket.receive({'type': 'resync_required', 'seq': 500});
        async.flushMicrotasks();
        expect(harness.resyncs, 2);

        harness.connection.stop();
      });
    });

    test('ignores frames it does not know and presence', () {
      fakeAsync((async) {
        final harness = _Harness(async)..start();
        harness.socket.join();
        async.flushMicrotasks();

        harness.socket
          ..receive({
            'type': 'presence',
            'seats': [0],
          })
          ..receive({'type': 'surprise'})
          ..receive({'type': 'error', 'code': 'rate_limited'});
        async.flushMicrotasks();

        expect(harness.events, isEmpty);
        expect(harness.resyncs, 1);
        expect(harness.connection.isHealthy, isTrue);

        harness.connection.stop();
      });
    });
  });

  group('reconnecting', () {
    test('after a lost socket it rejoins from the last seq and reads the '
        'snapshot again', () {
      fakeAsync((async) {
        final harness = _Harness(async)..start();
        harness.socket.join(seq: 100);
        async.flushMicrotasks();
        harness.socket.receive({'type': 'event', 'seq': 105, 'payload': {}});
        async.flushMicrotasks();

        harness.socket.serverClose();
        async.flushMicrotasks();
        expect(harness.health, [true, false]);
        expect(harness.sockets.sockets, hasLength(1));

        async.elapse(const Duration(milliseconds: 999));
        expect(harness.sockets.sockets, hasLength(1));
        async.elapse(const Duration(milliseconds: 2));
        async.flushMicrotasks();
        expect(harness.sockets.sockets, hasLength(2));

        harness.socket.open();
        async.flushMicrotasks();
        expect(harness.socket.sentOfType('join'), [
          {'type': 'join', 'lastSeq': 105},
        ]);
        harness.socket.receive({
          'type': 'hello',
          'protocol': 1,
          'room': 'r',
          'seq': 7,
        });
        async.flushMicrotasks();
        expect(harness.health, [true, false, true]);
        expect(harness.resyncs, 2);

        harness.connection.stop();
      });
    });

    test('attempts that never join back off and ask for a fresh token', () {
      fakeAsync((async) {
        final harness = _Harness(async)..start();

        harness.socket.failToOpen();
        async.flushMicrotasks();
        async.elapse(const Duration(seconds: 1));
        async.flushMicrotasks();
        expect(harness.sockets.sockets, hasLength(2));

        harness.socket.failToOpen();
        async.flushMicrotasks();
        async.elapse(const Duration(seconds: 1));
        expect(harness.sockets.sockets, hasLength(2), reason: 'now waits 2 s');
        async.elapse(const Duration(seconds: 1));
        async.flushMicrotasks();
        expect(harness.sockets.sockets, hasLength(3));

        // The first request was not forced; every one after a refused
        // upgrade is (the token may have expired).
        expect(harness.grants.freshFlags, [false, true, true]);
        expect(harness.unavailable, 0);

        harness.connection.stop();
      });
    });

    test('a failing token request backs off too, and never gives up', () {
      fakeAsync((async) {
        final harness = _Harness(async);
        harness.grants.failure = StateError('offline');
        harness.start();
        expect(harness.sockets.sockets, isEmpty);

        for (var attempt = 0; attempt < 6; attempt++) {
          async.elapse(const Duration(seconds: 31));
          async.flushMicrotasks();
        }
        expect(harness.grants.calls, greaterThan(4));
        expect(harness.unavailable, 0);

        harness.grants.failure = null;
        async.elapse(const Duration(seconds: 31));
        async.flushMicrotasks();
        expect(harness.sockets.sockets, hasLength(1));

        harness.connection.stop();
      });
    });

    test('a socket that opens but never answers the join is dropped', () {
      fakeAsync((async) {
        final harness = _Harness(async)..start();
        harness.socket.open();
        async.flushMicrotasks();

        async.elapse(ludoRelayJoinTimeout + const Duration(milliseconds: 1));
        async.flushMicrotasks();

        expect(harness.socket.closed, isTrue);
        expect(harness.connection.isHealthy, isFalse);
        async.elapse(const Duration(seconds: 1));
        async.flushMicrotasks();
        expect(harness.sockets.sockets, hasLength(2));

        harness.connection.stop();
      });
    });
  });

  group('no relay for this match', () {
    test('no token stops the connection for good and says so once', () {
      fakeAsync((async) {
        final harness = _Harness(async);
        harness.grants.answer = (_) => null;
        harness.start();

        expect(harness.unavailable, 1);
        expect(harness.sockets.sockets, isEmpty);

        async.elapse(const Duration(minutes: 2));
        harness.connection
          ..pause()
          ..resume();
        async.flushMicrotasks();
        expect(harness.grants.calls, 1);
        expect(harness.sockets.sockets, isEmpty);
      });
    });
  });

  group('liveness', () {
    test('pings a live socket and drops it when no answer comes', () {
      fakeAsync((async) {
        final harness = _Harness(async)..start();
        harness.socket.join();
        async.flushMicrotasks();

        async.elapse(ludoRelayPingInterval);
        expect(harness.socket.sentOfType('ping'), hasLength(1));
        // The relay answers: still alive.
        harness.socket.receive({'type': 'pong'});
        async.flushMicrotasks();

        async.elapse(ludoRelayPingInterval);
        expect(harness.socket.sentOfType('ping'), hasLength(2));
        // No pong this time: alive until the timeout runs out, then dropped.
        async.elapse(ludoRelayPongTimeout - const Duration(milliseconds: 1));
        expect(harness.connection.isHealthy, isTrue);
        async.elapse(const Duration(milliseconds: 2));
        async.flushMicrotasks();
        expect(harness.connection.isHealthy, isFalse);
        expect(harness.sockets.sockets.first.closed, isTrue);
        expect(harness.sockets.sockets, hasLength(1));

        async.elapse(const Duration(seconds: 1));
        async.flushMicrotasks();
        expect(harness.sockets.sockets, hasLength(2));

        harness.connection.stop();
      });
    });
  });

  group('app lifecycle and stop', () {
    test('pause closes the socket; resume reconnects at once', () {
      fakeAsync((async) {
        final harness = _Harness(async)..start();
        harness.socket.join();
        async.flushMicrotasks();

        harness.connection.pause();
        async.flushMicrotasks();
        expect(harness.sockets.sockets.single.closed, isTrue);
        expect(harness.health, [true, false]);

        // Nothing reconnects while paused, however long it lasts.
        async.elapse(const Duration(minutes: 5));
        async.flushMicrotasks();
        expect(harness.sockets.sockets, hasLength(1));

        harness.connection.resume();
        async.flushMicrotasks();
        expect(harness.sockets.sockets, hasLength(2));

        harness.connection.stop();
      });
    });

    test('stop is final: no callbacks and no reconnect afterwards', () {
      fakeAsync((async) {
        final harness = _Harness(async)..start();
        harness.socket.join();
        async.flushMicrotasks();

        harness.connection.stop();
        harness.socket.receive({'type': 'event', 'seq': 200, 'payload': {}});
        async.flushMicrotasks();
        async.elapse(const Duration(minutes: 2));
        harness.connection.resume();
        async.flushMicrotasks();

        expect(harness.events, isEmpty);
        expect(harness.sockets.sockets, hasLength(1));
        expect(harness.sockets.sockets.single.closed, isTrue);
      });
    });
  });
}
