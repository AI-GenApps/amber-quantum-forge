/// The Astral Diamond seat widgets: the wide north pod, the compact
/// west/east pods and the local (south) card in the dock.
library;

import 'package:flutter/material.dart';

import '../../game/ludo_board_skin.dart';
import 'astral_diamond_compass.dart';
import 'astral_diamond_parts.dart';
import 'board_layout_chrome.dart';

/// The pod for the north, east or west apex. North is a wide horizontal
/// plate; east and west are compact vertical plates whose chamfered corner
/// faces the diamond.
class AstralSeatPod extends StatelessWidget {
  const AstralSeatPod({
    super.key,
    required this.data,
    required this.style,
    required this.point,
  });

  final LudoSeatPodData data;
  final LudoSeatStyle style;
  final AstralPoint point;

  BorderRadius get _radius => switch (point) {
    AstralPoint.west => const BorderRadius.only(
      topLeft: Radius.circular(15),
      topRight: Radius.circular(15),
      bottomLeft: Radius.circular(15),
      bottomRight: Radius.circular(28),
    ),
    AstralPoint.east => const BorderRadius.only(
      topLeft: Radius.circular(15),
      topRight: Radius.circular(15),
      bottomLeft: Radius.circular(28),
      bottomRight: Radius.circular(15),
    ),
    _ => BorderRadius.circular(17),
  };

  @override
  Widget build(BuildContext context) {
    final north = point == AstralPoint.north;
    final Widget body;
    if (data.isEmpty) {
      body = AstralEmptySeat(radius: _radius, horizontal: north);
    } else {
      body = DecoratedBox(
        decoration: astralPanel(
          accent: style.base,
          active: data.isActive,
          radius: _radius,
        ),
        child: north ? _north() : _side(),
      );
    }
    return Semantics(
      container: true,
      label: astralSemanticLabel(data),
      child: ExcludeSemantics(
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            Positioned.fill(child: body),
            if (north && !data.isEmpty)
              Positioned(
                left: 0,
                right: 0,
                bottom: -5,
                child: Center(
                  child: Transform.rotate(
                    angle: 0.7853981633974483,
                    child: Container(
                      key: const Key('astral-north-caret'),
                      width: 10,
                      height: 10,
                      decoration: BoxDecoration(
                        color: style.lightShade(),
                        borderRadius: BorderRadius.circular(2),
                        boxShadow: [
                          BoxShadow(
                            color: style.base.withValues(alpha: 0.9),
                            blurRadius: 8,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _north() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 9),
      child: Row(
        children: [
          AstralAvatar(data: data, style: style, size: 34),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  data.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: astralText(14, const Color(0xFFF8FAFC)),
                ),
                const SizedBox(height: 2),
                Text(
                  astralStatusOf(data),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: astralText(
                    9,
                    data.isActive ? const Color(0xFFFDE68A) : astralMuted,
                    ls: 0.6,
                  ),
                ),
                const SizedBox(height: 3),
                AstralHomeDots(
                  count: data.tokensHome,
                  color: style.light ?? style.base,
                ),
              ],
            ),
          ),
          const SizedBox(width: 6),
          AstralDieSlot(
            face: data.lastRoll,
            rollSerial: data.rollSerial,
            size: 34,
            accent: style.base,
          ),
        ],
      ),
    );
  }

  Widget _side() {
    final east = point == AstralPoint.east;
    final head = Row(
      textDirection: east ? TextDirection.rtl : TextDirection.ltr,
      children: [
        AstralAvatar(data: data, style: style, size: 22),
        const SizedBox(width: 4),
        Expanded(
          child: Column(
            crossAxisAlignment: east
                ? CrossAxisAlignment.end
                : CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                data.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: astralText(12, const Color(0xFFF8FAFC)),
              ),
              const SizedBox(height: 2),
              Text(
                astralStatusOf(data),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: astralText(
                  8.5,
                  data.isActive ? const Color(0xFFFDE68A) : style.lightShade(),
                  ls: 0.4,
                ),
              ),
            ],
          ),
        ),
      ],
    );
    final foot = Row(
      textDirection: east ? TextDirection.rtl : TextDirection.ltr,
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        AstralHomeDots(
          count: data.tokensHome,
          color: style.light ?? style.base,
          dot: 6,
        ),
        AstralDieSlot(
          face: data.lastRoll,
          rollSerial: data.rollSerial,
          size: 22,
          accent: style.base,
        ),
      ],
    );
    return Padding(
      padding: const EdgeInsets.fromLTRB(6, 5, 6, 5),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [head, foot],
      ),
    );
  }
}

/// The local seat's card at the south apex, beside the roll reactor: avatar
/// with the countdown ring, name, seconds left, last roll and tokens home.
class AstralLocalCard extends StatelessWidget {
  const AstralLocalCard({
    super.key,
    required this.data,
    required this.style,
    required this.compact,
  });

  final LudoSeatPodData data;
  final LudoSeatStyle style;

  /// Drops the middle "last roll" row when the dock is short.
  final bool compact;

  static const _radius = BorderRadius.all(Radius.circular(22));

  @override
  Widget build(BuildContext context) {
    if (data.isEmpty) {
      return Semantics(
        container: true,
        label: 'Empty seat',
        child: ExcludeSemantics(
          child: AstralEmptySeat(radius: _radius, horizontal: true),
        ),
      );
    }
    final seconds = astralSecondsLeft(data);
    final accent = style.base;
    final header = Row(
      children: [
        AstralAvatar(data: data, style: style, size: compact ? 36 : 40),
        const SizedBox(width: 8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  Flexible(
                    child: Text(
                      data.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: astralText(
                        16,
                        Colors.white,
                        weight: FontWeight.w900,
                      ),
                    ),
                  ),
                  if (seconds != null) ...[
                    const SizedBox(width: 6),
                    Container(
                      key: const Key('astral-seconds-pill'),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF59E0B),
                        borderRadius: BorderRadius.circular(99),
                        border: Border.all(color: const Color(0xFFFEF08A)),
                      ),
                      child: Text(
                        '${seconds}s',
                        style: astralText(9.5, const Color(0xFF1E1102)),
                      ),
                    ),
                  ],
                ],
              ),
              const SizedBox(height: 3),
              Text(
                astralStatusOf(data),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: astralText(
                  9.5,
                  data.isActive ? const Color(0xFFFDE68A) : style.lightShade(),
                  ls: 0.6,
                ),
              ),
            ],
          ),
        ),
      ],
    );
    final homeRow = Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          '${data.tokensHome}/4 HOME',
          style: astralText(10, const Color(0xFFCBD5E1), ls: 0.4),
        ),
        AstralHomeDots(count: data.tokensHome, color: style.light ?? accent),
      ],
    );
    return Semantics(
      container: true,
      label: astralSemanticLabel(data),
      child: ExcludeSemantics(
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: _radius,
            gradient: const LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Color(0xF0222860), Color(0xFA0C1234)],
            ),
            border: Border.all(
              color: data.isActive ? astralGold : accent,
              width: 2,
            ),
            boxShadow: [
              const BoxShadow(
                color: Color(0x99020716),
                blurRadius: 18,
                offset: Offset(0, 8),
              ),
              BoxShadow(
                color: (data.isActive ? astralGold : accent).withValues(
                  alpha: 0.3,
                ),
                blurRadius: 18,
              ),
            ],
          ),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(10, 9, 10, 9),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                header,
                if (!compact)
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xB8070F2A),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: accent.withValues(alpha: 0.35)),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Flexible(
                          child: Text(
                            data.lastRoll == null
                                ? 'NO ROLL YET'
                                : 'LAST ROLL ${data.lastRoll}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: astralText(9.5, style.lightShade(), ls: 0.5),
                          ),
                        ),
                        const SizedBox(width: 4),
                        AstralDieSlot(
                          face: data.lastRoll,
                          rollSerial: data.rollSerial,
                          size: 26,
                          accent: accent,
                        ),
                      ],
                    ),
                  ),
                homeRow,
              ],
            ),
          ),
        ),
      ),
    );
  }
}
