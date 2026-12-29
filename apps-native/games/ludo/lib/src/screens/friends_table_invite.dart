import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:share_plus/share_plus.dart';

import '../net/friends_table.dart';
import 'friends_table_widgets.dart';

const _prefix = 'w3dev-ludo://room/';

String? validTableCode(String? code) =>
    code != null && RegExp(r'^[A-HJ-NP-Z2-9]{8}$').hasMatch(code) ? code : null;

String? scanTableLink(String? link) => link != null && link.startsWith(_prefix)
    ? validTableCode(link.substring(_prefix.length))
    : null;

Widget inviteCard(
  BuildContext context,
  String invite,
  Future<void> Function(String)? share,
  VoidCallback onError,
) {
  final link = '$_prefix$invite';
  final qr = Center(
    child: QrImageView(
      key: ValueKey(link),
      data: link,
      size: 210,
      padding: const EdgeInsets.all(28),
      backgroundColor: Colors.white,
      semanticsLabel: 'Friends Table invite',
    ),
  );
  final actions = Column(
    spacing: 10,
    children: [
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
          Builder(
            builder: (button) => tableButton('Share link', () async {
              try {
                if (share != null) {
                  await share(link);
                } else {
                  final box = button.findRenderObject()! as RenderBox;
                  final origin = box.localToGlobal(Offset.zero) & box.size;
                  if (origin.isEmpty) throw StateError('Missing share anchor');
                  await Share.share(link, sharePositionOrigin: origin);
                }
              } on Object {
                if (context.mounted) {
                  onError();
                }
              }
            }, icon: Icons.share_rounded),
          ),
        ],
      ),
    ],
  );

  return tableCard([
    const Text('Scan to join', textAlign: TextAlign.center),
    LayoutBuilder(
      builder: (context, space) {
        if (space.maxWidth >= 430) {
          return Row(
            children: [
              qr,
              const SizedBox(width: 14),
              Expanded(child: actions),
            ],
          );
        }
        return Column(spacing: 10, children: [qr, actions]);
      },
    ),
  ]);
}

Widget pendingRequest(VoidCallback cancel) => tableCard([
  tableTitle('Request sent'),
  const Text(
    'If the host doesn’t reply, your request expires 24 hours after the code was made.',
  ),
  tableButton('Cancel request', cancel),
]);

class TableInvite {
  Timer? _expiry;
  String? _code;
  int generation = 0;
  bool _checking = false;

  void invalidate() {
    generation++;
    _checking = true;
    _code = null;
    dispose();
  }

  void dispose() => _expiry?.cancel();

  void update(FriendsTable table, Duration elapsed, VoidCallback expired) {
    dispose();
    _checking = false;
    final remaining = (table.inviteMs ?? 0) - elapsed.inMilliseconds;
    _code = remaining > 0 ? validTableCode(table.code) : null;
    if (_code != null) {
      _expiry = Timer(Duration(milliseconds: remaining), () {
        _code = null;
        expired();
      });
    }
  }

  List<Widget> controls(
    BuildContext context, {
    required bool owner,
    required bool failed,
    required VoidCallback retry,
    required VoidCallback refresh,
    required VoidCallback onError,
    required Future<void> Function(String)? share,
  }) => [
    if (_checking)
      tableCard([
        Text(
          failed ? 'Couldn’t check invite.' : 'Checking invite',
          textAlign: TextAlign.center,
        ),
        if (failed) tableButton('Retry', retry),
      ])
    else if (_code case final code?)
      inviteCard(context, code, share, onError)
    else if (owner)
      tableButton('New invite', refresh),
  ];
}
