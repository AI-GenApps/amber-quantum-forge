// Tests for task 26x's warm-start/cold-launch routing plumbing
// (`ludo_deep_link_router.dart`) — pure Dart, no platform channel involved.
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_deep_link_router.dart';
import 'package:ludo/src/net/ludo_net_log.dart';

void main() {
  setUp(LudoDeepLinkRouter.instance.resetForTesting);
  tearDown(LudoDeepLinkRouter.instance.resetForTesting);

  test('delivers a routed code immediately to a registered handler', () {
    final received = <String>[];
    LudoDeepLinkRouter.instance.register(received.add);

    LudoDeepLinkRouter.instance.routeRoomCode('ABC123');

    expect(received, ['ABC123']);
  });

  test('holds a code routed before any handler registers, then delivers it '
      'once one does (the cold-launch race)', () {
    LudoDeepLinkRouter.instance.routeRoomCode('EARLY01');

    final received = <String>[];
    LudoDeepLinkRouter.instance.register(received.add);

    expect(received, ['EARLY01']);
  });

  test(
    'a code routed while unregistered replaces any earlier pending code',
    () {
      LudoDeepLinkRouter.instance.routeRoomCode('FIRST01');
      LudoDeepLinkRouter.instance.routeRoomCode('SECOND1');

      final received = <String>[];
      LudoDeepLinkRouter.instance.register(received.add);

      expect(received, ['SECOND1']);
    },
  );

  test(
    'unregistering (passing null) stops delivery and holds the next code',
    () {
      final received = <String>[];
      LudoDeepLinkRouter.instance.register(received.add);
      LudoDeepLinkRouter.instance.register(null);

      LudoDeepLinkRouter.instance.routeRoomCode('AFTER01');
      expect(received, isEmpty);

      final receivedAgain = <String>[];
      LudoDeepLinkRouter.instance.register(receivedAgain.add);
      expect(receivedAgain, ['AFTER01']);
    },
  );

  group('duplicate delivery (cold start replays the same link)', () {
    test('drops the same code routed again inside the window', () {
      var now = DateTime(2026, 12, 10, 12);
      LudoDeepLinkRouter.instance.clock = () => now;
      final received = <String>[];
      LudoDeepLinkRouter.instance.register(received.add);

      LudoDeepLinkRouter.instance.routeRoomCode('DUP001');
      now = now.add(const Duration(milliseconds: 500));
      LudoDeepLinkRouter.instance.routeRoomCode('DUP001');

      expect(received, ['DUP001']);
    });

    test('drops a duplicate while the first is still pending', () {
      LudoDeepLinkRouter.instance.routeRoomCode('DUP002');
      LudoDeepLinkRouter.instance.routeRoomCode('DUP002');

      final received = <String>[];
      LudoDeepLinkRouter.instance.register(received.add);

      expect(received, ['DUP002']);
    });

    test('delivers the same code again once the window has passed', () {
      var now = DateTime(2026, 12, 10, 12);
      LudoDeepLinkRouter.instance.clock = () => now;
      final received = <String>[];
      LudoDeepLinkRouter.instance.register(received.add);

      LudoDeepLinkRouter.instance.routeRoomCode('DUP003');
      now = now.add(LudoDeepLinkRouter.duplicateWindow);
      LudoDeepLinkRouter.instance.routeRoomCode('DUP003');

      expect(received, ['DUP003', 'DUP003']);
    });

    test('a different code inside the window is not a duplicate', () {
      final received = <String>[];
      LudoDeepLinkRouter.instance.register(received.add);

      LudoDeepLinkRouter.instance.routeRoomCode('AAAAAA');
      LudoDeepLinkRouter.instance.routeRoomCode('BBBBBB');

      expect(received, ['AAAAAA', 'BBBBBB']);
    });
  });

  test('a code held with no handler survives until a handler registers', () {
    LudoDeepLinkRouter.instance.routeRoomCode('KEEP01');

    expect(LudoDeepLinkRouter.instance.pendingCode, 'KEEP01');
    expect(LudoDeepLinkRouter.instance.hasHandler, isFalse);

    final received = <String>[];
    LudoDeepLinkRouter.instance.register(received.add);

    expect(received, ['KEEP01']);
    expect(LudoDeepLinkRouter.instance.pendingCode, isNull);
  });

  test('the same code routed again while still held is dropped', () {
    final now = DateTime(2026, 12, 10, 12);
    LudoDeepLinkRouter.instance.clock = () => now;
    LudoDeepLinkRouter.instance.routeRoomCode('HOLD01');
    // Long after the duplicate window, but still undelivered.
    LudoDeepLinkRouter.instance.clock = () =>
        now.add(const Duration(minutes: 5));
    LudoDeepLinkRouter.instance.routeRoomCode('HOLD01');

    final received = <String>[];
    LudoDeepLinkRouter.instance.register(received.add);

    expect(received, ['HOLD01']);
  });

  test(
    'requestPoll is a no-op before the bootstrap installed a source',
    () async {
      await LudoDeepLinkRouter.instance.requestPoll('lobby built');
    },
  );

  test('requestPoll swallows a failing poll source', () async {
    final lines = <String>[];
    ludoNetLogSinkForTest = lines.add;
    addTearDown(() => ludoNetLogSinkForTest = null);
    LudoDeepLinkRouter.instance.pollSource = () async => throw StateError('x');

    await LudoDeepLinkRouter.instance.requestPoll('resumed');

    expect(lines.any((l) => l.contains('deeplink poll failed')), isTrue);
  });

  test('routing logs held and delivered breadcrumbs', () {
    final lines = <String>[];
    ludoNetLogSinkForTest = lines.add;
    addTearDown(() => ludoNetLogSinkForTest = null);

    LudoDeepLinkRouter.instance.routeRoomCode('LOG001');
    LudoDeepLinkRouter.instance.register((_) {});

    expect(
      lines.any((l) => l.startsWith('ludo-net: deeplink held LOG001')),
      isTrue,
    );
    expect(
      lines.any((l) => l.startsWith('ludo-net: deeplink delivered LOG001')),
      isTrue,
    );
  });
}
