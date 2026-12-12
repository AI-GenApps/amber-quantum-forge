/// App-level holder for the one shared set of loaded player settings: the
/// [LudoBoardLayoutSetting], [LudoDicePositionSetting], [LudoSoundSettings]
/// and [ReducedMotionSetting], plus the [LudoSettingsStore] they persist through.
///
/// `LudoApp` installs one of these above the navigator so every route that
/// starts a match (home lobby, results rematch) or opens Settings hands the
/// *same*, already-loaded instances to `GameBoardScreen`/`SettingsScreen`
/// without threading them through every onboarding screen. Sharing a single
/// loaded instance is what stops a Settings toggle opened mid-match from
/// saving fresh defaults over the stored values.
library;

import 'package:flutter/widgets.dart';

import 'ludo_board_layout_setting.dart';
import 'ludo_dice_position_setting.dart';
import 'ludo_settings_store.dart';
import 'ludo_sound_settings.dart';
import 'reduced_motion_setting.dart';

/// Exposes the shared settings (and their [store]) to descendants.
class LudoSettingsScope extends InheritedWidget {
  const LudoSettingsScope({
    super.key,
    required this.boardLayout,
    required this.soundSettings,
    required this.reducedMotion,
    this.dicePosition,
    this.store,
    required super.child,
  });

  /// The one shared board-layout setting for this app session.
  final LudoBoardLayoutSetting boardLayout;

  /// The one shared dice-position setting; `null` means the default
  /// ([LudoDicePosition.centre]) with no picker.
  final LudoDicePositionSetting? dicePosition;

  /// The one shared sound/music/vibration toggle state.
  final LudoSoundSettings soundSettings;

  /// The one shared reduced-motion flag.
  final ReducedMotionSetting reducedMotion;

  /// The store the settings above persist through. `null` disables
  /// persistence.
  final LudoSettingsStore? store;

  /// The nearest scope, or `null` when none was installed (e.g. widget tests
  /// that pump a screen directly).
  static LudoSettingsScope? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<LudoSettingsScope>();

  /// Like [maybeOf] but without subscribing [context] to scope changes; for
  /// event handlers, navigation callbacks and `initState`.
  static LudoSettingsScope? read(BuildContext context) =>
      context.getInheritedWidgetOfExactType<LudoSettingsScope>();

  @override
  bool updateShouldNotify(LudoSettingsScope oldWidget) =>
      boardLayout != oldWidget.boardLayout ||
      dicePosition != oldWidget.dicePosition ||
      soundSettings != oldWidget.soundSettings ||
      reducedMotion != oldWidget.reducedMotion ||
      store != oldWidget.store;
}
