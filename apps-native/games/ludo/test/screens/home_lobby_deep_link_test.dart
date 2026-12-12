/// Task 26x: `HomeLobbyScreen` registers with `LudoDeepLinkRouter` and, once
/// a room code is routed to it (simulating `wireLudoDeepLinks()` having
/// resolved a cold-launch or warm-start `w3dev-ludo://room/<code>` link),
/// opens the "Play with Friends" sheet on the Join tab with that code
/// pre-filled — never touching a real `app_links` platform channel, per
/// `ludo_deep_link.dart`'s own doc comment.
library;

import 'dart:async' show Completer;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_deep_link.dart';
import 'package:ludo/src/net/ludo_deep_link_bootstrap.dart';
import 'package:ludo/src/net/ludo_deep_link_router.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_net_log.dart';
import 'package:ludo/src/net/ludo_online_client.dart';
import 'package:ludo/src/net/ludo_online_controller.dart';
import 'package:ludo/src/screens/home_lobby_screen.dart';
import 'package:ludo/src/state/ludo_profile_settings.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';

import '../net/ludo_test_support.dart';

Widget _wrap(Widget child) =>
    MaterialApp(theme: ThemeData(useMaterial3: true), home: child);

LudoProfileSettings _testProfile() =>
    LudoProfileSettings(name: 'Rae', avatarId: 'red-face');

final class _FakeUser implements LudoFirebaseUser {
  _FakeUser(this.uid);
  @override
  final String uid;
  @override
  final bool isAnonymous = true;
  @override
  Future<String> getIdToken({bool forceRefresh = false}) async => 'id-token';
  @override
  Set<String> get providerIds => const {};

  @override
  Future<LudoFirebaseUser> linkWithCredential(
    LudoAuthCredential credential,
  ) async => this;
}

final class _FakeFirebaseAuth implements LudoFirebaseAuthGateway {
  @override
  LudoFirebaseUser? get currentUser => _FakeUser('uid-1');
  @override
  Future<LudoFirebaseUser> signInAnonymously() async => _FakeUser('uid-1');

  @override
  Future<LudoFirebaseUser> signInWithCredential(
    LudoAuthCredential credential,
  ) => signInAnonymously();

  @override
  Future<void> signOut() async {}
}

final class _FakeGoogleSignIn implements LudoGoogleSignInGateway {
  @override
  Future<LudoGoogleSignInResult?> signIn() async => null;

  @override
  Future<void> signOut() async {}
}

LudoNetworkConfig _config() => LudoNetworkConfig(
  apiBaseUri: Uri.parse('https://example.test'),
  environment: 'debug',
);

LudoOnlineClient _onlineClient(QueueLudoTransport transport) {
  final gateway = LudoGateway(config: _config(), transport: transport);
  final authController = LudoAuthController(
    gateway: gateway,
    firebaseAuth: _FakeFirebaseAuth(),
    googleSignIn: _FakeGoogleSignIn(),
  );
  return LudoOnlineClient(
    gateway: gateway,
    authController: authController,
    onlineController: LudoOnlineController(
      gateway: gateway,
      authController: authController,
      telemetry: LudoTelemetry(),
      pollInterval: const Duration(milliseconds: 5),
    ),
  );
}

final class _LateLinkGateway implements LudoDeepLinkGateway {
  Uri? latest;

  @override
  Future<Uri?> initialLink() async => null;

  @override
  Future<Uri?> latestLink() async => latest;

  @override
  Stream<Uri> get onLink => const Stream<Uri>.empty();
}

void main() {
  setUp(LudoDeepLinkRouter.instance.resetForTesting);
  tearDown(() {
    LudoDeepLinkRouter.instance.resetForTesting();
    ludoNetLogSinkForTest = null;
  });

  testWidgets(
    'a routed room code opens the Join tab pre-filled once the online '
    'client is available',
    (tester) async {
      final transport = QueueLudoTransport({});
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            onlineClient: _onlineClient(transport),
          ),
        ),
      );
      await tester.pumpAndSettle();

      LudoDeepLinkRouter.instance.routeRoomCode('SHARE01');
      await tester.pumpAndSettle();

      expect(find.text('Play with Friends'), findsWidgets);
      expect(find.widgetWithText(TextField, 'ENTER CODE'), findsOneWidget);
      final field = tester.widget<TextField>(
        find.byKey(const Key('friends-setup-code-field')),
      );
      expect(field.controller?.text, 'SHARE01');
    },
  );

  testWidgets(
    'a routed room code is silently dropped when no online client has '
    'resolved yet',
    (tester) async {
      await tester.pumpWidget(_wrap(HomeLobbyScreen(profile: _testProfile())));
      await tester.pumpAndSettle();

      LudoDeepLinkRouter.instance.routeRoomCode('SHARE02');
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(find.text('Play with Friends'), findsOneWidget);
      expect(find.byType(HomeLobbyScreen), findsOneWidget);
    },
  );

  testWidgets(
    'cold launch: a code routed before the async online client resolves '
    'is replayed once it resolves, opening the pre-filled Join sheet',
    (tester) async {
      // Cold-launch race: `register` delivers the pending code from
      // `initState`, while the client loader is still awaiting.
      LudoDeepLinkRouter.instance.routeRoomCode('COLD001');
      final completer = Completer<LudoOnlineClient?>();
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            loadOnlineClient: () => completer.future,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('friends-setup-code-field')), findsNothing);

      completer.complete(_onlineClient(QueueLudoTransport({})));
      await tester.pumpAndSettle();

      final field = tester.widget<TextField>(
        find.byKey(const Key('friends-setup-code-field')),
      );
      expect(field.controller?.text, 'COLD001');
    },
  );

  testWidgets(
    'cold launch: a held code is dropped when the client resolves to null',
    (tester) async {
      LudoDeepLinkRouter.instance.routeRoomCode('COLD002');
      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            loadOnlineClient: () async => null,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(find.byKey(const Key('friends-setup-code-field')), findsNothing);
    },
  );

  testWidgets(
    'cold launch: a link the platform records only after the early read is '
    'picked up when the lobby is built, and opens the pre-filled Join sheet',
    (tester) async {
      final lines = <String>[];
      ludoNetLogSinkForTest = lines.add;
      final gateway = _LateLinkGateway();
      await wireLudoDeepLinks(gateway: gateway);
      // Native side records the launch URL after Dart's early read.
      gateway.latest = Uri.parse('w3dev-ludo://room/late001');

      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            onlineClient: _onlineClient(QueueLudoTransport({})),
          ),
        ),
      );
      await tester.pumpAndSettle();

      final field = tester.widget<TextField>(
        find.byKey(const Key('friends-setup-code-field')),
      );
      expect(field.controller?.text, 'LATE001');
      expect(lines, contains('ludo-net: deeplink received latest LATE001'));
      expect(
        lines.any((l) => l.startsWith('ludo-net: deeplink handled LATE001')),
        isTrue,
      );
    },
  );

  testWidgets(
    'cold launch: a code held through splash is delivered on lobby mount '
    'and logged as handled once the client resolves',
    (tester) async {
      final lines = <String>[];
      ludoNetLogSinkForTest = lines.add;
      LudoDeepLinkRouter.instance.routeRoomCode('HELD02');
      final completer = Completer<LudoOnlineClient?>();

      await tester.pumpWidget(
        _wrap(
          HomeLobbyScreen(
            profile: _testProfile(),
            loadOnlineClient: () => completer.future,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(
        lines.any((l) => l.contains('deeplink waiting for online client')),
        isTrue,
      );
      expect(lines.any((l) => l.contains('deeplink handled')), isFalse);

      completer.complete(_onlineClient(QueueLudoTransport({})));
      await tester.pumpAndSettle();

      expect(
        lines.any((l) => l.startsWith('ludo-net: deeplink handled HELD02')),
        isTrue,
      );
    },
  );
}
