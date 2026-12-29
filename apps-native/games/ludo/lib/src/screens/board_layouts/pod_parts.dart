/// Small pieces every board layout's seat pod shares: the labelled home count
/// ("1/4" beside a home icon), the "You" chip, the local player's level badge
/// and the "+1" pop that plays when a token gets home or a capture is made.
library;

import 'package:flutter/material.dart';

import '../../theme/ludo_text_styles.dart';
import '../../theme/ludo_theme_tokens.dart';
import 'board_layout_chrome.dart';

/// The one screen-reader label every layout gives a seat's pod. It never
/// carries the ticking seconds (those are announced at 10 s and 5 s only).
String podSemanticLabel(LudoSeatPodData data) {
  if (data.isEmpty) return 'Empty seat';
  final base = data.tableStatus != null
      ? '${data.name}, ${data.tableStatus}'
      : data.isActive
      ? (data.isLocal ? '${data.name}, your move' : '${data.name}, playing')
      : data.isYou
      ? '${data.name}, you'
      : data.name;
  final extras = [
    if (data.level != null) 'level ${data.level}',
    if (data.hasCaptured) 'has captured',
    '${data.tokensHome} of 4 home',
  ];
  return '$base, ${extras.join(', ')}';
}

/// Readable label colour on the pods' navy plates (about 9:1).
const podMutedInk = Color(0xFFC9D2F5);

/// Pale gold label colour for the active seat's status line.
const podActiveInk = Color(0xFFFFE9A8);

/// A pod's status line ("Your turn", "Waiting", ...) at 13 sp. It shrinks to
/// fit a narrow pod rather than ellipsizing, so the words stay whole.
class PodStatusText extends StatelessWidget {
  const PodStatusText({
    super.key,
    required this.text,
    required this.active,
    this.activeInk = podActiveInk,
    this.size = 13,
  });

  final String text;
  final bool active;
  final Color activeInk;
  final double size;

  @override
  Widget build(BuildContext context) {
    return FittedBox(
      fit: BoxFit.scaleDown,
      alignment: Alignment.centerLeft,
      child: Text(
        text,
        maxLines: 1,
        style: LudoTextStyles.caption.copyWith(
          fontSize: size,
          height: 1.1,
          fontWeight: FontWeight.w800,
          color: active ? activeInk : podMutedInk,
        ),
      ),
    );
  }
}

/// The tokens-home count with its icon: a small house and "1/4", lit in
/// [accent] once any token is home. Key `pod-home-count`.
class PodHomeCount extends StatelessWidget {
  const PodHomeCount({
    super.key,
    required this.count,
    required this.accent,
    this.fontSize = 12,
    this.mutedInk = podMutedInk,
  });

  final int count;

  /// The colour of the icon and text once [count] is above zero.
  final Color accent;

  final double fontSize;

  /// The colour while no token is home yet.
  final Color mutedInk;

  @override
  Widget build(BuildContext context) {
    final lit = count > 0;
    final ink = lit ? accent : mutedInk;
    // Shrinks rather than overflows when the pod is narrow or the text is
    // scaled up.
    return FittedBox(
      key: const Key('pod-home-count'),
      fit: BoxFit.scaleDown,
      alignment: Alignment.centerLeft,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.home_rounded, size: fontSize + 2, color: ink),
          const SizedBox(width: 2),
          Text(
            '$count/4',
            maxLines: 1,
            style: LudoTextStyles.caption.copyWith(
              fontSize: fontSize,
              height: 1.1,
              fontWeight: FontWeight.w900,
              color: ink,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}

/// The "You" chip on the one local human's pod (never in Pass N Play).
/// Key `pod-you-chip`.
class PodYouChip extends StatelessWidget {
  const PodYouChip({
    super.key,
    this.label = 'You',
    this.fontSize = 10,
    this.letterSpacing,
  });

  final String label;
  final double fontSize;
  final double? letterSpacing;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('pod-you-chip'),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1.5),
      decoration: BoxDecoration(
        color: const Color(0x38FFC93C),
        borderRadius: BorderRadius.circular(LudoThemeTokens.radiusPill),
        border: Border.all(color: const Color(0x99FFC93C)),
      ),
      child: Text(
        label,
        maxLines: 1,
        style: LudoTextStyles.caption.copyWith(
          fontSize: fontSize,
          height: 1.15,
          letterSpacing: letterSpacing,
          fontWeight: FontWeight.w900,
          color: const Color(0xFFFFE9A8),
        ),
      ),
    );
  }
}

/// A small gold disc with the local player's level, for the avatar's corner.
/// Key `pod-level-badge`; [level] is only ever the local player's own,
/// synced value (see `LudoSeatPodData.level`).
class PodLevelBadge extends StatelessWidget {
  const PodLevelBadge({
    super.key,
    required this.level,
    this.size = 16,
    this.rim = LudoThemeTokens.backgroundDeepBlue,
  });

  final int level;
  final double size;

  /// The plate colour behind the badge, for its outline.
  final Color rim;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('pod-level-badge'),
      constraints: BoxConstraints(minWidth: size, minHeight: size),
      padding: const EdgeInsets.symmetric(horizontal: 3),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: LudoThemeTokens.gold,
        borderRadius: BorderRadius.circular(size),
        border: Border.all(color: rim, width: 1.5),
      ),
      child: Text(
        '$level',
        maxLines: 1,
        style: TextStyle(
          fontFamily: LudoThemeTokens.fontDisplay,
          fontSize: size * 0.62,
          height: 1,
          color: LudoThemeTokens.textOutline,
        ),
      ),
    );
  }
}

/// An avatar with the local player's level badge pinned to its top-left
/// corner (nothing extra when [level] is `null`).
class PodAvatarBadge extends StatelessWidget {
  const PodAvatarBadge({
    super.key,
    required this.child,
    required this.level,
    this.levelSize = 16,
    this.levelRim = LudoThemeTokens.backgroundDeepBlue,
  });

  /// The avatar (with its ring) the level badge sits on.
  final Widget child;

  /// The local player's synced level, or `null` for no badge.
  final int? level;

  final double levelSize;
  final Color levelRim;

  @override
  Widget build(BuildContext context) {
    final level = this.level;
    if (level == null) return child;
    return Stack(
      clipBehavior: Clip.none,
      children: [
        child,
        Positioned(
          left: -3,
          top: -3,
          child: PodLevelBadge(level: level, size: levelSize, rim: levelRim),
        ),
      ],
    );
  }
}

/// The "+1" pop: a small pill that rises and fades over a pod each time the
/// seat's [serial] goes up (a token got home, or a capture was made). Mounts
/// quiet (never plays for a pre-existing count) and plays nothing under
/// reduced motion. Place it inside the pod's `Stack`, e.g. in a
/// `Positioned`.
class PodPop extends StatefulWidget {
  const PodPop({
    super.key,
    required this.serial,
    required this.kind,
    required this.reducedMotion,
  });

  final int serial;
  final LudoPodPopKind? kind;
  final bool reducedMotion;

  @override
  State<PodPop> createState() => _PodPopState();
}

class _PodPopState extends State<PodPop> with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  );

  /// The kind the running pop shows, kept so a newer serial can't change a
  /// pop mid-flight.
  LudoPodPopKind _shown = LudoPodPopKind.home;

  @override
  void didUpdateWidget(PodPop oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.serial > oldWidget.serial &&
        !widget.reducedMotion &&
        widget.kind != null) {
      _shown = widget.kind!;
      _controller.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: AnimatedBuilder(
        animation: _controller,
        builder: (context, _) {
          if (_controller.status != AnimationStatus.forward) {
            return const SizedBox.shrink();
          }
          final t = _controller.value;
          // Pops in over the first 18 %, holds, then fades over the last 40 %.
          final scale = Curves.easeOutBack.transform(
            (t / 0.18).clamp(0.0, 1.0),
          );
          final fade = t < 0.6 ? 1.0 : 1 - (t - 0.6) / 0.4;
          final home = _shown == LudoPodPopKind.home;
          return Opacity(
            opacity: fade.clamp(0.0, 1.0),
            child: Transform.translate(
              offset: Offset(0, -10 * Curves.easeOut.transform(t)),
              child: Transform.scale(
                scale: 0.6 + 0.4 * scale,
                child: Container(
                  key: Key(home ? 'pod-pop-home' : 'pod-pop-capture'),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 6,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    color: home
                        ? LudoThemeTokens.seatGreen
                        : LudoThemeTokens.gold,
                    borderRadius: BorderRadius.circular(
                      LudoThemeTokens.radiusPill,
                    ),
                    border: Border.all(color: Colors.white, width: 1.2),
                    boxShadow: const [
                      BoxShadow(color: Color(0x66000000), blurRadius: 4),
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        home ? Icons.home_rounded : Icons.bolt_rounded,
                        size: 12,
                        color: home
                            ? Colors.white
                            : LudoThemeTokens.textOutline,
                      ),
                      const SizedBox(width: 2),
                      Text(
                        home ? '+1' : 'Capture',
                        maxLines: 1,
                        style: LudoTextStyles.caption.copyWith(
                          fontSize: 11,
                          height: 1.1,
                          fontWeight: FontWeight.w900,
                          color: home
                              ? Colors.white
                              : LudoThemeTokens.textOutline,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
