/// Where the match die is thrown, and its observable setting.
///
/// Persisted by [LudoSettingsStore] under the `dice_position` payload key and
/// edited from the Settings screen and the in-game pause dialog. The game
/// board screen listens to the setting, so a change made from the pause
/// dialog applies mid-match.
library;

import 'package:flutter/foundation.dart';

/// The places the visible die can be thrown to. [centre] is the default.
enum LudoDicePosition {
  /// Thrown from the roller's side into the middle of the board, then parked
  /// on their home triangle.
  centre,

  /// The roll pad and the seat's own "last roll" die tumble in place.
  byPlayer;

  /// The name shown to players in menus.
  String get displayName => switch (this) {
    LudoDicePosition.centre => 'Centre',
    LudoDicePosition.byPlayer => 'By player',
  };

  /// A one-line description shown under [displayName].
  String get description => switch (this) {
    LudoDicePosition.centre => 'The die is thrown into the middle of the board',
    LudoDicePosition.byPlayer => 'The die rolls beside the player who rolled',
  };

  /// Resolves a persisted enum [name]; `null` or an unknown value falls
  /// back to [centre].
  static LudoDicePosition fromName(String? name) {
    for (final position in LudoDicePosition.values) {
      if (position.name == name) return position;
    }
    return LudoDicePosition.centre;
  }
}

/// The currently selected [LudoDicePosition].
class LudoDicePositionSetting extends ValueNotifier<LudoDicePosition> {
  LudoDicePositionSetting({LudoDicePosition position = LudoDicePosition.centre})
    : super(position);
}
