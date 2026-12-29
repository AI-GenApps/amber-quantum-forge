/// The full-screen Match Setup page (task 09, redesigned in build 7) shared by
/// vs Computer, Pass N Play and Online: ruleset cards with a one-line rule,
/// player-count tiles, (vs Computer) an Opponents card with Easy / Medium /
/// Hard chips, a reward strip, and a pinned Start button.
///
/// [ModeSetupSheet] returns a fully-specified [LudoLocalMatchConfig]
/// describing a local match; it never starts networking or constructs a
/// `LudoMatchState` itself — [GameBoardScreen] does that from the config this
/// page returns. [OnlineModeSetupSheet] returns the [LudoOnlineSetupChoice]
/// for a matchmaking search. The class names and static `show` APIs predate
/// the page and are kept so callers did not change; the Friends sheet below
/// is still a bottom sheet.
library;

import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:ludo_rules/ludo_rules.dart';

import '../automation/ludo_automation.dart' show ludoAutomationIdentifier;
import '../net/ludo_gateway.dart' show LudoCoinTier;
import '../net/ludo_match_models.dart' show LudoMode;
import '../state/ludo_last_setup_store.dart';
import '../state/ludo_wallet_state.dart';
import '../theme/ludo_background_painter.dart';
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import '../widgets/ludo_3d_button.dart';
import '../widgets/ludo_match_setup_widgets.dart';
import '../widgets/ludo_panel.dart';

export '../state/ludo_last_setup_store.dart' show ludoBotDifficulties;

const _minTapTarget = 48.0;

/// One local (non-networked) match's fully-specified starting
/// configuration, as returned by [ModeSetupSheet.show].
final class LudoLocalMatchConfig {
  const LudoLocalMatchConfig({
    required this.ruleset,
    required this.seats,
    required this.isComputerMatch,
  });

  /// Classic or Quick (task 01's [LudoRuleset]).
  final LudoRuleset ruleset;

  /// One entry per seat, in seat order (2 or 4 entries).
  final List<LudoSeatConfig> seats;

  /// Whether this config came from the Computer entry (bot difficulty was
  /// offered) rather than Pass N Play.
  final bool isComputerMatch;

  int get playerCount => seats.length;

  /// The config a remembered [setup] starts: seat 0 is the local human; every
  /// other seat is a bot (with the setup's difficulty for it) when
  /// [isComputerMatch], another person otherwise. Used by the setup page and
  /// by the lobby's one-tap "Play now".
  factory LudoLocalMatchConfig.fromSetup(
    LudoModeSetup setup, {
    required bool isComputerMatch,
  }) {
    // The same assignment `LudoMatchState.initial` deals (2 players sit on
    // opposite corners).
    final seatColors = ludoSeatColors(setup.playerCount);
    return LudoLocalMatchConfig(
      ruleset: setup.ruleset,
      isComputerMatch: isComputerMatch,
      seats: [
        for (var i = 0; i < setup.playerCount; i++)
          LudoSeatConfig(
            color: seatColors[i],
            isBot: isComputerMatch && i != 0,
            botDifficulty: isComputerMatch && i != 0
                ? setup.botDifficultyAt(i)
                : null,
          ),
      ],
    );
  }

  /// The setup this config was started from, as the last-setup store
  /// remembers it. [previous] supplies what this config does not carry: a
  /// Pass N Play match has no bots, so the bot difficulties stay as they were.
  LudoModeSetup toModeSetup({LudoModeSetup? previous}) {
    final base = previous ?? LudoModeSetup.defaults;
    return LudoModeSetup(
      ruleset: ruleset,
      playerCount: playerCount,
      botDifficulties: isComputerMatch
          ? [
              for (var seat = 1; seat <= ludoMaxBotSeats; seat++)
                seat < seats.length
                    ? seats[seat].botDifficulty ?? base.botDifficultyAt(seat)
                    : base.botDifficultyAt(seat),
            ]
          : base.botDifficulties,
    );
  }
}

/// One seat's color assignment and (for a bot seat) difficulty.
final class LudoSeatConfig {
  const LudoSeatConfig({
    required this.color,
    required this.isBot,
    this.botDifficulty,
  }) : assert(
         !isBot || botDifficulty != null,
         'a bot seat must have a botDifficulty',
       );

  final LudoColor color;
  final bool isBot;

  /// One of `easy`/`medium`/`hard` (see `ludoBotStrategyById`); `null` for
  /// a human seat.
  final String? botDifficulty;

  LudoSeatConfig copyWith({
    LudoColor? color,
    bool? isBot,
    Object? botDifficulty = _unset,
  }) {
    return LudoSeatConfig(
      color: color ?? this.color,
      isBot: isBot ?? this.isBot,
      botDifficulty: identical(botDifficulty, _unset)
          ? this.botDifficulty
          : botDifficulty as String?,
    );
  }
}

const _unset = Object();

/// Disclosure shown with every online matchmaking entry point (epic 33 bot
/// policy): free matches may fill an empty seat with an AI opponent that
/// looks like a player. The store listing and privacy policy carry the same
/// sentence.
const ludoAiOpponentsDisclosure =
    'Online matches may include AI opponents when no other player is '
    'available.';

String _capitalised(String word) =>
    word.isEmpty ? word : word[0].toUpperCase() + word.substring(1);

/// The page frame every setup shares: app bar with the single back button,
/// the app background, a scrolling body and a pinned footer.
class _SetupPageFrame extends StatelessWidget {
  const _SetupPageFrame({
    required this.title,
    required this.body,
    required this.footer,
  });

  final String title;
  final List<Widget> body;
  final Widget footer;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: LudoBackground(
        child: SafeArea(
          child: Column(
            children: [
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (var i = 0; i < body.length; i++) ...[
                        if (i > 0) const SizedBox(height: 12),
                        body[i],
                      ],
                    ],
                  ),
                ),
              ),
              DecoratedBox(
                decoration: BoxDecoration(
                  color: LudoThemeTokens.backgroundDeepBlue.withValues(
                    alpha: 0.96,
                  ),
                  border: Border(
                    top: BorderSide(
                      color: LudoThemeTokens.gold.withValues(alpha: 0.5),
                      width: 2,
                    ),
                  ),
                ),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
                  child: footer,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The full-width pinned primary button.
class _PinnedStartButton extends StatelessWidget {
  const _PinnedStartButton({
    required this.buttonKey,
    required this.label,
    required this.semanticLabel,
    required this.onPressed,
  });

  final Key buttonKey;
  final String label;
  final String semanticLabel;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: _minTapTarget),
      child: SizedBox(
        width: double.infinity,
        child: Ludo3dButton(
          key: buttonKey,
          semanticLabel: semanticLabel,
          onPressed: onPressed,
          child: Text(label),
        ),
      ),
    );
  }
}

/// The Match Setup page for a local match. Launch with [ModeSetupSheet.show].
class ModeSetupSheet extends StatefulWidget {
  const ModeSetupSheet({
    super.key,
    required this.isComputerMatch,
    this.initialSetup,
    this.showXpReward = false,
  });

  /// `true` when launched from the Computer home-lobby entry (offers a
  /// bot-difficulty picker for every non-human seat); `false` from Pass N
  /// Play (every seat is human, no difficulty picker shown at all).
  final bool isComputerMatch;

  /// The remembered choices to open on; `null` opens on today's defaults
  /// (Classic, 4 players, Medium bots).
  final LudoModeSetup? initialSetup;

  /// Whether to show what a match pays in XP. Only true where the client
  /// really submits the match's XP (signed in with a wallet).
  final bool showXpReward;

  /// Pushes this page and returns the chosen [LudoLocalMatchConfig], or `null`
  /// if it was left (the back button or the system back) without starting.
  static Future<LudoLocalMatchConfig?> show(
    BuildContext context, {
    required bool isComputerMatch,
    LudoModeSetup? initialSetup,
    bool showXpReward = false,
  }) {
    return Navigator.of(context).push<LudoLocalMatchConfig>(
      MaterialPageRoute<LudoLocalMatchConfig>(
        builder: (_) => ModeSetupSheet(
          isComputerMatch: isComputerMatch,
          initialSetup: initialSetup,
          showXpReward: showXpReward,
        ),
      ),
    );
  }

  @override
  State<ModeSetupSheet> createState() => _ModeSetupSheetState();
}

class _ModeSetupSheetState extends State<ModeSetupSheet> {
  late LudoRuleset _ruleset =
      widget.initialSetup?.ruleset ?? LudoModeSetup.defaults.ruleset;
  late int _playerCount =
      widget.initialSetup?.playerCount ?? LudoModeSetup.defaults.playerCount;

  /// Difficulty of bot seats 1 to 3; only the first `_playerCount - 1` are
  /// in play, but all three are kept so going from 2 to 4 players keeps a
  /// remembered choice.
  late List<String> _botDifficulties = List.of(
    (widget.initialSetup ?? LudoModeSetup.defaults).botDifficulties,
  );

  List<LudoSeatConfig> get _seats => LudoLocalMatchConfig.fromSetup(
    LudoModeSetup(
      ruleset: _ruleset,
      playerCount: _playerCount,
      botDifficulties: _botDifficulties,
    ),
    isComputerMatch: widget.isComputerMatch,
  ).seats;

  void _setBotDifficulty(int seatIndex, String difficulty) {
    setState(() {
      _botDifficulties = [
        for (var i = 0; i < _botDifficulties.length; i++)
          i == seatIndex - 1 ? difficulty : _botDifficulties[i],
      ];
    });
  }

  void _setAllBots(String difficulty) {
    setState(() {
      _botDifficulties = List.filled(_botDifficulties.length, difficulty);
    });
  }

  /// The one difficulty every bot in play shares, or `null` when mixed.
  String? get _commonDifficulty {
    final inPlay = _botDifficulties.take(_playerCount - 1).toSet();
    return inPlay.length == 1 ? inPlay.first : null;
  }

  void _start() {
    Navigator.of(context).pop(
      LudoLocalMatchConfig(
        ruleset: _ruleset,
        seats: _seats,
        isComputerMatch: widget.isComputerMatch,
      ),
    );
  }

  /// Debug-only entry point (this task's Context/Decisions): starts a
  /// match where *every* seat, including seat 0, is bot-controlled, so a
  /// full game can be watched to completion unattended — for physical-
  /// device QA and as the manual-repro path for this task's controller
  /// tests. Compiled out of release builds by [kDebugMode]; see [build]
  /// below, where the button is only ever added to the widget tree under
  /// the same guard, so it is neither present nor reachable in a release
  /// build.
  void _startAllBotsDemo() {
    final seats = _seats;
    Navigator.of(context).pop(
      LudoLocalMatchConfig(
        ruleset: _ruleset,
        seats: [
          for (var i = 0; i < seats.length; i++)
            seats[i].copyWith(
              isBot: true,
              botDifficulty: seats[i].botDifficulty ?? 'medium',
            ),
        ],
        isComputerMatch: true,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final seats = _seats;
    final isComputer = widget.isComputerMatch;
    return _SetupPageFrame(
      title: isComputer ? 'Play vs Computer' : 'Pass N Play',
      body: [
        if (widget.showXpReward)
          const LudoRewardStrip(key: Key('setup-reward-strip')),
        LudoSetupSection(
          title: 'Ruleset',
          child: LudoRulesetCards(
            selected: _ruleset,
            onChanged: (ruleset) => setState(() => _ruleset = ruleset),
          ),
        ),
        LudoSetupSection(
          title: 'Players',
          child: LudoPlayerCountTiles(
            selected: _playerCount,
            onChanged: (count) => setState(() => _playerCount = count),
            caption: (count) => isComputer
                ? 'You vs ${count - 1} ${count == 2 ? 'bot' : 'bots'}'
                : (count == 2 ? 'Head to head' : 'Pass it around'),
          ),
        ),
        if (isComputer)
          LudoSetupSection(
            title: 'Opponents',
            child: _OpponentsCard(
              seats: seats,
              commonDifficulty: _commonDifficulty,
              onAllBots: _setAllBots,
              onBotDifficulty: _setBotDifficulty,
            ),
          )
        else
          LudoSetupSection(
            title: 'Seats',
            child: Column(
              children: [
                for (var i = 0; i < seats.length; i++)
                  _SeatLabelRow(
                    key: ValueKey('seat-$i'),
                    seatIndex: i,
                    seat: seats[i],
                    isComputerMatch: false,
                  ),
              ],
            ),
          ),
        if (kDebugMode)
          ConstrainedBox(
            constraints: const BoxConstraints(minHeight: _minTapTarget),
            child: Ludo3dButton(
              key: const Key('mode-setup-all-bots-demo-button'),
              semanticLabel: 'Debug: all bots demo',
              color: LudoThemeTokens.seatBlue,
              onPressed: _startAllBotsDemo,
              child: const Text('Debug: All Bots Demo'),
            ),
          ),
      ],
      footer: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _PinnedStartButton(
            buttonKey: const Key('mode-setup-start-button'),
            label: 'Start',
            semanticLabel: 'Start',
            onPressed: _start,
          ),
        ],
      ),
    );
  }
}

/// The seat's own label: "Red · You" for the human seat vs the computer,
/// "Green · Bot" for a bot, and "Red · Player 1" to "Blue · Player 4" in Pass
/// N Play, where every seat is a person and none is "you".
String ludoSeatRoleLabel({
  required int seatIndex,
  required LudoSeatConfig seat,
  required bool isComputerMatch,
}) {
  final colorLabel = _capitalised(seat.color.name);
  final role = seat.isBot
      ? 'Bot'
      : isComputerMatch
      ? 'You'
      : 'Player ${seatIndex + 1}';
  return '$colorLabel · $role';
}

/// One seat's colour dot and role, without any control.
class _SeatLabelRow extends StatelessWidget {
  const _SeatLabelRow({
    super.key,
    required this.seatIndex,
    required this.seat,
    required this.isComputerMatch,
  });

  final int seatIndex;
  final LudoSeatConfig seat;
  final bool isComputerMatch;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: _SeatLabel(
        seat: seat,
        label: ludoSeatRoleLabel(
          seatIndex: seatIndex,
          seat: seat,
          isComputerMatch: isComputerMatch,
        ),
      ),
    );
  }
}

class _SeatLabel extends StatelessWidget {
  const _SeatLabel({required this.seat, required this.label});

  final LudoSeatConfig seat;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 20,
          height: 20,
          decoration: BoxDecoration(
            color: ludoSeatColorValue(seat.color),
            shape: BoxShape.circle,
            border: Border.all(color: LudoThemeTokens.textOnDark, width: 1.5),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(child: Text(label, style: LudoTextStyles.body)),
      ],
    );
  }
}

/// The vs Computer Opponents card: an "All bots" row of difficulty chips, the
/// human seat, and one chip row per bot.
class _OpponentsCard extends StatelessWidget {
  const _OpponentsCard({
    required this.seats,
    required this.commonDifficulty,
    required this.onAllBots,
    required this.onBotDifficulty,
  });

  final List<LudoSeatConfig> seats;

  /// The difficulty every bot shares, or `null` when they differ.
  final String? commonDifficulty;
  final ValueChanged<String> onAllBots;
  final void Function(int seatIndex, String difficulty) onBotDifficulty;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _DifficultyRow(
          label: Text('All bots', style: _rowLabelStyle),
          labelWidth: 84,
          semanticSubject: 'All bots',
          keyPrefix: 'setup-all-bots',
          selected: commonDifficulty,
          onSelected: onAllBots,
        ),
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 6),
          child: Divider(height: 1, color: Color(0x55FFC93C)),
        ),
        for (var i = 0; i < seats.length; i++)
          if (!seats[i].isBot)
            _SeatLabelRow(
              key: ValueKey('seat-$i'),
              seatIndex: i,
              seat: seats[i],
              isComputerMatch: true,
            )
          else
            _DifficultyRow(
              key: ValueKey('seat-$i'),
              label: _SeatLabel(
                seat: seats[i],
                label: ludoSeatRoleLabel(
                  seatIndex: i,
                  seat: seats[i],
                  isComputerMatch: true,
                ),
              ),
              semanticSubject: '${_capitalised(seats[i].color.name)} bot',
              keyPrefix: 'setup-bot-$i',
              selected: seats[i].botDifficulty,
              onSelected: (tier) => onBotDifficulty(i, tier),
            ),
      ],
    );
  }
}

final _rowLabelStyle = LudoTextStyles.bodyStrong;

/// A label with Easy / Medium / Hard chips: side by side when the width
/// allows, the chips on their own full-width row beneath otherwise.
class _DifficultyRow extends StatelessWidget {
  const _DifficultyRow({
    super.key,
    required this.label,
    required this.semanticSubject,
    required this.keyPrefix,
    required this.selected,
    required this.onSelected,
    this.labelWidth = 130,
  });

  final Widget label;

  /// The width the label needs beside the chips before they stack beneath it.
  final double labelWidth;

  /// "Green bot" or "All bots", for the chips' screen-reader labels.
  final String semanticSubject;
  final String keyPrefix;
  final String? selected;
  final ValueChanged<String> onSelected;

  @override
  Widget build(BuildContext context) {
    final scale = MediaQuery.textScalerOf(context).scale(14) / 14;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final inline = constraints.maxWidth >= labelWidth + 190 * scale;
          List<Widget> chips({required bool expanded}) => [
            for (final tier in ludoBotDifficulties) ...[
              if (tier != ludoBotDifficulties.first) const SizedBox(width: 6),
              if (expanded)
                Expanded(child: _chip(tier, expanded: true))
              else
                _chip(tier, expanded: false),
            ],
          ];
          if (inline) {
            return Row(
              children: [
                Expanded(child: label),
                const SizedBox(width: 8),
                ...chips(expanded: false),
              ],
            );
          }
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              label,
              const SizedBox(height: 6),
              Row(children: chips(expanded: true)),
            ],
          );
        },
      ),
    );
  }

  Widget _chip(String tier, {required bool expanded}) => LudoSetupChip(
    key: Key('$keyPrefix-$tier'),
    label: _capitalised(tier),
    semanticLabel: '$semanticSubject difficulty: ${_capitalised(tier)}',
    selected: selected == tier,
    expanded: expanded,
    onTap: () => onSelected(tier),
  );
}

/// Ruleset/player-count chosen for a random-matchmaking search (task 26's
/// "Online" tile), returned by [OnlineModeSetupSheet.show].
final class LudoOnlineSetupChoice {
  const LudoOnlineSetupChoice({
    required this.mode,
    required this.seatTarget,
    this.coinTier,
  });

  final LudoMode mode;
  final int seatTarget;

  /// The coin table to queue at, or `null` (the default) for free play.
  final LudoCoinTier? coinTier;
}

/// The Match Setup page for the "Online" (random-matchmaking) tile — the same
/// ruleset and player-count choices [ModeSetupSheet] offers, minus any
/// bot-difficulty picker (matchmaking never lets the local player choose a
/// bot's difficulty; the server assigns a fixed difficulty on bot-fill), and
/// with the AI-opponent disclosure always in view.
class OnlineModeSetupSheet extends StatefulWidget {
  const OnlineModeSetupSheet({super.key, this.wallet, this.initialSetup});

  /// The cached wallet the coin-tier selector reads the balance from, to
  /// disable tables the player can't afford. `null` (or a wallet that has
  /// never synced) leaves every tier enabled — the server still rejects an
  /// unaffordable table with `ludo_insufficient_balance`. A non-null wallet
  /// also means the signed-in online client is present, which is what lets
  /// the match's XP be claimed, so the reward strip shows only then.
  final LudoWalletState? wallet;

  /// The remembered ruleset and player count to open on; `null` opens on
  /// Classic with 4 players. A coin tier is never remembered.
  final LudoModeSetup? initialSetup;

  static Future<LudoOnlineSetupChoice?> show(
    BuildContext context, {
    LudoWalletState? wallet,
    LudoModeSetup? initialSetup,
  }) {
    return Navigator.of(context).push<LudoOnlineSetupChoice>(
      MaterialPageRoute<LudoOnlineSetupChoice>(
        builder: (_) =>
            OnlineModeSetupSheet(wallet: wallet, initialSetup: initialSetup),
      ),
    );
  }

  @override
  State<OnlineModeSetupSheet> createState() => _OnlineModeSetupSheetState();
}

class _OnlineModeSetupSheetState extends State<OnlineModeSetupSheet> {
  late LudoRuleset _ruleset =
      widget.initialSetup?.ruleset ?? LudoModeSetup.defaults.ruleset;
  late int _playerCount =
      widget.initialSetup?.playerCount ?? LudoModeSetup.defaults.playerCount;
  LudoCoinTier? _coinTier;

  void _findMatch() {
    Navigator.of(context).pop(
      LudoOnlineSetupChoice(
        mode: LudoMode.fromWire(_ruleset.id),
        seatTarget: _playerCount,
        coinTier: _affordableTier(_coinTier, widget.wallet),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return _SetupPageFrame(
      title: 'Online',
      body: [
        if (widget.wallet != null)
          const LudoRewardStrip(key: Key('setup-reward-strip')),
        LudoSetupSection(
          title: 'Ruleset',
          child: LudoRulesetCards(
            keyPrefix: 'online-setup',
            selected: _ruleset,
            onChanged: (ruleset) => setState(() => _ruleset = ruleset),
          ),
        ),
        LudoSetupSection(
          title: 'Players',
          child: LudoPlayerCountTiles(
            keyPrefix: 'online-setup',
            selected: _playerCount,
            onChanged: (count) => setState(() => _playerCount = count),
            caption: (count) =>
                'You vs ${count - 1} ${count == 2 ? 'opponent' : 'opponents'}',
          ),
        ),
        LudoCoinTierSelector(
          keyPrefix: 'online-setup',
          playerCount: _playerCount,
          wallet: widget.wallet,
          selected: _coinTier,
          onChanged: (tier) => setState(() => _coinTier = tier),
          framed: true,
        ),
      ],
      footer: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _PinnedStartButton(
            buttonKey: const Key('online-setup-find-match-button'),
            label: 'Find Match',
            semanticLabel: 'Find match',
            onPressed: _findMatch,
          ),
          const SizedBox(height: 8),
          Text(
            ludoAiOpponentsDisclosure,
            key: const Key('online-setup-ai-disclosure'),
            style: LudoTextStyles.caption,
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

/// [selected], unless the cached [wallet] has synced and is known to be
/// short of its entry fee (a wallet refresh landed after the player picked
/// it) — then free play, rather than a request the server will reject.
LudoCoinTier? _affordableTier(LudoCoinTier? selected, LudoWalletState? wallet) {
  if (selected == null) return null;
  // Coin tables flagged off (or unknown): always free play.
  if (wallet == null || !wallet.coinTablesEnabled) return null;
  return _canAfford(selected, wallet) ? selected : null;
}

bool _canAfford(LudoCoinTier tier, LudoWalletState? wallet) {
  // Unknown balance (no wallet, or never synced): leave the tier open and
  // let the server decide, rather than block on a placeholder 0.
  if (wallet == null || !wallet.hasSynced) return true;
  return wallet.coins >= tier.entryFee;
}

String _tierName(LudoCoinTier? tier) => switch (tier) {
  null => 'Free',
  LudoCoinTier.low => 'Low',
  LudoCoinTier.mid => 'Mid',
  LudoCoinTier.high => 'High',
};

/// The stable id suffix for a tier's widget [Key] and automation
/// identifier: `free`, `low`, `mid`, `high`.
String _tierId(LudoCoinTier? tier) => tier?.wire ?? 'free';

/// The coin-table picker shared by the Online sheet and the Create tab of
/// the Play with Friends sheet: Free (the default), Low 500, Mid 2000,
/// High 10000. A tier whose entry fee is above the cached wallet balance
/// is disabled and says so. Every option carries a stable [Key]
/// (`<keyPrefix>-coin-tier-<id>`) and, in debug/profile builds, an
/// automation identifier (`ludo-coin-tier-<id>`) the device CLI taps by.
class LudoCoinTierSelector extends StatelessWidget {
  const LudoCoinTierSelector({
    super.key,
    required this.keyPrefix,
    required this.playerCount,
    required this.selected,
    required this.onChanged,
    this.wallet,
    this.framed = false,
  });

  final String keyPrefix;

  /// Wraps the picker in a titled setup card (the Match Setup page) instead of
  /// laying it out bare (the Friends sheet).
  final bool framed;

  /// Seats at the table (2 or 4); the payout split differs by seat count.
  final int playerCount;
  final LudoCoinTier? selected;
  final ValueChanged<LudoCoinTier?> onChanged;
  final LudoWalletState? wallet;

  @override
  Widget build(BuildContext context) {
    final wallet = this.wallet;
    // No wallet means the server flag is unknown: hide the picker (free play
    // only). Otherwise rebuild when a wallet refresh flips the flag.
    if (wallet == null) return const SizedBox.shrink();
    return ListenableBuilder(
      listenable: wallet,
      builder: (context, _) => _build(context),
    );
  }

  Widget _build(BuildContext context) {
    final wallet = this.wallet;
    if (wallet == null || !wallet.coinTablesEnabled) {
      return const SizedBox.shrink();
    }
    final effective = _affordableTier(selected, wallet);
    final knownCoins = wallet.hasSynced ? wallet.coins : null;
    final caption = effective == null
        ? 'Free play: no coins at stake.'
        : 'Entry fee ${effective.entryFee} coins. ${playerCount == 2 ? 'Winner takes 95% of the pot.' : '1st takes 70% and 2nd 25% of the pot.'}';
    final chips = Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (final tier in const <LudoCoinTier?>[null, ...LudoCoinTier.values])
          _tierChip(tier, effective),
      ],
    );
    final captionText = Text(
      knownCoins == null ? caption : '$caption You have $knownCoins coins.',
      key: Key('$keyPrefix-coin-tier-caption'),
      style: LudoTextStyles.body.copyWith(fontSize: 13),
    );
    if (framed) {
      return LudoSetupSection(
        title: 'Table',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [chips, const SizedBox(height: 6), captionText],
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        const SizedBox(height: 16),
        Text('Table', style: LudoTextStyles.bodyStrong),
        const SizedBox(height: 8),
        chips,
        const SizedBox(height: 6),
        captionText,
      ],
    );
  }

  Widget _tierChip(LudoCoinTier? tier, LudoCoinTier? effective) {
    final affordable = tier == null || _canAfford(tier, wallet);
    final isSelected = tier == effective;
    final name = _tierName(tier);
    final text = tier == null ? name : '$name · ${tier.entryFee}';
    final a11yLabel = tier == null
        ? 'Free table, no entry fee'
        : affordable
        ? '$name table, ${tier.entryFee} coin entry fee'
        : '$name table, ${tier.entryFee} coin entry fee, not enough coins';
    return Semantics(
      container: true,
      identifier: ludoAutomationIdentifier('ludo-coin-tier-${_tierId(tier)}'),
      button: true,
      selected: isSelected,
      enabled: affordable,
      label: a11yLabel,
      onTap: affordable ? () => onChanged(tier) : null,
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _minTapTarget),
        child: ChoiceChip(
          key: Key('$keyPrefix-coin-tier-${_tierId(tier)}'),
          label: Text(affordable ? text : '$text (need more coins)'),
          selected: isSelected,
          onSelected: affordable ? (_) => onChanged(tier) : null,
          materialTapTargetSize: MaterialTapTargetSize.padded,
        ),
      ),
    );
  }
}

/// What the "Play with Friends" sheet resolved to: a room to create, or a
/// code to join. Returned by [FriendsSetupSheet.show].
sealed class LudoFriendsChoice {
  const LudoFriendsChoice();
}

final class LudoFriendsCreateChoice extends LudoFriendsChoice {
  const LudoFriendsCreateChoice({
    required this.mode,
    required this.seatTarget,
    this.coinTier,
  });

  final LudoMode mode;
  final int seatTarget;

  /// The coin table the room stakes, or `null` (the default) for free play.
  final LudoCoinTier? coinTier;
}

final class LudoFriendsJoinChoice extends LudoFriendsChoice {
  const LudoFriendsJoinChoice({required this.roomCode});

  final String roomCode;
}

enum _FriendsTab { create, join }

/// The "Play with Friends" sheet: a Create/Join toggle, each with its own
/// minimal form (ruleset/player-count for create, a room-code field for
/// join).
class FriendsSetupSheet extends StatefulWidget {
  const FriendsSetupSheet({
    super.key,
    this.initialJoinCode,
    this.wallet,
    this.allowTableCode = false,
  });
  final bool allowTableCode;

  /// As [OnlineModeSetupSheet.wallet]: the balance the Create tab's
  /// coin-tier selector checks entry fees against.
  final LudoWalletState? wallet;

  /// A room code to pre-fill and land on the Join tab with — set by a
  /// routed warm-start/cold-launch invite link (task 26x's
  /// `ludo_deep_link_router.dart`). `null` (the default) opens on the
  /// Create tab with an empty code field, as before.
  final String? initialJoinCode;

  static Future<LudoFriendsChoice?> show(
    BuildContext context, {
    String? initialJoinCode,
    bool allowTableCode = false,
    LudoWalletState? wallet,
  }) {
    return showModalBottomSheet<LudoFriendsChoice>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => FriendsSetupSheet(
        initialJoinCode: initialJoinCode,
        wallet: wallet,
        allowTableCode: allowTableCode,
      ),
    );
  }

  @override
  State<FriendsSetupSheet> createState() => _FriendsSetupSheetState();
}

class _FriendsSetupSheetState extends State<FriendsSetupSheet> {
  late _FriendsTab _tab = widget.initialJoinCode == null
      ? _FriendsTab.create
      : _FriendsTab.join;
  LudoRuleset _ruleset = LudoRuleset.classic;
  int _playerCount = 4;
  LudoCoinTier? _coinTier;
  late final _codeController = TextEditingController(
    text: widget.initialJoinCode ?? '',
  );

  @override
  void dispose() {
    _codeController.dispose();
    super.dispose();
  }

  void _submitCreate() {
    Navigator.of(context).pop(
      LudoFriendsCreateChoice(
        mode: LudoMode.fromWire(_ruleset.id),
        seatTarget: _playerCount,
        coinTier: _affordableTier(_coinTier, widget.wallet),
      ),
    );
  }

  void _submitJoin() {
    final raw = _codeController.text.toUpperCase();
    final code = widget.allowTableCode && RegExp(r'^[A-Z0-9]{8}$').hasMatch(raw)
        ? raw
        : normalizeLudoRoomCode(raw);
    if (code.isEmpty) return;
    Navigator.of(context).pop(LudoFriendsJoinChoice(roomCode: code));
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.only(
          left: 16,
          right: 16,
          bottom: 16 + MediaQuery.of(context).viewInsets.bottom,
        ),
        child: LudoPanel(
          borderRadius: const BorderRadius.vertical(
            top: Radius.circular(LudoThemeTokens.radiusLg),
          ),
          padding: const EdgeInsets.all(20),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                LudoOutlinedTitle(
                  'Play with Friends',
                  style: LudoTextStyles.displaySmall,
                ),
                const SizedBox(height: 16),
                SegmentedButton<_FriendsTab>(
                  segments: const [
                    ButtonSegment(
                      value: _FriendsTab.create,
                      label: Text('Create Room'),
                    ),
                    ButtonSegment(
                      value: _FriendsTab.join,
                      label: Text('Join Room'),
                    ),
                  ],
                  selected: {_tab},
                  onSelectionChanged: (selection) =>
                      setState(() => _tab = selection.first),
                ),
                const SizedBox(height: 16),
                if (_tab == _FriendsTab.create) ..._createForm(),
                if (_tab == _FriendsTab.join) ..._joinForm(),
              ],
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _createForm() => [
    Text('Ruleset', style: LudoTextStyles.bodyStrong),
    const SizedBox(height: 8),
    SegmentedButton<LudoRuleset>(
      segments: const [
        ButtonSegment(value: LudoRuleset.classic, label: Text('Classic')),
        ButtonSegment(value: LudoRuleset.quick, label: Text('Quick')),
      ],
      selected: {_ruleset},
      onSelectionChanged: (selection) =>
          setState(() => _ruleset = selection.first),
    ),
    const SizedBox(height: 16),
    Text('Players', style: LudoTextStyles.bodyStrong),
    const SizedBox(height: 8),
    SegmentedButton<int>(
      segments: const [
        ButtonSegment(value: 2, label: Text('2')),
        ButtonSegment(value: 4, label: Text('4')),
      ],
      selected: {_playerCount},
      onSelectionChanged: (selection) =>
          setState(() => _playerCount = selection.first),
    ),
    LudoCoinTierSelector(
      keyPrefix: 'friends-setup',
      playerCount: _playerCount,
      wallet: widget.wallet,
      selected: _coinTier,
      onChanged: (tier) => setState(() => _coinTier = tier),
    ),
    const SizedBox(height: 20),
    ConstrainedBox(
      constraints: const BoxConstraints(minHeight: _minTapTarget),
      child: SizedBox(
        width: double.infinity,
        child: Ludo3dButton(
          key: const Key('friends-setup-create-button'),
          semanticLabel: 'Create room',
          onPressed: _submitCreate,
          child: const Text('Create Room'),
        ),
      ),
    ),
  ];

  List<Widget> _joinForm() => [
    Text('Room code', style: LudoTextStyles.bodyStrong),
    const SizedBox(height: 8),
    ConstrainedBox(
      constraints: const BoxConstraints(minHeight: _minTapTarget),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: LudoThemeTokens.backgroundDeepBlue,
          borderRadius: BorderRadius.circular(LudoThemeTokens.radiusSm),
          border: Border.all(color: LudoThemeTokens.gold, width: 2),
        ),
        child: TextField(
          key: const Key('friends-setup-code-field'),
          controller: _codeController,
          textCapitalization: TextCapitalization.characters,
          // Room codes are 6 chars of A-Z/0-9. iOS predictive text and
          // autocorrect otherwise append words (seen on device: "ZZZZZZ TV").
          autocorrect: false,
          enableSuggestions: false,
          smartDashesType: SmartDashesType.disabled,
          smartQuotesType: SmartQuotesType.disabled,
          keyboardType: TextInputType.visiblePassword,
          inputFormatters: [
            _UpperCaseFormatter(),
            FilteringTextInputFormatter.allow(RegExp('[A-Z0-9]')),
            LengthLimitingTextInputFormatter(
              widget.allowTableCode ? 8 : ludoRoomCodeLength,
            ),
          ],
          textAlign: TextAlign.center,
          style: LudoTextStyles.displaySmall.copyWith(
            fontSize: 22,
            letterSpacing: 4,
          ),
          cursorColor: LudoThemeTokens.gold,
          decoration: InputDecoration(
            hintText: 'ENTER CODE',
            hintStyle: LudoTextStyles.body.copyWith(
              color: LudoThemeTokens.textOnDark.withValues(alpha: 0.4),
              letterSpacing: 2,
            ),
            filled: false,
            border: InputBorder.none,
            contentPadding: const EdgeInsets.symmetric(
              horizontal: LudoThemeTokens.spaceMd,
              vertical: LudoThemeTokens.spaceSm,
            ),
          ),
          onSubmitted: (_) => _submitJoin(),
        ),
      ),
    ),
    const SizedBox(height: 20),
    ConstrainedBox(
      constraints: const BoxConstraints(minHeight: _minTapTarget),
      child: SizedBox(
        width: double.infinity,
        child: Ludo3dButton(
          key: const Key('friends-setup-join-button'),
          semanticLabel: 'Join room',
          onPressed: _submitJoin,
          child: const Text('Join Room'),
        ),
      ),
    ),
  ];
}

/// Length of a server-issued room code (packages/api room-service.ts).
const int ludoRoomCodeLength = 6;

/// Uppercases and strips anything that cannot be part of a room code
/// (spaces, punctuation, words appended by predictive text).
String normalizeLudoRoomCode(String raw) {
  final cleaned = raw.toUpperCase().replaceAll(RegExp('[^A-Z0-9]'), '');
  return cleaned.length > ludoRoomCodeLength
      ? cleaned.substring(0, ludoRoomCodeLength)
      : cleaned;
}

class _UpperCaseFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) => newValue.copyWith(text: newValue.text.toUpperCase());
}
