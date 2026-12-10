/// The player-selectable board layout (visual style of the in-match
/// screen) and its observable setting.
///
/// Persisted by [LudoSettingsStore] under the `board_layout` payload key and
/// edited from the Settings screen and the in-game pause dialog. The game
/// board screen listens to the setting and re-lays itself out live, so a
/// change made from the pause dialog applies mid-match.
library;

import 'package:flutter/foundation.dart';

/// The four board layouts a player can choose between. [cornerPods] is the
/// default.
enum LudoBoardLayout {
  /// Player pods at each corner, controls in one dock under the board.
  cornerPods,

  /// Jewel-coloured seats in a midnight arena with a bottom dice console.
  orbitArena,

  /// A sculpted midnight-and-gold table with a curved thumb dock.
  vortexTabletop,

  /// The board turned into a diamond with the local player at the bottom
  /// point.
  astralDiamond;

  /// The layout shown to players in menus.
  String get displayName => switch (this) {
    LudoBoardLayout.cornerPods => 'Corner Pods',
    LudoBoardLayout.orbitArena => 'Orbit Arena',
    LudoBoardLayout.vortexTabletop => 'Vortex Tabletop',
    LudoBoardLayout.astralDiamond => 'Astral Diamond',
  };

  /// A one-line description shown under [displayName].
  String get description => switch (this) {
    LudoBoardLayout.cornerPods =>
      'Player pods at each corner, controls in one dock under the board',
    LudoBoardLayout.orbitArena =>
      'Jewel-coloured seats in a midnight arena with a bottom dice console',
    LudoBoardLayout.vortexTabletop =>
      'Sculpted midnight-and-gold table with a curved thumb dock',
    LudoBoardLayout.astralDiamond =>
      'The board turned into a diamond with you at the bottom point',
  };

  /// Resolves a persisted enum [name]; `null` or an unknown value falls
  /// back to [cornerPods].
  static LudoBoardLayout fromName(String? name) {
    for (final layout in LudoBoardLayout.values) {
      if (layout.name == name) return layout;
    }
    return LudoBoardLayout.cornerPods;
  }
}

/// The currently selected [LudoBoardLayout].
///
/// A [ValueNotifier] so the Settings screen, the pause dialog and the game
/// board screen can all share one instance and react to each other's changes.
class LudoBoardLayoutSetting extends ValueNotifier<LudoBoardLayout> {
  LudoBoardLayoutSetting({LudoBoardLayout layout = LudoBoardLayout.cornerPods})
    : super(layout);
}
