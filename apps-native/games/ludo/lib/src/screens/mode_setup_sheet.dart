/// The mode/setup bottom sheet (task 09): ruleset, player-count, per-seat
/// color, and (when launched from the Computer entry) per-bot-seat
/// difficulty. Returns a fully-specified [LudoLocalMatchConfig] describing
/// a local match; it never starts networking or constructs a
/// `LudoMatchState` itself — [GameBoardScreen] does that from the config
/// this sheet returns.
library;

import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:ludo_rules/ludo_rules.dart';

import '../automation/ludo_automation.dart' show ludoAutomationIdentifier;
import '../net/ludo_gateway.dart' show LudoCoinTier;
import '../net/ludo_match_models.dart' show LudoMode;
import '../state/ludo_wallet_state.dart';
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import '../widgets/ludo_3d_button.dart';
import '../widgets/ludo_panel.dart';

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

/// Bot difficulty tiers offered per non-human seat, matching
/// `ludoBotStrategyById`'s recognized ids.
const ludoBotDifficulties = ['easy', 'medium', 'hard'];

/// Disclosure shown with every online matchmaking entry point (epic 33 bot
/// policy): free matches may fill an empty seat with an AI opponent that
/// looks like a player. The store listing and privacy policy carry the same
/// sentence.
const ludoAiOpponentsDisclosure =
    'Online matches may include AI opponents when no other player is '
    'available.';

/// The mode/setup bottom sheet. Launch with [ModeSetupSheet.show].
class ModeSetupSheet extends StatefulWidget {
  const ModeSetupSheet({super.key, required this.isComputerMatch});

  /// `true` when launched from the Computer home-lobby entry (offers a
  /// bot-difficulty picker for every non-human seat); `false` from Pass N
  /// Play (every seat is human, no difficulty picker shown at all).
  final bool isComputerMatch;

  /// Shows this sheet modally and returns the chosen [LudoLocalMatchConfig],
  /// or `null` if the sheet was dismissed without starting.
  static Future<LudoLocalMatchConfig?> show(
    BuildContext context, {
    required bool isComputerMatch,
  }) {
    return showModalBottomSheet<LudoLocalMatchConfig>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => ModeSetupSheet(isComputerMatch: isComputerMatch),
    );
  }

  @override
  State<ModeSetupSheet> createState() => _ModeSetupSheetState();
}

class _ModeSetupSheetState extends State<ModeSetupSheet> {
  LudoRuleset _ruleset = LudoRuleset.classic;
  int _playerCount = 4;
  late List<LudoSeatConfig> _seats = _buildDefaultSeats();

  List<LudoSeatConfig> _buildDefaultSeats() {
    // The same assignment `LudoMatchState.initial` deals (2 players sit on
    // opposite corners).
    final seatColors = ludoSeatColors(_playerCount);
    return [
      for (var i = 0; i < _playerCount; i++)
        LudoSeatConfig(
          color: seatColors[i],
          // Seat 0 is always the local human player; every other seat is a
          // bot when launched from Computer, human (Pass N Play) otherwise.
          isBot: widget.isComputerMatch && i != 0,
          botDifficulty: widget.isComputerMatch && i != 0 ? 'medium' : null,
        ),
    ];
  }

  void _setPlayerCount(int count) {
    if (_playerCount == count) return;
    setState(() {
      _playerCount = count;
      _seats = _buildDefaultSeats();
    });
  }

  void _setBotDifficulty(int seatIndex, String difficulty) {
    setState(() {
      _seats = [
        for (var i = 0; i < _seats.length; i++)
          i == seatIndex
              ? _seats[i].copyWith(botDifficulty: difficulty)
              : _seats[i],
      ];
    });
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
    Navigator.of(context).pop(
      LudoLocalMatchConfig(
        ruleset: _ruleset,
        seats: [
          for (var i = 0; i < _seats.length; i++)
            _seats[i].copyWith(
              isBot: true,
              botDifficulty: _seats[i].botDifficulty ?? 'medium',
            ),
        ],
        isComputerMatch: true,
      ),
    );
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
          // Scrollable: this task's debug-only "all bots demo" button
          // (below) pushes the sheet's natural content height past a short
          // viewport (a small phone in landscape, or this suite's own
          // constrained test harness) — a fixed-height `Column` would
          // silently overflow instead of just letting the sheet scroll.
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                LudoOutlinedTitle(
                  widget.isComputerMatch ? 'Play vs Computer' : 'Pass N Play',
                  style: LudoTextStyles.displaySmall,
                ),
                const SizedBox(height: 16),
                Text('Ruleset', style: LudoTextStyles.bodyStrong),
                const SizedBox(height: 8),
                SegmentedButton<LudoRuleset>(
                  segments: const [
                    ButtonSegment(
                      value: LudoRuleset.classic,
                      label: Text('Classic'),
                    ),
                    ButtonSegment(
                      value: LudoRuleset.quick,
                      label: Text('Quick'),
                    ),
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
                      _setPlayerCount(selection.first),
                ),
                const SizedBox(height: 16),
                Text('Seats', style: LudoTextStyles.bodyStrong),
                const SizedBox(height: 8),
                for (var i = 0; i < _seats.length; i++)
                  _SeatRow(
                    key: ValueKey('seat-$i'),
                    seatIndex: i,
                    seat: _seats[i],
                    onDifficultyChanged: (difficulty) =>
                        _setBotDifficulty(i, difficulty),
                  ),
                const SizedBox(height: 20),
                ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: _minTapTarget),
                  child: SizedBox(
                    width: double.infinity,
                    child: Ludo3dButton(
                      key: const Key('mode-setup-start-button'),
                      semanticLabel: 'Start',
                      onPressed: _start,
                      child: const Text('Start'),
                    ),
                  ),
                ),
                if (kDebugMode) ...[
                  const SizedBox(height: 12),
                  ConstrainedBox(
                    constraints: const BoxConstraints(minHeight: _minTapTarget),
                    child: SizedBox(
                      width: double.infinity,
                      child: Ludo3dButton(
                        key: const Key('mode-setup-all-bots-demo-button'),
                        semanticLabel: 'Debug: all bots demo',
                        color: LudoThemeTokens.seatBlue,
                        onPressed: _startAllBotsDemo,
                        child: const Text('Debug: All Bots Demo'),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SeatRow extends StatelessWidget {
  const _SeatRow({
    super.key,
    required this.seatIndex,
    required this.seat,
    required this.onDifficultyChanged,
  });

  final int seatIndex;
  final LudoSeatConfig seat;
  final ValueChanged<String> onDifficultyChanged;

  @override
  Widget build(BuildContext context) {
    final colorLabel =
        seat.color.name[0].toUpperCase() + seat.color.name.substring(1);
    final roleLabel = seat.isBot ? 'Bot' : 'You';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Container(
            width: 20,
            height: 20,
            decoration: BoxDecoration(
              color: _colorFor(seat.color),
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text('$colorLabel · $roleLabel', style: LudoTextStyles.body),
          ),
          if (seat.isBot)
            Semantics(
              label: '$colorLabel bot difficulty: ${seat.botDifficulty}',
              child: ConstrainedBox(
                constraints: const BoxConstraints(
                  minWidth: _minTapTarget,
                  minHeight: _minTapTarget,
                ),
                child: DropdownButton<String>(
                  value: seat.botDifficulty,
                  items: [
                    for (final tier in ludoBotDifficulties)
                      DropdownMenuItem(value: tier, child: Text(tier)),
                  ],
                  onChanged: (value) {
                    if (value != null) onDifficultyChanged(value);
                  },
                ),
              ),
            ),
        ],
      ),
    );
  }

  Color _colorFor(LudoColor color) => switch (color) {
    LudoColor.red => const Color(0xFFE53935),
    LudoColor.green => const Color(0xFF43A047),
    LudoColor.yellow => const Color(0xFFFDD835),
    LudoColor.blue => const Color(0xFF1E88E5),
  };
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

/// The ruleset/player-count picker for the "Online" (random-matchmaking)
/// tile — the same two choices [ModeSetupSheet] offers, minus any
/// bot-difficulty picker (matchmaking never lets the local player choose a
/// bot's difficulty; the server assigns a fixed difficulty on bot-fill).
class OnlineModeSetupSheet extends StatefulWidget {
  const OnlineModeSetupSheet({super.key, this.wallet});

  /// The cached wallet the coin-tier selector reads the balance from, to
  /// disable tables the player can't afford. `null` (or a wallet that has
  /// never synced) leaves every tier enabled — the server still rejects an
  /// unaffordable table with `ludo_insufficient_balance`.
  final LudoWalletState? wallet;

  static Future<LudoOnlineSetupChoice?> show(
    BuildContext context, {
    LudoWalletState? wallet,
  }) {
    return showModalBottomSheet<LudoOnlineSetupChoice>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => OnlineModeSetupSheet(wallet: wallet),
    );
  }

  @override
  State<OnlineModeSetupSheet> createState() => _OnlineModeSetupSheetState();
}

class _OnlineModeSetupSheetState extends State<OnlineModeSetupSheet> {
  LudoRuleset _ruleset = LudoRuleset.classic;
  int _playerCount = 4;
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
          // Scrollable: the coin-table selector makes this sheet taller
          // than a short landscape viewport.
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                LudoOutlinedTitle('Online', style: LudoTextStyles.displaySmall),
                const SizedBox(height: 16),
                Text('Ruleset', style: LudoTextStyles.bodyStrong),
                const SizedBox(height: 8),
                SegmentedButton<LudoRuleset>(
                  segments: const [
                    ButtonSegment(
                      value: LudoRuleset.classic,
                      label: Text('Classic'),
                    ),
                    ButtonSegment(
                      value: LudoRuleset.quick,
                      label: Text('Quick'),
                    ),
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
                  keyPrefix: 'online-setup',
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
                      key: const Key('online-setup-find-match-button'),
                      semanticLabel: 'Find match',
                      onPressed: _findMatch,
                      child: const Text('Find Match'),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  ludoAiOpponentsDisclosure,
                  key: const Key('online-setup-ai-disclosure'),
                  style: LudoTextStyles.caption,
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ),
        ),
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
  });

  final String keyPrefix;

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
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        const SizedBox(height: 16),
        Text('Table', style: LudoTextStyles.bodyStrong),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final tier in const <LudoCoinTier?>[
              null,
              ...LudoCoinTier.values,
            ])
              _tierChip(tier, effective),
          ],
        ),
        const SizedBox(height: 6),
        Text(
          knownCoins == null ? caption : '$caption You have $knownCoins coins.',
          key: Key('$keyPrefix-coin-tier-caption'),
          style: LudoTextStyles.body.copyWith(fontSize: 13),
        ),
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
  const FriendsSetupSheet({super.key, this.initialJoinCode, this.wallet});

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
    LudoWalletState? wallet,
  }) {
    return showModalBottomSheet<LudoFriendsChoice>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) =>
          FriendsSetupSheet(initialJoinCode: initialJoinCode, wallet: wallet),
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
    final code = normalizeLudoRoomCode(_codeController.text);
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
            LengthLimitingTextInputFormatter(ludoRoomCodeLength),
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
