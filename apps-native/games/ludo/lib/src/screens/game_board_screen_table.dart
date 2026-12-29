part of 'game_board_screen.dart';

extension _TableBoard on _GameBoardScreenState {
  Widget _tableBar() {
    final compact = MediaQuery.textScalerOf(context).scale(16) > 23;
    final controls = _tableState?.controls;
    final me = widget.onlineMatch!.localSeat;
    final current = _state.currentPlayerIndex;
    final busy =
        _tableBusy || _commandInFlight || _quitting || _matchUnavailable;
    String name(int seat) =>
        _tableState?.players[seat].displayName ??
        widget.seatIdentities[seat].name;
    Widget button(
      String label,
      VoidCallback onTap, {
      bool danger = false,
      bool outline = false,
      int? seatKey,
    }) {
      final child = Text(label, textAlign: TextAlign.center);
      final font = TextStyle(
        height: 1.08,
        fontFamily: LudoThemeTokens.fontDisplay,
        fontSize: compact ? 13 : 16,
      );
      final padding = EdgeInsets.symmetric(
        horizontal: compact ? 8 : 14,
        vertical: 6,
      );
      final shape = RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
      );
      final color = danger ? const Color(0xffff9494) : LudoThemeTokens.gold;
      final enabled = busy ? null : onTap;
      final style = FilledButton.styleFrom(
        shape: shape,
        padding: padding,
        textStyle: font,
        minimumSize: const Size(0, 48),
        backgroundColor: danger || outline
            ? Colors.transparent
            : LudoThemeTokens.gold,
        side: danger || outline ? BorderSide(color: color, width: 1.6) : null,
        foregroundColor: danger || outline
            ? color
            : LudoThemeTokens.textOutline,
      );
      return Semantics(
        key: ValueKey((danger, outline, label, seatKey)),
        button: true,
        label: label,
        enabled: !busy,
        excludeSemantics: true,
        onTap: enabled,
        child: danger || outline
            ? OutlinedButton(onPressed: enabled, style: style, child: child)
            : FilledButton(onPressed: enabled, style: style, child: child),
      );
    }

    Widget title(String text) => Text(
      text,
      textAlign: TextAlign.center,
      style: TextStyle(
        height: 1.1,
        fontFamily: LudoThemeTokens.fontDisplay,
        fontSize: compact ? 14 : 18,
        color: LudoThemeTokens.textOnDark,
      ),
    );
    return ConstrainedBox(
      constraints: BoxConstraints(
        maxHeight:
            MediaQuery.sizeOf(context).height *
            (MediaQuery.orientationOf(context) == Orientation.landscape
                ? 0.9
                : compact
                ? 0.46
                : 0.39),
      ),
      child: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 0),
        child: StreamBuilder<int>(
          stream: Stream.periodic(const Duration(seconds: 1), (i) => i),
          builder: (context, _) {
            final now = _serverNow;
            String time(int end) {
              if (now == null) return '';
              final seconds = math.max(0, ((end - now) / 1000).ceil());
              return '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';
            }

            final items = <Widget>[];
            if (controls != null) {
              final bots = controls.bots;
              final away = controls.away;
              final until = controls.until;
              final answer = controls.answerBy;
              final placed = _tableState!.winnerOrder;
              final mine =
                  placed.contains(me) || away.contains(me) || bots.contains(me);
              if (mine && _canReclaimSeat) {
                items.add(
                  title(
                    bots.contains(me)
                        ? 'A bot is playing for you'
                        : 'Your seat is safe',
                  ),
                );
                items.add(
                  button(
                    bots.contains(me) ? 'Take my seat back' : 'I’m back',
                    _reclaimSeat,
                  ),
                );
              }
              if (!mine && until != null) {
                final expired = now != null && now >= until;
                final names = away.map(name).join(', ');
                items.add(
                  SizedBox(
                    width: double.infinity,
                    child: title(
                      expired
                          ? 'Away: $names'
                          : 'Waiting for $names  ${time(until)}',
                    ),
                  ),
                );
                if (expired) {
                  items.add(
                    button('Wait 5 more minutes', () => _tableAction('wait')),
                  );
                }
                for (final seat in away) {
                  items.add(
                    button(
                      away.length == 1
                          ? 'Bring in a bot'
                          : 'Bot for ${name(seat)}',
                      () => _tableAction('bot', seat),
                      outline: expired,
                      seatKey: seat,
                    ),
                  );
                }
                if (!controls.votes.contains(me)) {
                  items.add(
                    button('End game', () => _tableAction('end'), danger: true),
                  );
                }
                if (controls.votes.isNotEmpty) {
                  final required =
                      (_state.players.length -
                              placed.length -
                              away.length -
                              bots.length) ~/
                          2 +
                      1;
                  items.add(
                    title('${controls.votes.length} of $required votes to end'),
                  );
                }
              } else if (!mine && answer != null) {
                items.add(
                  title(
                    current == me
                        ? 'Still here?  ${time(answer)}'
                        : 'Checking on ${name(current)}  ${time(answer)}',
                  ),
                );
                if (current == me) {
                  items.add(button('I’m here', () => _tableAction('answer')));
                }
              } else if (!mine &&
                  me != current &&
                  !bots.contains(current) &&
                  now != null &&
                  now >= controls.askAt) {
                items.add(
                  button(
                    'Ask ${name(current)} “Still here?”',
                    () => _tableAction('ask'),
                  ),
                );
              }
              for (final seat in bots.where((s) => s != me)) {
                items.add(title('Bot playing for ${name(seat)}'));
              }
            }
            if (items.isEmpty) return const SizedBox.shrink();
            return Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Wrap(
                  alignment: WrapAlignment.center,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 10,
                  runSpacing: 4,
                  children: items,
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}
