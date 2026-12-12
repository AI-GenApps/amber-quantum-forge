/// The contract between `GameBoardScreen` (all game logic) and a board
/// layout (pure presentation): [LudoBoardChromeData] is everything a layout
/// needs to draw the chrome around the board, and a layout is a function
/// `Widget Function(LudoBoardChromeData)` (see `board_layout_registry.dart`).
///
/// A layout owns the whole screen body: its own [LudoBackground], safe area,
/// seat pods, roll dock and pause button. It must
///
/// - place [LudoBoardChromeData.board] exactly once, inside a square box
///   (the board widget fills whatever box it is given and the game sizes the
///   board to the smaller side), and never remount it conditionally;
/// - show one seat pod per [LudoScreenCorner] in [LudoBoardChromeData.pods],
///   each at that screen corner (the screen already rotated the board so
///   the pod's yard really is at that corner);
/// - render exactly one `DiceZone` roll control (tests tap `DiceZone`, and
///   the automation identifier `ludo-roll-dice` lives inside it);
/// - render the pause button via [LudoPauseButton] (key
///   `game-board-menu-button`);
/// - wrap the `DiceZone` and each pod in a `KeyedSubtree` keyed from
///   [LudoBoardChromeData.diceAnchors], so the centre die knows where a
///   throw starts.
///
/// The screen draws reconnect banners and notices on top of the layout.
library;

import 'package:flutter/material.dart';

import '../../game/ludo_board_skin.dart';
import '../../theme/ludo_theme_tokens.dart';
import '../../widgets/ludo_3d_button.dart';
import '../../widgets/ludo_centre_dice_overlay.dart' show LudoDiceAnchors;

import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

/// One seat's presentation data, keyed in [LudoBoardChromeData.pods] by the
/// screen corner its yard occupies.
@immutable
class LudoSeatPodData {
  const LudoSeatPodData({
    required this.corner,
    required this.color,
    required this.name,
    required this.avatarId,
    this.isActive = false,
    this.isEmpty = false,
    this.isLocal = false,
    this.isBot = false,
    this.deadline,
    this.turnDuration = const Duration(seconds: 30),
    this.now,
    this.lastRoll,
    this.rollSerial = 0,
    this.tokensHome = 0,
    this.hasCaptured = false,
  });

  /// An unused seat (2-player match): a dashed "Empty seat" placeholder
  /// whose yard is dimmed on the board.
  const LudoSeatPodData.empty({required this.corner, required this.color})
    : name = 'Empty seat',
      avatarId = '',
      isActive = false,
      isEmpty = true,
      isLocal = false,
      isBot = false,
      deadline = null,
      turnDuration = const Duration(seconds: 30),
      now = null,
      lastRoll = null,
      rollSerial = 0,
      tokensHome = 0,
      hasCaptured = false;

  /// The screen corner this seat's yard sits in (after board rotation).
  final LudoScreenCorner corner;

  /// The seat's colour (its yard, tokens and the pod's notch).
  final LudoColor color;

  final String name;
  final String avatarId;

  /// Whether it is this seat's turn (and the match is not finished).
  final bool isActive;

  /// `true` for an unused seat in a 2-player match; only [corner], [color]
  /// and [name] are meaningful then.
  final bool isEmpty;

  /// Whether a person on this device controls the seat (the online local
  /// seat, the human vs the computer, or any seat in pass-and-play).
  final bool isLocal;

  /// Whether the computer plays this seat (local bot or `bot-` online
  /// subject).
  final bool isBot;

  /// When the active seat's turn expires; `null` when not tracked or not
  /// [isActive].
  final DateTime? deadline;

  /// The full turn length [deadline] counts down from.
  final Duration turnDuration;

  /// Test seam for "now"; `null` means [DateTime.now].
  final DateTime? now;

  /// This seat's most recent roll, or `null` before it has rolled in this
  /// view of the match.
  final int? lastRoll;

  /// How many times this seat has rolled; a change makes its die tumble.
  final int rollSerial;

  /// Tokens this seat has brought home, `0..4`.
  final int tokensHome;

  /// Whether to show the "has captured" badge (Quick matches only, once
  /// this seat made its first capture).
  final bool hasCaptured;

  /// The fraction of [turnDuration] left until [deadline], `0..1`; `1` when
  /// there is nothing to count down.
  double get remainingFraction {
    final deadline = this.deadline;
    if (!isActive || deadline == null) return 1;
    if (turnDuration.inMicroseconds <= 0) return 0;
    final remaining = deadline.difference(now ?? DateTime.now());
    return (remaining.inMicroseconds / turnDuration.inMicroseconds).clamp(
      0.0,
      1.0,
    );
  }
}

/// Everything a board layout needs; built by `GameBoardScreen` on every
/// rebuild.
@immutable
class LudoBoardChromeData {
  const LudoBoardChromeData({
    required this.board,
    required this.pods,
    required this.boardSkin,
    required this.view,
    required this.canRoll,
    required this.onRoll,
    required this.onPause,
    this.currentRoll,
    this.rolling = false,
    this.rollSerial = 0,
    this.feedMessage,
    this.isOnline = false,
    this.activeColor,
    this.diceAnchors,
  });

  /// The Flame `GameWidget` plus (when enabled) the automation overlay. It
  /// fills its constraints, so wrap it in a square (`AspectRatio(1)` or a
  /// `SizedBox` with equal sides).
  final Widget board;

  /// Exactly four entries, one per [LudoScreenCorner]; unused seats have
  /// [LudoSeatPodData.isEmpty] set.
  final Map<LudoScreenCorner, LudoSeatPodData> pods;

  /// The skin the board is drawn with (already applied to the game).
  final LudoBoardSkin boardSkin;

  /// How the board is turned on screen (already applied to the game);
  /// informational for layouts (e.g. a diamond view).
  final LudoBoardView view;

  /// The pending roll the active seat has to move with, or `null`.
  final int? currentRoll;

  /// Whether the roll control is enabled right now.
  final bool canRoll;

  /// Rolls the dice (the screen validates; safe to call when [canRoll]).
  final VoidCallback onRoll;

  /// Opens the pause dialog.
  final VoidCallback onPause;

  /// Whether a roll/move animation is still resolving.
  final bool rolling;

  /// How many rolls the match has seen; a change makes the roll pad's die
  /// tumble.
  final int rollSerial;

  /// One short line describing the last move or the next action, e.g.
  /// "Rolled a 6: move a token or bring one out"; `null` for none.
  final String? feedMessage;

  /// Whether this is an online match.
  final bool isOnline;

  /// The colour of the seat whose turn it is; `null` when finished.
  final LudoColor? activeColor;

  /// Keys for the roll pad and pods; `null` when nothing measures them.
  final LudoDiceAnchors? diceAnchors;

  /// The pod at [corner].
  LudoSeatPodData podAt(LudoScreenCorner corner) => pods[corner]!;

  /// The active seat's pod, if any.
  LudoSeatPodData? get activePod {
    for (final pod in pods.values) {
      if (pod.isActive) return pod;
    }
    return null;
  }
}

/// A layout is a pure function from [LudoBoardChromeData] to the whole
/// screen body.
typedef LudoBoardLayoutBuilder = Widget Function(LudoBoardChromeData data);

/// The pause button every layout shows (key `game-board-menu-button`).
class LudoPauseButton extends StatelessWidget {
  const LudoPauseButton({super.key, required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Ludo3dButton(
      key: const Key('game-board-menu-button'),
      semanticLabel: 'Pause',
      onPressed: onPressed,
      padding: const EdgeInsets.all(LudoThemeTokens.spaceSm),
      borderRadius: LudoThemeTokens.radiusSm,
      child: const Icon(
        Icons.pause,
        color: LudoThemeTokens.textOutline,
        size: 20,
      ),
    );
  }
}

/// Keeps fixed-height chrome (pods, docks) inside its box when the player's
/// text scale makes the content taller than the box: the child is laid out at
/// the available width (so its own ellipsis still applies) and only scaled
/// down when it would otherwise be too tall.
class LudoScaleDownToFit extends StatelessWidget {
  const LudoScaleDownToFit({
    super.key,
    required this.child,
    this.alignment = Alignment.centerLeft,
  });

  final Widget child;
  final AlignmentGeometry alignment;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        if (!constraints.hasBoundedWidth) return child;
        return FittedBox(
          fit: BoxFit.scaleDown,
          alignment: alignment,
          child: SizedBox(width: constraints.maxWidth, child: child),
        );
      },
    );
  }
}
