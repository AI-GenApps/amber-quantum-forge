// The relay's protocol v1 frames, as the Ludo client reads them (epic 33,
// milestone 7). The frame shapes mirror `packages/match-core/src/relay/
// frames.ts`.
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_relay_wire.dart';

import 'ludo_relay_test_support.dart';

void main() {
  group('parseLudoRelayFrame', () {
    test('reads hello, event and resync_required', () {
      final hello = parseLudoRelayFrame(
        '{"type":"hello","protocol":1,"room":"ludo:m","seq":42}',
      );
      expect(hello, isA<LudoRelayHello>().having((f) => f.seq, 'seq', 42));

      final event = parseLudoRelayFrame(
        '{"type":"event","seq":43,"payload":{"a":1}}',
      );
      expect(
        event,
        isA<LudoRelayEvent>().having((f) => f.seq, 'seq', 43).having(
          (f) => f.payload,
          'payload',
          {'a': 1},
        ),
      );

      final resync = parseLudoRelayFrame('{"type":"resync_required","seq":9}');
      expect(
        resync,
        isA<LudoRelayResyncRequired>().having((f) => f.seq, 'seq', 9),
      );
    });

    test('reads presence, pong and error without needing their fields', () {
      expect(
        parseLudoRelayFrame('{"type":"presence","seats":[1]}'),
        isA<LudoRelayPresence>(),
      );
      expect(parseLudoRelayFrame('{"type":"pong"}'), isA<LudoRelayPong>());
      expect(
        parseLudoRelayFrame('{"type":"error","code":"rate_limited"}'),
        isA<LudoRelayError>().having((f) => f.code, 'code', 'rate_limited'),
      );
      expect(
        parseLudoRelayFrame('{"type":"error"}'),
        isA<LudoRelayError>().having((f) => f.code, 'code', 'error'),
      );
    });

    test('answers null for anything malformed or unknown', () {
      for (final text in [
        'not json',
        '[]',
        '"hello"',
        '{}',
        '{"type":"hello"}',
        '{"type":"hello","seq":-1}',
        '{"type":"hello","seq":1.5}',
        '{"type":"event","seq":"1"}',
        '{"type":"resync_required"}',
        '{"type":"somethingNew","seq":1}',
      ]) {
        expect(parseLudoRelayFrame(text), isNull, reason: text);
      }
    });
  });

  test('the join and ping frames match the protocol', () {
    expect(jsonDecode(ludoRelayJoinFrame(7)), {'type': 'join', 'lastSeq': 7});
    expect(jsonDecode(ludoRelayPingFrame), {'type': 'ping'});
    expect(ludoRelaySubprotocol, 'match.v1');
    expect(ludoRelayBearerPrefix, 'bearer.');
  });

  group('ludoMatchViewFromRelayEvent', () {
    test('reads the match view the API publishes', () {
      final view = ludoMatchViewFromRelayEvent(
        LudoRelayEvent(5, relayMatchViewWire(matchId: 'match-7')),
      );
      expect(view, isNotNull);
      expect(view!.matchId, 'match-7');
    });

    test('skips a payload that is not a match view', () {
      expect(
        ludoMatchViewFromRelayEvent(const LudoRelayEvent(1, null)),
        isNull,
      );
      expect(
        ludoMatchViewFromRelayEvent(const LudoRelayEvent(1, 'text')),
        isNull,
      );
      expect(
        ludoMatchViewFromRelayEvent(const LudoRelayEvent(1, {'match_id': 'm'})),
        isNull,
      );
    });
  });

  test('LudoRelayToken reads the token route answer', () {
    final token = LudoRelayToken.fromWire({
      'token': 't',
      'url': 'wss://relay.example.test/v1/ws',
      'protocol': 'match.v1',
      'expiresAt': '2026-01-01T00:10:00.000Z',
    });
    expect(token.token, 't');
    expect(token.url, 'wss://relay.example.test/v1/ws');
    expect(token.expiresAt, DateTime.utc(2026, 1, 1, 0, 10));
    expect(() => LudoRelayToken.fromWire({'token': 't'}), throwsA(anything));
  });

  test('LudoRelayToken has no expiry when the answer has none that parses', () {
    for (final expiresAt in <Object?>[null, 'soon', 42]) {
      final token = LudoRelayToken.fromWire({
        'token': 't',
        'url': 'wss://relay.example.test/v1/ws',
        'expiresAt': ?expiresAt,
      });
      expect(token.expiresAt, isNull, reason: '$expiresAt');
    }
  });

  group('ludoRelayUrlAllowed', () {
    test(
      'wss always, ws only to loopback and only when insecure is allowed',
      () {
        expect(ludoRelayUrlAllowed('wss://relay.example.test/v1/ws'), isTrue);
        expect(ludoRelayUrlAllowed('ws://relay.example.test/v1/ws'), isFalse);
        expect(
          ludoRelayUrlAllowed(
            'ws://relay.example.test/v1/ws',
            allowInsecure: true,
          ),
          isFalse,
          reason: 'a remote host is never reachable in the clear',
        );
        for (final host in ['localhost', '127.0.0.1', '10.0.2.2', '[::1]']) {
          final url = 'ws://$host:8080/v1/ws';
          expect(ludoRelayUrlAllowed(url), isFalse, reason: url);
          expect(
            ludoRelayUrlAllowed(url, allowInsecure: true),
            isTrue,
            reason: url,
          );
        }
      },
    );

    test('anything else is refused', () {
      for (final url in [
        'https://relay.example.test',
        'http://localhost:8080',
        'relay',
        'wss://',
        '',
      ]) {
        expect(
          ludoRelayUrlAllowed(url, allowInsecure: true),
          isFalse,
          reason: url,
        );
      }
    });
  });
}
