/// The Vortex Tabletop "thumb cockpit": a curved gold-edged dock under the
/// board with a turn tag and countdown bar, a home-run race card, the big
/// roll pad in a gold ring, and the move-feed card. Everything shown comes
/// from `LudoBoardChromeData`; there are no chat or emote controls.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../game/ludo_board_geometry.dart' show ludoColorPalette;
import '../../game/ludo_board_view.dart' show LudoScreenCorner;
import '../../theme/ludo_text_styles.dart';
import '../../widgets/dice_zone.dart';
import '../../widgets/ludo_turn_countdown.dart';
import 'board_layout_chrome.dart';

/// Smallest dock height (dp) the layout reserves.
const vortexDockMinHeight = 150.0;

/// Tallest the dock grows (dp) before the layout centres it instead.
const vortexDockMaxHeight = 216.0;

const _gold = Color(0xFFFDE047);
const _amber = Color(0xFFF59E0B);
const _edge = Color(0xFFEAB308);
const _cardHeight = 100.0;

/// The cockpit dock for [data].
class VortexTabletopDock extends StatelessWidget {
  const VortexTabletopDock({super.key, required this.data});

  final LudoBoardChromeData data;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('vortex-dock'),
      decoration: BoxDecoration(
        borderRadius: const BorderRadius.only(
          topLeft: Radius.elliptical(64, 26),
          topRight: Radius.elliptical(64, 26),
          bottomLeft: Radius.circular(24),
          bottomRight: Radius.circular(24),
        ),
        gradient: const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xF5102558), Color(0xFA07112E)],
        ),
        border: Border.all(color: _edge, width: 2),
        boxShadow: const [
          BoxShadow(
            color: Color(0xB8030914),
            blurRadius: 26,
            offset: Offset(0, -8),
          ),
          BoxShadow(
            color: Color(0x99000000),
            blurRadius: 22,
            offset: Offset(0, 10),
          ),
        ],
      ),
      padding: const EdgeInsets.fromLTRB(11, 12, 11, 9),
      child: LayoutBuilder(
        builder: (context, constraints) {
          // Timer row 22 + gap 6; the rest is the controls row.
          final controlsHeight = math.max(76.0, constraints.maxHeight - 22 - 6);
          final hub = math.min(controlsHeight, 124.0);
          final pad = hub - 14;
          final cardHeight = math.min(_cardHeight, controlsHeight);
          return Column(
            children: [
              _TimerRow(data: data),
              const SizedBox(height: 6),
              Expanded(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Expanded(
                      child: _RaceCard(data: data, height: cardHeight),
                    ),
                    const SizedBox(width: 6),
                    _RollHub(data: data, hub: hub, pad: pad),
                    const SizedBox(width: 6),
                    Expanded(
                      child: _FeedCard(data: data, height: cardHeight),
                    ),
                  ],
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

/// Turn tag plus (when the turn is timed) the countdown bar, which goes gold,
/// amber and red as the turn runs out. The bar and seconds are the only parts
/// that repaint each second.
class _TimerRow extends StatelessWidget {
  const _TimerRow({required this.data});

  final LudoBoardChromeData data;

  @override
  Widget build(BuildContext context) {
    final pod = data.activePod;
    final seat = pod == null
        ? const Color(0xFF64748B)
        : ludoColorPalette[pod.color]!;
    final label = pod == null
        ? 'MATCH OVER'
        : pod.isLocal
        ? 'YOUR TURN'
        : "${pod.name.toUpperCase()}'S TURN";
    final timed = pod != null && pod.deadline != null;
    final row = SizedBox(
      height: 22,
      child: Row(
        children: [
          Flexible(
            flex: timed ? 0 : 1,
            child: Container(
              key: const Key('vortex-turn-tag'),
              constraints: const BoxConstraints(maxWidth: 150),
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(999),
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Color.lerp(seat, Colors.white, 0.12)!,
                    Color.lerp(seat, Colors.black, 0.35)!,
                  ],
                ),
                border: Border.all(color: Color.lerp(seat, Colors.white, 0.6)!),
                boxShadow: [
                  BoxShadow(color: seat.withValues(alpha: 0.55), blurRadius: 9),
                ],
              ),
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: LudoTextStyles.caption.copyWith(
                  fontSize: 10,
                  height: 1.1,
                  letterSpacing: 0.6,
                  fontWeight: FontWeight.w900,
                  color: Colors.white,
                ),
              ),
            ),
          ),
          if (timed) ...[
            const SizedBox(width: 8),
            Expanded(
              child: Container(
                key: const Key('vortex-timer-bar'),
                height: 8,
                padding: const EdgeInsets.all(1),
                decoration: BoxDecoration(
                  color: const Color(0xFF07122E),
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: const Color(0x4DFBBF24)),
                ),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: LudoCountdownBuilder(
                    builder: (context, snapshot) => FractionallySizedBox(
                      widthFactor: snapshot.active
                          ? snapshot.fraction.clamp(0.0, 1.0)
                          : 1,
                      heightFactor: 1,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(999),
                          color: snapshot.color,
                          boxShadow: [
                            BoxShadow(
                              color: snapshot.color.withValues(alpha: 0.85),
                              blurRadius: 8,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(width: 8),
            LudoCountdownBuilder(
              builder: (context, snapshot) => Text(
                '${snapshot.secondsLeft}s',
                key: const Key('vortex-timer-seconds'),
                style: LudoTextStyles.caption.copyWith(
                  fontSize: 12.5,
                  height: 1,
                  fontWeight: FontWeight.w900,
                  color: snapshot.color,
                ),
              ),
            ),
          ] else
            const Spacer(),
        ],
      ),
    );
    return pod == null ? row : pod.countdown(child: row);
  }
}

/// Shared chrome of the two side cards.
class _CardShell extends StatelessWidget {
  const _CardShell({
    required this.height,
    required this.title,
    required this.child,
  });

  final double height;
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: height,
      padding: const EdgeInsets.fromLTRB(8, 7, 8, 7),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(15),
        gradient: const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xF00B1B44), Color(0xF5060F2A)],
        ),
        border: Border.all(color: const Color(0x5738BDF8), width: 1.2),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            maxLines: 1,
            style: LudoTextStyles.caption.copyWith(
              fontSize: 8.5,
              height: 1,
              letterSpacing: 0.8,
              fontWeight: FontWeight.w900,
              color: const Color(0xFF7DD3FC),
            ),
          ),
          const SizedBox(height: 6),
          Expanded(child: child),
        ],
      ),
    );
  }
}

/// Home-run race: one bar per seated colour showing tokens home out of 4.
class _RaceCard extends StatelessWidget {
  const _RaceCard({required this.data, required this.height});

  final LudoBoardChromeData data;
  final double height;

  @override
  Widget build(BuildContext context) {
    const order = [
      LudoScreenCorner.bottomLeft,
      LudoScreenCorner.bottomRight,
      LudoScreenCorner.topLeft,
      LudoScreenCorner.topRight,
    ];
    final seated = [
      for (final corner in order)
        if (!data.podAt(corner).isEmpty) data.podAt(corner),
    ]..sort((a, b) => b.tokensHome.compareTo(a.tokensHome));
    return _CardShell(
      height: height,
      title: 'HOME RUN',
      child: Column(
        key: const Key('vortex-race'),
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        children: [for (final pod in seated) _RaceRow(pod: pod)],
      ),
    );
  }
}

class _RaceRow extends StatelessWidget {
  const _RaceRow({required this.pod});

  final LudoSeatPodData pod;

  @override
  Widget build(BuildContext context) {
    final seat = ludoColorPalette[pod.color]!;
    return Row(
      children: [
        Container(
          width: 6,
          height: 6,
          decoration: BoxDecoration(color: seat, shape: BoxShape.circle),
        ),
        const SizedBox(width: 5),
        Expanded(
          child: Container(
            height: 5,
            decoration: BoxDecoration(
              color: const Color(0xFF0A183D),
              borderRadius: BorderRadius.circular(999),
            ),
            child: Align(
              alignment: Alignment.centerLeft,
              child: FractionallySizedBox(
                widthFactor: (pod.tokensHome / 4).clamp(0.0, 1.0),
                heightFactor: 1,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: seat,
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(width: 5),
        Text(
          '${pod.tokensHome}/4',
          style: LudoTextStyles.caption.copyWith(
            fontSize: 9,
            height: 1,
            fontWeight: FontWeight.w800,
            color: const Color(0xFFCBD5E1),
          ),
        ),
      ],
    );
  }
}

/// The last-move / next-action line.
class _FeedCard extends StatelessWidget {
  const _FeedCard({required this.data, required this.height});

  final LudoBoardChromeData data;
  final double height;

  @override
  Widget build(BuildContext context) {
    final message = data.feedMessage;
    return _CardShell(
      height: height,
      title: 'FEED',
      child: Align(
        alignment: Alignment.topLeft,
        child: Text(
          message ?? '-',
          key: message == null ? null : const Key('board-feed'),
          maxLines: 4,
          overflow: TextOverflow.ellipsis,
          style: LudoTextStyles.caption.copyWith(
            fontSize: 11,
            height: 1.25,
            fontWeight: FontWeight.w800,
            color: const Color(0xFFE2E8F0),
          ),
        ),
      ),
    );
  }
}

/// The roll pad in a gold ring with a "tap to roll" tag while it is live.
class _RollHub extends StatelessWidget {
  const _RollHub({required this.data, required this.hub, required this.pad});

  final LudoBoardChromeData data;
  final double hub;
  final double pad;

  @override
  Widget build(BuildContext context) {
    final tag = data.canRoll
        ? 'TAP TO ROLL'
        : data.rolling
        ? 'ROLLING'
        : null;
    return SizedBox(
      width: hub,
      height: hub,
      child: Stack(
        clipBehavior: Clip.none,
        alignment: Alignment.center,
        children: [
          Positioned.fill(
            child: IgnorePointer(
              child: CustomPaint(painter: _RingPainter(live: data.canRoll)),
            ),
          ),
          KeyedSubtree(
            key: data.diceAnchors?.pad,
            child: DiceZone(
              padSize: pad,
              enabled: data.canRoll,
              lastRoll: data.currentRoll ?? data.activePod?.lastRoll,
              rollSerial: data.rollSerial,
              onRoll: data.onRoll,
            ),
          ),
          if (tag != null)
            Positioned(
              bottom: -6,
              child: IgnorePointer(
                child: Container(
                  key: const Key('vortex-roll-tag'),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    color: _amber,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: _gold, width: 1.5),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x73000000),
                        blurRadius: 6,
                        offset: Offset(0, 3),
                      ),
                    ],
                  ),
                  child: Text(
                    tag,
                    style: LudoTextStyles.caption.copyWith(
                      fontSize: 9,
                      height: 1.1,
                      letterSpacing: 0.4,
                      fontWeight: FontWeight.w900,
                      color: const Color(0xFF1E1102),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// A thin gold ring with tick marks around the roll pad.
class _RingPainter extends CustomPainter {
  const _RingPainter({required this.live});

  final bool live;

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    final radius = size.shortestSide / 2 - 1.5;
    if (live) {
      canvas.drawCircle(
        center,
        radius,
        Paint()
          ..color = _gold.withValues(alpha: 0.35)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 5
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6),
      );
    }
    canvas.drawCircle(
      center,
      radius,
      Paint()
        ..color = _gold.withValues(alpha: live ? 0.85 : 0.4)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2,
    );
    final tick = Paint()
      ..color = _gold.withValues(alpha: live ? 0.7 : 0.3)
      ..strokeWidth = 1.5
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < 24; i++) {
      final angle = i * math.pi / 12;
      final dir = Offset(math.cos(angle), math.sin(angle));
      canvas.drawLine(
        center + dir * (radius - 5),
        center + dir * (radius - 2.5),
        tick,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _RingPainter oldDelegate) =>
      oldDelegate.live != live;
}
