/// What a sign-in attempt on [LudoAuthController] ended with, and the account
/// state the Settings screen shows.
library;

import 'ludo_firebase_gateway.dart';

/// How the current profile is saved.
enum LudoAccountKind {
  /// An anonymous login that only exists on this device.
  guest,
  apple,
  google;

  LudoSignInProvider? get provider => switch (this) {
    LudoAccountKind.guest => null,
    LudoAccountKind.apple => LudoSignInProvider.apple,
    LudoAccountKind.google => LudoSignInProvider.google,
  };
}

sealed class LudoSignInOutcome {
  const LudoSignInOutcome();
}

/// The player is now signed in with [provider].
final class LudoSignedIn extends LudoSignInOutcome {
  const LudoSignedIn(this.provider);

  final LudoSignInProvider provider;
}

/// The player closed the provider's sheet; nothing changed.
final class LudoSignInCancelled extends LudoSignInOutcome {
  const LudoSignInCancelled();
}

/// The account already has a profile of its own. Nothing changed: the player
/// chooses to switch to it (`LudoAuthController.switchTo`) or stay a guest.
final class LudoSignInConflict extends LudoSignInOutcome {
  const LudoSignInConflict(this.credential);

  final LudoAuthCredential credential;

  LudoSignInProvider get provider => credential.provider;
}

/// That email's profile was saved with the other provider. Nothing changed.
final class LudoSignInOtherMethod extends LudoSignInOutcome {
  const LudoSignInOtherMethod(this.provider);

  /// The provider that was tried.
  final LudoSignInProvider provider;
}
