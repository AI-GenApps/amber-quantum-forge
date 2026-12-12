/// Runs the account actions with their dialogs and turns each outcome into
/// the line the player reads. Shared by the Settings account section and the
/// daily reward screen's "Sign in to claim".
library;

import 'package:flutter/material.dart';

import '../net/ludo_auth_controller.dart';
import 'ludo_account_dialogs.dart';

/// What an account action ended with; [message] is empty when there is
/// nothing to say (the player cancelled).
final class LudoAccountNotice {
  const LudoAccountNotice(this.message, {this.isError = false});

  static const none = LudoAccountNotice('');

  final String message;
  final bool isError;
}

/// Saves the guest profile with [provider]; when that account already has a
/// profile, asks whether to switch to it.
///
/// In all of these, [onWorking] brackets the requests only, never the time a
/// dialog waits for the player, so a screen can show progress.
Future<LudoAccountNotice> runLudoSignIn(
  BuildContext context,
  LudoAuthController controller,
  LudoSignInProvider provider, {
  ValueChanged<bool>? onWorking,
}) => _guarded(() async {
  var outcome = await _working<LudoSignInOutcome>(
    onWorking,
    () => controller.link(provider),
  );
  if (outcome is LudoSignInConflict) {
    final conflict = outcome;
    if (!context.mounted) return LudoAccountNotice.none;
    if (!await showLudoProfileConflictDialog(context, conflict)) {
      return LudoAccountNotice.none;
    }
    outcome = await _working<LudoSignInOutcome>(
      onWorking,
      () => controller.switchTo(conflict),
    );
  }
  return _noticeFor(outcome);
});

/// "Already have a profile? Sign in": picks a provider, then loads its
/// profile.
Future<LudoAccountNotice> runLudoExistingSignIn(
  BuildContext context,
  LudoAuthController controller, {
  ValueChanged<bool>? onWorking,
}) async {
  final provider = await showLudoExistingProfileSheet(
    context,
    controller.signInProviders,
  );
  if (provider == null) return LudoAccountNotice.none;
  return _guarded(
    () async => _noticeFor(
      await _working(onWorking, () => controller.signInExisting(provider)),
    ),
  );
}

/// The daily reward screen's sign-in: a provider choice (Apple wherever
/// Google is offered on iOS), then the same flow as Settings.
Future<void> showLudoSignInSheet(
  BuildContext context,
  LudoAuthController controller,
) async {
  final provider = await showLudoExistingProfileSheet(
    context,
    controller.signInProviders,
  );
  if (provider == null || !context.mounted) return;
  final notice = await runLudoSignIn(context, controller, provider);
  if (notice.message.isEmpty || !context.mounted) return;
  ScaffoldMessenger.of(context)
      .showSnackBar(SnackBar(content: Text(notice.message)));
}

Future<LudoAccountNotice> runLudoSignOut(
  BuildContext context,
  LudoAuthController controller, {
  ValueChanged<bool>? onWorking,
}) async {
  final provider = controller.accountKind.provider?.label;
  if (provider == null) return LudoAccountNotice.none;
  if (!await showLudoSignOutDialog(context, provider)) {
    return LudoAccountNotice.none;
  }
  return _guarded(() async {
    await _working(onWorking, controller.signOut);
    return const LudoAccountNotice('Signed out. You are a new guest.');
  });
}

Future<LudoAccountNotice> runLudoDeleteAccount(
  BuildContext context,
  LudoAuthController controller, {
  ValueChanged<bool>? onWorking,
}) async {
  if (!await showLudoDeleteAccountDialogs(context, controller.accountKind)) {
    return LudoAccountNotice.none;
  }
  try {
    await _working(onWorking, controller.deleteAccount);
  } on LudoAuthFailure {
    return const LudoAccountNotice(
      'Could not delete your account. Check your connection and try again.',
      isError: true,
    );
  }
  return const LudoAccountNotice(
    'Account deleted. You are playing as a new guest.',
  );
}

LudoAccountNotice _noticeFor(LudoSignInOutcome outcome) => switch (outcome) {
  LudoSignedIn(:final provider) => LudoAccountNotice(
    'Saved with ${provider.label}.',
  ),
  LudoSignInOtherMethod(:final provider) => LudoAccountNotice(
    'That email was saved with the other sign-in. Use '
    '${provider == LudoSignInProvider.apple ? 'Google' : 'Apple'} instead.',
    isError: true,
  ),
  // A conflict is resolved before this; cancelling says nothing.
  LudoSignInConflict() || LudoSignInCancelled() => LudoAccountNotice.none,
};

Future<T> _working<T>(
  ValueChanged<bool>? onWorking,
  Future<T> Function() request,
) async {
  onWorking?.call(true);
  try {
    return await request();
  } finally {
    onWorking?.call(false);
  }
}

Future<LudoAccountNotice> _guarded(
  Future<LudoAccountNotice> Function() action,
) async {
  try {
    return await action();
  } on LudoAuthFailure catch (error) {
    return LudoAccountNotice(switch (error.reason) {
      LudoAuthFailureReason.firebaseUnavailable =>
        'Online is not available on this build.',
      LudoAuthFailureReason.network =>
        'Could not reach the server. Try again later.',
      LudoAuthFailureReason.server => 'Sign-in failed. Try again later.',
    }, isError: true);
  }
}
