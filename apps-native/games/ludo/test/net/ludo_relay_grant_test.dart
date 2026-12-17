// Relay tokens and relay discovery (epic 33, milestone 7).
import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_net_log.dart';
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

    test('without an expiry it caches for the documented ten minutes less '
        'thirty seconds', () async {
      final grants = CachingLudoRelayGrants(
        request: () => request(),
        clock: clock,
      );

      expect((await grants.get())!.token, 'token-1');
      clock.value = clock.value.add(const Duration(minutes: 9));
      expect((await grants.get())!.token, 'token-1');
      expect(requests, 1);

      clock.value = clock.value.add(const Duration(seconds: 31));
      expect((await grants.get())!.token, 'token-2');
    });

    group('uses the expiresAt the server sent', () {
      LudoRelayToken expiringIn(Duration left, int n) => LudoRelayToken(
        token: 'token-$n',
        url: 'wss://relay.example.test/v1/ws',
        expiresAt: clock.value.add(left),
      );

      test(
        'a shorter lifetime is refreshed thirty seconds before it ends',
        () async {
          request = () async {
            requests += 1;
            return expiringIn(const Duration(minutes: 3), requests);
          };
          final grants = CachingLudoRelayGrants(
            request: () => request(),
            clock: clock,
          );

          await grants.get();
          clock.value = clock.value.add(
            const Duration(minutes: 2, seconds: 29),
          );
          expect((await grants.get())!.token, 'token-1');

          clock.value = clock.value.add(const Duration(seconds: 2));
          expect((await grants.get())!.token, 'token-2');
        },
      );

      test('a token about to expire is handed out but never reused', () async {
        request = () async {
          requests += 1;
          return expiringIn(const Duration(seconds: 20), requests);
        };
        final grants = CachingLudoRelayGrants(
          request: () => request(),
          clock: clock,
        );

        expect((await grants.get())!.token, 'token-1');
        expect((await grants.get())!.token, 'token-2');
      });

      test('an already expired token is not reused either', () async {
        request = () async {
          requests += 1;
          return expiringIn(const Duration(minutes: -5), requests);
        };
        final grants = CachingLudoRelayGrants(
          request: () => request(),
          clock: clock,
        );

        await grants.get();
        expect((await grants.get())!.token, 'token-2');
      });

      test('a far-off expiry cannot keep a token past the documented '
          'lifetime', () async {
        request = () async {
          requests += 1;
          return expiringIn(const Duration(days: 2), requests);
        };
        final grants = CachingLudoRelayGrants(
          request: () => request(),
          clock: clock,
        );

        await grants.get();
        clock.value = clock.value.add(const Duration(minutes: 9));
        expect((await grants.get())!.token, 'token-1');
        clock.value = clock.value.add(const Duration(seconds: 31));
        expect((await grants.get())!.token, 'token-2');
      });
    });

    group('single flight', () {
      test('callers that arrive while a request is out share it', () async {
        final gate = Completer<void>();
        request = () async {
          requests += 1;
          await gate.future;
          return LudoRelayToken(
            token: 'token-$requests',
            url: 'wss://relay.example.test/v1/ws',
          );
        };
        final grants = CachingLudoRelayGrants(
          request: () => request(),
          clock: clock,
        );

        final answers = Future.wait([
          grants.get(),
          grants.get(fresh: true),
          grants.get(),
        ]);
        await pumpEventQueue();
        expect(requests, 1);
        gate.complete();

        expect((await answers).map((token) => token!.token), [
          'token-1',
          'token-1',
          'token-1',
        ]);
        expect(requests, 1);
        // Once settled the answer is cached as usual.
        expect((await grants.get())!.token, 'token-1');
        expect(requests, 1);
      });

      test('a failure reaches every waiting caller and the next call asks '
          'again', () async {
        final gate = Completer<void>();
        final failure = StateError('offline');
        request = () async {
          requests += 1;
          await gate.future;
          if (requests == 1) throw failure;
          return LudoRelayToken(
            token: 'token-$requests',
            url: 'wss://relay.example.test/v1/ws',
          );
        };
        final grants = CachingLudoRelayGrants(
          request: () => request(),
          clock: clock,
        );

        final first = expectLater(grants.get(), throwsA(same(failure)));
        final second = expectLater(grants.get(), throwsA(same(failure)));
        await pumpEventQueue();
        gate.complete();
        await first;
        await second;
        expect(requests, 1);

        expect((await grants.get())!.token, 'token-2');
        expect(requests, 2);
      });

      test('a "no relay" answer is shared too, and not cached', () async {
        request = () async {
          requests += 1;
          throw _http(503);
        };
        final grants = CachingLudoRelayGrants(
          request: () => request(),
          clock: clock,
        );

        final answers = await Future.wait([grants.get(), grants.get()]);
        expect(answers, [isNull, isNull]);
        expect(requests, 1);
      });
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

    group('an insecure address', () {
      late List<String> logged;

      setUp(() {
        logged = [];
        ludoNetLogSinkForTest = logged.add;
        addTearDown(() => ludoNetLogSinkForTest = null);
      });

      CachingLudoRelayGrants grantsFor(
        String url, {
        bool allowInsecure = false,
      }) => CachingLudoRelayGrants(
        request: () async {
          requests += 1;
          return LudoRelayToken(token: 'secret-token', url: url);
        },
        allowInsecure: allowInsecure,
        clock: clock,
      );

      test('is never used: no relay, reported, and not cached', () async {
        for (final allowInsecure in [false, true]) {
          final grants = grantsFor(
            'ws://relay.example.test/v1/ws',
            allowInsecure: allowInsecure,
          );
          expect(await grants.get(), isNull, reason: 'allow=$allowInsecure');
          expect(await grants.get(), isNull);
        }
        expect(requests, 4, reason: 'a rejected answer is not cached');
        expect(logged, hasLength(4));
        expect(logged.join(), isNot(contains('secret-token')));
        expect(logged.join(), isNot(contains('relay.example.test')));
      });

      test('a loopback address is used by a debug build only', () async {
        expect(await grantsFor('ws://localhost:8080/v1/ws').get(), isNull);
        expect(
          await grantsFor(
            'ws://10.0.2.2:8080/v1/ws',
            allowInsecure: true,
          ).get(),
          isNotNull,
        );
        expect(
          await grantsFor(
            'ws://127.0.0.1:8080/v1/ws',
            allowInsecure: true,
          ).get(),
          isNotNull,
        );
      });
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
          'match_relay': {'wsUrl': 'ws://relay.example.test/v1/ws'},
        }, allowInsecure: true),
        isFalse,
        reason: 'plain ws is for loopback only',
      );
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
        'feature_flags': ?flags,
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
