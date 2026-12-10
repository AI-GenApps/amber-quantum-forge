/// Shared building blocks of the Astral Diamond seat widgets: text and panel
/// styles, the avatar with its countdown ring, home dots, last-roll die slot
/// and the dashed "Empty seat" placeholder.
library;

import 'package:flutter/material.dart';

import '../../game/ludo_board_skin.dart';
import '../../game/ludo_dice_component.dart' show LudoDicePainter;
import '../../theme/ludo_text_styles.dart';
import '../../theme/ludo_theme_tokens.dart';
import '../../widgets/ludo_avatar_art.dart';
import 'board_layout_chrome.dart';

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
  if (data.isEmpty) return '2P MODE';
  if (data.isActive) {
    if (data.isBot) return 'THINKING';
    return data.isLocal ? 'YOUR TURN' : 'PLAYING';
  }
  return data.isBot ? 'COMPUTER' : 'WAITING';
}

String astralSemanticLabel(LudoSeatPodData data) {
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

/// Whole seconds left on [data]'s turn clock (`null` when not counting).
int? astralSecondsLeft(LudoSeatPodData data) {
  if (!data.isActive || data.deadline == null) return null;
  return (data.turnDuration.inMilliseconds * data.remainingFraction / 1000)
      .ceil();
}

BoxDecoration astralPanel({
  required Color accent,
  required bool active,
  required BorderRadius radius,
}) => BoxDecoration(
  borderRadius: radius,
  gradient: const LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [_panelTop, _panelBottom],
  ),
  border: Border.all(
    color: active ? astralGold : accent.withValues(alpha: 0.7),
    width: 1.5,
  ),
  boxShadow: [
    const BoxShadow(
      color: Color(0x94020716),
      blurRadius: 12,
      offset: Offset(0, 5),
    ),
    BoxShadow(
      color: (active ? astralGold : accent).withValues(
        alpha: active ? 0.4 : 0.16,
      ),
      blurRadius: active ? 14 : 12,
      spreadRadius: active ? 1 : 0,
    ),
  ],
);

/// A circular avatar; while its turn is running a gold countdown ring
/// (key `astral-countdown-ring`) circles it, otherwise a seat-colour ring.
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
    return SizedBox(
      width: outer,
      height: outer,
      child: Stack(
        clipBehavior: Clip.none,
        alignment: Alignment.center,
        children: [
          if (timer)
            SizedBox(
              width: outer,
              height: outer,
              child: CircularProgressIndicator(
                key: const Key('astral-countdown-ring'),
                value: data.remainingFraction,
                strokeWidth: 3,
                strokeCap: StrokeCap.round,
                color: astralGold,
                backgroundColor: const Color(0x24FFFFFF),
              ),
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
    );
  }
}

/// Four glowing dots, [count] of them lit in [color] (tokens home).
class AstralHomeDots extends StatelessWidget {
  const AstralHomeDots({
    super.key,
    required this.count,
    required this.color,
    this.dot = 7,
  });

  final int count;
  final Color color;
  final double dot;

  @override
  Widget build(BuildContext context) {
    return Row(
      key: const Key('astral-home-dots'),
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < 4; i++)
          Container(
            width: dot,
            height: dot,
            margin: EdgeInsets.only(right: i == 3 ? 0 : 3),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: i < count ? color : const Color(0xFF09183B),
              border: Border.all(
                color: i < count
                    ? Colors.white.withValues(alpha: 0.8)
                    : const Color(0xFF2A4B8D),
                width: 1.1,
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
      ],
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
  });

  final int? face;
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
          : CustomPaint(painter: _DiePainter(face)),
    );
  }
}

class _DiePainter extends CustomPainter {
  const _DiePainter(this.face);

  final int face;

  @override
  void paint(Canvas canvas, Size size) =>
      LudoDicePainter.paintFace(canvas, Offset.zero & size, face);

  @override
  bool shouldRepaint(covariant _DiePainter old) => old.face != face;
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
