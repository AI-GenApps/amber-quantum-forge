import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import 'friends_table_widgets.dart';

Widget inviteCard(
  BuildContext context,
  String invite,
  Future<void> Function(String)? share,
  VoidCallback onError,
) => tableCard([
  const Text('Invite friends', textAlign: TextAlign.center),
  Center(child: FittedBox(child: tableTitle(invite, size: 36))),
  Wrap(
    alignment: WrapAlignment.center,
    spacing: 8,
    runSpacing: 8,
    children: [
      tableButton('Copy', () async {
        await Clipboard.setData(ClipboardData(text: invite));
        if (context.mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(const SnackBar(content: Text('Code copied')));
        }
      }, icon: Icons.copy_rounded),
      tableButton('Share link', () async {
        final link = 'w3dev-ludo://room/$invite';
        try {
          if (share != null) {
            await share(link);
          } else {
            await Share.share(link);
          }
        } on Object {
          if (context.mounted) {
            onError();
          }
        }
      }, icon: Icons.share_rounded),
    ],
  ),
]);
