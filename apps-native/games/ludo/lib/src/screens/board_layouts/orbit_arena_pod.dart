/// The Orbit Arena seat pod (`.cx-pod` in the codex.html mockup): a midnight
/// panel with a jewel-coloured spine, a rounded-square avatar, name and
/// status (13 sp), the seat's last roll as a mini die, a "You" chip on the
/// one local human's pod, the local player's level badge on their avatar, and
/// a footer with the labelled home count ("1/4") plus (while active) a
/// seconds chip and a thin timer bar that go gold, amber and red as the turn
/// runs out. An unused seat renders as a dashed "Empty seat" outline in the
/// same place.
library;

import 'package:flutter/material.dart';

import '../../game/ludo_board_skin.dart';
import '../../theme/ludo_text_styles.dart';
import '../../widgets/ludo_avatar_art.dart';
import '../../widgets/ludo_rolling_die.dart';
import '../../widgets/ludo_turn_countdown.dart';
import 'board_layout_chrome.dart';
import 'pod_parts.dart';

/// Panel, line, ink, muted and gold colours of the Orbit Arena palette.
const orbitBg = Color(0xFF101D35);
const orbitPanel = Color(0xFF1B2C48);
const orbitLine = Color(0xFF3A506D);
const orbitInk = Color(0xFFF8F0DD);
const orbitMuted = Color(0xFFA5B6CD);
const orbitGold = Color(0xFFF7D078);

/// Pod height (dp) on a roomy screen.
const orbitPodHeight = 66.0;

/// Pod height (dp) on a small screen.
const orbitPodHeightCompact = 58.0;

/// One Orbit Arena seat pod.
class OrbitSeatPod extends StatelessWidget {
  const OrbitSeatPod({
    super.key,
    required this.data,
    required this.skin,
    this.compact = false,
  });

  final LudoSeatPodData data;
  final LudoBoardSkin skin;
  final bool compact;

  double get _height => compact ? orbitPodHeightCompact : orbitPodHeight;

  @override
  Widget build(BuildContext context) {
    final seat = skin.baseOf(data.color);
    return Semantics(
      container: true,
      label: podSemanticLabel(data),
      child: ExcludeSemantics(
        child: SizedBox(
          height: _height,
          child: data.isEmpty
              ? _empty(seat)
              : data.countdown(announce: true, child: _filled(seat)),
        ),
      ),
    );
  }

  String get _statusLine {
    if (data.tableStatus != null) return data.tableStatus!;
    if (data.isActive) {
      if (data.isBot) return 'Thinking';
      return data.isLocal ? 'Your turn' : 'Playing';
    }
    return data.isBot ? 'Computer' : 'Waiting';
  }

  Widget _filled(Color seat) {
    final active = data.isActive;
    final timed = active && data.deadline != null;
    final pad = compact ? 6.0 : 8.0;
    final avatar = compact ? 28.0 : 30.0;
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        gradient: active
            ? const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFF493644), Color(0xFF24324C)],
              )
            : null,
        color: active ? null : orbitPanel,
        // Active: thick gold frame and a wide glow. Inactive: a thin frame,
        // in the seat colour on the local player's own pod.
        border: Border.all(
          color: active
              ? orbitGold
              : data.isYou
              ? seat.withValues(alpha: 0.9)
              : orbitLine,
          width: active ? 2 : 1,
        ),
        boxShadow: active
            ? [
                BoxShadow(
                  color: orbitGold.withValues(alpha: 0.42),
                  blurRadius: 16,
                  spreadRadius: 2,
                ),
              ]
            : null,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(15),
        child: Stack(
          children: [
            // The jewel-coloured spine.
            Positioned(
              left: 0,
              top: 0,
              bottom: 0,
              width: 3,
              child: ColoredBox(
                key: ValueKey('orbit-pod-spine-${data.corner.name}'),
                color: seat,
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(11, pad, 9, pad - 1),
              // Shrinks rather than overflows on a short pod or big text.
              child: LudoScaleDownToFit(
                alignment: Alignment.center,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      children: [
                        PodAvatarBadge(
                          level: data.level,
                          levelSize: 15,
                          levelRim: orbitPanel,
                          child: _Avatar(
                            data: data,
                            seat: seat,
                            size: avatar,
                            badgeKey: const Key('capture-indicator-badge'),
                          ),
                        ),
                        const SizedBox(width: 7),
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
                                      style: LudoTextStyles.bodyStrong.copyWith(
                                        fontSize: 13,
                                        height: 1.1,
                                        color: orbitInk,
                                      ),
                                    ),
                                  ),
                                  if (data.showYouChip) ...[
                                    const SizedBox(width: 4),
                                    const PodYouChip(fontSize: 9.5),
                                  ],
                                ],
                              ),
                              FittedBox(
                                fit: BoxFit.scaleDown,
                                alignment: Alignment.centerLeft,
                                child: Text(
                                  _statusLine,
                                  maxLines: 1,
                                  style: LudoTextStyles.caption.copyWith(
                                    fontSize: 13,
                                    height: 1.15,
                                    fontWeight: FontWeight.w800,
                                    color: active ? orbitGold : podMutedInk,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        if (data.lastRoll != null) ...[
                          const SizedBox(width: 6),
                          _MiniDie(
                            face: data.lastRoll!,
                            rollSerial: data.rollSerial,
                            skin: skin,
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 3),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        PodHomeCount(
                          count: data.tokensHome,
                          accent: orbitGold,
                          fontSize: 11,
                          mutedInk: orbitMuted,
                        ),
                        const SizedBox(width: 4),
                        if (timed)
                          const LudoSecondsChip(
                            key: Key('orbit-pod-countdown'),
                            fontSize: 10.5,
                            padding: EdgeInsets.symmetric(
                              horizontal: 5,
                              vertical: 1,
                            ),
                          )
                        else if (data.lastRoll != null)
                          Flexible(
                            child: Text(
                              'LAST ROLL',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: _footStyle(orbitMuted)
                                  .copyWith(letterSpacing: 0.6),
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            if (timed)
              Positioned(
                left: 10,
                right: 10,
                bottom: 0,
                height: 3,
                child: DecoratedBox(
                  decoration: const BoxDecoration(color: Color(0x1FFFFFFF)),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: LudoCountdownBuilder(
                      builder: (context, snapshot) => FractionallySizedBox(
                        key: const Key('orbit-pod-timer'),
                        widthFactor: snapshot.active ? snapshot.fraction : 1,
                        heightFactor: 1,
                        child: ColoredBox(color: snapshot.color),
                      ),
                    ),
                  ),
                ),
              ),
            Positioned(
              right: 8,
              top: 3,
              child: PodPop(
                serial: data.popSerial,
                kind: data.popKind,
                reducedMotion: data.reducedMotion,
              ),
            ),
          ],
        ),
      ),
    );
  }

  TextStyle _footStyle(Color color) => LudoTextStyles.caption.copyWith(
    fontSize: 10,
    height: 1.1,
    fontWeight: FontWeight.w700,
    color: color,
  );

  Widget _empty(Color seat) {
    final avatar = compact ? 28.0 : 30.0;
    return Opacity(
      opacity: 0.55,
      child: CustomPaint(
        foregroundPainter: _DashedRRectPainter(color: orbitLine),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 11),
          child: Row(
            children: [
              Container(
                width: avatar,
                height: avatar,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: seat.withValues(alpha: 0.7)),
                ),
                child: Text(
                  '+',
                  style: LudoTextStyles.bodyStrong.copyWith(
                    color: seat,
                    fontSize: 17,
                    height: 1,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Empty seat',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: LudoTextStyles.bodyStrong.copyWith(
                        fontSize: 12,
                        height: 1.1,
                        color: orbitMuted,
                      ),
                    ),
                    Text(
                      '2-PLAYER GAME',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: LudoTextStyles.caption.copyWith(
                        fontSize: 9,
                        letterSpacing: 1,
                        fontWeight: FontWeight.w800,
                        color: orbitMuted.withValues(alpha: 0.7),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A rounded-square avatar on the seat colour.
class _Avatar extends StatelessWidget {
  const _Avatar({
    required this.data,
    required this.seat,
    required this.size,
    required this.badgeKey,
  });

  final LudoSeatPodData data;
  final Color seat;
  final double size;
  final Key badgeKey;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned.fill(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: ColoredBox(
                color: seat,
                child: LudoAvatarArt(avatarId: data.avatarId),
              ),
            ),
          ),
          if (data.hasCaptured)
            Positioned(
              right: -4,
              bottom: -4,
              child: Container(
                key: badgeKey,
                width: 14,
                height: 14,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: orbitGold,
                  border: Border.all(color: orbitBg, width: 1.5),
                ),
                child: const Icon(Icons.check, size: 9, color: orbitBg),
              ),
            ),
        ],
      ),
    );
  }
}

/// The seat's last roll as a small die face in a bordered chip.
class _MiniDie extends StatelessWidget {
  const _MiniDie({
    required this.face,
    required this.rollSerial,
    required this.skin,
  });

  final int face;
  final int rollSerial;
  final LudoBoardSkin skin;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('pod-last-roll'),
      width: 26,
      height: 26,
      padding: const EdgeInsets.all(2),
      decoration: BoxDecoration(
        color: orbitBg,
        borderRadius: BorderRadius.circular(7),
        border: Border.all(color: orbitLine),
      ),
      child: LudoRollingDie(
        throwScale: 0.5,
        castsShadow: false,
        face: face,
        rollSerial: rollSerial,
        style: skin.dice,
        inset: 1,
      ),
    );
  }
}

class _DashedRRectPainter extends CustomPainter {
  const _DashedRRectPainter({required this.color});

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..addRRect(
        RRect.fromRectAndRadius(
          (Offset.zero & size).deflate(0.75),
          const Radius.circular(16),
        ),
      );
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5
      ..color = color;
    for (final metric in path.computeMetrics()) {
      var distance = 0.0;
      while (distance < metric.length) {
        canvas.drawPath(metric.extractPath(distance, distance + 5), paint);
        distance += 9;
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DashedRRectPainter oldDelegate) =>
      oldDelegate.color != color;
}
