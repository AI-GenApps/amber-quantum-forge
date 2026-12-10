/// The Orbit Arena seat pod (`.cx-pod` in the codex.html mockup): a midnight
/// panel with a jewel-coloured spine, a rounded-square avatar, name and
/// status, the seat's last roll as a mini die, and a footer with tokens home
/// plus (while active) a gold countdown and a thin timer bar. An unused seat
/// renders as a dashed "Empty seat" outline in the same place.
library;

import 'package:flutter/material.dart';

import '../../game/ludo_board_skin.dart';
import '../../game/ludo_dice_component.dart' show LudoDicePainter;
import '../../theme/ludo_text_styles.dart';
import '../../widgets/ludo_avatar_art.dart';
import 'board_layout_chrome.dart';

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
    final label = _semanticLabel();
    return Semantics(
      container: true,
      label: label,
      child: ExcludeSemantics(
        child: SizedBox(
          height: _height,
          child: data.isEmpty ? _empty(seat) : _filled(seat),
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
      if (data.isBot) return 'THINKING';
      return data.isLocal ? 'YOUR TURN' : 'PLAYING';
    }
    return data.isBot ? 'COMPUTER' : data.color.name.toUpperCase();
  }

  int? get _secondsLeft {
    if (!data.isActive || data.deadline == null) return null;
    return (data.remainingFraction * data.turnDuration.inSeconds).ceil();
  }

  Widget _filled(Color seat) {
    final active = data.isActive;
    final seconds = _secondsLeft;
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
        border: Border.all(color: active ? orbitGold : orbitLine),
        boxShadow: active
            ? [
                BoxShadow(
                  color: orbitGold.withValues(alpha: 0.28),
                  blurRadius: 14,
                  spreadRadius: 1,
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
              child: Column(
                children: [
                  Row(
                    children: [
                      _Avatar(
                        data: data,
                        seat: seat,
                        size: avatar,
                        badgeKey: const Key('capture-indicator-badge'),
                      ),
                      const SizedBox(width: 7),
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
                                color: orbitInk,
                              ),
                            ),
                            Text(
                              _statusLine,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: LudoTextStyles.caption.copyWith(
                                fontSize: 9,
                                height: 1.2,
                                letterSpacing: 1,
                                fontWeight: FontWeight.w800,
                                color: active ? orbitGold : seat,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (data.lastRoll != null) ...[
                        const SizedBox(width: 6),
                        _MiniDie(face: data.lastRoll!, skin: skin),
                      ],
                    ],
                  ),
                  const Spacer(),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Flexible(
                        child: Text(
                          '${data.tokensHome}/4 home',
                          key: const Key('pod-home-count'),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: _footStyle(orbitMuted),
                        ),
                      ),
                      const SizedBox(width: 4),
                      if (seconds != null)
                        Row(
                          key: const Key('orbit-pod-countdown'),
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.schedule_rounded,
                              size: 11,
                              color: orbitGold,
                            ),
                            const SizedBox(width: 2),
                            Text(
                              '${seconds}s',
                              style: _footStyle(orbitGold).copyWith(
                                fontSize: 10,
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                          ],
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
            if (seconds != null)
              Positioned(
                left: 10,
                right: 10,
                bottom: 0,
                height: 2,
                child: DecoratedBox(
                  decoration: const BoxDecoration(color: Color(0x15FFFFFF)),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: FractionallySizedBox(
                      key: const Key('orbit-pod-timer'),
                      widthFactor: data.remainingFraction,
                      heightFactor: 1,
                      child: const ColoredBox(color: orbitGold),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  TextStyle _footStyle(Color color) => LudoTextStyles.caption.copyWith(
    fontSize: 9,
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
  const _MiniDie({required this.face, required this.skin});

  final int face;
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
      child: CustomPaint(painter: _MiniDiePainter(face, skin.dice)),
    );
  }
}

class _MiniDiePainter extends CustomPainter {
  const _MiniDiePainter(this.face, this.style);

  final int face;
  final LudoDiceStyle style;

  @override
  void paint(Canvas canvas, Size size) {
    LudoDicePainter.paintFace(
      canvas,
      (Offset.zero & size).deflate(1),
      face,
      style: style,
    );
  }

  @override
  bool shouldRepaint(covariant _MiniDiePainter oldDelegate) =>
      oldDelegate.face != face || oldDelegate.style != style;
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
