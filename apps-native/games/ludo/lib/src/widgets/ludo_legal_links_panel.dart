/// The "Help and legal" rows in Settings: the privacy policy, terms and
/// support pages the app stores expect to be reachable inside the app.
library;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../theme/ludo_theme_tokens.dart';
import 'ludo_account_dialogs.dart' show ludoSupportEmail;
import 'ludo_panel.dart';

/// Where the hosted Ludo Vortex pages live (`apps/web/app/ludo`).
const _ludoPagesBase = 'https://mobile-games-backend.vercel.app/ludo';

final ludoPrivacyPolicyUrl = Uri.parse('$_ludoPagesBase/privacy');
final ludoSupportUrl = Uri.parse('$_ludoPagesBase/support');

/// Apple's standard licence agreement, which covers the iOS app because it
/// ships no custom one. Apple requires a working link to it in any app that
/// sells a subscription. There is no equivalent page for Android, so the row
/// is iOS-only.
final ludoAppleTermsUrl = Uri.parse(
  'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/',
);

/// Opens [url] outside the app; resolves `false` when nothing can open it.
typedef LudoOpenUrl = Future<bool> Function(Uri url);

Future<bool> _openExternally(Uri url) =>
    launchUrl(url, mode: LaunchMode.externalApplication);

/// The Settings panel with one row per legal/support page.
class LudoLegalLinksPanel extends StatelessWidget {
  const LudoLegalLinksPanel({super.key, this.openUrl = _openExternally});

  /// Test seam; production opens the device browser.
  final LudoOpenUrl openUrl;

  Future<void> _open(BuildContext context, Uri url) async {
    final messenger = ScaffoldMessenger.of(context);
    bool opened;
    try {
      opened = await openUrl(url);
    } on Object {
      opened = false;
    }
    if (opened || !messenger.mounted) return;
    messenger.showSnackBar(
      const SnackBar(
        content: Text('Could not open the page. Email $ludoSupportEmail.'),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final rows = [
      ('settings-support-link', 'Support', Icons.help_outline, ludoSupportUrl),
      (
        'settings-privacy-link',
        'Privacy policy',
        Icons.privacy_tip_outlined,
        ludoPrivacyPolicyUrl,
      ),
      if (defaultTargetPlatform == TargetPlatform.iOS)
        (
          'settings-terms-link',
          'Terms of use',
          Icons.description_outlined,
          ludoAppleTermsUrl,
        ),
    ];
    return LudoPanel(
      padding: EdgeInsets.zero,
      child: Column(
        children: [
          for (final (key, label, icon, url) in rows)
            Semantics(
              link: true,
              label: label,
              excludeSemantics: true,
              onTap: () => _open(context, url),
              child: ListTile(
                key: Key(key),
                minTileHeight: 48,
                leading: Icon(icon, color: LudoThemeTokens.gold),
                title: Text(label),
                trailing: const Icon(
                  Icons.open_in_new,
                  size: 18,
                  color: LudoThemeTokens.gold,
                ),
                onTap: () => _open(context, url),
              ),
            ),
        ],
      ),
    );
  }
}
