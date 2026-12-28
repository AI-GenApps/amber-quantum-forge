/// The results screen's finish-order widgets: a code-drawn podium for the
/// top three seats (top two in a two-player match) and a pill row for 4th
/// place. Entirely drawn in code, no bitmap art.
///
/// The podium rises once, driven by the [Animation] the caller passes in
/// (the results screen's one-shot entrance controller). Nothing here loops,
/// so `pumpAndSettle` settles; under reduced motion the caller hands in an
/// animation that already sits at `1.0`.
library;

import 'package:flutter/material.dart';

import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import 'ludo_avatar.dart' show LudoAvatarView;
import 'ludo_badge.dart';
import 'ludo_panel.dart';

const _minTapTarget = 48.0;

/// "1st", "2nd", "3rd", "4th" for a 1-based finish [rank].
String ludoOrdinal(int rank) {
  switch (rank) {
    case 1:
      return '1st';
    case 2:
      return '2nd';
    case 3:
      return '3rd';
    default:
      return '${rank}th';
  }
}

/// One seat's line in the finish order.
@immutable
class LudoResultsEntry {
  const LudoResultsEntry({
    required this.seat,
    required this.rank,
    required this.name,
    required this.avatarId,
    required this.seatColor,
    required this.tokensHome,
    required this.tokensTotal,
    required this.isLocal,
  });

  final int seat;

  /// 1-based finish rank.
  final int rank;
  final String name;
  final String avatarId;

  /// The seat's board colour, used for the avatar ring.
  final Color seatColor;

  /// Tokens this seat brought home, out of [tokensTotal]; both read from
  /// the finished match state.
  final int tokensHome;
  final int tokensTotal;

  /// Whether this is the one local player. Always `false` when several
  /// humans share the device (Pass N Play).
  final bool isLocal;

  /// The identity's own name already reads "You", so the separate marker
  /// pill would only repeat it.
  bool get nameIsYou => name.trim().toLowerCase() == 'you';

  String get semanticLabel =>
      '${ludoOrdinal(rank)} place: $name'
      '${isLocal && !nameIsYou ? ', you' : ''}';
}

const _gold = [LudoThemeTokens.gold, LudoThemeTokens.goldDeep];
const _silver = [Color(0xFFD8DFEE), Color(0xFF8E9AB5)];
const _bronze = [Color(0xFFE0955A), Color(0xFF9A5A26)];

List<Color> _stepColors(int rank) => switch (rank) {
  1 => _gold,
  2 => _silver,
  _ => _bronze,
};

double _stepHeight(int rank) => switch (rank) {
  1 => 104,
  2 => 78,
  _ => 58,
};

double _avatarSize(int rank) => rank == 1 ? 64 : 52;

/// Where on the entrance timeline each place's step rises.
({double begin, double end}) _stepWindow(int rank) => switch (rank) {
  3 => (begin: 0.0, end: 0.5),
  2 => (begin: 0.12, end: 0.62),
  _ => (begin: 0.25, end: 0.8),
};

double _phase(
  Animation<double> animation,
  double begin,
  double end,
  Curve curve,
) => Interval(begin, end, curve: curve).transform(animation.value);

/// The podium for the top three entries of [entries] (rank order, first
/// place first). A two-player match shows two steps.
class LudoResultsPodium extends StatelessWidget {
  const LudoResultsPodium({
    super.key,
    required this.entries,
    required this.animation,
  });

  /// Finish order, winner first. Only the first three are drawn.
  final List<LudoResultsEntry> entries;

  /// One-shot `0.0` to `1.0` entrance progress.
  final Animation<double> animation;

  @override
  Widget build(BuildContext context) {
    final top = entries.take(3).toList();
    // Visual order: 2nd, 1st, 3rd (the winner in the middle).
    final visual = <LudoResultsEntry>[
      if (top.length > 1) top[1],
      top[0],
      if (top.length > 2) top[2],
    ];
    final row = Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        for (final entry in visual)
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4),
              child: _PodiumColumn(
                key: ValueKey('results-rank-${entry.seat}'),
                entry: entry,
                animation: animation,
              ),
            ),
          ),
      ],
    );
    if (top.length > 2) return row;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 260),
        child: row,
      ),
    );
  }
}

class _PodiumColumn extends StatelessWidget {
  const _PodiumColumn({
    super.key,
    required this.entry,
    required this.animation,
  });

  final LudoResultsEntry entry;
  final Animation<double> animation;

  @override
  Widget build(BuildContext context) {
    final rank = entry.rank;
    final window = _stepWindow(rank);
    final stepColors = _stepColors(rank);
    return Semantics(
      label: entry.semanticLabel,
      excludeSemantics: true,
      child: AnimatedBuilder(
        animation: animation,
        builder: (context, _) {
          final rise = _phase(
            animation,
            window.begin,
            window.end,
            Curves.easeOutCubic,
          );
          final reveal = _phase(
            animation,
            (window.end - 0.2).clamp(0.0, 1.0),
            (window.end + 0.15).clamp(0.0, 1.0),
            Curves.easeOut,
          );
          final crown = _phase(animation, 0.78, 1.0, Curves.easeOutBack);
          final stepHeight = _stepHeight(rank);
          return Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // The avatar block rides on top of the rising step: it is laid
              // out at the step's final height and painted lower until the
              // step has risen, so the podium's size never changes while it
              // animates.
              Transform.translate(
                offset: Offset(0, (1 - rise) * stepHeight),
                child: Opacity(
                  opacity: reveal.clamp(0.0, 1.0),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (rank == 1)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 2),
                          child: Transform.scale(
                            scale: crown.clamp(0.0, 1.3),
                            child: const SizedBox(
                              width: 36,
                              height: 26,
                              child: CustomPaint(painter: _CrownPainter()),
                            ),
                          ),
                        )
                      else
                        const SizedBox(height: 28),
                      _AvatarAndName(entry: entry),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 6),
              SizedBox(
                height: stepHeight,
                child: Align(
                  alignment: Alignment.bottomCenter,
                  child: SizedBox(
                    height: stepHeight * rise.clamp(0.0, 1.0),
                    child: ClipRect(
                      child: OverflowBox(
                        alignment: Alignment.topCenter,
                        minHeight: 0,
                        maxHeight: stepHeight,
                        child: SizedBox(
                          height: stepHeight,
                          width: double.infinity,
                          child: DecoratedBox(
                            decoration: BoxDecoration(
                              borderRadius: const BorderRadius.vertical(
                                top: Radius.circular(LudoThemeTokens.radiusSm),
                              ),
                              border: Border.all(
                                color: LudoThemeTokens.textOutline,
                                width: 2,
                              ),
                              gradient: LinearGradient(
                                begin: Alignment.topCenter,
                                end: Alignment.bottomCenter,
                                colors: stepColors,
                              ),
                            ),
                            child: Align(
                              alignment: Alignment.topCenter,
                              child: Padding(
                                padding: const EdgeInsets.only(top: 8),
                                child: FittedBox(
                                  fit: BoxFit.scaleDown,
                                  child: Text(
                                    ludoOrdinal(rank),
                                    style: LudoTextStyles.displaySmall.copyWith(
                                      color: LudoThemeTokens.textOutline,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _AvatarAndName extends StatelessWidget {
  const _AvatarAndName({required this.entry});

  final LudoResultsEntry entry;

  @override
  Widget build(BuildContext context) {
    final size = _avatarSize(entry.rank);
    final local = entry.isLocal;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Stack(
          clipBehavior: Clip.none,
          alignment: Alignment.center,
          children: [
            Container(
              key: local ? ValueKey('results-you-marker-${entry.seat}') : null,
              padding: const EdgeInsets.all(3),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: local ? LudoThemeTokens.gold : entry.seatColor,
                  width: local ? 3 : 2,
                ),
                boxShadow: local
                    ? const [
                        BoxShadow(
                          color: Color(0x99FFC93C),
                          blurRadius: 10,
                          spreadRadius: 1,
                        ),
                      ]
                    : null,
              ),
              child: LudoAvatarView(avatarId: entry.avatarId, size: size),
            ),
            if (local && !entry.nameIsYou)
              Positioned(
                bottom: -8,
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 1,
                  ),
                  decoration: BoxDecoration(
                    color: LudoThemeTokens.gold,
                    borderRadius: BorderRadius.circular(
                      LudoThemeTokens.radiusPill,
                    ),
                    border: Border.all(
                      color: LudoThemeTokens.textOutline,
                      width: 1.5,
                    ),
                  ),
                  child: Text(
                    'YOU',
                    style: LudoTextStyles.caption.copyWith(
                      color: LudoThemeTokens.textOutline,
                      fontWeight: FontWeight.w900,
                      fontSize: 10,
                      height: 1.2,
                    ),
                  ),
                ),
              ),
          ],
        ),
        SizedBox(height: local && !entry.nameIsYou ? 12 : 6),
        Text(
          entry.name,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          textAlign: TextAlign.center,
          style: LudoTextStyles.bodyStrong.copyWith(
            fontSize: 14,
            color: local ? LudoThemeTokens.gold : LudoThemeTokens.textOnDark,
          ),
        ),
        Text(
          '${entry.tokensHome}/${entry.tokensTotal} home',
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: LudoTextStyles.caption.copyWith(
            color: LudoThemeTokens.textOnDark.withValues(alpha: 0.75),
          ),
        ),
      ],
    );
  }
}

/// A row for a seat below the podium (4th place).
class LudoResultsRankPill extends StatelessWidget {
  const LudoResultsRankPill({super.key, required this.entry});

  final LudoResultsEntry entry;

  @override
  Widget build(BuildContext context) {
    final local = entry.isLocal;
    return Semantics(
      label: entry.semanticLabel,
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _minTapTarget),
        child: LudoPanel(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          borderWidth: local ? 3 : 2,
          child: Row(
            children: [
              LudoBadge(
                label: ludoOrdinal(entry.rank),
                color: entry.seatColor,
                diameter: 32,
              ),
              const SizedBox(width: 12),
              LudoAvatarView(avatarId: entry.avatarId, size: 40),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  entry.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: LudoTextStyles.bodyStrong.copyWith(
                    color: local
                        ? LudoThemeTokens.gold
                        : LudoThemeTokens.textOnDark,
                  ),
                ),
              ),
              if (local && !entry.nameIsYou) ...[
                const SizedBox(width: 8),
                Container(
                  key: ValueKey('results-you-marker-${entry.seat}'),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    color: LudoThemeTokens.gold,
                    borderRadius: BorderRadius.circular(
                      LudoThemeTokens.radiusPill,
                    ),
                  ),
                  child: Text(
                    'YOU',
                    style: LudoTextStyles.caption.copyWith(
                      color: LudoThemeTokens.textOutline,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ),
              ],
              const SizedBox(width: 8),
              Text(
                '${entry.tokensHome}/${entry.tokensTotal} home',
                style: LudoTextStyles.caption.copyWith(
                  color: LudoThemeTokens.textOnDark.withValues(alpha: 0.75),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A small gold crown, drawn in code.
class _CrownPainter extends CustomPainter {
  const _CrownPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final path = Path()
      ..moveTo(w * 0.06, h * 0.92)
      ..lineTo(w * 0.0, h * 0.18)
      ..lineTo(w * 0.27, h * 0.52)
      ..lineTo(w * 0.5, h * 0.0)
      ..lineTo(w * 0.73, h * 0.52)
      ..lineTo(w * 1.0, h * 0.18)
      ..lineTo(w * 0.94, h * 0.92)
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [LudoThemeTokens.gold, LudoThemeTokens.goldDeep],
        ).createShader(Offset.zero & size),
    );
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2
        ..strokeJoin = StrokeJoin.round
        ..color = LudoThemeTokens.textOutline,
    );
  }

  @override
  bool shouldRepaint(covariant _CrownPainter oldDelegate) => false;
}
