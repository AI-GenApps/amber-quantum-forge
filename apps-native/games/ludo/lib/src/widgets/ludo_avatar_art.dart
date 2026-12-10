/// The raw code-drawn avatar art with no tap wrapper or frame, for compact,
/// non-tappable spots such as a seat pod.
///
/// [LudoAvatarView] enforces its own 48dp+ tap target for the onboarding
/// picker's tappable tiles, which is exactly what would blow out a small
/// pod avatar, so this paints [LudoAvatarPainter] directly.
library;

import 'package:flutter/widgets.dart';

import 'ludo_avatar.dart'
    show LudoAvatarPainter, LudoAvatarSpec, ludoAvatarById;

/// The avatar [avatarId] painted to fill its box.
///
/// Self-wraps in [SizedBox.expand]: a bare [CustomPaint] defaults to
/// `Size.zero` and only grows under tight constraints, which a loosened
/// [Stack] child does not give it.
class LudoAvatarArt extends StatelessWidget {
  const LudoAvatarArt({super.key, required this.avatarId});

  final String avatarId;

  @override
  Widget build(BuildContext context) {
    return SizedBox.expand(
      child: CustomPaint(painter: _AvatarPainter(ludoAvatarById(avatarId))),
    );
  }
}

class _AvatarPainter extends CustomPainter {
  const _AvatarPainter(this.spec);

  final LudoAvatarSpec spec;

  @override
  void paint(Canvas canvas, Size size) {
    LudoAvatarPainter.paint(canvas, Offset.zero & size, spec.color, spec.motif);
  }

  @override
  bool shouldRepaint(covariant _AvatarPainter oldDelegate) =>
      oldDelegate.spec.id != spec.id;
}
