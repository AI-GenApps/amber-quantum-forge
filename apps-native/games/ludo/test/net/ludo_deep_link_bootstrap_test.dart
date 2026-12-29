// Tests for task 26x's `wireLudoDeepLinks()` — the lazy, guarded bootstrap
// `main.dart` calls `unawaited`. Uses a fake `LudoDeepLinkGateway` (never a
// real `app_links`/platform channel) to exercise both the cold-launch
// (`initialLink`) and warm-start (`onLink`) paths.
import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_deep_link.dart';
import 'package:ludo/src/net/ludo_deep_link_bootstrap.dart';
import 'package:ludo/src/net/ludo_deep_link_router.dart';
import 'package:ludo/src/net/ludo_net_log.dart';

final class _FakeDeepLinkGateway implements LudoDeepLinkGateway {
  _FakeDeepLinkGateway({this.initial, this.latest, Stream<Uri>? live})
    : _live = live ?? const Stream<Uri>.empty();

  final Uri? initial;

  /// Mutable so a test can simulate the platform recording a link after the
  /// bootstrap's first read (the cold-start race).
  Uri? latest;
  final Stream<Uri> _live;

  /// Order of platform interactions, to assert subscribe-before-read.
  final calls = <String>[];

  @override
  Future<Uri?> initialLink() async {
    calls.add('initialLink');
    return initial;
  }

  @override
  Future<Uri?> latestLink() async {
    calls.add('latestLink');
    return latest;
  }

  @override
  Stream<Uri> get onLink {
    calls.add('onLink');
    return _live;
  }
}

void main() {
  setUp(LudoDeepLinkRouter.instance.resetForTesting);
  tearDown(() {
    LudoDeepLinkRouter.instance.resetForTesting();
    ludoNetLogSinkForTest = null;
  });

  test(
    'routes cold and warm table invites without replaying the launch',
    () async {
      final received = <String>[];
      LudoDeepLinkRouter.instance.register(received.add);
      final live = StreamController<Uri>();
      final initial = Uri.parse('w3dev-ludo://room/BK7M4WT9');
      await wireLudoDeepLinks(
        gateway: _FakeDeepLinkGateway(initial: initial, live: live.stream),
      );
      live.add(initial);
      live.add(Uri.parse('w3dev-ludo://room/BK7M4WT8'));
      await live.close();
      expect(received, ['BK7M4WT9', 'BK7M4WT8']);
    },
  );

  test('the no-op gateway never routes any code', () async {
    final received = <String>[];
    LudoDeepLinkRouter.instance.register(received.add);

    await wireLudoDeepLinks(gateway: const NoOpLudoDeepLinkGateway());
    // Let any (nonexistent) stream event settle.
    await Future<void>.delayed(Duration.zero);

    expect(received, isEmpty);
  });

  test('routes a well-formed cold-launch initial link', () async {
    final received = <String>[];
    LudoDeepLinkRouter.instance.register(received.add);

    await wireLudoDeepLinks(
      gateway: _FakeDeepLinkGateway(
        initial: Uri.parse('w3dev-ludo://room/coldabc'),
      ),
    );

    expect(received, ['COLDABC']);
  });

  test('ignores a malformed/unrelated cold-launch link', () async {
    final received = <String>[];
    LudoDeepLinkRouter.instance.register(received.add);

    await wireLudoDeepLinks(
      gateway: _FakeDeepLinkGateway(
        initial: Uri.parse('https://example.com/not-ludo'),
      ),
    );

    expect(received, isEmpty);
  });

  test('routes a warm-start link delivered on the live stream', () async {
    final received = <String>[];
    LudoDeepLinkRouter.instance.register(received.add);
    final controller = StreamController<Uri>();

    await wireLudoDeepLinks(
      gateway: _FakeDeepLinkGateway(live: controller.stream),
    );
    controller.add(Uri.parse('w3dev-ludo://room/warmxyz'));
    await Future<void>.delayed(Duration.zero);

    expect(received, ['WARMXYZ']);
    await controller.close();
  });

  test(
    'a cold-launch link replayed on the live stream routes only once',
    () async {
      final received = <String>[];
      LudoDeepLinkRouter.instance.register(received.add);
      final controller = StreamController<Uri>();
      final link = Uri.parse('w3dev-ludo://room/dupcold');

      await wireLudoDeepLinks(
        gateway: _FakeDeepLinkGateway(initial: link, live: controller.stream),
      );
      controller.add(link);
      await Future<void>.delayed(Duration.zero);

      expect(received, ['DUPCOLD']);
      await controller.close();
    },
  );

  test('ignores a malformed link on the live stream', () async {
    final received = <String>[];
    LudoDeepLinkRouter.instance.register(received.add);
    final controller = StreamController<Uri>();

    await wireLudoDeepLinks(
      gateway: _FakeDeepLinkGateway(live: controller.stream),
    );
    controller.add(Uri.parse('w3dev-ludo://match/ABC123'));
    await Future<void>.delayed(Duration.zero);

    expect(received, isEmpty);
    await controller.close();
  });

  test(
    'subscribes to the live stream before reading the initial link',
    () async {
      final gateway = _FakeDeepLinkGateway(
        initial: Uri.parse('w3dev-ludo://room/order01'),
      );

      await wireLudoDeepLinks(gateway: gateway);

      expect(gateway.calls.first, 'onLink');
      expect(gateway.calls, contains('initialLink'));
    },
  );

  test('a cold-launch link read before any lobby exists is held, then '
      'delivered when the lobby registers', () async {
    await wireLudoDeepLinks(
      gateway: _FakeDeepLinkGateway(
        initial: Uri.parse('w3dev-ludo://room/held01'),
      ),
    );
    expect(LudoDeepLinkRouter.instance.pendingCode, 'HELD01');

    final received = <String>[];
    LudoDeepLinkRouter.instance.register(received.add);

    expect(received, ['HELD01']);
    expect(LudoDeepLinkRouter.instance.pendingCode, isNull);
  });

  test('a link the platform records after the first read is picked up by the '
      'lobby-built re-poll', () async {
    final gateway = _FakeDeepLinkGateway();
    await wireLudoDeepLinks(gateway: gateway);
    final received = <String>[];
    LudoDeepLinkRouter.instance.register(received.add);
    expect(received, isEmpty);

    // Native side recorded the launch URL after Dart's early read.
    gateway.latest = Uri.parse('w3dev-ludo://room/late001');
    await LudoDeepLinkRouter.instance.requestPoll('lobby built');

    expect(received, ['LATE001']);
  });

  test(
    'a re-poll never re-routes a link that was already routed (resume)',
    () async {
      final link = Uri.parse('w3dev-ludo://room/once01');
      final gateway = _FakeDeepLinkGateway(initial: link, latest: link);
      final received = <String>[];
      LudoDeepLinkRouter.instance.register(received.add);

      await wireLudoDeepLinks(gateway: gateway);
      await LudoDeepLinkRouter.instance.requestPoll('lobby built');
      await LudoDeepLinkRouter.instance.requestPoll('resumed');

      expect(received, ['ONCE01']);
    },
  );

  test('a re-poll skips a link already seen on the live stream', () async {
    final controller = StreamController<Uri>();
    final link = Uri.parse('w3dev-ludo://room/seen01');
    final gateway = _FakeDeepLinkGateway(latest: link, live: controller.stream);
    final received = <String>[];
    LudoDeepLinkRouter.instance.register(received.add);

    await wireLudoDeepLinks(gateway: gateway);
    controller.add(link);
    await Future<void>.delayed(Duration.zero);
    await LudoDeepLinkRouter.instance.requestPoll('resumed');

    expect(received, ['SEEN01']);
    await controller.close();
  });

  test('breadcrumbs name the source and code of every received link', () async {
    final lines = <String>[];
    ludoNetLogSinkForTest = lines.add;
    LudoDeepLinkRouter.instance.register((_) {});

    await wireLudoDeepLinks(
      gateway: _FakeDeepLinkGateway(
        initial: Uri.parse('w3dev-ludo://room/crumb01'),
      ),
    );

    expect(lines, contains('ludo-net: deeplink received initial CRUMB01'));
    expect(lines, contains('ludo-net: deeplink delivered CRUMB01'));
  });

  test('a malformed link is logged as ignored and never routed', () async {
    final lines = <String>[];
    ludoNetLogSinkForTest = lines.add;

    await wireLudoDeepLinks(
      gateway: _FakeDeepLinkGateway(
        initial: Uri.parse('w3dev-ludo://match/ABC123'),
      ),
    );

    expect(lines.any((l) => l.contains('deeplink ignored initial')), isTrue);
    expect(LudoDeepLinkRouter.instance.pendingCode, isNull);
  });
}
