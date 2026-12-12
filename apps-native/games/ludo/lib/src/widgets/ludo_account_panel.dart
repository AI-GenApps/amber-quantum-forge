/// Settings → Account: a guest is offered Apple and Google to save their
/// progress; a saved profile can sign out; either can delete the account.
library;

import 'package:flutter/material.dart';

import '../net/ludo_auth_controller.dart';
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import 'ludo_account_actions.dart';
import 'ludo_panel.dart';
import 'ludo_sign_in_buttons.dart';

class LudoAccountPanel extends StatefulWidget {
  const LudoAccountPanel({super.key, required this.controller});

  final LudoAuthController controller;

  @override
  State<LudoAccountPanel> createState() => _LudoAccountPanelState();
}

class _LudoAccountPanelState extends State<LudoAccountPanel> {
  /// An action is under way, dialogs included: no second one may start.
  bool _busy = false;

  /// A request is running: show progress.
  bool _working = false;
  LudoAccountNotice _notice = LudoAccountNotice.none;

  LudoAuthController get _controller => widget.controller;

  void _setWorking(bool working) {
    if (mounted) setState(() => _working = working);
  }

  Future<void> _run(Future<LudoAccountNotice> Function() action) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _notice = LudoAccountNotice.none;
    });
    var notice = LudoAccountNotice.none;
    try {
      notice = await action();
    } finally {
      if (mounted) {
        setState(() {
          _busy = false;
          _notice = notice;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = _controller.accountKind.provider;
    return LudoPanel(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Account', style: LudoTextStyles.bodyStrong),
          const SizedBox(height: LudoThemeTokens.spaceSm),
          Text(
            provider == null
                ? 'Save your progress'
                : 'Saved with ${provider.label}',
            key: const Key('settings-account-status'),
            style: LudoTextStyles.body,
          ),
          Text(
            provider == null
                ? 'Keep your coins, XP and items if you change phones.'
                : 'Your progress is safe and follows you to a new phone.',
            style: LudoTextStyles.caption,
          ),
          const SizedBox(height: LudoThemeTokens.spaceMd),
          if (provider == null) ...[
            LudoSignInButtons(
              providers: _controller.signInProviders,
              enabled: !_busy,
              onSelected: (selected) => _run(
                () => runLudoSignIn(
                  context,
                  _controller,
                  selected,
                  onWorking: _setWorking,
                ),
              ),
            ),
            _link(
              keyValue: 'settings-existing-profile',
              label: 'Already have a profile? Sign in',
              onPressed: () => _run(
                () => runLudoExistingSignIn(
                  context,
                  _controller,
                  onWorking: _setWorking,
                ),
              ),
            ),
          ] else
            _link(
              keyValue: 'settings-sign-out',
              label: 'Sign out',
              onPressed: () => _run(
                () => runLudoSignOut(
                  context,
                  _controller,
                  onWorking: _setWorking,
                ),
              ),
            ),
          _link(
            keyValue: 'settings-delete-account',
            label: 'Delete account',
            color: Colors.redAccent,
            onPressed: () => _run(
              () => runLudoDeleteAccount(
                context,
                _controller,
                onWorking: _setWorking,
              ),
            ),
          ),
          if (_working)
            const Center(
              child: SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(strokeWidth: 2),
              ),
            ),
          if (_notice.message.isNotEmpty)
            Semantics(
              liveRegion: true,
              child: Text(
                _notice.message,
                key: Key(
                  _notice.isError
                      ? 'settings-account-error'
                      : 'settings-account-notice',
                ),
                textAlign: TextAlign.center,
                style: LudoTextStyles.caption.copyWith(
                  color: _notice.isError ? Colors.redAccent : null,
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _link({
    required String keyValue,
    required String label,
    required VoidCallback onPressed,
    Color color = LudoThemeTokens.gold,
  }) {
    final action = _busy ? null : onPressed;
    return Semantics(
      button: true,
      enabled: action != null,
      label: label,
      excludeSemantics: true,
      onTap: action,
      child: TextButton(
        key: Key(keyValue),
        style: TextButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
          foregroundColor: color,
        ),
        onPressed: action,
        child: Text(label, textAlign: TextAlign.center),
      ),
    );
  }
}
