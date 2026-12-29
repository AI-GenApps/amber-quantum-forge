part of 'game_board_screen.dart';

class _SeatReturnBar extends StatelessWidget {
  const _SeatReturnBar({required this.onPressed});
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => SafeArea(
    top: false,
    child: Padding(
      padding: const EdgeInsets.all(LudoThemeTokens.spaceSm),
      child: Wrap(
        alignment: WrapAlignment.center,
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: LudoThemeTokens.spaceMd,
        runSpacing: LudoThemeTokens.spaceXs,
        children: [
          const Text(
            'A bot is playing for you',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontFamily: LudoThemeTokens.fontDisplay,
              color: LudoThemeTokens.textOnDark,
              fontSize: 16,
            ),
          ),
          Semantics(
            button: true,
            enabled: onPressed != null,
            label: 'Take my seat back',
            excludeSemantics: true,
            onTap: onPressed,
            child: FilledButton(
              onPressed: onPressed,
              style: FilledButton.styleFrom(
                backgroundColor: LudoThemeTokens.gold,
                foregroundColor: LudoThemeTokens.textOutline,
                minimumSize: const Size(0, 48),
                textStyle: const TextStyle(
                  fontFamily: LudoThemeTokens.fontDisplay,
                  fontSize: 17,
                ),
              ),
              child: const Text(
                'Take my seat back',
                textAlign: TextAlign.center,
              ),
            ),
          ),
        ],
      ),
    ),
  );
}
