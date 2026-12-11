/// The two lower pockets that live in the empty bottom corners of the
/// diamond's square: the match pulse (home race bars) and last rolls.
library;

import 'package:flutter/material.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

import '../../game/ludo_board_skin.dart';
import 'astral_diamond_parts.dart';
import 'board_layout_chrome.dart';

/// A lower pocket's frame: a dark glass plate with a chamfered corner.
class _Pocket extends StatelessWidget {
  const _Pocket({
    super.key,
    required this.title,
    required this.chamferRight,
    required this.child,
    this.trailing,
    this.titleColor = const Color(0xFF7DD3FC),
  });

  final String? trailing;

  final String title;
  final bool chamferRight;
  final Color titleColor;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(8, 6, 8, 6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.only(
          topLeft: Radius.circular(chamferRight ? 28 : 15),
          topRight: Radius.circular(chamferRight ? 15 : 28),
          bottomLeft: const Radius.circular(15),
          bottomRight: const Radius.circular(15),
        ),
        gradient: const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xF00B1A42), Color(0xF706102A)],
        ),
        border: Border.all(
          color: const Color(0xFF38BDF8).withValues(alpha: 0.34),
          width: 1.2,
        ),
        boxShadow: const [
          BoxShadow(
            color: Color(0x8C020614),
            blurRadius: 12,
            offset: Offset(0, 5),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: astralText(8, titleColor, ls: 0.6),
                ),
              ),
              if (trailing != null) ...[
                const SizedBox(width: 4),
                Text(
                  trailing!,
                  maxLines: 1,
                  style: astralText(8, const Color(0xFFFEF08A)),
                ),
              ],
            ],
          ),
          const SizedBox(height: 4),
          Expanded(child: child),
        ],
      ),
    );
  }
}

/// Bottom-left pocket: a home-race bar per seat and the table total.
class AstralPulsePocket extends StatelessWidget {
  const AstralPulsePocket({super.key, required this.pods, required this.skin});

  final List<LudoSeatPodData> pods;
  final LudoBoardSkin skin;

  @override
  Widget build(BuildContext context) {
    final total = pods
        .where((p) => !p.isEmpty)
        .fold<int>(0, (sum, p) => sum + p.tokensHome);
    final seats = pods.where((p) => !p.isEmpty).length * 4;
    return _Pocket(
      key: const Key('astral-pulse-pocket'),
      title: 'PULSE',
      trailing: '$total/$seats',
      chamferRight: false,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        children: [
          for (final pod in pods)
            _RaceBar(
              fraction: pod.isEmpty ? 0 : pod.tokensHome / 4,
              color: skin.seat(pod.color).base,
              dim: pod.isEmpty,
            ),
        ],
      ),
    );
  }
}

class _RaceBar extends StatelessWidget {
  const _RaceBar({
    required this.fraction,
    required this.color,
    required this.dim,
  });

  final double fraction;
  final Color color;
  final bool dim;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 5,
      decoration: BoxDecoration(
        color: const Color(0xFF0D1E4C),
        borderRadius: BorderRadius.circular(99),
      ),
      child: Align(
        alignment: Alignment.centerLeft,
        child: FractionallySizedBox(
          widthFactor: dim ? 0 : fraction.clamp(0.0, 1.0),
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: color,
              borderRadius: BorderRadius.circular(99),
              boxShadow: [
                BoxShadow(color: color.withValues(alpha: 0.7), blurRadius: 4),
              ],
            ),
            child: const SizedBox.expand(),
          ),
        ),
      ),
    );
  }
}

/// Bottom-right pocket: every seat's last roll, one small die each.
class AstralRollsPocket extends StatelessWidget {
  const AstralRollsPocket({super.key, required this.pods, required this.skin});

  final List<LudoSeatPodData> pods;
  final LudoBoardSkin skin;

  @override
  Widget build(BuildContext context) {
    Widget cell(LudoSeatPodData pod) {
      final color = skin.seat(pod.color).base;
      return Expanded(
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: pod.isEmpty ? const Color(0xFF334155) : color,
              ),
            ),
            const SizedBox(width: 5),
            AstralDieSlot(
              face: pod.isEmpty ? null : pod.lastRoll,
              rollSerial: pod.rollSerial,
              size: 20,
              accent: color,
            ),
          ],
        ),
      );
    }

    return _Pocket(
      key: const Key('astral-rolls-pocket'),
      title: 'LAST ROLLS',
      titleColor: const Color(0xFFFCD34D),
      chamferRight: true,
      child: Column(
        children: [
          Expanded(
            child: Row(children: [for (final p in pods.take(2)) cell(p)]),
          ),
          Expanded(
            child: Row(children: [for (final p in pods.skip(2)) cell(p)]),
          ),
        ],
      ),
    );
  }
}

/// The seats in a stable colour order, for the pockets.
List<LudoSeatPodData> astralPodsInColourOrder(Iterable<LudoSeatPodData> pods) {
  const order = [
    LudoColor.red,
    LudoColor.green,
    LudoColor.yellow,
    LudoColor.blue,
  ];
  final sorted = pods.toList()
    ..sort((a, b) => order.indexOf(a.color).compareTo(order.indexOf(b.color)));
  return sorted;
}
