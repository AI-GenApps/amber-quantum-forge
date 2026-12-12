/// The "Sign in with Apple" and "Sign in with Google" buttons, the same size
/// so neither is the lesser choice (App Store guideline 4.8). Apple's is the
/// package's button, which follows Apple's design guidelines; Google's
/// follows Google's: white, the four-colour G, and its wording.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart'
    show SignInWithAppleButton, SignInWithAppleButtonStyle;

import '../net/ludo_auth_controller.dart' show LudoSignInProvider;
import '../theme/ludo_theme_tokens.dart';

const _height = 48.0;
const _radius = BorderRadius.all(Radius.circular(8));

/// One button per entry of [providers], in order.
class LudoSignInButtons extends StatelessWidget {
  const LudoSignInButtons({
    super.key,
    required this.providers,
    required this.onSelected,
    this.enabled = true,
  });

  final List<LudoSignInProvider> providers;
  final ValueChanged<LudoSignInProvider> onSelected;

  /// `false` while a sign-in is running.
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (index, provider) in providers.indexed) ...[
          if (index > 0) const SizedBox(height: LudoThemeTokens.spaceSm),
          IgnorePointer(
            ignoring: !enabled,
            child: Opacity(
              opacity: enabled ? 1 : 0.5,
              child: switch (provider) {
                LudoSignInProvider.apple => _appleButton(),
                LudoSignInProvider.google => _googleButton(),
              },
            ),
          ),
        ],
      ],
    );
  }

  Widget _appleButton() {
    return Semantics(
      key: const Key('ludo-sign-in-apple'),
      button: true,
      enabled: enabled,
      label: 'Sign in with Apple',
      excludeSemantics: true,
      onTap: () => onSelected(LudoSignInProvider.apple),
      child: SignInWithAppleButton(
        height: _height,
        borderRadius: _radius,
        style: SignInWithAppleButtonStyle.white,
        onPressed: () => onSelected(LudoSignInProvider.apple),
      ),
    );
  }

  Widget _googleButton() {
    return Semantics(
      key: const Key('ludo-sign-in-google'),
      button: true,
      enabled: enabled,
      label: 'Sign in with Google',
      excludeSemantics: true,
      onTap: () => onSelected(LudoSignInProvider.google),
      child: SizedBox(
        height: _height,
        child: FilledButton(
          style: FilledButton.styleFrom(
            backgroundColor: Colors.white,
            foregroundColor: const Color(0xFF1F1F1F),
            shape: const RoundedRectangleBorder(borderRadius: _radius),
          ),
          onPressed: () => onSelected(LudoSignInProvider.google),
          child: const Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              CustomPaint(size: Size.square(18), painter: _GoogleGPainter()),
              SizedBox(width: LudoThemeTokens.spaceSm),
              Flexible(
                child: Text(
                  'Sign in with Google',
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 19, fontWeight: FontWeight.w500),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Google's "G": a four-colour ring open on the upper right, with the blue bar.
class _GoogleGPainter extends CustomPainter {
  const _GoogleGPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final stroke = size.width * 0.2;
    final rect = Rect.fromLTWH(
      0,
      0,
      size.width,
      size.height,
    ).deflate(stroke / 2);
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke;
    void arc(Color color, double fromDegrees, double sweepDegrees) {
      canvas.drawArc(
        rect,
        fromDegrees * math.pi / 180,
        sweepDegrees * math.pi / 180,
        false,
        paint..color = color,
      );
    }

    arc(const Color(0xFF4285F4), 0, 45);
    arc(const Color(0xFF34A853), 45, 105);
    arc(const Color(0xFFFBBC05), 150, 60);
    arc(const Color(0xFFEA4335), 210, 105);
    canvas.drawRect(
      Rect.fromLTWH(
        size.width / 2,
        size.height / 2 - stroke / 2,
        size.width / 2,
        stroke,
      ),
      Paint()..color = const Color(0xFF4285F4),
    );
  }

  @override
  bool shouldRepaint(_GoogleGPainter oldDelegate) => false;
}
