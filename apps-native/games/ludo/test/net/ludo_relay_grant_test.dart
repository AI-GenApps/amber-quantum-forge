// Relay tokens and relay discovery (epic 33, milestone 7).
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_relay_discovery.dart';
import 'package:ludo/src/net/ludo_relay_grant.dart';
import 'package:ludo/src/net/ludo_relay_wire.dart';
import 'package:ludo/src/net/ludo_wire_json.dart';
import 'package:platform_core/platform_core.dart' show Clock;

final class _MutableClock implements Clock {
  _MutableClock(this.value);

  DateTime value;

  @override
  DateTime now() => value;
}

LudoApiException _http(int status) => LudoApiException(
  statusCode: status,
  code: 'x',
  message: 'x',
  diagnosticId: 'x',
);

void main() {
  group('CachingLudoRelayGrants', () {
    late _MutableClock clock;
    late int requests;
    late Future<LudoRelayToken> Function() request;

    setUp(() {
      clock = _MutableClock(DateTime.utc(2026, 1, 1));
      requests = 0;
      request = () async {
        requests += 1;
        return LudoRelayToken(
          token: 'token-$requests',
          url: 'wss://relay.example.test/v1/ws',
        );
      };
    });

    test('caches a token until a minute before it expires', () async {
      final grants = CachingLudoRelayGrants(
        request: () => request(),
        clock: clock,
      );

      expect((await grants.get())!.token, 'token-1');
      clock.value = clock.value.add(const Duration(minutes: 8));
      expect((await grants.get())!.token, 'token-1');
      expect(requests, 1);

      clock.value = clock.value.add(const Duration(seconds: 61));
      expect((await grants.get())!.token, 'token-2');
    });

    test('a fresh request skips the cache', () async {
      final grants = CachingLudoRelayGrants(
        request: () => request(),
        clock: clock,
      );
      await grants.get();

      expect((await grants.get(fresh: true))!.token, 'token-2');
    });

    test('503 (relay off) and 404 (not a player) mean no relay', () async {
      for (final status in [503, 404]) {
        final grants = CachingLudoRelayGrants(
          request: () async => throw _http(status),
          clock: clock,
        );
        expect(await grants.get(), isNull, reason: '$status');
      }
    });

    test('other failures are rethrown so the caller retries', () async {
      for (final failure in <Object>[_http(500), _http(401), StateError('x')]) {
        final grants = CachingLudoRelayGrants(
          request: () async => throw failure,
          clock: clock,
        );
        await expectLater(grants.get(), throwsA(same(failure)));
      }
    });

    test('an address that is not a socket URL means no relay', () async {
      for (final url in ['https://relay.example.test', 'relay', 'wss://']) {
        final grants = CachingLudoRelayGrants(
          request: () async => LudoRelayToken(token: 't', url: url),
          clock: clock,
        );
        expect(await grants.get(), isNull, reason: url);
      }
    });
  });

  group('ludoRelayEnabledIn', () {
    test('needs a relay address', () {
      expect(ludoRelayEnabledIn({}), isFalse);
      expect(ludoRelayEnabledIn({'match_relay': 'x'}), isFalse);
      expect(ludoRelayEnabledIn({'match_relay': <String, Object?>{}}), isFalse);
      expect(
        ludoRelayEnabledIn({
          'match_relay': {'wsUrl': 'wss://relay.example.test/v1/ws'},
        }),
        isTrue,
      );
    });

    test('only a secure address, unless local debug allows the other', () {
      final config = {
        'match_relay': {'wsUrl': 'ws://localhost:8080/v1/ws'},
      };
      expect(ludoRelayEnabledIn(config), isFalse);
      expect(ludoRelayEnabledIn(config, allowInsecure: true), isTrue);
      expect(
        ludoRelayEnabledIn({
          'match_relay': {'wsUrl': 'https://relay.example.test'},
        }, allowInsecure: true),
        isFalse,
      );
    });

    test('the ludoRealtimeRelay flag set to false is a kill switch', () {
      Map<String, Object?> config(Object? flags) => {
        'match_relay': {'wsUrl': 'wss://relay.example.test/v1/ws'},
        if (flags != null) 'feature_flags': flags,
      };
      expect(ludoRelayEnabledIn(config(null)), isTrue);
      expect(ludoRelayEnabledIn(config({'chessRealtimeRelay': false})), isTrue);
      expect(ludoRelayEnabledIn(config({'ludoRealtimeRelay': true})), isTrue);
      expect(ludoRelayEnabledIn(config({'ludoRealtimeRelay': false})), isFalse);
    });
  });

  group('LudoRelayDiscovery', () {
    final relayOn = <String, Object?>{
      'match_relay': {'wsUrl': 'wss://relay.example.test/v1/ws'},
    };

    test(
      'reads the config once and trusts the answer for five minutes',
      () async {
        final clock = _MutableClock(DateTime.utc(2026, 1, 1));
        var reads = 0;
        final discovery = LudoRelayDiscovery(
          fetchConfig: () async {
            reads += 1;
            return relayOn;
          },
          clock: clock,
        );

        expect(await discovery.enabled(), isTrue);
        expect(await discovery.enabled(), isTrue);
        expect(reads, 1);

        clock.value = clock.value.add(const Duration(minutes: 5, seconds: 1));
        expect(await discovery.enabled(), isTrue);
        expect(reads, 2);
      },
    );

    test('concurrent callers share one read', () async {
      var reads = 0;
      final discovery = LudoRelayDiscovery(
        fetchConfig: () async {
          reads += 1;
          return relayOn;
        },
      );

      final answers = await Future.wait([
        discovery.enabled(),
        discovery.enabled(),
        discovery.enabled(),
      ]);

      expect(answers, [true, true, true]);
      expect(reads, 1);
    });

    test(
      'a failed read means no relay, retried after thirty seconds',
      () async {
        final clock = _MutableClock(DateTime.utc(2026, 1, 1));
        var reads = 0;
        var fail = true;
        final discovery = LudoRelayDiscovery(
          fetchConfig: () async {
            reads += 1;
            if (fail) throw _http(500);
            return relayOn;
          },
          clock: clock,
        );

        expect(await discovery.enabled(), isFalse);
        clock.value = clock.value.add(const Duration(seconds: 29));
        expect(await discovery.enabled(), isFalse);
        expect(reads, 1);

        fail = false;
        clock.value = clock.value.add(const Duration(seconds: 2));
        expect(await discovery.enabled(), isTrue);
        expect(reads, 2);
      },
    );
  });
}
