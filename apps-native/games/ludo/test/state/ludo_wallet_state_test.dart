// Tests `LudoWalletState` against a real `LudoAuthController` wired to a
// fake Firebase gateway and a fixture HTTP transport (same pattern as
// `test/net/ludo_auth_controller_test.dart`), never the network or real
// Firebase plugin channels.
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';

import '../net/ludo_test_support.dart';

final class _FakeUser implements LudoFirebaseUser {
  _FakeUser(this.uid);

  @override
  final String uid;

  @override
  bool isAnonymous = true;

  @override
  Future<String> getIdToken({bool forceRefresh = false}) async =>
      'id-token-for-$uid';

  @override
  Set<String> get providerIds => const {};

  @override
  Future<LudoFirebaseUser> linkWithCredential(
    LudoAuthCredential credential,
  ) async => this;
}

final class _FakeFirebaseAuth implements LudoFirebaseAuthGateway {
  _FakeUser? user;

  @override
  LudoFirebaseUser? get currentUser => user;

  @override
  Future<LudoFirebaseUser> signInAnonymously() async =>
      user ??= _FakeUser('uid-1');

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
  apiBaseUri: Uri.parse('https://api.example.test/'),
  environment: 'debug',
);

Map<String, Object?> _exchangeResponse() => {
  'accessToken': 'access-1',
  'refreshToken': 'refresh-1',
  'expiresIn': 21600,
  'tokenType': 'Bearer',
  'user': {
    'uid': 'uid-1',
    'email': null,
    'displayName': null,
    'photoURL': null,
  },
};

Map<String, Object?> _sessionResponse() => {
  'contract_version': 'ludo.v1',
  'game_token': 'game-token-1',
  'app_id': 'ludo',
  'environment': 'debug',
  'subject': 'uid-1',
  'expires_in': 300,
};

(LudoWalletState, FixtureLudoTransport) _harness(
  Map<String, LudoHttpResponse> extraResponses,
) {
  final transport = FixtureLudoTransport({
    'POST api/auth/exchange': jsonResponse(_exchangeResponse()),
    'POST session': jsonResponse(_sessionResponse()),
    ...extraResponses,
  });
  final gateway = LudoGateway(config: _config(), transport: transport);
  final authController = LudoAuthController(
    gateway: gateway,
    firebaseAuth: _FakeFirebaseAuth(),
    googleSignIn: _FakeGoogleSignIn(),
  );
  final state = LudoWalletState(
    gateway: gateway,
    authController: authController,
  );
  return (state, transport);
}

void main() {
  test('refresh populates coins/diamonds/level/xp from the gateway', () async {
    final (state, _) = _harness({
      'GET wallet': jsonResponse({'coins': 500, 'diamonds': 10}),
      'GET profile': jsonResponse({
        'level': 3,
        'xp': 640,
        'xpRequiredForNextLevel': 580,
      }),
    });

    await state.refresh();

    expect(state.coins, 500);
    expect(state.diamonds, 10);
    expect(state.level, 3);
    expect(state.xp, 640);
    expect(state.xpRequiredForNextLevel, 580);
    expect(state.xpIntoLevel, 240);
    expect(state.hasSynced, isTrue);
    expect(state.isOffline, isFalse);
  });

  test(
    'a failed refresh flags isOffline and keeps the last-synced snapshot',
    () async {
      final (state, _) = _harness({
        'GET wallet': jsonResponse({'coins': 500, 'diamonds': 10}),
        'GET profile': jsonResponse({
          'level': 3,
          'xp': 640,
          'xpRequiredForNextLevel': 580,
        }),
      });
      await state.refresh();
      expect(state.isOffline, isFalse);

      // A second gateway pointed at a transport with no fixtures at all
      // simulates "no network reachable" without needing a real socket.
      final offlineTransport = FixtureLudoTransport(const {});
      final offlineGateway = LudoGateway(
        config: _config(),
        transport: offlineTransport,
      );
      final offlineState = LudoWalletState(
        gateway: offlineGateway,
        authController: LudoAuthController(
          gateway: offlineGateway,
          firebaseAuth: _FakeFirebaseAuth(),
          googleSignIn: _FakeGoogleSignIn(),
        ),
      );
      await offlineState.refresh();

      expect(offlineState.isOffline, isTrue);
      expect(offlineState.hasSynced, isFalse);
      // Unaffected snapshot from before still holds for the first state.
      expect(state.coins, 500);
    },
  );

  test('applyXpClaimResult updates the cached progression', () async {
    final (state, _) = _harness({
      'GET wallet': jsonResponse({'coins': 0, 'diamonds': 0}),
      'GET profile': jsonResponse({
        'level': 1,
        'xp': 0,
        'xpRequiredForNextLevel': 100,
      }),
    });
    await state.refresh();

    state.applyXpClaimResult(
      const LudoXpClaimResult(
        idempotent: false,
        xp: 100,
        level: 2,
        xpRequiredForNextLevel: 300,
        levelsGained: 1,
      ),
    );

    expect(state.level, 2);
    expect(state.xp, 100);
    expect(state.xpRequiredForNextLevel, 300);
  });

  Future<LudoWalletState> synced(int level, int xp, int required) async {
    final (state, _) = _harness({
      'GET wallet': jsonResponse({'coins': 0, 'diamonds': 0}),
      'GET profile': jsonResponse({
        'level': level,
        'xp': xp,
        'xpRequiredForNextLevel': required,
      }),
    });
    await state.refresh();
    return state;
  }

  group('xp bar uses XP inside the level, not lifetime XP', () {
    test('level 2 with 150 lifetime XP is 50 XP into a 300 XP level', () async {
      final state = await synced(2, 150, 300);
      expect(state.xpIntoLevel, 50);
      expect(state.xpProgress, closeTo(50 / 300, 0.0001));
      expect(state.xpProgressKnown, isTrue);
    });

    test('just reached level 2 (100 lifetime XP) is empty', () async {
      final state = await synced(2, 100, 300);
      expect(state.xpIntoLevel, 0);
      expect(state.xpProgress, 0);
    });

    test(
      'level 4 is not always full: 1020 lifetime XP is 40 into 920',
      () async {
        final state = await synced(4, 1020, 920);
        expect(state.xpIntoLevel, 40);
        expect(state.xpProgress, closeTo(40 / 920, 0.0001));
      },
    );

    test('a fresh wallet reads 0 into level 1', () {
      final (state, _) = _harness({});
      expect(state.xpIntoLevel, 0);
      expect(state.xpProgress, 0);
    });

    test('shows no invented fraction when the server curve differs', () async {
      // Server says level 4 spans 1000 XP; our copy of the curve says 920.
      final state = await synced(4, 1020, 1000);
      expect(state.xpIntoLevel, isNull);
      expect(state.xpProgressKnown, isFalse);
      expect(state.xpProgress, 0);
    });
  });
}
