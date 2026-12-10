/// The Corner Pods seat pod: a compact rounded plate at a board corner with
/// the seat's avatar (gold countdown ring and glow while it is the active
/// seat), name, one status line, last roll as a mini die, tokens-home dots
/// and a small colour notch pointing at the seat's yard. An unused seat
/// renders as a dashed "Empty seat" outline in the same place.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../game/ludo_board_geometry.dart' show ludoColorPalette;
import '../../game/ludo_board_view.dart' show LudoScreenCorner;
import '../../game/ludo_dice_component.dart' show LudoDicePainter;
import '../../theme/ludo_text_styles.dart';
import '../../theme/ludo_theme_tokens.dart';
import '../../widgets/ludo_avatar_art.dart';
import 'board_layout_chrome.dart';

/// Pod height (dp).
const ludoPodHeight = 52.0;

/// Side (dp) of the circular avatar inside a pod.
const ludoPodAvatarSize = 34.0;

/// One seat pod. Tokens-home dots use [LudoSeatPodData.tokensHome].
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
    final pod = data.isEmpty ? _emptyBody() : _body(accent);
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
    return Semantics(
      container: true,
      label: _semanticLabel(),
      child: ExcludeSemantics(
        child: SizedBox(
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
                        : const Color(0xE60B1648),
                    border: data.isEmpty
                        ? null
                        : Border.all(
                            color: active
                                ? LudoThemeTokens.gold
                                : const Color(0xFF2C3D8F),
                            width: 1.5,
                          ),
                    boxShadow: active
                        ? [
                            BoxShadow(
                              color: LudoThemeTokens.gold.withValues(
                                alpha: 0.4,
                              ),
                              blurRadius: 12,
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
                ),
            ],
          ),
        ),
      ),
    );
  }

  String _semanticLabel() {
    if (data.isEmpty) return 'Empty seat';
    final base = data.isActive
        ? (data.isLocal ? '${data.name}, your move' : '${data.name}, playing')
        : data.name;
    final extras = [
      if (data.hasCaptured) 'has captured',
      if (data.tokensHome > 0) '${data.tokensHome} home',
    ];
    return extras.isEmpty ? base : '$base, ${extras.join(', ')}';
  }

  String get _statusLine {
    if (data.isActive) {
      if (data.isBot) return 'Thinking';
      return data.isLocal ? 'Your turn' : 'Playing';
    }
    return data.isBot ? 'Computer' : 'Waiting';
  }

  Widget _body(Color accent) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 9),
      child: Row(
        children: [
          _PodAvatar(data: data, accent: accent),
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
                  Text(
                    _statusLine,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: LudoTextStyles.caption.copyWith(
                      fontSize: 11,
                      height: 1.15,
                      fontWeight: FontWeight.w800,
                      color: data.isActive
                          ? const Color(0xFFFFE9A8)
                          : const Color(0xFFAAB4DD),
                    ),
                  ),
                  const SizedBox(height: 3),
                  _HomeDots(count: data.tokensHome, color: accent),
                ],
              ),
            ),
          ),
          if (data.lastRoll != null) ...[
            const SizedBox(width: 6),
            _MiniDie(face: data.lastRoll!),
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
            child: const Text(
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
                      color: const Color(0xFF7D8BC9),
                    ),
                  ),
                  Text(
                    '2-player game',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: LudoTextStyles.caption.copyWith(
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                      color: const Color(0xFF56669F),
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
            SizedBox(
              width: outer,
              height: outer,
              child: CircularProgressIndicator(
                key: const Key('pod-countdown-ring'),
                value: data.remainingFraction,
                strokeWidth: 3,
                strokeCap: StrokeCap.round,
                color: LudoThemeTokens.gold,
                backgroundColor: const Color(0x1FFFFFFF),
              ),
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

/// Four dots, [count] of them filled with the seat colour.
class _HomeDots extends StatelessWidget {
  const _HomeDots({required this.count, required this.color});

  final int count;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Row(
      key: const Key('pod-home-dots'),
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < 4; i++)
          Container(
            width: 7,
            height: 7,
            margin: const EdgeInsets.only(right: 2),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: i < count ? color : const Color(0x26FFFFFF),
            ),
          ),
      ],
    );
  }
}

/// The seat's last roll as a small die face.
class _MiniDie extends StatelessWidget {
  const _MiniDie({required this.face});

  final int face;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      key: const Key('pod-last-roll'),
      width: 24,
      height: 24,
      child: CustomPaint(painter: _MiniDiePainter(face)),
    );
  }
}

class _MiniDiePainter extends CustomPainter {
  const _MiniDiePainter(this.face);

  final int face;

  @override
  void paint(Canvas canvas, Size size) {
    LudoDicePainter.paintFace(canvas, (Offset.zero & size).deflate(1), face);
  }

  @override
  bool shouldRepaint(covariant _MiniDiePainter oldDelegate) =>
      oldDelegate.face != face;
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
