import 'package:flutter/material.dart';

import '../net/friends_table.dart';
import '../widgets/ludo_avatar.dart';

const tableGold = Color(0xffffc93c);
const tableRed = Color(0xffff8989);
const tableCream = Color(0xfffff8e7);
const tableGreen = Color(0xff9fe5bb);
const noXp = 'Just for fun, no XP';
const fairDice = 'Fair dice, rolled by the server';
const tableText = TextStyle(
  fontFamily: 'Nunito',
  fontSize: 16,
  fontWeight: FontWeight.w800,
  color: tableCream,
);

Widget tableTitle(String label, {double size = 24}) => Text(
  label,
  style: TextStyle(
    fontFamily: 'LilitaOne',
    fontSize: size,
    fontWeight: FontWeight.w400,
    color: tableGold,
  ),
);
Widget tableCard(List<Widget> children) => Container(
  padding: const EdgeInsets.all(16),
  decoration: BoxDecoration(
    gradient: const LinearGradient(
      begin: Alignment.topCenter,
      end: Alignment.bottomCenter,
      colors: [Color(0xff14306e), Color(0xff0d2050)],
    ),
    borderRadius: BorderRadius.circular(20),
    border: Border.all(color: tableGold, width: 2),
    boxShadow: const [
      BoxShadow(color: Color(0xff06102b), offset: Offset(0, 4)),
    ],
  ),
  child: Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: 10,
    children: children,
  ),
);
Widget tableButton(
  String label,
  VoidCallback? tap, {
  bool primary = false,
  bool destructive = false,
  IconData? icon,
}) {
  return Semantics(
    label: label,
    button: true,
    enabled: tap != null,
    onTap: tap,
    excludeSemantics: true,
    child: TextButton(
      style: TextButton.styleFrom(
        minimumSize: const Size(48, 50),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        foregroundColor: primary
            ? const Color(0xff1a1030)
            : destructive
            ? tableRed
            : tableCream,
        backgroundColor: primary ? tableGold : const Color(0xff0c1d48),
        disabledForegroundColor: Colors.white60,
        disabledBackgroundColor: Colors.white12,
        side: BorderSide(
          color: tap == null
              ? Colors.white24
              : destructive
              ? tableRed
              : tableGold,
          width: 1.6,
        ),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: tableText,
      ),
      onPressed: tap,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          if (icon != null) ...[Icon(icon, size: 20), const SizedBox(width: 8)],
          Flexible(child: Text(label, textAlign: TextAlign.center)),
        ],
      ),
    ),
  );
}

Widget tableSeats(
  FriendsTable table, {
  bool score = false,
  ValueChanged<FriendSeat>? onRemove,
}) {
  return tableCard([
    tableTitle(
      score
          ? 'Table score · ${table.games} games'
          : 'Classic · ${table.members.length} of 4 seats',
      size: 21,
    ),
    for (final (i, seat) in table.members.indexed)
      Row(
        children: [
          LudoAvatarView(
            avatarId: table.members.length == 2 && i == 1
                ? 'yellow-face'
                : ['red-face', 'green-face', 'yellow-face', 'blue-face'][i],
            size: 40,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${seat.me ? "You" : seat.name}${i == 0 ? " · Host" : ""}',
                ),
                if (!score)
                  Text(
                    table.matchId != null
                        ? seat.ready
                              ? 'Playing'
                              : 'Sitting out'
                        : seat.ready
                        ? 'Ready'
                        : 'Not ready',
                    style: tableText.copyWith(
                      fontSize: 14,
                      color: seat.ready ? tableGreen : tableGold,
                    ),
                  ),
              ],
            ),
          ),
          tableTitle('${seat.wins}', size: 22),
          const SizedBox(width: 6),
          const Icon(Icons.emoji_events_rounded, color: tableGold, size: 19),
          if (onRemove != null && !seat.me && seat.key != null)
            Semantics(
              label: 'Remove ${seat.name}',
              button: true,
              excludeSemantics: true,
              onTap: () => onRemove(seat),
              child: IconButton(
                tooltip: 'Remove ${seat.name}',
                onPressed: () => onRemove(seat),
                icon: const Icon(Icons.person_remove_outlined, color: tableRed),
              ),
            ),
        ],
      ),
  ]);
}

class FriendsScore extends StatefulWidget {
  const FriendsScore({super.key, required this.call, required this.id});
  final TableCall call;
  final String id;
  @override
  State<FriendsScore> createState() => _FriendsScoreState();
}

class _FriendsScoreState extends State<FriendsScore> {
  late final score = widget.call({'action': 'read', 'id': widget.id});
  @override
  Widget build(BuildContext context) => DefaultTextStyle(
    style: tableText,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 8,
      children: [
        const Text(noXp, textAlign: TextAlign.center),
        FutureBuilder(
          future: score,
          builder: (context, snapshot) {
            if (snapshot.hasError) {
              return const Text(
                'Table score unavailable',
                textAlign: TextAlign.center,
              );
            }
            final table = snapshot.data?.firstOrNull;
            return table == null
                ? const LinearProgressIndicator()
                : tableSeats(table, score: true);
          },
        ),
      ],
    ),
  );
}

Future<bool?> confirmTableRemoval(
  BuildContext context,
  FriendsTable t, [
  FriendSeat? member,
]) {
  final label = member != null
      ? 'Remove'
      : t.owner
      ? 'Delete table'
      : 'Leave table';
  return showDialog<bool>(
    context: context,
    builder: (ctx) => Dialog(
      backgroundColor: Colors.transparent,
      insetPadding: const EdgeInsets.all(20),
      child: SingleChildScrollView(
        child: DefaultTextStyle(
          style: tableText,
          child: tableCard([
            tableTitle(member != null ? 'Remove ${member.name}?' : '$label?'),
            Text(
              member != null
                  ? 'Their wins will be removed. They can ask to join again.'
                  : t.owner
                  ? '${t.matchId == null ? "" : "The game ends without a score. "}This removes the table and all scores.'
                  : 'Your wins will be removed. You’ll need approval to come back.',
            ),
            tableButton(
              member != null
                  ? 'Keep player'
                  : t.owner
                  ? 'Keep table'
                  : 'Stay',
              () => Navigator.pop(ctx, false),
              primary: true,
            ),
            tableButton(
              label,
              () => Navigator.pop(ctx, true),
              destructive: true,
            ),
          ]),
        ),
      ),
    ),
  );
}

Widget approvalCard(
  FriendsTable table,
  Future<void> Function(String, {String? key, String? id}) run,
) {
  final request = table.requests.first;
  final full = table.members.length >= 4;
  return tableCard([
    tableTitle('${request.name} wants to join'),
    if (table.requests.length > 1)
      Text('${table.requests.length - 1} more waiting'),
    if (full) const Text('All four seats are taken.'),
    Wrap(
      spacing: 10,
      runSpacing: 8,
      children: [
        tableButton(
          'Let in',
          full ? null : () => run('approve', key: request.key),
          primary: true,
        ),
        tableButton('Not now', () => run('deny', key: request.key)),
      ],
    ),
  ]);
}

Widget tableHeader(BuildContext context, FriendsTable? t) => Row(
  children: [
    IconButton.filled(
      tooltip: "Back",
      style: IconButton.styleFrom(
        backgroundColor: tableGold,
        foregroundColor: Colors.black,
      ),
      onPressed: () => Navigator.pop(context),
      icon: const Icon(Icons.arrow_back_rounded),
    ),
    const SizedBox(width: 12),
    Expanded(
      child: tableTitle(
        t == null
            ? 'Play with Friends'
            : t.pending
            ? 'Friends Table'
            : t.title,
        size: 27,
      ),
    ),
  ],
);
