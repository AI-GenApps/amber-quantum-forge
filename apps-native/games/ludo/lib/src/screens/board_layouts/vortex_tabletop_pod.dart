/// The Vortex Tabletop seat pod: a midnight glass plate with the seat's
/// avatar (a countdown ring that goes gold, amber, red, plus a seconds chip,
/// while it is the active seat; the local player's level badge on its
/// corner), name, status line (13 sp), the labelled home count ("1/4"), the
/// last roll as a mini die with a "You" chip or the seconds chip above it, and a
/// glowing seat-colour tether on the edge facing the board with a short stem
/// into the slab, so the pod reads as bolted to its own yard. An unused seat
/// is a dashed "Empty seat" plate with a dimmed tether.
library;

import 'package:flutter/material.dart';

import '../../game/ludo_board_geometry.dart' show ludoColorPalette;
import '../../game/ludo_board_view.dart' show LudoScreenCorner;
import '../../theme/ludo_text_styles.dart';
import '../../widgets/ludo_avatar_art.dart';
import '../../widgets/ludo_rolling_die.dart';
import '../../widgets/ludo_turn_countdown.dart';
import 'board_layout_chrome.dart';
import 'pod_parts.dart';

/// Pod height (dp).
const vortexPodHeight = 60.0;

/// Room (dp) between a pod's board-facing edge and the slab, crossed by the
/// tether stem.
const vortexPodStemGap = 10.0;

const _gold = Color(0xFFFDE047);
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
    final plate = SizedBox(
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
                            : seat.withValues(alpha: data.isYou ? 0.95 : 0.5),
                        width: active ? 2.5 : 1.5,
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
                          color: active
                              ? _gold.withValues(alpha: 0.5)
                              : seat.withValues(alpha: 0.16),
                          blurRadius: active ? 20 : 14,
                          spreadRadius: active ? 1 : 0,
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
        child: empty ? plate : data.countdown(announce: true, child: plate),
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
    if (data.showYouChip) return const PodYouChip(letterSpacing: 0.4);
    return null;
  }

  Widget _body(Color seat) {
    final chip = _chipSlot();
    return Padding(
      padding: const EdgeInsets.fromLTRB(6, 0, 7, 0),
      child: Row(
        children: [
          PodAvatarBadge(
            level: data.level,
            child: _Avatar(data: data, seat: seat),
          ),
          const SizedBox(width: 6),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  data.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: LudoTextStyles.bodyStrong.copyWith(
                    fontSize: 13,
                    height: 1.1,
                    color: const Color(0xFFF8FAFC),
                  ),
                ),
                PodStatusText(text: _statusLine, active: data.isActive),
                const SizedBox(height: 1),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: PodHomeCount(
                    count: data.tokensHome,
                    accent: _gold,
                    fontSize: 11.5,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 4),
          Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              ?chip,
              if (chip != null) const SizedBox(height: 3),
              _LastRoll(
                face: data.lastRoll,
                rollSerial: data.rollSerial,
                seat: seat,
                hot: data.isActive,
              ),
            ],
          ),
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
            const LudoCountdownRing(
              key: Key('pod-countdown-ring'),
              size: _avatarOuter,
              strokeWidth: 3,
              trackColor: Color(0x2EFFFFFF),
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

/// The seat's last roll in a recessed well, or a dashed placeholder before
/// its first roll.
class _LastRoll extends StatelessWidget {
  const _LastRoll({
    required this.face,
    required this.rollSerial,
    required this.seat,
    required this.hot,
  });

  final int? face;
  final int rollSerial;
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
      child: LudoRollingDie(
        throwScale: 0.5,
        castsShadow: false,
        face: face,
        rollSerial: rollSerial,
        inset: 0.5,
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
