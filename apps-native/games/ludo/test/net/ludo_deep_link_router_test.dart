// Tests for task 26x's warm-start/cold-launch routing plumbing
// (`ludo_deep_link_router.dart`) — pure Dart, no platform channel involved.
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_deep_link_router.dart';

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
}
