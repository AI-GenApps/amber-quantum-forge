/// Guarded Firebase/Google Sign-In abstraction (task 24).
///
/// Real `firebase_auth`/`google_sign_in`/`sign_in_with_apple`/`firebase_core`
/// types are never referenced outside this file: every other Ludo source (including
/// `ludo_auth_controller.dart` and every screen) depends only on the
/// narrow interfaces declared here, so:
///
/// - Widget/unit tests inject [FakeLudoFirebaseAuthGateway] and
///   [FakeLudoGoogleSignInGateway] instead of touching real Firebase
///   plugin channels (which don't exist in a `flutter test` host process).
/// - The app boots and plays every local mode with no Firebase config
///   present at all: [ensureLudoFirebaseInitialized] catches any
///   initialization failure (missing `google-services.json`/
///   `GoogleService-Info.plist`, no Firebase project configured) and
///   returns `false` rather than throwing, and [LudoAuthController]
///   (`ludo_auth_controller.dart`) treats "Firebase unavailable" as a
///   normal, displayable state rather than a crash.
library;

import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:crypto/crypto.dart';
import 'package:firebase_auth/firebase_auth.dart' as fb_auth;
import 'package:firebase_core/firebase_core.dart' as fb_core;
import 'package:flutter/foundation.dart'
    show TargetPlatform, defaultTargetPlatform, kIsWeb;
import 'package:google_sign_in/google_sign_in.dart' as google_sign_in;
import 'package:sign_in_with_apple/sign_in_with_apple.dart' as apple;

/// Thrown by any [LudoFirebaseAuthGateway] method when Firebase could not
/// be initialized (no config present) — the caller's cue to show the
/// lobby's "Online unavailable" state instead of crashing.
final class LudoFirebaseUnavailableException implements Exception {
  const LudoFirebaseUnavailableException([
    this.message = 'Firebase is not configured',
  ]);

  final String message;

  @override
  String toString() => 'LudoFirebaseUnavailableException: $message';
}

/// The sign-ins a guest profile can be saved with.
enum LudoSignInProvider {
  google('google.com', 'Google', 'Google account'),
  apple('apple.com', 'Apple', 'Apple ID');

  const LudoSignInProvider(this.providerId, this.label, this.accountLabel);

  /// Firebase's `providerId`.
  final String providerId;

  /// The brand name, as in "Saved with Apple".
  final String label;

  /// What the player calls the account, as in "This Apple ID ...".
  final String accountLabel;
}

/// A proof of an Apple or Google identity, turned into a Firebase credential
/// only inside this file.
final class LudoAuthCredential {
  const LudoAuthCredential.google({
    required String this.idToken,
    required String this.accessToken,
  }) : provider = LudoSignInProvider.google,
       rawNonce = null,
       firebaseCredential = null;

  /// [rawNonce] is the value whose SHA-256 was sent to Apple;
  /// [accessToken] is Apple's authorization code.
  const LudoAuthCredential.apple({
    required String this.idToken,
    required String this.rawNonce,
    this.accessToken,
  }) : provider = LudoSignInProvider.apple,
       firebaseCredential = null;

  /// The credential Firebase hands back with a "already in use" error. An
  /// Apple nonce can be used once, so signing in must use this one.
  const LudoAuthCredential.fromFirebase(
    this.provider,
    Object this.firebaseCredential,
  ) : idToken = null,
      accessToken = null,
      rawNonce = null;

  final LudoSignInProvider provider;
  final String? idToken;
  final String? accessToken;
  final String? rawNonce;
  final Object? firebaseCredential;
}

/// The credential already belongs to another profile, so it could not be
/// linked to the current one.
final class LudoCredentialInUseException implements Exception {
  const LudoCredentialInUseException(this.credential);

  /// What to sign in with to switch to that profile.
  final LudoAuthCredential credential;

  @override
  String toString() => 'LudoCredentialInUseException';
}

enum LudoSignInErrorKind {
  /// No connection to Firebase.
  network,

  /// The credential was already spent or has expired: ask the provider again.
  staleCredential,

  /// The email belongs to a profile saved with the other provider.
  otherMethod,

  failed,
}

/// A Firebase sign-in or link that failed for any other reason.
final class LudoSignInException implements Exception {
  const LudoSignInException(this.kind, [this.code = '']);

  final LudoSignInErrorKind kind;
  final String code;

  @override
  String toString() => 'LudoSignInException($kind, $code)';
}

/// Firebase no longer knows the signed-in user (a guest deleted with their
/// account while this device could not hear about it).
final class LudoFirebaseUserGoneException implements Exception {
  const LudoFirebaseUserGoneException();

  @override
  String toString() => 'LudoFirebaseUserGoneException';
}

/// A signed-in Firebase user, narrowed to what Ludo's auth flow needs.
abstract interface class LudoFirebaseUser {
  String get uid;

  bool get isAnonymous;

  /// The `providerId` of every sign-in linked to this user.
  Set<String> get providerIds;

  /// Fetches (and, when [forceRefresh] is true, renews) this user's
  /// Firebase ID token, the input to `POST /api/auth/exchange`.
  Future<String> getIdToken({bool forceRefresh = false});

  /// Links [credential] onto this (guest) user via Firebase's
  /// `linkWithCredential`, preserving [uid] per task 23's documented
  /// guarantee. Throws [LudoCredentialInUseException] when it already
  /// belongs to someone, [LudoSignInException] otherwise.
  Future<LudoFirebaseUser> linkWithCredential(LudoAuthCredential credential);
}

/// The narrow slice of `firebase_auth`'s `FirebaseAuth` Ludo depends on.
abstract interface class LudoFirebaseAuthGateway {
  LudoFirebaseUser? get currentUser;

  /// Signs in a new anonymous Firebase user, or throws
  /// [LudoFirebaseUnavailableException] if Firebase isn't configured.
  Future<LudoFirebaseUser> signInAnonymously();

  /// Replaces the current user with the one [credential] belongs to. Throws
  /// [LudoSignInException] on failure.
  Future<LudoFirebaseUser> signInWithCredential(LudoAuthCredential credential);

  Future<void> signOut();
}

/// The narrow slice of `google_sign_in`'s `GoogleSignIn` Ludo depends on:
/// just enough to produce the ID/access token pair Firebase's
/// `GoogleAuthProvider.credential` needs.
abstract interface class LudoGoogleSignInGateway {
  /// Runs the interactive Google sign-in flow. Returns `null` if the user
  /// cancels it (not an error).
  Future<LudoGoogleSignInResult?> signIn();

  /// Forgets the chosen Google account on this device.
  Future<void> signOut();
}

final class LudoGoogleSignInResult {
  const LudoGoogleSignInResult({
    required this.idToken,
    required this.accessToken,
    required this.email,
  });

  final String idToken;
  final String accessToken;
  final String? email;
}

/// Native Sign in with Apple.
abstract interface class LudoAppleSignInGateway {
  /// Whether this device offers it. `false` hides the Apple button.
  bool get isAvailable;

  /// Runs the system sheet. Returns `null` if the player cancels it.
  Future<LudoAuthCredential?> signIn();
}

/// The gateway for platforms (and tests) without Sign in with Apple.
final class UnsupportedLudoAppleSignInGateway
    implements LudoAppleSignInGateway {
  const UnsupportedLudoAppleSignInGateway();

  @override
  bool get isAvailable => false;

  @override
  Future<LudoAuthCredential?> signIn() async => null;
}

/// Production [LudoAppleSignInGateway]: the system sheet, with the SHA-256 of
/// a fresh nonce so the returned token cannot be replayed.
final class SignInWithAppleLudoGateway implements LudoAppleSignInGateway {
  const SignInWithAppleLudoGateway();

  @override
  bool get isAvailable =>
      !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS;

  @override
  Future<LudoAuthCredential?> signIn() async {
    final rawNonce = apple.generateNonce();
    final apple.AuthorizationCredentialAppleID result;
    try {
      // Only the email: it lets support find the sign-in if the player
      // later asks for it to be removed. Nothing shows the player's name.
      result = await apple.SignInWithApple.getAppleIDCredential(
        scopes: const [apple.AppleIDAuthorizationScopes.email],
        nonce: sha256.convert(utf8.encode(rawNonce)).toString(),
      );
    } on apple.SignInWithAppleAuthorizationException catch (error) {
      if (error.code == apple.AuthorizationErrorCode.canceled) return null;
      rethrow;
    }
    final idToken = result.identityToken;
    if (idToken == null) {
      throw const LudoSignInException(LudoSignInErrorKind.failed, 'no-token');
    }
    return LudoAuthCredential.apple(
      idToken: idToken,
      rawNonce: rawNonce,
      accessToken: result.authorizationCode,
    );
  }
}

/// Attempts `Firebase.initializeApp()`. Returns `true` once initialized
/// (or already initialized), `false` if it throws for any reason — most
/// commonly no platform config file present, which this app must treat as
/// an ordinary, expected condition rather than a fatal error (see this
/// file's doc comment and task 24's Context/Decisions).
Future<bool> ensureLudoFirebaseInitialized() async {
  try {
    if (fb_core.Firebase.apps.isNotEmpty) return true;
    await fb_core.Firebase.initializeApp();
    return true;
  } on Object {
    return false;
  }
}

fb_auth.AuthCredential _toFirebaseCredential(LudoAuthCredential credential) {
  final existing = credential.firebaseCredential;
  if (existing is fb_auth.AuthCredential) return existing;
  return switch (credential.provider) {
    LudoSignInProvider.google => fb_auth.GoogleAuthProvider.credential(
      idToken: credential.idToken,
      accessToken: credential.accessToken,
    ),
    LudoSignInProvider.apple =>
      fb_auth.OAuthProvider(LudoSignInProvider.apple.providerId).credential(
        idToken: credential.idToken,
        rawNonce: credential.rawNonce,
        accessToken: credential.accessToken,
      ),
  };
}

LudoSignInException _signInError(fb_auth.FirebaseAuthException error) {
  final kind = switch (error.code) {
    'network-request-failed' => LudoSignInErrorKind.network,
    'invalid-credential' ||
    'missing-or-invalid-nonce' ||
    'duplicate-credential' => LudoSignInErrorKind.staleCredential,
    'account-exists-with-different-credential' ||
    'email-already-in-use' => LudoSignInErrorKind.otherMethod,
    _ => LudoSignInErrorKind.failed,
  };
  return LudoSignInException(kind, error.code);
}

final class _FirebaseLudoUser implements LudoFirebaseUser {
  _FirebaseLudoUser(this._user);

  final fb_auth.User _user;

  @override
  String get uid => _user.uid;

  @override
  bool get isAnonymous => _user.isAnonymous;

  @override
  Set<String> get providerIds => {
    for (final info in _user.providerData) info.providerId,
  };

  @override
  Future<String> getIdToken({bool forceRefresh = false}) async {
    final String? token;
    try {
      token = await _user.getIdToken(forceRefresh);
    } on fb_auth.FirebaseAuthException catch (error) {
      if (const {
        'user-not-found',
        'user-token-expired',
        'user-disabled',
      }.contains(error.code)) {
        throw const LudoFirebaseUserGoneException();
      }
      throw _signInError(error);
    }
    if (token == null) {
      throw const LudoFirebaseUnavailableException('No Firebase ID token');
    }
    return token;
  }

  @override
  Future<LudoFirebaseUser> linkWithCredential(
    LudoAuthCredential credential,
  ) async {
    try {
      final result = await _user.linkWithCredential(
        _toFirebaseCredential(credential),
      );
      final linked = result.user;
      if (linked == null) {
        throw const LudoSignInException(LudoSignInErrorKind.failed, 'no-user');
      }
      return _FirebaseLudoUser(linked);
    } on fb_auth.FirebaseAuthException catch (error) {
      switch (error.code) {
        case 'provider-already-linked':
          return this;
        case 'credential-already-in-use':
        case 'email-already-in-use':
        case 'account-exists-with-different-credential':
          final spent = error.credential;
          throw LudoCredentialInUseException(
            spent == null
                ? credential
                : LudoAuthCredential.fromFirebase(credential.provider, spent),
          );
        default:
          throw _signInError(error);
      }
    }
  }
}

/// Production [LudoFirebaseAuthGateway] wrapping `firebase_auth`'s
/// `FirebaseAuth.instance`. Every method throws
/// [LudoFirebaseUnavailableException] (never a raw plugin exception) when
/// Firebase has not been initialized, so callers have exactly one
/// "unavailable" signal to handle.
final class FirebaseLudoAuthGateway implements LudoFirebaseAuthGateway {
  const FirebaseLudoAuthGateway();

  @override
  LudoFirebaseUser? get currentUser {
    if (fb_core.Firebase.apps.isEmpty) return null;
    final user = fb_auth.FirebaseAuth.instance.currentUser;
    return user == null ? null : _FirebaseLudoUser(user);
  }

  @override
  Future<LudoFirebaseUser> signInAnonymously() async {
    if (fb_core.Firebase.apps.isEmpty) {
      throw const LudoFirebaseUnavailableException();
    }
    try {
      final result = await fb_auth.FirebaseAuth.instance.signInAnonymously();
      final user = result.user;
      if (user == null) {
        throw const LudoFirebaseUnavailableException(
          'Anonymous sign-in returned no user',
        );
      }
      return _FirebaseLudoUser(user);
    } on fb_auth.FirebaseAuthException catch (error) {
      throw LudoFirebaseUnavailableException(error.message ?? error.code);
    }
  }

  @override
  Future<LudoFirebaseUser> signInWithCredential(
    LudoAuthCredential credential,
  ) async {
    if (fb_core.Firebase.apps.isEmpty) {
      throw const LudoFirebaseUnavailableException();
    }
    try {
      final result = await fb_auth.FirebaseAuth.instance.signInWithCredential(
        _toFirebaseCredential(credential),
      );
      final user = result.user;
      if (user == null) {
        throw const LudoSignInException(LudoSignInErrorKind.failed, 'no-user');
      }
      return _FirebaseLudoUser(user);
    } on fb_auth.FirebaseAuthException catch (error) {
      throw _signInError(error);
    }
  }

  @override
  Future<void> signOut() async {
    if (fb_core.Firebase.apps.isEmpty) return;
    await fb_auth.FirebaseAuth.instance.signOut();
  }
}

/// Production [LudoGoogleSignInGateway] wrapping `google_sign_in`.
final class GoogleSignInLudoGateway implements LudoGoogleSignInGateway {
  GoogleSignInLudoGateway({google_sign_in.GoogleSignIn? googleSignIn})
    : _googleSignIn =
          googleSignIn ?? google_sign_in.GoogleSignIn(scopes: const ['email']);

  final google_sign_in.GoogleSignIn _googleSignIn;

  @override
  Future<LudoGoogleSignInResult?> signIn() async {
    // Otherwise the last account is picked again without showing the chooser,
    // for example after "Keep playing as guest".
    await signOut();
    final account = await _googleSignIn.signIn();
    if (account == null) return null;
    final authentication = await account.authentication;
    final idToken = authentication.idToken;
    final accessToken = authentication.accessToken;
    if (idToken == null || accessToken == null) {
      throw const LudoFirebaseUnavailableException(
        'Google sign-in returned no tokens',
      );
    }
    return LudoGoogleSignInResult(
      idToken: idToken,
      accessToken: accessToken,
      email: account.email,
    );
  }

  @override
  Future<void> signOut() async {
    try {
      await _googleSignIn.signOut();
    } on Object {
      // Nothing was signed in, or the plugin is unavailable.
    }
  }
}

/// Whether Firestore is usable, i.e. Firebase initialized successfully.
/// Task 25 wires the actual match-view listener; this is only the guard
/// point so that check lives in one place.
bool ludoFirestoreAvailable() => fb_core.Firebase.apps.isNotEmpty;

/// Production `FirebaseFirestore.instance` accessor, exposed so task 25's
/// listener doesn't import `cloud_firestore` directly at every call site.
/// Throws [LudoFirebaseUnavailableException] if Firebase isn't
/// initialized.
FirebaseFirestore ludoFirestore() {
  if (!ludoFirestoreAvailable()) throw const LudoFirebaseUnavailableException();
  return FirebaseFirestore.instance;
}
