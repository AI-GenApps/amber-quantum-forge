// The account state machine on `LudoAuthController`: guest -> saved, the
// "already has a profile" conflict, sign out and account deletion.
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';

import 'ludo_account_fakes.dart';

void main() {
  group('linking a guest', () {
    for (final provider in LudoSignInProvider.values) {
      test('${provider.label} keeps the uid and re-exchanges', () async {
        final h = AccountHarness();
        expect(await h.controller.ensureGameToken(), 'game-guest-1');
        expect(h.controller.accountKind, LudoAccountKind.guest);

        final outcome = await h.controller.link(provider);

        expect(outcome, isA<LudoSignedIn>());
        expect(h.controller.accountKind.provider, provider);
        expect(h.controller.state?.uid, 'guest-1');
        expect(h.controller.state?.isLinked, isTrue);
        // The second exchange forced a fresh ID token.
        expect(h.auth.forceRefreshArgs, [false, true]);
        expect(await h.controller.ensureGameToken(), 'game-guest-1');
        expect(h.replacedPlayers, 0, reason: 'the same player');
        expect(h.controller.playerChanges.value, 0);
      });
    }

    test('a closed provider sheet changes nothing', () async {
      final h = AccountHarness()..apple.cancel = true;
      final outcome = await h.controller.link(LudoSignInProvider.apple);
      expect(outcome, isA<LudoSignInCancelled>());
      expect(h.controller.accountKind, LudoAccountKind.guest);
    });

    test('a network failure is reported and leaves the guest', () async {
      final h = AccountHarness()
        ..auth.linkError = const LudoSignInException(
          LudoSignInErrorKind.network,
        );
      await expectLater(
        h.controller.link(LudoSignInProvider.google),
        throwsA(
          isA<LudoAuthFailure>().having(
            (f) => f.reason,
            'reason',
            LudoAuthFailureReason.network,
          ),
        ),
      );
      expect(h.controller.accountKind, LudoAccountKind.guest);
      expect(await h.controller.ensureGameToken(), 'game-guest-1');
    });

    test('a server that cannot be reached still leaves it linked', () async {
      final h = AccountHarness();
      await h.controller.ensureGameToken();
      h.server.offline = true;

      final outcome = await h.controller.link(LudoSignInProvider.google);

      expect(outcome, isA<LudoSignedIn>());
      h.server.offline = false;
      expect(await h.controller.ensureGameToken(), 'game-guest-1');
      expect(h.auth.forceRefreshArgs.last, isTrue);
    });

    test('Apple is offered only where the device has it', () {
      expect(AccountHarness().controller.signInProviders, [
        LudoSignInProvider.apple,
        LudoSignInProvider.google,
      ]);
      expect(AccountHarness(appleAvailable: false).controller.signInProviders, [
        LudoSignInProvider.google,
      ]);
    });
  });

  group('an account that already has a profile', () {
    Future<(AccountHarness, LudoSignInConflict)> conflict() async {
      final h = AccountHarness()
        ..auth.addProfile(LudoSignInProvider.apple, 'saved-uid');
      await h.controller.ensureGameToken();
      final outcome = await h.controller.link(LudoSignInProvider.apple);
      return (h, outcome as LudoSignInConflict);
    }

    test('conflict alone changes nothing (keep playing as guest)', () async {
      final (h, _) = await conflict();
      expect(h.controller.accountKind, LudoAccountKind.guest);
      expect(await h.controller.ensureGameToken(), 'game-guest-1');
      expect(h.replacedPlayers, 0);
    });

    test('switching loads that profile with the returned credential', () async {
      final (h, found) = await conflict();

      final outcome = await h.controller.switchTo(found);

      expect(outcome, isA<LudoSignedIn>());
      expect(h.auth.signInCredentials.single.firebaseCredential, isNotNull);
      expect(h.apple.signInCalls, 1, reason: 'no second sheet');
      expect(h.controller.state?.uid, 'saved-uid');
      expect(await h.controller.ensureGameToken(), 'game-saved-uid');
      expect(h.replacedPlayers, 1);
      expect(h.controller.playerChanges.value, 1);
    });

    test('a spent credential asks the provider once more', () async {
      final (h, found) = await conflict();
      h.auth.signInErrors.add(
        const LudoSignInException(LudoSignInErrorKind.staleCredential),
      );

      final outcome = await h.controller.switchTo(found);

      expect(outcome, isA<LudoSignedIn>());
      expect(h.apple.signInCalls, 2);
      expect(h.auth.signInCredentials, hasLength(2));
      expect(h.controller.state?.uid, 'saved-uid');
    });

    test('an email saved with the other provider says so', () async {
      final (h, found) = await conflict();
      h.auth.signInErrors.add(
        const LudoSignInException(LudoSignInErrorKind.otherMethod),
      );

      final outcome = await h.controller.switchTo(found);

      expect(outcome, isA<LudoSignInOtherMethod>());
      expect(h.controller.state?.uid, 'guest-1');
      expect(h.replacedPlayers, 0);
    });

    test('"Sign in" switches straight to the saved profile', () async {
      final h = AccountHarness()
        ..auth.addProfile(LudoSignInProvider.google, 'saved-uid');
      await h.controller.ensureGameToken();

      final outcome = await h.controller.signInExisting(
        LudoSignInProvider.google,
      );

      expect(outcome, isA<LudoSignedIn>());
      expect(h.controller.state?.uid, 'saved-uid');
    });

    test('"Sign in" with no profile yet keeps the guest progress', () async {
      final h = AccountHarness();
      await h.controller.ensureGameToken();

      await h.controller.signInExisting(LudoSignInProvider.google);

      expect(h.controller.state?.uid, 'guest-1');
      expect(h.auth.signInCredentials, isEmpty);
    });
  });

  group('sign out', () {
    test('starts a new guest and drops the previous player', () async {
      final h = AccountHarness();
      await h.controller.link(LudoSignInProvider.apple);

      await h.controller.signOut();

      expect(h.controller.accountKind, LudoAccountKind.guest);
      expect(h.controller.state?.uid, 'guest-2');
      expect(await h.controller.ensureGameToken(), 'game-guest-2');
      expect(h.google.signOutCalls, 1);
      expect(h.replacedPlayers, 1);
      expect(h.controller.playerChanges.value, 1);
    });

    test(
      'a token request in flight is not cached for the next player',
      () async {
        final h = AccountHarness();
        await h.controller.link(LudoSignInProvider.google);
        h.controller.signOut().ignore();
        // Requested while signing out: waits and gets the new guest's.
        expect(await h.controller.ensureGameToken(), 'game-guest-2');

        final fresh = AccountHarness();
        final inFlight = fresh.controller.ensureGameToken();
        final signOut = fresh.controller.signOut();
        expect(await inFlight, 'game-guest-2');
        await signOut;
        expect(await fresh.controller.ensureGameToken(), 'game-guest-2');
      },
    );
  });

  group('account deletion', () {
    test('deletes, then starts a fresh guest', () async {
      final h = AccountHarness();
      await h.controller.ensureGameToken();

      await h.controller.deleteAccount();

      expect(h.server.deletionTokens, ['api-guest-1']);
      expect(h.auth.signOutCalls, 1);
      expect(await h.controller.ensureGameToken(), 'game-guest-2');
      expect(h.replacedPlayers, 1);
    });

    test(
      'an unconfirmed deletion keeps the player and can be retried',
      () async {
        final h = AccountHarness()..server.deletionStatuses.add(503);
        await h.controller.ensureGameToken();

        await expectLater(
          h.controller.deleteAccount(),
          throwsA(isA<LudoAuthFailure>()),
        );
        expect(h.auth.signOutCalls, 0);
        expect(await h.controller.ensureGameToken(), 'game-guest-1');

        await h.controller.deleteAccount();
        expect(h.server.deletionTokens, ['api-guest-1', 'api-guest-1']);
        expect(h.controller.state?.uid, 'guest-2');
      },
    );

    test('offline deletes nothing', () async {
      final h = AccountHarness();
      await h.controller.ensureGameToken();
      h.server.offline = true;

      await expectLater(
        h.controller.deleteAccount(),
        throwsA(
          isA<LudoAuthFailure>().having(
            (f) => f.reason,
            'reason',
            LudoAuthFailureReason.network,
          ),
        ),
      );
      expect(h.auth.signOutCalls, 0);
    });

    test('a route the server does not have is not success', () async {
      final h = AccountHarness()..server.deletionStatuses.add(404);
      await expectLater(
        h.controller.deleteAccount(),
        throwsA(isA<LudoAuthFailure>()),
      );
      expect(h.auth.signOutCalls, 0);
    });

    test('an expired API token is exchanged again once', () async {
      final h = AccountHarness()..server.deletionStatuses.add(401);
      await h.controller.ensureGameToken();

      await h.controller.deleteAccount();

      expect(h.server.deletionTokens, hasLength(2));
      expect(h.controller.state?.uid, 'guest-2');
    });

    test('a guest already removed by an earlier try is done', () async {
      final h = AccountHarness();
      await h.auth.signInAnonymously();
      h.auth.user!.gone = true;

      await h.controller.deleteAccount();

      expect(h.server.deletionTokens, isEmpty);
      expect(h.controller.state?.uid, 'guest-2');
    });

    test('a removed guest is replaced on the next token request', () async {
      final h = AccountHarness();
      await h.auth.signInAnonymously();
      h.auth.user!.gone = true;

      expect(await h.controller.ensureGameToken(), 'game-guest-2');
    });
  });
}
