import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../net/friends_table.dart';
import '../widgets/ludo_avatar.dart';
import 'friends_table_widgets.dart';
import 'friends_table_scanner.dart';

List<Widget> tableChoices(
  BuildContext context,
  TextEditingController code,
  List<FriendsTable> saved,
  Future<void> Function(String, {String? id, String? key}) run,
  VoidCallback join,
  bool fromLink,
) => [
  if (!fromLink) ...[
    if (saved.isNotEmpty) ...[
      tableTitle('Saved tables'),
      for (final table in saved)
        savedTable(table, saved, () => run('read', id: table.id)),
    ],
    tableCard([
      Row(
        children: [
          for (final color in ['red', 'green', 'yellow', 'blue'])
            LudoAvatarView(avatarId: '$color-face', size: 40),
        ],
      ),
      tableTitle('Friends Table', size: 29),
      const Text('Keep score with your friends. No turn timer, XP or coins.'),
      const Text(fairDice, style: TextStyle(color: tableGreen)),
      tableButton(
        'Create table',
        () => run('create'),
        primary: true,
        icon: Icons.add_rounded,
      ),
    ]),
    tableCard([
      tableTitle('Earn XP'),
      const Text('A friend game that counts, with a turn timer.'),
      tableButton('Create or join room', () => Navigator.pop(context, 'room:')),
    ]),
  ],
  tableCard([
    tableTitle('Join by code'),
    TextField(
      controller: code,
      style: tableText.copyWith(letterSpacing: 3),
      textCapitalization: TextCapitalization.characters,
      autocorrect: false,
      inputFormatters: [
        FilteringTextInputFormatter.allow(RegExp('[A-Za-z0-9]')),
        LengthLimitingTextInputFormatter(8),
      ],
      decoration: const InputDecoration(
        hintText: 'Enter code',
        hintStyle: TextStyle(color: Colors.white60),
        border: OutlineInputBorder(),
      ),
      onSubmitted: (_) => join(),
    ),
    tableButton('Join', join, primary: fromLink),
    tableButton('Scan QR', () async {
      FocusScope.of(context).unfocus();
      final scanned = await Navigator.push<String>(
        context,
        MaterialPageRoute(builder: (_) => const TableScanner()),
      );
      if (!context.mounted || scanned == null) return;
      code.text = scanned;
      join();
    }, icon: Icons.qr_code_scanner_rounded),
  ]),
];

String _companions(FriendsTable table) {
  final names = table.members.where((m) => !m.me).map((m) => m.name);
  return names.isEmpty ? 'Just you' : names.join(', ');
}

Widget savedTable(
  FriendsTable table,
  List<FriendsTable> saved,
  VoidCallback open,
) {
  if (table.pending) {
    return tableButton('Request sent · …${table.suffix ?? ""}', open);
  }
  final names = _companions(table);
  final duplicate = saved.any(
    (other) => other.id != table.id && _companions(other) == names,
  );
  final title = duplicate
      ? '$names · #${table.id.split('-').first.toUpperCase()}'
      : names;
  final count = table.games == 1 ? '1 game' : '${table.games} games';
  final notes = [
    if (table.matchId != null) 'Game in progress',
    if (table.requests.isNotEmpty) '${table.requests.first.name} wants to join',
  ];
  return Semantics(
    label: [title, count, ...notes].join(', '),
    button: true,
    onTap: open,
    excludeSemantics: true,
    child: TextButton(
      onPressed: open,
      style: TextButton.styleFrom(
        backgroundColor: const Color(0xff10285c),
        foregroundColor: tableCream,
        padding: const EdgeInsets.all(14),
        side: const BorderSide(color: tableGold, width: 1.6),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
      child: Row(
        children: [
          const Icon(Icons.groups_rounded, color: tableGold, size: 28),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 3,
              children: [
                Text(title, style: tableText.copyWith(fontSize: 18)),
                Text(
                  count,
                  style: tableText.copyWith(
                    fontSize: 14,
                    color: const Color(0xffc7d4ef),
                  ),
                ),
                for (final note in notes)
                  Text(
                    note,
                    style: tableText.copyWith(fontSize: 14, color: tableGreen),
                  ),
              ],
            ),
          ),
          const Icon(Icons.chevron_right_rounded, color: tableGold),
        ],
      ),
    ),
  );
}
