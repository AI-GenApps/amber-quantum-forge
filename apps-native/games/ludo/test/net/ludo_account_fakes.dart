// Fakes for the account state machine and its widgets: a Firebase that knows
// which Apple/Google accounts already have a profile, both provider sheets
// and a server that answers the exchange, session and deletion calls.
import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';

import 'ludo_test_support.dart';

final class FakeAccountUser implements LudoFirebaseUser {
  FakeAccountUser(this.auth, this.uid, {Set<String>? providers})
    : providerIds = providers ?? {};

  final FakeAccountAuth auth;

  @override
  final String uid;

  @override
  final Set<String> providerIds;

  @override
  bool get isAnonymous => providerIds.isEmpty;

  /// Set to make the next ID token request say the user no longer exists.
  bool gone = false;

  @override
  Future<String> getIdToken({bool forceRefresh = false}) async {
    if (gone) throw const LudoFirebaseUserGoneException();
    auth.forceRefreshArgs.add(forceRefresh);
    return '$uid|${providerIds.join(',')}';
  }

  @override
  Future<LudoFirebaseUser> linkWithCredential(
    LudoAuthCredential credential,
  ) async {
    final error = auth.linkError;
    if (error != null) throw error;
    if (auth.profiles.containsKey(credential.provider)) {
      throw LudoCredentialInUseException(
        LudoAuthCredential.fromFirebase(credential.provider, 'from-conflict'),
      );
    }
    providerIds.add(credential.provider.providerId);
    auth.profiles[credential.provider] = this;
    return this;
  }
}

final class FakeAccountAuth implements LudoFirebaseAuthGateway {
  FakeAccountUser? user;
  int guestCount = 0;
  int signOutCalls = 0;
  final forceRefreshArgs = <bool>[];

  /// The profile each provider account already has.
  final profiles = <LudoSignInProvider, FakeAccountUser>{};

  /// Every credential passed to [signInWithCredential].
  final signInCredentials = <LudoAuthCredential>[];

  Object? linkError;

  /// Thrown once each, in order, by [signInWithCredential].
  final signInErrors = <Object>[];

  /// Gives [provider]'s account a saved profile with [uid].
  void addProfile(LudoSignInProvider provider, String uid) {
    profiles[provider] = FakeAccountUser(
      this,
      uid,
      providers: {provider.providerId},
    );
  }

  @override
  LudoFirebaseUser? get currentUser => user;

  @override
  Future<LudoFirebaseUser> signInAnonymously() async {
    guestCount += 1;
    return user = FakeAccountUser(this, 'guest-$guestCount');
  }

  @override
  Future<LudoFirebaseUser> signInWithCredential(
    LudoAuthCredential credential,
  ) async {
    signInCredentials.add(credential);
    if (signInErrors.isNotEmpty) throw signInErrors.removeAt(0);
    return user =
        profiles[credential.provider] ??
        (addAndReturn(credential.provider, 'new-profile'));
  }

  FakeAccountUser addAndReturn(LudoSignInProvider provider, String uid) {
    addProfile(provider, uid);
    return profiles[provider]!;
  }

  @override
  Future<void> signOut() async {
    signOutCalls += 1;
    user = null;
  }
}

final class FakeAccountGoogle implements LudoGoogleSignInGateway {
  bool cancel = false;
  int signInCalls = 0;
  int signOutCalls = 0;

  @override
  Future<LudoGoogleSignInResult?> signIn() async {
    signInCalls += 1;
    if (cancel) return null;
    return const LudoGoogleSignInResult(
      idToken: 'google-id-token',
      accessToken: 'google-access-token',
      email: 'player@example.test',
    );
  }

  @override
  Future<void> signOut() async => signOutCalls += 1;
}

final class FakeAccountApple implements LudoAppleSignInGateway {
  FakeAccountApple({this.isAvailable = true});

  @override
  final bool isAvailable;

  bool cancel = false;
  int signInCalls = 0;

  @override
  Future<LudoAuthCredential?> signIn() async {
    signInCalls += 1;
    if (cancel) return null;
    return const LudoAuthCredential.apple(
      idToken: 'apple-id-token',
      rawNonce: 'nonce',
    );
  }
}

/// Tokens carry the uid they were issued for, so a test can tell whose a
/// request used.
final class FakeAccountServer implements LudoHttpTransport {
  final requests = <String>[];

  /// Status codes for the next `DELETE account` calls; then 200.
  final deletionStatuses = <int>[];

  /// The bearer token of every deletion call.
  final deletionTokens = <String?>[];

  bool offline = false;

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
    final key = ludoRequestKey(method, uri);
    requests.add(key);
    if (offline) throw const LudoTransportException('offline');
    final bearer = headers['Authorization']?.replaceFirst('Bearer ', '');
    switch (key) {
      case 'POST api/auth/exchange':
        final idToken = (body! as Map<String, Object?>)['idToken']! as String;
        final uid = idToken.split('|').first;
        return jsonResponse({
          'accessToken': 'api-$uid',
          'refreshToken': 'refresh-$uid',
          'expiresIn': 21600,
          'tokenType': 'Bearer',
          'user': {'uid': uid},
        });
      case 'POST session':
        final uid = bearer!.replaceFirst('api-', '');
        return jsonResponse({
          'contract_version': 'ludo.v1',
          'game_token': 'game-$uid',
          'app_id': 'ludo',
          'environment': 'debug',
          'subject': uid,
          'expires_in': 300,
        });
      case 'DELETE api/games/ludo/account':
        deletionTokens.add(bearer);
        final status = deletionStatuses.isEmpty
            ? 200
            : deletionStatuses.removeAt(0);
        return jsonResponse(
          status == 200
              ? {'deleted': true}
              : ludoFixtureError('ludo_account_deletion_incomplete'),
          statusCode: status,
        );
      default:
        return jsonResponse(
          ludoFixtureError('ludo_unavailable'),
          statusCode: 503,
        );
    }
  }
}

/// A controller over fresh fakes.
final class AccountHarness {
  AccountHarness({bool appleAvailable = true})
    : apple = FakeAccountApple(isAvailable: appleAvailable);

  final auth = FakeAccountAuth();
  final google = FakeAccountGoogle();
  final FakeAccountApple apple;
  final server = FakeAccountServer();
  int replacedPlayers = 0;

  late final gateway = LudoGateway(
    config: LudoNetworkConfig(
      apiBaseUri: Uri.parse('https://api.example.test/'),
      environment: 'debug',
    ),
    transport: server,
  );

  late final controller = LudoAuthController(
    gateway: gateway,
    firebaseAuth: auth,
    googleSignIn: google,
    appleSignIn: apple,
    onAccountReplaced: () async => replacedPlayers += 1,
  );
}
