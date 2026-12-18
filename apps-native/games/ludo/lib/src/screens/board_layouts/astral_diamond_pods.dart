/// The Astral Diamond seat widgets: the wide north pod, the compact
/// west/east pods and the local (south) card in the dock.
library;

import 'package:flutter/material.dart';

import '../../game/ludo_board_skin.dart';
import '../../theme/ludo_theme_tokens.dart';
import '../../widgets/ludo_turn_countdown.dart';
import 'astral_diamond_compass.dart';
import 'astral_diamond_parts.dart';
import 'board_layout_chrome.dart';
import 'pod_parts.dart';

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
          local: data.isYou,
        ),
        child: north ? _north() : _side(),
      );
    }
    final plate = Stack(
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
        if (!data.isEmpty)
          Positioned(
            right: 6,
            top: 3,
            child: PodPop(
              serial: data.popSerial,
              kind: data.popKind,
              reducedMotion: data.reducedMotion,
            ),
          ),
        // West and east pods are too small for a chip inside: the
        // seconds chip perches on their top edge instead.
        if (!north && !data.isEmpty && data.isActive && data.deadline != null)
          const Positioned(
            left: 0,
            right: 0,
            top: -10,
            child: Center(
              child: LudoSecondsChip(
                key: Key('astral-seconds-pill'),
                fontSize: 10.5,
                showIcon: false,
                padding: EdgeInsets.symmetric(horizontal: 6, vertical: 1),
              ),
            ),
          ),
      ],
    );
    return Semantics(
      container: true,
      label: podSemanticLabel(data),
      child: ExcludeSemantics(
        child: data.isEmpty
            ? plate
            : data.countdown(announce: true, child: plate),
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
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        data.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: astralText(14, const Color(0xFFF8FAFC)),
                      ),
                    ),
                    if (data.isActive && data.deadline != null) ...[
                      const SizedBox(width: 5),
                      const LudoSecondsChip(
                        key: Key('astral-seconds-pill'),
                        fontSize: 10.5,
                        showIcon: false,
                        padding: EdgeInsets.symmetric(
                          horizontal: 5,
                          vertical: 1,
                        ),
                      ),
                    ] else if (data.showYouChip) ...[
                      const SizedBox(width: 5),
                      const PodYouChip(),
                    ],
                  ],
                ),
                AstralStatus(data: data),
                const SizedBox(height: 1),
                PodHomeCount(
                  count: data.tokensHome,
                  accent: LudoThemeTokens.gold,
                  fontSize: 11.5,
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
              AstralStatus(
                data: data,
                alignment: east ? Alignment.centerRight : Alignment.centerLeft,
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
        PodHomeCount(
          count: data.tokensHome,
          accent: LudoThemeTokens.gold,
          fontSize: 11,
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
/// with the countdown ring and level badge, name with its "You" or seconds
/// chip, status at 13 sp, last roll and the labelled home count.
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
    final timed = data.isActive && data.deadline != null;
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
                  if (timed) ...[
                    const SizedBox(width: 6),
                    const LudoSecondsChip(
                      key: Key('astral-seconds-pill'),
                      fontSize: 11,
                      showIcon: false,
                      padding: EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    ),
                  ] else if (data.showYouChip) ...[
                    const SizedBox(width: 6),
                    const PodYouChip(),
                  ],
                ],
              ),
              const SizedBox(height: 2),
              AstralStatus(data: data),
            ],
          ),
        ),
      ],
    );
    final homeRow = Align(
      alignment: Alignment.centerLeft,
      child: PodHomeCount(
        count: data.tokensHome,
        accent: LudoThemeTokens.gold,
        fontSize: 12,
      ),
    );
    final card = Stack(
      clipBehavior: Clip.none,
      children: [
        Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: _radius,
              gradient: const LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Color(0xF0222860), Color(0xFA0C1234)],
              ),
              // Active: a thick gold frame and glow; otherwise the seat
              // colour, so the local card is recognisable between turns.
              border: Border.all(
                color: data.isActive ? astralGold : accent,
                width: data.isActive ? 3 : 2,
              ),
              boxShadow: [
                const BoxShadow(
                  color: Color(0x99020716),
                  blurRadius: 18,
                  offset: Offset(0, 8),
                ),
                BoxShadow(
                  color: (data.isActive ? astralGold : accent).withValues(
                    alpha: data.isActive ? 0.5 : 0.3,
                  ),
                  blurRadius: 18,
                  spreadRadius: data.isActive ? 2 : 0,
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
                        border: Border.all(
                          color: accent.withValues(alpha: 0.35),
                        ),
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
                              style: astralText(
                                10,
                                style.lightShade(),
                                ls: 0.5,
                              ),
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
        Positioned(
          right: 10,
          top: 6,
          child: PodPop(
            serial: data.popSerial,
            kind: data.popKind,
            reducedMotion: data.reducedMotion,
          ),
        ),
      ],
    );
    return Semantics(
      container: true,
      label: podSemanticLabel(data),
      child: ExcludeSemantics(
        child: data.countdown(announce: true, child: card),
      ),
    );
  }
}
