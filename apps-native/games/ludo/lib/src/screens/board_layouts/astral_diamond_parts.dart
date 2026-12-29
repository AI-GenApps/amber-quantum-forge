/// Shared building blocks of the Astral Diamond seat widgets: text and panel
/// styles, the avatar with its countdown ring and level badge, last-roll die
/// slot and the dashed "Empty seat" placeholder.
library;

import 'package:flutter/material.dart';

import '../../game/ludo_board_skin.dart';
import '../../theme/ludo_text_styles.dart';
import '../../theme/ludo_theme_tokens.dart';
import '../../widgets/ludo_avatar_art.dart';
import '../../widgets/ludo_rolling_die.dart';
import '../../widgets/ludo_turn_countdown.dart';
import 'board_layout_chrome.dart';
import 'pod_parts.dart';

const astralInk = Color(0xFF050E2A);
const _panelTop = Color(0xF20F2454);
const _panelBottom = Color(0xF707112E);
const astralGold = Color(0xFFFACC15);
const astralMuted = Color(0xFF94A3B8);

TextStyle astralText(
  double size,
  Color color, {
  FontWeight? weight,
  double? ls,
}) => LudoTextStyles.caption.copyWith(
  fontSize: size,
  height: 1.1,
  fontWeight: weight ?? FontWeight.w800,
  color: color,
  letterSpacing: ls,
);

/// The status line under a seat's name.
String astralStatusOf(LudoSeatPodData data) {
  if (data.tableStatus != null) return data.tableStatus!;
  if (data.isEmpty) return '2P MODE';
  if (data.isActive) {
    if (data.isBot) return 'Thinking';
    return data.isLocal ? 'Your turn' : 'Playing';
  }
  return data.isBot ? 'Computer' : 'Waiting';
}

/// A status line at 13 sp that shrinks to fit a narrow pod instead of
/// ellipsizing.
class AstralStatus extends StatelessWidget {
  const AstralStatus({
    super.key,
    required this.data,
    this.alignment = Alignment.centerLeft,
    this.size = 13,
  });

  final LudoSeatPodData data;
  final AlignmentGeometry alignment;
  final double size;

  @override
  Widget build(BuildContext context) {
    return FittedBox(
      fit: BoxFit.scaleDown,
      alignment: alignment,
      child: Text(
        astralStatusOf(data),
        maxLines: 1,
        style: astralText(size, data.isActive ? podActiveInk : podMutedInk),
      ),
    );
  }
}

BoxDecoration astralPanel({
  required Color accent,
  required bool active,
  required BorderRadius radius,
  bool local = false,
}) => BoxDecoration(
  borderRadius: radius,
  gradient: const LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [_panelTop, _panelBottom],
  ),
  // Active: a thick gold frame and glow. Inactive: a thin frame, brighter in
  // the seat colour on the local player's own card.
  border: Border.all(
    color: active ? astralGold : accent.withValues(alpha: local ? 0.95 : 0.55),
    width: active ? 2.5 : 1.5,
  ),
  boxShadow: [
    const BoxShadow(
      color: Color(0x94020716),
      blurRadius: 12,
      offset: Offset(0, 5),
    ),
    BoxShadow(
      color: (active ? astralGold : accent).withValues(
        alpha: active ? 0.55 : 0.14,
      ),
      blurRadius: active ? 16 : 12,
      spreadRadius: active ? 2 : 0,
    ),
  ],
);

/// A circular avatar; while its turn is running a countdown ring (key
/// `astral-countdown-ring`: gold, amber, red) circles it, otherwise a
/// seat-colour ring. The local player's level badge sits on its corner.
class AstralAvatar extends StatelessWidget {
  const AstralAvatar({
    super.key,
    required this.data,
    required this.style,
    required this.size,
  });

  final LudoSeatPodData data;
  final LudoSeatStyle style;
  final double size;

  @override
  Widget build(BuildContext context) {
    final outer = size + 8;
    final timer = data.isActive && data.deadline != null;
    return PodAvatarBadge(
      level: data.level,
      levelSize: size < 30 ? 13 : 16,
      levelRim: astralInk,
      child: SizedBox(
        width: outer,
        height: outer,
        child: Stack(
          clipBehavior: Clip.none,
          alignment: Alignment.center,
          children: [
            if (timer)
              LudoCountdownRing(
                key: const Key('astral-countdown-ring'),
                size: outer,
                strokeWidth: 3,
                trackColor: const Color(0x24FFFFFF),
              )
            else
              Container(
                width: outer - 2,
                height: outer - 2,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: data.isActive ? astralGold : style.lightShade(),
                    width: 2,
                  ),
                ),
              ),
            Container(
              width: size - 2,
              height: size - 2,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  center: const Alignment(-0.3, -0.4),
                  colors: [style.lightShade(), style.darkShade()],
                ),
              ),
              child: ClipOval(child: LudoAvatarArt(avatarId: data.avatarId)),
            ),
            if (data.hasCaptured)
              Positioned(
                right: -1,
                bottom: -1,
                child: Container(
                  key: const Key('astral-capture-badge'),
                  width: 14,
                  height: 14,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: LudoThemeTokens.seatGreen,
                    border: Border.all(color: astralInk, width: 1.5),
                  ),
                  child: const Icon(Icons.check, size: 9, color: Colors.white),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// A seat's last roll as a die face in a small dark slot.
class AstralDieSlot extends StatelessWidget {
  const AstralDieSlot({
    super.key,
    required this.face,
    required this.size,
    required this.accent,
    this.rollSerial = 0,
  });

  final int? face;

  /// Bumped for every roll of this seat; a change makes the die tumble.
  final int rollSerial;
  final double size;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    final face = this.face;
    return Container(
      key: const Key('astral-last-roll'),
      width: size,
      height: size,
      padding: EdgeInsets.all(size * 0.14),
      decoration: BoxDecoration(
        color: const Color(0xFF081534),
        borderRadius: BorderRadius.circular(size * 0.3),
        border: Border.all(
          color: face == null
              ? const Color(0x55647B9B)
              : accent.withValues(alpha: 0.7),
          width: 1.2,
        ),
      ),
      child: face == null
          ? Center(
              child: Text(
                '-',
                style: astralText(size * 0.45, const Color(0xFF475569)),
              ),
            )
          : LudoRollingDie(
              throwScale: 0.5,
              castsShadow: false,
              face: face,
              rollSerial: rollSerial,
            ),
    );
  }
}

class _DashedPainter extends CustomPainter {
  const _DashedPainter(this.radius);

  final BorderRadius radius;

  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..addRRect(radius.toRRect((Offset.zero & size).deflate(0.75)));
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5
      ..color = const Color(0x5C647B9B);
    for (final metric in path.computeMetrics()) {
      var d = 0.0;
      while (d < metric.length) {
        canvas.drawPath(metric.extractPath(d, d + 5), paint);
        d += 9;
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DashedPainter old) => old.radius != radius;
}

/// A dim dashed "Empty seat" placeholder.
class AstralEmptySeat extends StatelessWidget {
  const AstralEmptySeat({
    super.key,
    required this.radius,
    required this.horizontal,
  });

  final BorderRadius radius;
  final bool horizontal;

  @override
  Widget build(BuildContext context) {
    final ring = Container(
      width: horizontal ? 34 : 22,
      height: horizontal ? 34 : 22,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: const Color(0xFF46579F), width: 1.4),
      ),
      child: Text('+', style: astralText(14, const Color(0xFF5B6BB0))),
    );
    final name = Text(
      'Empty seat',
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: astralText(horizontal ? 13 : 11, const Color(0xFF7D8BC9)),
    );
    final tag = Text(
      '2P MODE',
      style: astralText(8.5, const Color(0xFF56669F), ls: 0.5),
    );
    return Container(
      key: const Key('astral-empty-seat'),
      decoration: BoxDecoration(
        borderRadius: radius,
        color: const Color(0x590A1534),
      ),
      child: CustomPaint(
        painter: _DashedPainter(radius),
        child: horizontal
            ? Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                child: Row(
                  children: [
                    ring,
                    const SizedBox(width: 8),
                    Flexible(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [name, const SizedBox(height: 2), tag],
                      ),
                    ),
                  ],
                ),
              )
            : Center(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [ring, const SizedBox(height: 4), name, tag],
                  ),
                ),
              ),
      ),
    );
  }
}
