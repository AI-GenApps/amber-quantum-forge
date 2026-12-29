/// The Corner Pods seat pod: a compact rounded plate at a board corner with
/// the seat's avatar (a countdown ring and glow while it is the active seat,
/// the local player's level badge on its corner), name, one status line at
/// 13 sp, the labelled home count ("1/4"), the last roll as a mini die and,
/// above it, a seconds chip while the turn is timed (or a "You" chip on the
/// one local human's pod otherwise), and a small colour notch pointing at
/// the seat's yard. An unused seat renders as a dashed "Empty seat" outline
/// in the same place.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../game/ludo_board_geometry.dart' show ludoColorPalette;
import '../../game/ludo_board_view.dart' show LudoScreenCorner;
import '../../theme/ludo_text_styles.dart';
import '../../theme/ludo_theme_tokens.dart';
import '../../widgets/ludo_avatar_art.dart';
import '../../widgets/ludo_rolling_die.dart';
import '../../widgets/ludo_turn_countdown.dart';
import 'board_layout_chrome.dart';
import 'pod_parts.dart';

/// Pod height (dp).
const ludoPodHeight = 52.0;

/// Side (dp) of the circular avatar inside a pod.
const ludoPodAvatarSize = 34.0;

/// One seat pod.
class SeatPod extends StatelessWidget {
  const SeatPod({super.key, required this.data});

  final LudoSeatPodData data;

  bool get _notchOnTop =>
      data.corner == LudoScreenCorner.bottomLeft ||
      data.corner == LudoScreenCorner.bottomRight;

  bool get _notchOnLeft =>
      data.corner == LudoScreenCorner.topLeft ||
      data.corner == LudoScreenCorner.bottomLeft;

  @override
  Widget build(BuildContext context) {
    final accent = ludoColorPalette[data.color]!;
    final active = data.isActive;
    final pod = !data.isEmpty
        ? _body(accent)
        : data.tableStatus == null
        ? _emptyBody()
        : MediaQuery.withClampedTextScaling(
            maxScaleFactor: 1,
            child: _emptyBody(),
          );
    final notch = Positioned(
      left: _notchOnLeft ? 9 : null,
      right: _notchOnLeft ? null : 9,
      top: _notchOnTop ? -6 : null,
      bottom: _notchOnTop ? null : -6,
      child: Transform.rotate(
        angle: math.pi / 4,
        child: Container(
          key: ValueKey('pod-notch-${data.corner.name}'),
          width: 12,
          height: 12,
          decoration: BoxDecoration(
            color: accent.withValues(alpha: data.isEmpty ? 0.25 : 1),
            borderRadius: BorderRadius.circular(3),
          ),
        ),
      ),
    );
    final plate = SizedBox(
      height: ludoPodHeight,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          notch,
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(15),
                color: data.isEmpty
                    ? const Color(0x660B1648)
                    : active
                    ? null
                    : const Color(0xE60B1648),
                gradient: !data.isEmpty && active
                    ? const LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [Color(0xFF223591), Color(0xFF111F66)],
                      )
                    : null,
                // Active: a thick gold frame and glow. Inactive: a thin
                // frame, in the seat colour on the local player's own pod so
                // it stays recognisable between turns.
                border: data.isEmpty
                    ? null
                    : Border.all(
                        color: active
                            ? LudoThemeTokens.gold
                            : data.isYou
                            ? accent.withValues(alpha: 0.9)
                            : const Color(0xFF2C3D8F),
                        width: active ? 2.5 : 1.5,
                      ),
                boxShadow: active
                    ? [
                        BoxShadow(
                          color: LudoThemeTokens.gold.withValues(alpha: 0.5),
                          blurRadius: 14,
                          spreadRadius: 2,
                        ),
                      ]
                    : null,
              ),
              child: pod,
            ),
          ),
          if (data.isEmpty)
            const Positioned.fill(
              child: IgnorePointer(
                child: CustomPaint(painter: _DashedRRectPainter()),
              ),
            )
          else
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

  String get _statusLine {
    if (data.tableStatus != null) return data.tableStatus!;
    if (data.isActive) {
      if (data.isBot) return 'Thinking';
      return data.isLocal ? 'Your turn' : 'Playing';
    }
    return data.isBot ? 'Computer' : 'Waiting';
  }

  /// The slot above the die: the seconds chip while the turn is timed,
  /// otherwise the "You" chip on the one local human's pod.
  Widget? _chipSlot() {
    if (data.isActive && data.deadline != null) {
      return const LudoSecondsChip(
        key: Key('pod-seconds-chip'),
        fontSize: 11,
        showIcon: false,
        padding: EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
      );
    }
    if (data.showYouChip) return const PodYouChip();
    return null;
  }

  Widget _body(Color accent) {
    final chip = _chipSlot();
    final hasRight = chip != null || data.lastRoll != null;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 9),
      child: Row(
        children: [
          PodAvatarBadge(
            level: data.level,
            child: _PodAvatar(data: data, accent: accent),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: LudoScaleDownToFit(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    data.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: LudoTextStyles.bodyStrong.copyWith(
                      fontSize: 14,
                      height: 1.05,
                    ),
                  ),
                  PodStatusText(text: _statusLine, active: data.isActive),
                  const SizedBox(height: 1),
                  PodHomeCount(
                    count: data.tokensHome,
                    accent: LudoThemeTokens.gold,
                    fontSize: 11.5,
                  ),
                ],
              ),
            ),
          ),
          if (hasRight) ...[
            const SizedBox(width: 4),
            // Shrinks rather than overflows at large text scales.
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  ?chip,
                  if (chip != null && data.lastRoll != null)
                    const SizedBox(height: 3),
                  if (data.lastRoll != null)
                    _MiniDie(face: data.lastRoll!, rollSerial: data.rollSerial),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _emptyBody() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 9),
      child: Row(
        children: [
          Container(
            width: ludoPodAvatarSize,
            height: ludoPodAvatarSize,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(color: const Color(0xFF46579F), width: 1.5),
            ),
            child: data.tableStatus != null
                ? const Icon(Icons.add, size: 18, color: Color(0xFF95A2D8))
                : const Text(
                    '+',
                    style: TextStyle(
                      color: Color(0xFF5B6BB0),
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: LudoScaleDownToFit(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Empty seat',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: LudoTextStyles.bodyStrong.copyWith(
                      fontSize: 14,
                      height: 1.05,
                      color: const Color(0xFF95A2D8),
                    ),
                  ),
                  Text(
                    data.tableStatus ?? '2-player game',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: LudoTextStyles.caption.copyWith(
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                      color: const Color(0xFF7886C0),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The circular avatar; while active, a gold countdown ring (a
/// [CircularProgressIndicator]) around it, otherwise a thin seat-colour ring.
class _PodAvatar extends StatelessWidget {
  const _PodAvatar({required this.data, required this.accent});

  final LudoSeatPodData data;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    final showTimer = data.isActive && data.deadline != null;
    const outer = ludoPodAvatarSize + 8;
    return SizedBox(
      width: outer,
      height: outer,
      child: Stack(
        clipBehavior: Clip.none,
        alignment: Alignment.center,
        children: [
          if (showTimer)
            const LudoCountdownRing(
              key: Key('pod-countdown-ring'),
              size: outer,
              strokeWidth: 3,
            )
          else
            Container(
              width: outer - 2,
              height: outer - 2,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: data.isActive ? LudoThemeTokens.gold : accent,
                  width: 2,
                ),
              ),
            ),
          SizedBox(
            width: ludoPodAvatarSize - 2,
            height: ludoPodAvatarSize - 2,
            child: LudoAvatarArt(avatarId: data.avatarId),
          ),
          if (data.hasCaptured)
            Positioned(
              right: -2,
              bottom: -2,
              child: Container(
                key: const Key('capture-indicator-badge'),
                width: 16,
                height: 16,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: LudoThemeTokens.seatGreen,
                  border: Border.all(
                    color: LudoThemeTokens.backgroundDeepBlue,
                    width: 1.5,
                  ),
                ),
                child: const Icon(Icons.check, size: 11, color: Colors.white),
              ),
            ),
        ],
      ),
    );
  }
}

/// The seat's last roll as a small die face.
class _MiniDie extends StatelessWidget {
  const _MiniDie({required this.face, required this.rollSerial});

  final int face;
  final int rollSerial;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      key: const Key('pod-last-roll'),
      width: 24,
      height: 24,
      child: LudoRollingDie(
        throwScale: 0.5,
        castsShadow: false,
        face: face,
        rollSerial: rollSerial,
        inset: 1,
      ),
    );
  }
}

class _DashedRRectPainter extends CustomPainter {
  const _DashedRRectPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..addRRect(
        RRect.fromRectAndRadius(
          (Offset.zero & size).deflate(0.75),
          const Radius.circular(15),
        ),
      );
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5
      ..color = const Color(0xFF34458F);
    for (final metric in path.computeMetrics()) {
      var distance = 0.0;
      while (distance < metric.length) {
        canvas.drawPath(metric.extractPath(distance, distance + 5), paint);
        distance += 9;
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DashedRRectPainter oldDelegate) => false;
}
