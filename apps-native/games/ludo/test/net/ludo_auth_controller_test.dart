// Tests `LudoAuthController` against a fake `firebase_auth`
// (`FakeLudoFirebaseAuthGateway`/`FakeLudoGoogleSignInGateway`) and a fake
// HTTP transport — never real Firebase plugin channels, which don't exist
// in a `flutter test` host process, and never the network.
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_net_log.dart';
import 'package:platform_core/platform_core.dart' show Clock, FixedClock;

import 'ludo_test_support.dart';

final class _FakeUser implements LudoFirebaseUser {
  _FakeUser(this.uid) : idToken = 'id-token-for-$uid';

  @override
  final String uid;

  @override
  bool isAnonymous = true;

  String idToken;
  int getIdTokenCalls = 0;
  final forceRefreshArgs = <bool>[];

  @override
  Future<String> getIdToken({bool forceRefresh = false}) async {
    getIdTokenCalls++;
    forceRefreshArgs.add(forceRefresh);
    return idToken;
  }

  @override
  final Set<String> providerIds = {};

  @override
  Future<LudoFirebaseUser> linkWithCredential(
    LudoAuthCredential credential,
  ) async {
    isAnonymous = false;
    providerIds.add(credential.provider.providerId);
    idToken = 'linked-id-token-for-$uid';
    return this;
  }
}

final class _FakeFirebaseAuth implements LudoFirebaseAuthGateway {
  _FakeFirebaseAuth({this.available = true});

  bool available;
  _FakeUser? user;
  int signInCalls = 0;

  @override
  LudoFirebaseUser? get currentUser => user;

  @override
  Future<LudoFirebaseUser> signInAnonymously() async {
    signInCalls++;
    if (!available) throw const LudoFirebaseUnavailableException();
    return user ??= _FakeUser('uid-1');
  }

  @override
  Future<LudoFirebaseUser> signInWithCredential(
    LudoAuthCredential credential,
  ) => signInAnonymously();

  @override
  Future<void> signOut() async => user = null;
}

final class _FakeGoogleSignIn implements LudoGoogleSignInGateway {
  _FakeGoogleSignIn({this.result});

  LudoGoogleSignInResult? result;
  bool cancelled = false;

  @override
  Future<LudoGoogleSignInResult?> signIn() async => cancelled ? null : result;

  @override
  Future<void> signOut() async {}
}

LudoNetworkConfig _config() => LudoNetworkConfig(
  apiBaseUri: Uri.parse('https://api.example.test/'),
  environment: 'debug',
);

Map<String, Object?> _exchangeResponse({
  String uid = 'uid-1',
  String access = 'access-1',
}) => {
  'accessToken': access,
  'refreshToken': 'refresh-1',
  'expiresIn': 21600,
  'tokenType': 'Bearer',
  'user': {'uid': uid, 'email': null, 'displayName': null, 'photoURL': null},
};

Map<String, Object?> _sessionResponse({
  String token = 'game-token-1',
  int expiresIn = 300,
}) => {
  'contract_version': 'ludo.v1',
  'game_token': token,
  'app_id': 'ludo',
  'environment': 'debug',
  'subject': 'uid-1',
  'expires_in': expiresIn,
};

void main() {
  group('LudoAuthController guest sign-in', () {
    test('signs in anonymously, exchanges, and mints a game token', () async {
      final firebaseAuth = _FakeFirebaseAuth();
      final transport = FixtureLudoTransport({
        'POST api/auth/exchange': jsonResponse(_exchangeResponse()),
        'POST session': jsonResponse(_sessionResponse()),
      });
      final controller = LudoAuthController(
        gateway: LudoGateway(config: _config(), transport: transport),
        firebaseAuth: firebaseAuth,
        googleSignIn: _FakeGoogleSignIn(),
      );

      final token = await controller.ensureGameToken();

      expect(token, 'game-token-1');
      expect(firebaseAuth.signInCalls, 1);
      expect(controller.state?.uid, 'uid-1');
      expect(controller.state?.isLinked, isFalse);
    });

    test(
      'reuses an already-signed-in Firebase user without re-signing-in',
      () async {
        final firebaseAuth = _FakeFirebaseAuth()..user = _FakeUser('uid-2');
        final transport = FixtureLudoTransport({
          'POST api/auth/exchange': jsonResponse(
            _exchangeResponse(uid: 'uid-2'),
          ),
          'POST session': jsonResponse(_sessionResponse()),
        });
        final controller = LudoAuthController(
          gateway: LudoGateway(config: _config(), transport: transport),
          firebaseAuth: firebaseAuth,
          googleSignIn: _FakeGoogleSignIn(),
        );

        await controller.ensureGameToken();

        expect(firebaseAuth.signInCalls, 0);
      },
    );

    test('reports firebaseUnavailable when Firebase has no config', () async {
      final controller = LudoAuthController(
        gateway: LudoGateway(
          config: _config(),
          transport: FixtureLudoTransport({}),
        ),
        firebaseAuth: _FakeFirebaseAuth(available: false),
        googleSignIn: _FakeGoogleSignIn(),
      );

      await expectLater(
        controller.ensureGameToken(),
        throwsA(
          isA<LudoAuthFailure>().having(
            (e) => e.reason,
            'reason',
            LudoAuthFailureReason.firebaseUnavailable,
          ),
        ),
      );
    });
  });

  group('LudoAuthController token caching/refresh', () {
    test('a second call within the TTL reuses the cached game token', () async {
      final firebaseAuth = _FakeFirebaseAuth();
      final transport = FixtureLudoTransport({
        'POST api/auth/exchange': jsonResponse(_exchangeResponse()),
        'POST session': jsonResponse(_sessionResponse()),
      });
      final controller = LudoAuthController(
        gateway: LudoGateway(config: _config(), transport: transport),
        firebaseAuth: firebaseAuth,
        googleSignIn: _FakeGoogleSignIn(),
        clock: FixedClock(DateTime.utc(2026, 1, 1)),
      );

      final first = await controller.ensureGameToken();
      final second = await controller.ensureGameToken();

      expect(first, second);
      // Only one session call: the second `ensureGameToken()` served the
      // still-fresh cached token with no network call at all.
      expect(
        transport.requests.where((r) => r.$1 == 'POST session'),
        hasLength(1),
      );
    });

    test(
      'concurrent callers share one in-flight mint (single-flight)',
      () async {
        final transport = FixtureLudoTransport({
          'POST api/auth/exchange': jsonResponse(_exchangeResponse()),
          'POST session': jsonResponse(_sessionResponse()),
        });
        final controller = LudoAuthController(
          gateway: LudoGateway(config: _config(), transport: transport),
          firebaseAuth: _FakeFirebaseAuth(),
          googleSignIn: _FakeGoogleSignIn(),
          clock: FixedClock(DateTime.utc(2026, 1, 1)),
        );

        // A match-state poll, a command and a wallet read all asking at once.
        final tokens = await Future.wait([
          controller.ensureGameToken(),
          controller.ensureGameToken(),
          controller.ensureGameToken(),
        ]);

        expect(tokens.toSet(), {'game-token-1'});
        expect(
          transport.requests.where((r) => r.$1 == 'POST api/auth/exchange'),
          hasLength(1),
        );
        expect(
          transport.requests.where((r) => r.$1 == 'POST session'),
          hasLength(1),
        );
      },
    );

    test('refreshes the game token once it is past its TTL margin', () async {
      final firebaseAuth = _FakeFirebaseAuth();
      final responses = QueueLudoTransport({
        'POST api/auth/exchange': [jsonResponse(_exchangeResponse())],
        'POST session': [
          jsonResponse(_sessionResponse(token: 'game-token-1')),
          jsonResponse(_sessionResponse(token: 'game-token-2')),
        ],
      });
      var now = DateTime.utc(2026, 1, 1);
      final clock = _MutableClock(() => now);
      final controller = LudoAuthController(
        gateway: LudoGateway(config: _config(), transport: responses),
        firebaseAuth: firebaseAuth,
        googleSignIn: _FakeGoogleSignIn(),
        clock: clock,
      );

      final first = await controller.ensureGameToken();
      now = now.add(const Duration(seconds: 400)); // past the 300s TTL
      final second = await controller.ensureGameToken();

      expect(first, 'game-token-1');
      expect(second, 'game-token-2');
      // Re-exchanging the API access token was not needed — only the
      // cheaper session-only refresh ran a second time.
      expect(
        responses.requests.where((r) => r.$1 == 'POST api/auth/exchange'),
        hasLength(1),
      );
      expect(
        responses.requests.where((r) => r.$1 == 'POST session'),
        hasLength(2),
      );
    });

    test('falls back to a full re-exchange when the API access token expired (401)', () async {
      final firebaseAuth = _FakeFirebaseAuth();
      final responses = QueueLudoTransport({
        'POST api/auth/exchange': [
          jsonResponse(_exchangeResponse(access: 'access-1')),
          jsonResponse(_exchangeResponse(access: 'access-2')),
        ],
        'POST session': [
          jsonResponse(_sessionResponse(token: 'game-token-1')),
          jsonResponse(
            ludoFixtureError('ludo_authentication_required'),
            statusCode: 401,
          ),
          jsonResponse(_sessionResponse(token: 'game-token-2')),
        ],
        'POST api/auth/refresh': [
          jsonResponse({
            'accessToken': 'wont-be-used',
            'refreshToken': 'wont-be-used',
            'expiresIn': 21600,
            'tokenType': 'Bearer',
          }, statusCode: 401),
        ],
      });
      var now = DateTime.utc(2026, 1, 1);
      final clock = _MutableClock(() => now);
      final controller = LudoAuthController(
        gateway: LudoGateway(config: _config(), transport: responses),
        firebaseAuth: firebaseAuth,
        googleSignIn: _FakeGoogleSignIn(),
        clock: clock,
      );

      final first = await controller.ensureGameToken();
      now = now.add(const Duration(seconds: 400));
      final second = await controller.ensureGameToken();

      expect(first, 'game-token-1');
      expect(second, 'game-token-2');
      expect(firebaseAuth.user!.getIdTokenCalls, 2); // once per full exchange
    });
  });

  group('LudoAuthController resume re-auth (ludo-e2e r6 S8)', () {
    tearDown(() => ludoNetLogSinkForTest = null);

    test('skips the session call that would only 401 once the API access '
        'token is known to be expired', () async {
      final responses = QueueLudoTransport({
        'POST api/auth/exchange': [
          jsonResponse({..._exchangeResponse(), 'expiresIn': 600}),
        ],
        'POST session': [
          jsonResponse(_sessionResponse(token: 'game-token-1')),
          jsonResponse(_sessionResponse(token: 'game-token-2')),
        ],
        'POST api/auth/refresh': [
          jsonResponse({
            'accessToken': 'access-2',
            'refreshToken': 'refresh-2',
            'expiresIn': 600,
            'tokenType': 'Bearer',
          }),
        ],
      });
      var now = DateTime.utc(2026, 1, 1);
      final controller = LudoAuthController(
        gateway: LudoGateway(config: _config(), transport: responses),
        firebaseAuth: _FakeFirebaseAuth(),
        googleSignIn: _FakeGoogleSignIn(),
        clock: _MutableClock(() => now),
      );

      await controller.ensureGameToken();
      now = now.add(const Duration(seconds: 700)); // API token expired too
      final token = await controller.ensureGameToken();

      expect(token, 'game-token-2');
      expect(responses.requests.map((r) => r.$1), [
        'POST api/auth/exchange',
        'POST session',
        'POST api/auth/refresh',
        'POST session',
      ]);
      // The second session call carries the refreshed access token.
      expect(responses.requests.last.$3, 'Bearer access-2');
    });

    test('a re-exchange uses the cached Firebase ID token; only linking '
        'forces a refresh', () async {
      final firebaseAuth = _FakeFirebaseAuth();
      final transport = FixtureLudoTransport({
        'POST api/auth/exchange': jsonResponse(_exchangeResponse()),
        'POST session': jsonResponse(_sessionResponse()),
      });
      final controller = LudoAuthController(
        gateway: LudoGateway(config: _config(), transport: transport),
        firebaseAuth: firebaseAuth,
        googleSignIn: _FakeGoogleSignIn(
          result: const LudoGoogleSignInResult(
            idToken: 'google-id-token',
            accessToken: 'google-access-token',
            email: 'player@example.com',
          ),
        ),
      );

      await controller.ensureGameToken();
      await controller.link(LudoSignInProvider.google);

      expect(firebaseAuth.user!.forceRefreshArgs, [false, true]);
    });

    test('logs every mint step with its own time', () async {
      final logs = <String>[];
      ludoNetLogSinkForTest = logs.add;
      final controller = LudoAuthController(
        gateway: LudoGateway(
          config: _config(),
          transport: FixtureLudoTransport({
            'POST api/auth/exchange': jsonResponse(_exchangeResponse()),
            'POST session': jsonResponse(_sessionResponse()),
          }),
        ),
        firebaseAuth: _FakeFirebaseAuth(),
        googleSignIn: _FakeGoogleSignIn(),
      );

      await controller.ensureGameToken();

      final mint = logs.singleWhere((l) => l.contains('auth mint'));
      expect(
        mint,
        matches(
          RegExp(
            r'auth mint \d+ms firebase-user=\d+ms id-token=\d+ms '
            r'exchange=\d+ms session=\d+ms$',
          ),
        ),
      );
    });
  });

  group('LudoAuthController Google linking', () {
    test('links Google onto the anonymous user, preserving uid', () async {
      final firebaseAuth = _FakeFirebaseAuth();
      final transport = FixtureLudoTransport({
        'POST api/auth/exchange': jsonResponse(_exchangeResponse()),
        'POST session': jsonResponse(_sessionResponse()),
      });
      final googleSignIn = _FakeGoogleSignIn(
        result: const LudoGoogleSignInResult(
          idToken: 'google-id-token',
          accessToken: 'google-access-token',
          email: 'player@example.com',
        ),
      );
      final controller = LudoAuthController(
        gateway: LudoGateway(config: _config(), transport: transport),
        firebaseAuth: firebaseAuth,
        googleSignIn: googleSignIn,
      );

      await controller.ensureGameToken();
      await controller.link(LudoSignInProvider.google);

      expect(controller.state?.uid, 'uid-1');
      expect(controller.state?.isLinked, isTrue);
    });

    test(
      'a cancelled Google picker leaves state unchanged, not a failure',
      () async {
        final firebaseAuth = _FakeFirebaseAuth();
        final transport = FixtureLudoTransport({
          'POST api/auth/exchange': jsonResponse(_exchangeResponse()),
          'POST session': jsonResponse(_sessionResponse()),
        });
        final controller = LudoAuthController(
          gateway: LudoGateway(config: _config(), transport: transport),
          firebaseAuth: firebaseAuth,
          googleSignIn: _FakeGoogleSignIn()..cancelled = true,
        );

        await controller.ensureGameToken();
        await controller.link(LudoSignInProvider.google); // must not throw

        expect(controller.state?.isLinked, isFalse);
      },
    );
  });

  group('LudoAuthController API access token (epic 33 relay token)', () {
    Map<String, Object?> refreshResponse(String access) => {
      'accessToken': access,
      'refreshToken': 'refresh-2',
      'expiresIn': 21600,
      'tokenType': 'Bearer',
    };

    LudoAuthController controllerFor(
      QueueLudoTransport transport,
      _MutableClock clock,
    ) => LudoAuthController(
      gateway: LudoGateway(config: _config(), transport: transport),
      firebaseAuth: _FakeFirebaseAuth(),
      googleSignIn: _FakeGoogleSignIn(),
      clock: clock,
    );

    test('signs in when there is no identity yet and returns the exchange '
        'token', () async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [
          jsonResponse(_exchangeResponse(access: 'access-1')),
        ],
        'POST session': [jsonResponse(_sessionResponse())],
      });
      final controller = controllerFor(
        transport,
        _MutableClock(() => DateTime.utc(2026, 1, 1)),
      );

      expect(await controller.ensureApiAccessToken(), 'access-1');
      // Asking again does not exchange again.
      expect(await controller.ensureApiAccessToken(), 'access-1');
      expect(
        transport.requests.where((r) => r.$1 == 'POST api/auth/exchange'),
        hasLength(1),
      );
    });

    test('rolls an expired token forward with the refresh token', () async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [
          jsonResponse({
            ..._exchangeResponse(access: 'access-1'),
            'expiresIn': 600,
          }),
        ],
        // The game token outlives the API token, so only the API token is
        // stale when the relay asks.
        'POST session': [jsonResponse(_sessionResponse(expiresIn: 100000))],
        'POST api/auth/refresh': [jsonResponse(refreshResponse('access-2'))],
      });
      var now = DateTime.utc(2026, 1, 1);
      final controller = controllerFor(transport, _MutableClock(() => now));
      await controller.ensureGameToken();

      now = now.add(const Duration(seconds: 590));

      expect(await controller.ensureApiAccessToken(), 'access-2');
    });

    test('re-exchanges when the refresh token is refused', () async {
      final transport = QueueLudoTransport({
        'POST api/auth/exchange': [
          jsonResponse({
            ..._exchangeResponse(access: 'access-1'),
            'expiresIn': 600,
          }),
          jsonResponse(_exchangeResponse(access: 'access-3')),
        ],
        // A full re-exchange also mints a new game token.
        'POST session': [
          jsonResponse(_sessionResponse(expiresIn: 100000)),
          jsonResponse(_sessionResponse(expiresIn: 100000)),
        ],
        'POST api/auth/refresh': [
          jsonResponse(
            ludoFixtureError('refresh_token_invalid'),
            statusCode: 401,
          ),
        ],
      });
      var now = DateTime.utc(2026, 1, 1);
      final controller = controllerFor(transport, _MutableClock(() => now));
      await controller.ensureGameToken();

      now = now.add(const Duration(seconds: 590));

      expect(await controller.ensureApiAccessToken(), 'access-3');
    });
  });
}

final class _MutableClock implements Clock {
  _MutableClock(this._read);

  final DateTime Function() _read;

  @override
  DateTime now() => _read();
}
