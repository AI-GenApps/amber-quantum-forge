// `LudoRelayMatchStateSource` (epic 33, milestone 7): the relay on top of the
// source Ludo already had. A fake base source and a scripted socket, on
// virtual time.
import 'dart:async';

// fake_async ships with flutter_test (same SDK pin) so is always resolvable.
// ignore: depend_on_referenced_packages
import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_match_state_source.dart';
import 'package:ludo/src/net/ludo_net_log.dart';
import 'package:ludo/src/net/ludo_relay_source.dart';
import 'package:ludo/src/net/ludo_session_models.dart';
import 'package:ludo/src/net/ludo_wire_json.dart' show LudoApiException;

import 'ludo_relay_test_support.dart';

final class _Harness {
  _Harness(this.async, {Future<bool> Function()? relayEnabled}) {
    source = LudoRelayMatchStateSource(
      base: base,
      grants: grants,
      socketFactory: sockets.call,
      relayEnabled: relayEnabled ?? () async => true,
      subscribeToLifecycle: ({required onHide, required onShow}) {
        hide = onHide;
        show = onShow;
        return () => unsubscribed = true;
      },
    );
    source.states.listen(views.add);
    async.flushMicrotasks();
  }

  final FakeAsync async;
  final base = FakeBaseSource();
  final grants = FakeGrants();
  final sockets = FakeSocketFactory();
  final views = <LudoMatchView>[];
  late final LudoRelayMatchStateSource source;
  late void Function() hide;
  late void Function() show;
  bool unsubscribed = false;

  FakeLudoRelaySocket get socket => sockets.latest!;
}

void main() {
  test('relay switched off: no socket, and the base source is left alone', () {
    fakeAsync((async) {
      final harness = _Harness(async, relayEnabled: () async => false);

      expect(harness.sockets.sockets, isEmpty);
      expect(harness.grants.calls, 0);
      expect(harness.base.intervals, isEmpty);

      harness.source.dispose();
    });
  });

  test('a config read that throws counts as no relay', () {
    fakeAsync((async) {
      final harness = _Harness(
        async,
        relayEnabled: () async => throw StateError('offline'),
      );

      expect(harness.sockets.sockets, isEmpty);

      harness.source.dispose();
    });
  });

  test('joining reads the HTTP snapshot and slows the poll to ten seconds', () {
    fakeAsync((async) {
      final harness = _Harness(async);
      expect(harness.sockets.sockets, hasLength(1));

      harness.socket.join();
      async.flushMicrotasks();

      expect(harness.source.isRelayHealthy, isTrue);
      expect(harness.base.refreshes, 1);
      expect(harness.base.intervals, [ludoRelayHealthyPollInterval]);
      expect(ludoRelayHealthyPollInterval, const Duration(seconds: 10));
      // The snapshot reaches the board through [states].
      expect(harness.views.map((view) => view.matchId), ['http']);

      harness.source.dispose();
    });
  });

  test('a relay event reaches the board as a match view', () {
    fakeAsync((async) {
      final harness = _Harness(async);
      harness.socket.join();
      async.flushMicrotasks();

      harness.socket.receive({
        'type': 'event',
        'seq': 101,
        'payload': relayMatchViewWire(matchId: 'relay'),
      });
      async.flushMicrotasks();

      expect(harness.views.map((view) => view.matchId), ['http', 'relay']);
      expect(harness.base.refreshes, 1, reason: 'no extra HTTP read');

      harness.source.dispose();
    });
  });

  test('an event that is not a match view is skipped, not thrown', () {
    fakeAsync((async) {
      final harness = _Harness(async);
      harness.socket.join();
      async.flushMicrotasks();

      harness.socket
        ..receive({'type': 'event', 'seq': 101, 'payload': 'nonsense'})
        ..receive({
          'type': 'event',
          'seq': 102,
          'payload': {'match_id': 'm'},
        });
      async.flushMicrotasks();

      expect(harness.views.map((view) => view.matchId), ['http']);
      expect(harness.source.isRelayHealthy, isTrue);

      harness.source.dispose();
    });
  });

  test('resync_required reads the HTTP snapshot', () {
    fakeAsync((async) {
      final harness = _Harness(async);
      harness.socket.join();
      async.flushMicrotasks();

      harness.socket.receive({'type': 'resync_required', 'seq': 900});
      async.flushMicrotasks();

      expect(harness.base.refreshes, 2);

      harness.source.dispose();
    });
  });

  test('a snapshot read that fails is not an error for the board, but is '
      'reported', () {
    fakeAsync((async) {
      final logged = <String>[];
      ludoNetLogSinkForTest = logged.add;
      addTearDown(() => ludoNetLogSinkForTest = null);
      final harness = _Harness(async);
      harness.base.refreshFails = true;

      harness.socket.join();
      async.flushMicrotasks();

      expect(harness.base.refreshes, 1);
      expect(harness.source.isRelayHealthy, isTrue);
      expect(logged.where((line) => line.contains('resync failed')), [
        'ludo-net: relay resync failed StateError',
      ]);

      harness.source.dispose();
    });
  });

  test('a failed snapshot read does not stop the next resync', () {
    fakeAsync((async) {
      final harness = _Harness(async);
      harness.base.refreshFails = true;
      harness.socket.join();
      async.flushMicrotasks();

      harness.base.refreshFails = false;
      harness.socket.receive({'type': 'resync_required', 'seq': 900});
      async.flushMicrotasks();

      expect(harness.base.refreshes, 2);
      expect(harness.views.map((view) => view.matchId), ['http']);

      harness.source.dispose();
    });
  });

  test('resyncs asked for while one is being read run one at a time, and a '
      'late request still gets its own read', () {
    fakeAsync((async) {
      final harness = _Harness(async);
      final gate = harness.base.refreshGate = Completer<void>();
      harness.socket.join();
      async.flushMicrotasks();
      expect(harness.base.refreshes, 1);

      harness.socket
        ..receive({'type': 'resync_required', 'seq': 900})
        ..receive({'type': 'resync_required', 'seq': 901});
      async.flushMicrotasks();
      expect(harness.base.refreshes, 1, reason: 'the first read is still out');

      harness.base.refreshGate = null;
      gate.complete();
      async.flushMicrotasks();
      // Both late requests are answered by one follow-up read, not two
      // parallel ones.
      expect(harness.base.refreshes, 2);

      harness.source.dispose();
    });
  });

  test('disposing while a snapshot read is out drops the queued resync', () {
    fakeAsync((async) {
      final harness = _Harness(async);
      final gate = harness.base.refreshGate = Completer<void>();
      harness.socket.join();
      async.flushMicrotasks();
      harness.socket
        ..receive({'type': 'resync_required', 'seq': 900})
        ..receive({'type': 'resync_required', 'seq': 901});
      async.flushMicrotasks();

      harness.source.dispose();
      harness.base.refreshGate = null;
      gate.complete();
      async.flushMicrotasks();

      expect(harness.base.refreshes, 1);
    });
  });

  test('losing the socket puts the poll back to its normal rate', () {
    fakeAsync((async) {
      final harness = _Harness(async);
      harness.socket.join();
      async.flushMicrotasks();

      harness.socket.serverClose();
      async.flushMicrotasks();

      expect(harness.source.isRelayHealthy, isFalse);
      expect(harness.base.intervals, [
        ludoRelayHealthyPollInterval,
        ludoMatchStatePollInterval,
      ]);

      // And it joins again by itself.
      async.elapse(const Duration(seconds: 2));
      async.flushMicrotasks();
      harness.socket.join();
      async.flushMicrotasks();
      expect(harness.base.intervals.last, ludoRelayHealthyPollInterval);

      harness.source.dispose();
    });
  });

  test('a relay that stops giving tokens stays off and leaves the poll rate '
      'alone', () {
    fakeAsync((async) {
      final harness = _Harness(async);
      // The first token worked; now the server answers "no relay here".
      harness.grants.answer = (_) => null;
      harness.socket.serverClose();
      async.elapse(const Duration(minutes: 1));
      async.flushMicrotasks();

      final opened = harness.sockets.sockets.length;
      async.elapse(const Duration(minutes: 5));
      async.flushMicrotasks();
      expect(harness.sockets.sockets, hasLength(opened));
      expect(harness.base.intervals, isEmpty);

      harness.source.dispose();
    });
  });

  test('forwards the base source\'s states, connectivity and failures', () {
    fakeAsync((async) {
      final harness = _Harness(async);
      final connected = <bool>[];
      final failures = <LudoApiException>[];
      harness.source.connected.listen(connected.add);
      harness.source.permanentFailures.listen(failures.add);

      harness.base.statesController.add(
        LudoMatchView.fromWire(relayMatchViewWire(matchId: 'firestore')),
      );
      harness.base.connectedController.add(false);
      const gone = LudoApiException(
        statusCode: 404,
        code: 'x',
        message: 'x',
        diagnosticId: 'x',
      );
      harness.base.failuresController.add(gone);
      async.flushMicrotasks();

      expect(harness.views.map((view) => view.matchId), ['firestore']);
      expect(connected, [false]);
      expect(failures, [gone]);

      harness.source.dispose();
    });
  });

  test('the socket follows the app lifecycle', () {
    fakeAsync((async) {
      final harness = _Harness(async);
      harness.socket.join();
      async.flushMicrotasks();

      harness.hide();
      async.flushMicrotasks();
      expect(harness.sockets.sockets.single.closed, isTrue);
      expect(harness.source.isRelayHealthy, isFalse);

      harness.show();
      async.flushMicrotasks();
      expect(harness.sockets.sockets, hasLength(2));
      harness.socket.join();
      async.flushMicrotasks();
      expect(harness.source.isRelayHealthy, isTrue);

      harness.source.dispose();
    });
  });

  test('dispose releases the socket, the lifecycle hook and the base', () {
    fakeAsync((async) {
      final harness = _Harness(async);
      harness.socket.join();
      async.flushMicrotasks();

      harness.source.dispose();
      harness.source.dispose();
      async.flushMicrotasks();

      expect(harness.sockets.sockets.single.closed, isTrue);
      expect(harness.unsubscribed, isTrue);
      expect(harness.base.disposed, isTrue);
      async.elapse(const Duration(minutes: 1));
      expect(harness.sockets.sockets, hasLength(1));
    });
  });
}
