/// The account popups: an account that already has a profile, the "Already
/// have a profile?" sheet, sign out and the two-step account deletion.
library;

import 'package:flutter/material.dart';

import '../net/ludo_auth_controller.dart';
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import 'ludo_dialog_frame.dart';
import 'ludo_sign_in_buttons.dart';

/// Where players ask for an Apple or Google sign-in to be removed too.
const ludoSupportEmail = 'support@games.w3dev.app';

/// `true` when the player chooses to switch to the profile [conflict] found.
Future<bool> showLudoProfileConflictDialog(
  BuildContext context,
  LudoSignInConflict conflict,
) async {
  final account = conflict.provider.accountLabel;
  return _confirm(
    context,
    title: 'Profile found',
    paragraphs: [
      'This $account already has a saved profile.',
      'Switching loads that profile. Your guest progress on this device is '
          'left behind: the two are not merged.',
    ],
    confirmLabel: 'Switch to it',
    confirmKey: const Key('ludo-conflict-switch'),
    cancelLabel: 'Keep playing as guest',
    cancelKey: const Key('ludo-conflict-keep'),
  );
}

/// The provider picked from "Already have a profile? Sign in", or `null`.
Future<LudoSignInProvider?> showLudoExistingProfileSheet(
  BuildContext context,
  List<LudoSignInProvider> providers,
) {
  return showDialog<LudoSignInProvider>(
    context: context,
    builder: (dialogContext) => LudoFramedDialog(
      child: LudoDialogFrame(
        title: 'Sign in',
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Signing in to a saved profile replaces the guest on this '
                'device. Guest progress is not carried over.',
                style: LudoTextStyles.body,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: LudoThemeTokens.spaceMd),
              LudoSignInButtons(
                providers: providers,
                onSelected: (provider) =>
                    Navigator.of(dialogContext).pop(provider),
              ),
              const SizedBox(height: LudoThemeTokens.spaceSm),
              _DialogAction(
                key: const Key('ludo-existing-profile-cancel'),
                label: 'Cancel',
                onPressed: () => Navigator.of(dialogContext).pop(),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

Future<bool> showLudoSignOutDialog(BuildContext context, String provider) {
  return _confirm(
    context,
    title: 'Sign out?',
    paragraphs: [
      'This device starts over as a new guest, with no coins, XP or items.',
      'Your saved profile is kept: sign in with $provider to get it back.',
    ],
    confirmLabel: 'Sign out',
    confirmKey: const Key('ludo-sign-out-confirm'),
    cancelLabel: 'Cancel',
    cancelKey: const Key('ludo-sign-out-cancel'),
  );
}

/// The two-step confirmation: `true` only after both.
Future<bool> showLudoDeleteAccountDialogs(
  BuildContext context,
  LudoAccountKind account,
) async {
  final provider = account.provider?.label;
  final understood = await _confirm(
    context,
    title: 'Delete account?',
    paragraphs: [
      'This deletes your Ludo profile: coins and diamonds (including bought '
          'ones), XP and level, dice, tokens and boards, and your daily '
          'reward streak. Past matches stay for the other players, without '
          'you.',
      if (provider == null)
        'Your guest login is deleted too.'
      else
        'Your $provider sign-in is shared with other W3 Dev games, so it is '
            'kept. To have it removed too, email $ludoSupportEmail.',
      'A Vortex Pass subscription is not cancelled. Cancel it in your App '
          'Store or Google Play subscriptions.',
    ],
    confirmLabel: 'Continue',
    confirmKey: const Key('ludo-delete-continue'),
    cancelLabel: 'Keep my account',
    cancelKey: const Key('ludo-delete-cancel'),
  );
  if (!understood || !context.mounted) return false;
  return _confirm(
    context,
    title: 'Are you sure?',
    paragraphs: const ['This cannot be undone.'],
    confirmLabel: 'Delete account',
    confirmKey: const Key('ludo-delete-confirm'),
    cancelLabel: 'Keep my account',
    cancelKey: const Key('ludo-delete-cancel'),
    destructive: true,
  );
}

/// Dismissing by tapping outside counts as the cancel choice.
Future<bool> _confirm(
  BuildContext context, {
  required String title,
  required List<String> paragraphs,
  required String confirmLabel,
  required Key confirmKey,
  required String cancelLabel,
  required Key cancelKey,
  bool destructive = false,
}) async {
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (dialogContext) => LudoFramedDialog(
      child: LudoDialogFrame(
        title: title,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final paragraph in paragraphs) ...[
                Text(
                  paragraph,
                  style: LudoTextStyles.body,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: LudoThemeTokens.spaceMd),
              ],
              _DialogAction(
                key: confirmKey,
                label: confirmLabel,
                primary: true,
                destructive: destructive,
                onPressed: () => Navigator.of(dialogContext).pop(true),
              ),
              const SizedBox(height: LudoThemeTokens.spaceSm),
              _DialogAction(
                key: cancelKey,
                label: cancelLabel,
                onPressed: () => Navigator.of(dialogContext).pop(false),
              ),
            ],
          ),
        ),
      ),
    ),
  );
  return confirmed ?? false;
}

class _DialogAction extends StatelessWidget {
  const _DialogAction({
    super.key,
    required this.label,
    required this.onPressed,
    this.primary = false,
    this.destructive = false,
  });

  final String label;
  final VoidCallback onPressed;
  final bool primary;
  final bool destructive;

  @override
  Widget build(BuildContext context) {
    final child = Text(label, textAlign: TextAlign.center);
    const size = Size.fromHeight(48);
    return Semantics(
      button: true,
      label: label,
      excludeSemantics: true,
      onTap: onPressed,
      child: primary
          ? FilledButton(
              style: FilledButton.styleFrom(
                minimumSize: size,
                backgroundColor: destructive
                    ? const Color(0xFFC62828)
                    : LudoThemeTokens.gold,
                foregroundColor: destructive
                    ? Colors.white
                    : LudoThemeTokens.textOutline,
              ),
              onPressed: onPressed,
              child: child,
            )
          : TextButton(
              style: TextButton.styleFrom(
                minimumSize: size,
                foregroundColor: LudoThemeTokens.textOnDark,
              ),
              onPressed: onPressed,
              child: child,
            ),
    );
  }
}
