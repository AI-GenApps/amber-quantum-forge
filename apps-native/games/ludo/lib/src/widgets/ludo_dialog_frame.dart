/// Wraps [LudoPanel] with dialog-appropriate sizing/padding, replacing raw
/// `AlertDialog` styling in later restyle tasks (task 12b).
library;

import 'package:flutter/material.dart';

import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import 'ludo_panel.dart';

/// A themed dialog frame: a [LudoPanel] sized for dialog content, with an
/// optional outlined title.
class LudoDialogFrame extends StatelessWidget {
  const LudoDialogFrame({
    super.key,
    required this.child,
    this.title,
    this.maxWidth = 360,
  });

  final Widget child;
  final String? title;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth),
        child: LudoPanel(
          padding: const EdgeInsets.all(LudoThemeTokens.spaceLg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (title != null) ...[
                Center(
                  child: LudoOutlinedTitle(
                    title!,
                    style: LudoTextStyles.displaySmall,
                  ),
                ),
                const SizedBox(height: LudoThemeTokens.spaceMd),
              ],
              // Flexible so a tall [child] (e.g. a `Column` with its own
              // scrolling `Flexible` body) is bounded by the dialog's
              // available height instead of overflowing it.
              Flexible(child: child),
            ],
          ),
        ),
      ),
    );
  }
}

/// The `Dialog` every [LudoDialogFrame] popup should sit in: it supplies the
/// `Material` ancestor that buttons and switches need, with no fill, no
/// elevation and no border of its own.
///
/// A bare `Dialog` picks up `buildLudoTheme()`'s gold-bordered
/// `DialogThemeData.shape`, and [LudoDialogFrame]'s `Center` stretches that
/// Material to the whole dialog area, so it shows up as a second, much
/// larger gold outline behind the panel (seen on device on "Create
/// failed"). Use this instead of a raw `Dialog` around a frame.
class LudoFramedDialog extends StatelessWidget {
  const LudoFramedDialog({super.key, required this.child});

  /// Usually a [LudoDialogFrame].
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: Colors.transparent,
      surfaceTintColor: Colors.transparent,
      shadowColor: Colors.transparent,
      elevation: 0,
      shape: const RoundedRectangleBorder(),
      child: child,
    );
  }
}
