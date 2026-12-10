/// App-level holder for the shared [LudoBoardLayoutSetting] and the
/// [LudoSettingsStore] it persists through.
///
/// `LudoApp` installs one of these above the navigator so every route that
/// starts a match (home lobby, results rematch) can hand the *same* setting
/// to `GameBoardScreen` without threading it through every onboarding screen.
library;

import 'package:flutter/widgets.dart';

import 'ludo_board_layout_setting.dart';
import 'ludo_settings_store.dart';

/// Exposes the shared [boardLayout] (and [store]) to descendants.
class LudoBoardLayoutScope extends InheritedWidget {
  const LudoBoardLayoutScope({
    super.key,
    required this.boardLayout,
    this.store,
    required super.child,
  });

  /// The one shared board-layout setting for this app session.
  final LudoBoardLayoutSetting boardLayout;

  /// The store [boardLayout] (and the other settings) persist through.
  /// `null` disables persistence.
  final LudoSettingsStore? store;

  /// The nearest scope, or `null` when none was installed (e.g. widget tests
  /// that pump a screen directly).
  static LudoBoardLayoutScope? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<LudoBoardLayoutScope>();

  /// Like [maybeOf] but without subscribing [context] to scope changes; for
  /// event handlers and navigation callbacks that run outside `build`.
  static LudoBoardLayoutScope? read(BuildContext context) =>
      context.getInheritedWidgetOfExactType<LudoBoardLayoutScope>();

  @override
  bool updateShouldNotify(LudoBoardLayoutScope oldWidget) =>
      boardLayout != oldWidget.boardLayout || store != oldWidget.store;
}
