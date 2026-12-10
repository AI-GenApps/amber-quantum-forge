/// A short, non-blocking status message shown over the game board (M1: "that
/// move was out of date" after the server rejects a stale command). Same
/// gold/navy pill chrome as [LudoReconnectingBanner] — deliberately not a
/// Material `SnackBar`, per the online flow's "no Material-default styling"
/// rule — anchored near the bottom, and wrapped in [IgnorePointer] so it can
/// never swallow a tap meant for the board.
library;

import 'package:flutter/material.dart';

import '../theme/ludo_theme_tokens.dart';

class LudoNoticePill extends StatelessWidget {
  const LudoNoticePill({super.key, required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Align(
        alignment: Alignment.bottomCenter,
        child: SafeArea(
          child: Semantics(
            liveRegion: true,
            label: message,
            excludeSemantics: true,
            child: Container(
              margin: const EdgeInsets.only(bottom: LudoThemeTokens.spaceXl),
              padding: const EdgeInsets.symmetric(
                horizontal: LudoThemeTokens.spaceLg,
                vertical: LudoThemeTokens.spaceSm,
              ),
              decoration: BoxDecoration(
                color: LudoThemeTokens.backgroundDeepBlue,
                borderRadius: BorderRadius.circular(LudoThemeTokens.radiusPill),
                border: Border.all(color: LudoThemeTokens.gold, width: 2),
                boxShadow: LudoThemeTokens.shadowPanel,
              ),
              child: Text(
                message,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontFamily: LudoThemeTokens.fontDisplay,
                  color: LudoThemeTokens.textOnDark,
                  fontSize: 14,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
