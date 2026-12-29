import 'dart:async';

import 'package:flutter/material.dart';

import 'friends_table_invite.dart';

import '../net/friends_table.dart';
import '../net/ludo_wire_json.dart';
import '../theme/ludo_background_painter.dart';
import 'friends_table_widgets.dart';
import 'friends_table_choices.dart';

class FriendsTableScreen extends StatefulWidget {
  const FriendsTableScreen({
    super.key,
    required this.call,
    this.name,
    this.code,
    this.id,
    this.share,
  });
  final TableCall call;
  final Future<void> Function(String)? share;
  final String? name, code, id;
  @override
  State<FriendsTableScreen> createState() => _FriendsTableScreenState();
}

class _FriendsTableScreenState extends State<FriendsTableScreen>
    with WidgetsBindingObserver {
  FriendsTable? table;
  List<FriendsTable> saved = [];
  String? error;
  bool busy = false;
  Timer? timer;
  final invite = TableInvite();
  bool current = true, foreground = true, queued = false, confirming = false;
  bool get visible => current && foreground && !confirming;
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final before = visible;
    current = ModalRoute.isCurrentOf(context) ?? true;
    syncVisibility(before);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final before = visible;
    if (foreground && state != AppLifecycleState.resumed) {
      setState(invite.invalidate);
    }
    foreground = state == AppLifecycleState.resumed;
    syncVisibility(before);
  }

  void syncVisibility(bool before) {
    if (!visible) {
      timer?.cancel();
      queued = false;
    } else if (!before && table != null) {
      if (busy) {
        queued = true;
      } else {
        scheduleMicrotask(refresh);
      }
    }
  }

  void refresh() {
    if (mounted && visible && table != null && !busy) run('read');
  }

  late final code = TextEditingController(text: widget.code);
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final state = WidgetsBinding.instance.lifecycleState;
    foreground = state == null || state == AppLifecycleState.resumed;
    if (widget.id != null) {
      run('read', id: widget.id);
    } else if (widget.code == null) {
      run('list');
    }
  }

  @override
  void dispose() {
    invite.dispose();
    timer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    code.dispose();
    super.dispose();
  }

  Future<void> run(String action, {String? key, String? id}) async {
    if (busy || !mounted) return;
    timer?.cancel();
    final generation = invite.generation;
    final previous = table;
    final poll = action == 'read' && previous != null;
    busy = true;
    if (!poll) setState(() => error = null);
    try {
      final elapsed = Stopwatch()..start();
      final result = await widget.call({
        ...?previous?.command(action),
        'action': action,
        'id': ?id,
        'key': ?key,
        if (action == 'request') 'code': code.text.trim().toUpperCase(),
        if (action == 'create' || action == 'request') 'name': widget.name,
      });
      if (!mounted) return;
      final canPop = ModalRoute.of(context)?.isCurrent != false;
      if (action == 'delete' ||
          action == 'leave' ||
          (action == 'cancel' && result.isEmpty)) {
        if (canPop) Navigator.pop(context);
        return;
      }
      if (action == 'list') {
        saved = result;
        return;
      }
      table = result.first;
      if (foreground && generation == invite.generation) {
        invite.update(table!, elapsed.elapsed, () => setState(() {}));
      } else {
        queued = true;
      }
      error = null;
      if (canPop &&
          foreground &&
          table!.matchId != null &&
          table!.members.any((seat) => seat.me && seat.ready) &&
          previous?.matchId == null &&
          previous != null &&
          !previous.pending) {
        Navigator.pop(context, 'match:${table!.matchId}');
      }
    } on Object catch (e) {
      if (!mounted) return;
      if (e is LudoApiException && e.statusCode == 404) {
        table = null;
        error = 'This table or request is no longer available.';
      } else {
        error = e is LudoApiException
            ? e.message
            : 'Could not reach the table. Try again.';
      }
    } finally {
      busy = false;
      if (mounted) {
        setState(() {});
        if (visible && table != null) {
          if (queued) {
            queued = false;
            scheduleMicrotask(refresh);
          } else {
            timer = Timer(const Duration(seconds: 3), refresh);
          }
        }
      }
    }
  }

  Future<void> remove(FriendsTable t, [FriendSeat? member]) async {
    if (busy) return;
    timer?.cancel();
    confirming = true;
    final yes = await confirmTableRemoval(context, t, member);
    confirming = false;
    if (!mounted) return;
    current = ModalRoute.of(context)?.isCurrent ?? true;
    if (yes != true) {
      await run('read');
      return;
    }
    if (member != null) {
      await run('remove', key: member.key);
      return;
    }
    await run(t.owner ? 'delete' : 'leave');
  }

  void join() {
    final value = code.text.trim().toUpperCase();
    if (RegExp(r'^[A-Z0-9]{6}$').hasMatch(value)) {
      Navigator.pop(context, 'room:$value');
      return;
    }
    if (!RegExp(r'^[A-Z0-9]{8}$').hasMatch(value)) {
      setState(() => error = 'Enter a 6 or 8 character code.');
      return;
    }
    run('request');
  }

  List<Widget> gather(FriendsTable t) {
    if (t.pending) return [pendingRequest(() => run('cancel', key: t.key))];
    final me = t.members.firstWhere((m) => m.me);
    final count = t.members.where((m) => m.ready).length;
    return [
      const Center(child: Text(noXp)),
      if (t.matchId == null) ...[
        if (t.requests.isNotEmpty) approvalCard(t, run),
        ...invite.controls(
          context,
          owner: t.owner,
          failed: error != null && !busy,
          retry: refresh,
          refresh: () => run('refresh'),
          share: widget.share,
          onError: () =>
              setState(() => error = 'Can’t share. Copy the code instead.'),
        ),
      ],
      tableSeats(
        t,
        onRemove: t.owner && t.matchId == null
            ? (seat) => remove(t, seat)
            : null,
      ),
      const Text(
        fairDice,
        textAlign: TextAlign.center,
        style: TextStyle(color: tableGreen),
      ),
      if (t.matchId != null && !me.ready)
        const Text('You’re sitting out this game.', textAlign: TextAlign.center)
      else if (t.matchId != null)
        tableButton(
          'Return to game',
          () => Navigator.pop(context, 'match:${t.matchId}'),
          primary: true,
        )
      else if (!me.ready)
        tableButton(
          'I’m ready',
          () => run('ready'),
          primary: t.requests.isEmpty,
        )
      else
        tableButton(
          count >= 2 ? 'Start with $count players' : 'Waiting for friends',
          count >= 2 ? () => run('start') : null,
          primary: t.requests.isEmpty,
        ),
      if (t.owner || t.matchId == null)
        tableButton(t.owner ? 'Delete table' : 'Leave table', () => remove(t)),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final t = table;
    return Scaffold(
      body: LudoBackground(
        child: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 510),
              child: DefaultTextStyle(
                style: tableText,
                child: ListView(
                  key: ValueKey(t?.id),
                  padding: const EdgeInsets.all(16),
                  children: [
                    tableHeader(context, t),
                    if (busy) const LinearProgressIndicator(),
                    if (error != null)
                      Text(error!, style: tableText.copyWith(color: tableGold)),
                    for (final child
                        in t == null
                            ? tableChoices(
                                context,
                                code,
                                saved,
                                run,
                                join,
                                widget.code != null,
                              )
                            : gather(t))
                      Padding(
                        padding: const EdgeInsets.only(top: 14),
                        child: AbsorbPointer(absorbing: busy, child: child),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
