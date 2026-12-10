/// The Vortex Tabletop seat pod: a midnight glass plate with the seat's
/// avatar (a gold countdown ring plus a seconds chip while it is the active
/// seat), name, home-progress diamonds, the last roll as a mini die, and a
/// glowing seat-colour tether on the edge facing the board with a short stem
/// into the slab, so the pod reads as bolted to its own yard. An unused seat
/// is a dashed "Empty seat" plate with a dimmed tether.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../game/ludo_board_geometry.dart' show ludoColorPalette;
import '../../game/ludo_board_view.dart' show LudoScreenCorner;
import '../../game/ludo_dice_component.dart' show LudoDicePainter;
import '../../theme/ludo_text_styles.dart';
import '../../widgets/ludo_avatar_art.dart';
import 'board_layout_chrome.dart';

/// Pod height (dp).
const vortexPodHeight = 60.0;

/// Room (dp) between a pod's board-facing edge and the slab, crossed by the
/// tether stem.
const vortexPodStemGap = 10.0;

const _gold = Color(0xFFFDE047);
const _amber = Color(0xFFF59E0B);
const _avatarOuter = 40.0;

/// One seat pod.
class VortexTabletopPod extends StatelessWidget {
  const VortexTabletopPod({super.key, required this.data});

  final LudoSeatPodData data;

  /// Top pods have their tether on the bottom edge (toward the board).
  bool get _tetherOnBottom =>
      data.corner == LudoScreenCorner.topLeft ||
      data.corner == LudoScreenCorner.topRight;

  bool get _tetherOnLeft =>
      data.corner == LudoScreenCorner.topLeft ||
      data.corner == LudoScreenCorner.bottomLeft;

  @override
  Widget build(BuildContext context) {
    final seat = ludoColorPalette[data.color]!;
    final active = data.isActive;
    final empty = data.isEmpty;
    final tether = Positioned(
      left: _tetherOnLeft ? 22 : null,
      right: _tetherOnLeft ? null : 22,
      top: _tetherOnBottom ? null : -2.5 - vortexPodStemGap,
      bottom: _tetherOnBottom ? -2.5 - vortexPodStemGap : null,
      child: _Tether(
        key: ValueKey('pod-tether-${data.corner.name}'),
        color: seat,
        dim: empty,
        stemOnTop: !_tetherOnBottom,
      ),
    );
    return Semantics(
      container: true,
      label: _semanticLabel(),
      child: ExcludeSemantics(
        child: SizedBox(
          height: vortexPodHeight,
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              tether,
              Positioned.fill(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(16),
                    gradient: empty
                        ? const LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [Color(0x910A1636), Color(0xAD060E26)],
                          )
                        : LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              Color.alphaBlend(
                                seat.withValues(alpha: active ? 0.3 : 0.1),
                                const Color(0xF0102658),
                              ),
                              const Color(0xF7081434),
                            ],
                          ),
                    border: empty
                        ? null
                        : Border.all(
                            color: active
                                ? _gold
                                : seat.withValues(alpha: 0.62),
                            width: active ? 2 : 1.5,
                          ),
                    boxShadow: empty
                        ? null
                        : [
                            const BoxShadow(
                              color: Color(0x8C03081A),
                              blurRadius: 14,
                              offset: Offset(0, 6),
                            ),
                            BoxShadow(
                              color: seat.withValues(
                                alpha: active ? 0.5 : 0.16,
                              ),
                              blurRadius: active ? 20 : 14,
                            ),
                          ],
                  ),
                  child: empty ? _emptyBody() : _body(seat),
                ),
              ),
              if (empty)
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

  Widget _body(Color seat) {
    final secondsLeft = data.isActive && data.deadline != null
        ? (data.remainingFraction * data.turnDuration.inMilliseconds / 1000)
              .ceil()
        : null;
    return Padding(
      padding: const EdgeInsets.fromLTRB(6, 0, 7, 0),
      child: Row(
        children: [
          _Avatar(data: data, seat: seat),
          const SizedBox(width: 6),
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
                          color: const Color(0xFFF8FAFC),
                        ),
                      ),
                    ),
                    if (secondsLeft != null) ...[
                      const SizedBox(width: 4),
                      _SecondsChip(seconds: secondsLeft),
                    ] else if (data.isLocal) ...[
                      const SizedBox(width: 4),
                      const _YouChip(),
                    ],
                  ],
                ),
                const SizedBox(height: 4),
                _HomePips(count: data.tokensHome, color: seat),
              ],
            ),
          ),
          const SizedBox(width: 4),
          _LastRoll(face: data.lastRoll, seat: seat, hot: data.isActive),
        ],
      ),
    );
  }

  Widget _emptyBody() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8),
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(color: const Color(0xFF3B4A73), width: 1.5),
            ),
            child: Text(
              '+',
              style: LudoTextStyles.bodyStrong.copyWith(
                color: const Color(0xFF52618C),
                fontSize: 16,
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
                    fontSize: 12.5,
                    height: 1.1,
                    color: const Color(0xFF64748B),
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  '2-PLAYER GAME',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: LudoTextStyles.caption.copyWith(
                    fontSize: 9,
                    height: 1,
                    letterSpacing: 0.6,
                    fontWeight: FontWeight.w800,
                    color: const Color(0xFF475569),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// The glowing seat-colour bar on the pod's board-facing edge plus the
/// stem that bridges the gap to the slab.
class _Tether extends StatelessWidget {
  const _Tether({
    super.key,
    required this.color,
    required this.dim,
    required this.stemOnTop,
  });

  final Color color;
  final bool dim;

  /// Whether the stem points up (bottom pods) rather than down.
  final bool stemOnTop;

  @override
  Widget build(BuildContext context) {
    final bar = Container(
      width: 44,
      height: 5,
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(3),
        boxShadow: dim
            ? null
            : [BoxShadow(color: color.withValues(alpha: 0.85), blurRadius: 8)],
      ),
    );
    final stem = Padding(
      padding: const EdgeInsets.only(left: 20),
      child: Container(
        width: 4,
        height: vortexPodStemGap + 2,
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(2),
        ),
      ),
    );
    return Opacity(
      opacity: dim ? 0.25 : 1,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: stemOnTop ? [stem, bar] : [bar, stem],
      ),
    );
  }
}

/// The avatar, with a gold countdown ring while the seat is active.
class _Avatar extends StatelessWidget {
  const _Avatar({required this.data, required this.seat});

  final LudoSeatPodData data;
  final Color seat;

  @override
  Widget build(BuildContext context) {
    final showTimer = data.isActive && data.deadline != null;
    return SizedBox(
      width: _avatarOuter,
      height: _avatarOuter,
      child: Stack(
        clipBehavior: Clip.none,
        alignment: Alignment.center,
        children: [
          if (showTimer)
            SizedBox(
              width: _avatarOuter,
              height: _avatarOuter,
              child: CircularProgressIndicator(
                key: const Key('pod-countdown-ring'),
                value: data.remainingFraction,
                strokeWidth: 3,
                strokeCap: StrokeCap.round,
                color: _gold,
                backgroundColor: const Color(0x2EFFFFFF),
              ),
            )
          else
            Container(
              width: _avatarOuter - 2,
              height: _avatarOuter - 2,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: data.isActive ? _gold : seat,
                  width: 2,
                ),
              ),
            ),
          SizedBox(
            width: _avatarOuter - 9,
            height: _avatarOuter - 9,
            child: LudoAvatarArt(avatarId: data.avatarId),
          ),
          if (data.hasCaptured)
            Positioned(
              right: -3,
              bottom: -3,
              child: Container(
                key: const Key('capture-indicator-badge'),
                width: 15,
                height: 15,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: const Color(0xFF16A34A),
                  border: Border.all(
                    color: const Color(0xFF081434),
                    width: 1.5,
                  ),
                ),
                child: const Icon(Icons.check, size: 10, color: Colors.white),
              ),
            ),
        ],
      ),
    );
  }
}

class _SecondsChip extends StatelessWidget {
  const _SecondsChip({required this.seconds});

  final int seconds;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('pod-seconds-chip'),
      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
      decoration: BoxDecoration(
        color: _amber,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: _gold),
      ),
      child: Text(
        '${seconds}s',
        style: LudoTextStyles.caption.copyWith(
          fontSize: 9.5,
          height: 1.1,
          fontWeight: FontWeight.w900,
          color: const Color(0xFF1E1102),
        ),
      ),
    );
  }
}

class _YouChip extends StatelessWidget {
  const _YouChip();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
      decoration: BoxDecoration(
        color: const Color(0x2EFACC15),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: const Color(0x73FACC15)),
      ),
      child: Text(
        'YOU',
        style: LudoTextStyles.caption.copyWith(
          fontSize: 8.5,
          height: 1.15,
          fontWeight: FontWeight.w900,
          color: const Color(0xFFFEF08A),
        ),
      ),
    );
  }
}

/// Four diamonds, [count] of them lit in the seat colour, plus "n/4".
class _HomePips extends StatelessWidget {
  const _HomePips({required this.count, required this.color});

  final int count;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return FittedBox(
      fit: BoxFit.scaleDown,
      alignment: Alignment.centerLeft,
      child: Row(
        key: const Key('pod-home-pips'),
        mainAxisSize: MainAxisSize.min,
        children: [
          for (var i = 0; i < 4; i++)
            Padding(
              padding: const EdgeInsets.only(right: 4),
              child: Transform.rotate(
                angle: math.pi / 4,
                child: Container(
                  width: 7,
                  height: 7,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(2),
                    color: i < count ? color : const Color(0xFF0F204A),
                    border: Border.all(
                      color: i < count
                          ? Colors.white.withValues(alpha: 0.85)
                          : const Color(0xFF2A4684),
                    ),
                    boxShadow: i < count
                        ? [
                            BoxShadow(
                              color: color.withValues(alpha: 0.8),
                              blurRadius: 5,
                            ),
                          ]
                        : null,
                  ),
                ),
              ),
            ),
          Text(
            '$count/4',
            style: LudoTextStyles.caption.copyWith(
              fontSize: 9.5,
              height: 1,
              fontWeight: FontWeight.w800,
              color: count > 0
                  ? const Color(0xFFFEF08A)
                  : const Color(0xFF94A3B8),
            ),
          ),
        ],
      ),
    );
  }
}

/// The seat's last roll in a recessed well, or a dashed placeholder before
/// its first roll.
class _LastRoll extends StatelessWidget {
  const _LastRoll({required this.face, required this.seat, required this.hot});

  final int? face;
  final Color seat;
  final bool hot;

  @override
  Widget build(BuildContext context) {
    final face = this.face;
    if (face == null) {
      return Container(
        key: const Key('pod-last-roll-empty'),
        width: 30,
        height: 30,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: const Color(0x8C071028),
          borderRadius: BorderRadius.circular(9),
          border: Border.all(color: const Color(0x4D64748B)),
        ),
        child: Text(
          '-',
          style: LudoTextStyles.caption.copyWith(
            fontSize: 11,
            fontWeight: FontWeight.w800,
            color: const Color(0xFF475569),
          ),
        ),
      );
    }
    return Container(
      key: const Key('pod-last-roll'),
      width: 30,
      height: 30,
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFF102552), Color(0xFF091636)],
        ),
        borderRadius: BorderRadius.circular(9),
        border: Border.all(
          color: hot ? _gold : seat.withValues(alpha: 0.6),
          width: 1.5,
        ),
        boxShadow: hot
            ? [BoxShadow(color: _gold.withValues(alpha: 0.5), blurRadius: 8)]
            : null,
      ),
      child: CustomPaint(painter: _MiniDiePainter(face)),
    );
  }
}

class _MiniDiePainter extends CustomPainter {
  const _MiniDiePainter(this.face);

  final int face;

  @override
  void paint(Canvas canvas, Size size) {
    LudoDicePainter.paintFace(canvas, (Offset.zero & size).deflate(0.5), face);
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
          const Radius.circular(16),
        ),
      );
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5
      ..color = const Color(0x5764748B);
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
