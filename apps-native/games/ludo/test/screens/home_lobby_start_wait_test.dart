// Play now and the mode tiles wait (briefly) for the online client and the
// active-online-match check, and the lobby re-reads what it can resume
// whenever it becomes the visible screen again.
import 'dart:async' show Completer, unawaited;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_online_client.dart';
import 'package:ludo/src/net/ludo_online_controller.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/home_lobby_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_last_setup_store.dart';
import 'package:ludo/src/state/ludo_local_save.dart';
import 'package:ludo/src/state/ludo_profile_settings.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart';

import '../net/ludo_test_support.dart';

final class _FakeUser implements LudoFirebaseUser {
  @override
  String get uid => 'uid-1';

  @override
  bool get isAnonymous => true;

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
  final _user = _FakeUser();

  @override
  LudoFirebaseUser? get currentUser => _user;

  @override
  Future<LudoFirebaseUser> signInAnonymously() async => _user;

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

/// Answers from [inner], but holds `GET matches/active` until [gate] opens.
final class _GatedTransport implements LudoHttpTransport {
  _GatedTransport(this.inner, this.gate);

  final QueueLudoTransport inner;
  final Future<void> gate;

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
    if (ludoRequestKey(method, uri) == 'GET matches/active') await gate;
    return inner.send(
      method: method,
      uri: uri,
      headers: headers,
      body: body,
      timeout: timeout,
      maxRequestBytes: maxRequestBytes,
      maxResponseBytes: maxResponseBytes,
    );
  }
}

Map<String, Object?> _activeMatch() => {
  'match_id': 'match-1',
  'mode': 'classic',
  'origin': 'room',
  'status': 'active',
  'seat_count': 2,
  'your_seat': 0,
  'seats': [
    {'seat': 0, 'is_bot': false, 'display_name': null, 'forfeited': false},
    {'seat': 1, 'is_bot': false, 'display_name': null, 'forfeited': false},
  ],
  'coin_tier': null,
  'your_turn': true,
  'turn_deadline_at': null,
  'updated_at': '2026-12-10T18:00:00.000Z',
};

LudoOnlineClient _client({
  Future<void>? activeGate,
  List<Map<String, Object?>> active = const [],
}) {
  final queue = QueueLudoTransport({
    'POST api/auth/exchange': [
      for (var i = 0; i < 4; i++)
        jsonResponse({
          'accessToken': 'access-1',
          'refreshToken': 'refresh-1',
          'expiresIn': 21600,
          'tokenType': 'Bearer',
          'user': {'uid': 'uid-1'},
        }),
    ],
    'POST session': [
      for (var i = 0; i < 4; i++)
        jsonResponse({
          'contract_version': 'ludo.v1',
          'game_token': 'game-token-1',
          'app_id': 'ludo',
          'environment': 'debug',
          'subject': 'uid-1',
          'expires_in': 300,
        }),
    ],
    'GET matches/active': [
      for (var i = 0; i < 4; i++) jsonResponse({'matches': active}),
    ],
    'GET wallet': [
      jsonResponse({'coins': 2000, 'diamonds': 40}),
    ],
    'GET profile': [
      jsonResponse({'level': 1, 'xp': 0, 'xpRequiredForNextLevel': 100}),
    ],
  });
  final gateway = LudoGateway(
    config: LudoNetworkConfig(
      apiBaseUri: Uri.parse('https://api.example.test/'),
      environment: 'debug',
    ),
    transport: activeGate == null ? queue : _GatedTransport(queue, activeGate),
  );
  final auth = LudoAuthController(
    gateway: gateway,
    firebaseAuth: _FakeFirebaseAuth(),
    googleSignIn: _FakeGoogleSignIn(),
  );
  return LudoOnlineClient(
    gateway: gateway,
    authController: auth,
    onlineController: LudoOnlineController(
      gateway: gateway,
      authController: auth,
      telemetry: LudoTelemetry(),
    ),
  );
}

LudoLastSetupStore _store() => LudoLastSetupStore(
  saveStore: MemorySaveStore(),
  appContext: runtimeAppContext(identity: ludoLastSetupIdentity),
);

LudoLocalSave _save([SaveStore? saveStore]) => LudoLocalSave(
  saveStore: saveStore ?? MemorySaveStore(),
  appContext: runtimeAppContext(identity: ludoLocalMatchIdentity),
);

Future<void> _saveUnfinishedMatch(LudoLocalSave save) async {
  const config = LudoLocalMatchConfig(
    ruleset: LudoRuleset.quick,
    isComputerMatch: true,
    seats: [
      LudoSeatConfig(color: LudoColor.red, isBot: false),
      LudoSeatConfig(
        color: LudoColor.yellow,
        isBot: true,
        botDifficulty: 'easy',
      ),
    ],
  );
  await save.save(
    LudoLocalMatchSave(
      state: LudoMatchState.initial(
        ruleset: config.ruleset,
        subjects: const ['local-0', 'bot-1'],
      ),
      config: config,
      seatIdentities: const [
        LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
        LudoSeatIdentity(name: 'Bot 1', avatarId: 'yellow-face'),
      ],
    ),
  );
}

/// Steps through a route push; a live Flame game never lets
/// `pumpAndSettle` finish.
Future<void> _pumpRoute(WidgetTester tester) async {
  for (var i = 0; i < 12; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

final _playNow = find.byKey(const Key('lobby-play-now-button'));

List<TelemetryEvent> _started(LudoTelemetry telemetry) =>
    (telemetry.sink as MemoryTelemetrySink).events
        .where((event) => event.name == 'ludo_match_started')
        .toList();

void main() {
  late LudoTelemetry telemetry;

  setUp(() => telemetry = LudoTelemetry(sink: MemoryTelemetrySink()));

  Future<void> pumpLobby(
    WidgetTester tester, {
    LudoOnlineClient? onlineClient,
    Future<LudoOnlineClient?> Function()? loadOnlineClient,
    LudoLocalSave? save,
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData(useMaterial3: true),
        navigatorObservers: [ludoRouteObserver],
        home: HomeLobbyScreen(
          profile: LudoProfileSettings(name: 'Rae', avatarId: 'red-face'),
          lastSetupStore: _store(),
          localSave: save ?? _save(),
          telemetry: telemetry,
          diceSeed: 1,
          onlineClient: onlineClient,
          loadOnlineClient: loadOnlineClient,
        ),
      ),
    );
    await tester.pump();
    await tester.pump();
  }

  group('waiting for the online client', () {
    testWidgets('Play now held for a client that is still loading starts with '
        'its wallet, so the match can claim XP', (tester) async {
      final loading = Completer<LudoOnlineClient?>();
      await pumpLobby(tester, loadOnlineClient: () => loading.future);

      await tester.tap(_playNow);
      await tester.pump(const Duration(milliseconds: 300));
      // Held: no board, the hero shows its busy state.
      expect(find.byType(GameBoardScreen), findsNothing);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);

      loading.complete(_client());
      await _pumpRoute(tester);

      final board = tester.widget<GameBoardScreen>(
        find.byType(GameBoardScreen),
      );
      expect(board.walletState, isNotNull);
      expect(board.gateway, isNotNull);
      expect(board.authController, isNotNull);
      expect(_started(telemetry), hasLength(1));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('a client that never loads delays the start by about two '
        'seconds, then it starts offline', (tester) async {
      final never = Completer<LudoOnlineClient?>();
      await pumpLobby(tester, loadOnlineClient: () => never.future);

      await tester.tap(_playNow);
      await tester.pump(const Duration(milliseconds: 1900));
      expect(find.byType(GameBoardScreen), findsNothing);

      await tester.pump(const Duration(milliseconds: 300));
      await _pumpRoute(tester);
      final board = tester.widget<GameBoardScreen>(
        find.byType(GameBoardScreen),
      );
      expect(board.walletState, isNull);
      expect(_started(telemetry), hasLength(1));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('a build with no online client starts at once', (tester) async {
      await pumpLobby(tester, loadOnlineClient: () async => null);
      await tester.pump();

      await tester.tap(_playNow);
      await _pumpRoute(tester);
      expect(find.byType(GameBoardScreen), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('a loader that throws still lets Play now start', (
      tester,
    ) async {
      await pumpLobby(
        tester,
        loadOnlineClient: () async => throw StateError('no firebase'),
      );
      await tester.tap(_playNow);
      await _pumpRoute(tester);
      expect(find.byType(GameBoardScreen), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('a double tap during the wait still launches one match', (
      tester,
    ) async {
      final loading = Completer<LudoOnlineClient?>();
      await pumpLobby(tester, loadOnlineClient: () => loading.future);

      await tester.tap(_playNow);
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(_playNow, warnIfMissed: false);
      await tester.pump(const Duration(milliseconds: 100));
      loading.complete(_client());
      await _pumpRoute(tester);

      expect(find.byType(GameBoardScreen), findsOneWidget);
      expect(_started(telemetry), hasLength(1));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('a mode tile opens its setup page with the wallet of a client '
        'that finished loading during the wait', (tester) async {
      final loading = Completer<LudoOnlineClient?>();
      await pumpLobby(tester, loadOnlineClient: () => loading.future);

      await tester.tap(find.text('Computer'));
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.byType(ModeSetupSheet), findsNothing);

      loading.complete(_client());
      await tester.pumpAndSettle();
      expect(find.byType(ModeSetupSheet), findsOneWidget);
      // The XP strip only shows when the match could claim it.
      expect(find.textContaining('XP'), findsWidgets);
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });

  group('waiting for the active-match check', () {
    testWidgets('Play now does not start over a live online match: the hero '
        'turns into the online Continue state', (tester) async {
      final gate = Completer<void>();
      await pumpLobby(
        tester,
        onlineClient: _client(
          activeGate: gate.future,
          active: [_activeMatch()],
        ),
      );

      await tester.tap(_playNow);
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.byType(GameBoardScreen), findsNothing);

      gate.complete();
      await tester.pumpAndSettle();

      expect(find.byType(GameBoardScreen), findsNothing);
      expect(_started(telemetry), isEmpty);
      expect(find.byKey(const Key('lobby-online-resume')), findsOneWidget);
      expect(find.text('Continue match'), findsOneWidget);
      expect(find.text('Play now'), findsNothing);
    });

    testWidgets('with no live match the held Play now starts once the check '
        'comes back', (tester) async {
      final gate = Completer<void>();
      await pumpLobby(tester, onlineClient: _client(activeGate: gate.future));

      await tester.tap(_playNow);
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.byType(GameBoardScreen), findsNothing);

      gate.complete();
      await _pumpRoute(tester);
      expect(find.byType(GameBoardScreen), findsOneWidget);
      expect(_started(telemetry), hasLength(1));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('a check that hangs does not hold Play now past the bound', (
      tester,
    ) async {
      final gate = Completer<void>();
      await pumpLobby(tester, onlineClient: _client(activeGate: gate.future));

      await tester.tap(_playNow);
      await tester.pump(const Duration(milliseconds: 1900));
      expect(find.byType(GameBoardScreen), findsNothing);

      await tester.pump(const Duration(milliseconds: 300));
      await _pumpRoute(tester);
      expect(find.byType(GameBoardScreen), findsOneWidget);
      // Let the held request finish so its own timeout timer is gone.
      gate.complete();
      await tester.pump();
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('a double tap while waiting for the check launches once', (
      tester,
    ) async {
      final gate = Completer<void>();
      await pumpLobby(tester, onlineClient: _client(activeGate: gate.future));

      await tester.tap(_playNow);
      await tester.tap(_playNow, warnIfMissed: false);
      await tester.pump(const Duration(milliseconds: 200));
      gate.complete();
      await _pumpRoute(tester);

      expect(find.byType(GameBoardScreen), findsOneWidget);
      expect(_started(telemetry), hasLength(1));
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });

  group('refreshing when the lobby is visible again', () {
    Route<void> page(String label) =>
        MaterialPageRoute<void>(builder: (_) => Scaffold(body: Text(label)));

    testWidgets('results > Play again > quit midway: the save the second '
        'match left behind turns the hero into Continue match', (tester) async {
      final inner = MemorySaveStore();
      await pumpLobby(tester, save: _save(inner));
      await tester.pumpAndSettle();
      expect(find.text('Play now'), findsOneWidget);

      final navigator = tester.state<NavigatorState>(find.byType(Navigator));
      // The first match ends on its results screen ...
      unawaited(navigator.push(page('results')));
      await tester.pumpAndSettle();
      // ... "Play again" replaces it with a second match ...
      unawaited(navigator.pushReplacement(page('match two')));
      await tester.pumpAndSettle();
      // ... which leaves a save behind when quit.
      await _saveUnfinishedMatch(_save(inner));
      navigator.pop();
      await tester.pumpAndSettle();

      expect(find.text('Continue match'), findsOneWidget);
      expect(find.text('Play now'), findsNothing);
    });

    testWidgets('Home from results (popUntil) refreshes it too', (
      tester,
    ) async {
      final inner = MemorySaveStore();
      await pumpLobby(tester, save: _save(inner));
      await tester.pumpAndSettle();

      final navigator = tester.state<NavigatorState>(find.byType(Navigator));
      unawaited(navigator.push(page('board')));
      await tester.pumpAndSettle();
      unawaited(navigator.push(page('results')));
      await tester.pumpAndSettle();
      await _saveUnfinishedMatch(_save(inner));
      navigator.popUntil((route) => route.isFirst);
      await tester.pumpAndSettle();

      expect(find.text('Continue match'), findsOneWidget);
    });

    testWidgets('a save that finished while away takes the Continue state '
        'away again', (tester) async {
      final inner = MemorySaveStore();
      final save = _save(inner);
      await _saveUnfinishedMatch(save);
      await pumpLobby(tester, save: save);
      await tester.pumpAndSettle();
      expect(find.text('Continue match'), findsOneWidget);

      final navigator = tester.state<NavigatorState>(find.byType(Navigator));
      unawaited(navigator.push(page('board')));
      await tester.pumpAndSettle();
      await save.clear();
      navigator.pop();
      await tester.pumpAndSettle();

      expect(find.text('Continue match'), findsNothing);
      expect(find.text('Play now'), findsOneWidget);
    });
  });
}
