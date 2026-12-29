/// The game board screen (task 09, restyled by task 12d, board/layout
/// fidelity by task 12d2, selectable layouts by `ludo-layouts`): composes
/// task 05's `ludo_game.dart` Flame widget with surrounding chrome produced
/// by the selected board layout (`board_layouts/`: seat pods per screen
/// corner, the `DiceZone` roll control, the pause button opening
/// [PauseQuitDialog]). This screen owns all game logic and hands the layout
/// a [LudoBoardChromeData]; layouts are presentation only. Driven by local `ludo_rules` state for
/// Computer/Pass N Play matches; an online match instead supplies
/// [GameBoardScreen.onlineMatch] (task 25), whose
/// `LudoMatchStateSource` stream drives `_state`/the timer ring and whose
/// `quit()` sends the pause dialog's surrender/claim-timeout command —
/// rooms/matchmaking UI wiring that constructs it is task 26. Bot move
/// automation is task 12 — this screen only renders the bot-difficulty
/// choice made in [ModeSetupSheet], it never plays a bot's turn itself.
///
/// Online play (milestone M1): the *local seat* (the seat whose subject is
/// the signed-in user, [LudoOnlineMatchSession.localSeat]) rolls and moves
/// by sending `roll_dice`/`move_token` through the session; the server is
/// authoritative, so this screen never runs the local rules engine to
/// decide an online outcome. Every server state transition — the local
/// seat's own and every remote seat's — is rendered through the same
/// `LudoGame.applyEvents` animations a local turn uses (see
/// `_applyOnlineViewNow`).
library;

import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:flame/game.dart';
import 'package:flutter/material.dart';
import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart' show DeterministicRng;

import '../assets/ludo_art_manifest.dart';
import '../automation/ludo_automation.dart';
import '../game/ludo_board_view.dart';
import '../game/ludo_bot_turn_runner.dart';
import '../game/ludo_game.dart';
import '../game/ludo_token_component.dart'
    show ludoTokenCellHeightFraction, ludoTokenCellWidthFraction;
import '../net/ludo_auth_controller.dart';
import '../net/ludo_engine_state_codec.dart';
import '../net/ludo_event_mapper.dart';
import '../net/ludo_event_models.dart'
    show LudoSeatForfeitedEvent, LudoTurnTimedOutEvent;
import '../net/ludo_gateway.dart';
import '../net/ludo_match_models.dart' as ludo_wire;
import '../net/ludo_match_state_source.dart';
import '../net/ludo_session_models.dart' show LudoMatchView;
import '../net/ludo_wire_json.dart' show LudoApiException;
import '../state/ludo_board_layout_setting.dart';
import '../state/ludo_dice_position_setting.dart';
import '../state/ludo_local_save.dart';
import '../state/ludo_offline_xp_queue.dart';
import '../state/ludo_settings_store.dart';
import '../state/ludo_sound_settings.dart';
import '../state/ludo_wallet_state.dart';
import '../state/reduced_motion_setting.dart';
import '../telemetry/ludo_telemetry.dart';
import '../theme/ludo_theme_tokens.dart';
import '../widgets/ludo_centre_dice_overlay.dart';
import '../widgets/ludo_level_up_celebration.dart';
import '../widgets/ludo_notice_pill.dart';
import '../widgets/ludo_reconnecting_banner.dart';
import '../state/ludo_settings_scope.dart';
import 'board_layouts/board_layout_chrome.dart';
import 'board_layouts/board_layout_registry.dart';
import 'mode_setup_sheet.dart';
import 'pass_and_play_interstitial.dart';
import 'pause_quit_dialog.dart';
import 'results_screen.dart';

part 'game_board_screen_reclaim.dart';
part 'game_board_screen_table.dart';
part 'game_board_screen_auto_move.dart';
part 'game_board_screen_chrome.dart';
part 'game_board_screen_dice.dart';
part 'game_board_screen_turns.dart';
part 'game_board_screen_online.dart';
part 'game_board_screen_results.dart';

/// The turn-phase duration the timer ring counts down. Purely
/// presentational in this task; task 25 swaps in a server-provided
/// deadline without this screen changing its rendering logic.
const ludoTurnDuration = Duration(seconds: 30);

/// One seat's display identity (name/avatar), supplied by the caller so
/// this screen never has to guess a bot's name/avatar or reach into
/// onboarding state itself.
final class LudoSeatIdentity {
  const LudoSeatIdentity({required this.name, required this.avatarId});

  final String name;
  final String avatarId;
}

/// The game board screen. For a local match, seat 0 is the local human
/// player; every other seat is either another local human (Pass N Play) or
/// a bot (Computer) per [config]'s [LudoSeatConfig.isBot] — this task
/// renders that distinction but does not automate a bot's turn (task 12).
/// For an online match the local seat is
/// [LudoOnlineMatchSession.localSeat] (any seat index).
class GameBoardScreen extends StatefulWidget {
  const GameBoardScreen({
    super.key,
    required this.config,
    required this.seatIdentities,
    required this.soundSettings,
    this.diceSeed,
    this.onQuit,
    this.reducedMotion,
    this.settingsStore,
    this.boardLayout,
    this.dicePosition,
    this.initialState,
    this.localSave,
    this.telemetry,
    this.botTurnDelay = const Duration(milliseconds: 700),
    this.autoMove = true,
    this.onlineMatch,
    this.tableScore,
    this.tableRematch,
    this.onlineVariant,
    this.walletState,
    this.offlineXpQueue,
    this.gateway,
    this.authController,
    this.nowForTest,
  }) : assert(
         onlineMatch == null || onlineVariant != null,
         'onlineVariant is required whenever onlineMatch is supplied',
       );

  /// The match configuration returned by [ModeSetupSheet].
  final LudoLocalMatchConfig config;

  /// Display identity per seat, in seat order; must be the same length as
  /// `config.seats`.
  final List<LudoSeatIdentity> seatIdentities;

  final LudoSoundSettings soundSettings;

  /// A previously-saved engine state to resume onto this board instead of
  /// starting a fresh match (task 11's resume flow, populated from
  /// `ludo_local_save.dart`). `null` (the default) starts a fresh match via
  /// `LudoMatchState.initial`, as before this task.
  final LudoMatchState? initialState;

  /// Test seam: the save this screen persists the running match to after
  /// every applied move, and clears once the match finishes. `null` (the
  /// default) resolves the production save (`LudoLocalSave.production`)
  /// lazily, so callers never need to wire it explicitly.
  final LudoLocalSave? localSave;

  /// Test seam: seeds the dice source deterministically. Production uses a
  /// fresh time-based seed.
  final int? diceSeed;

  /// Invoked when Quit is confirmed in the pause dialog. Defaults to
  /// popping this screen (ending the local match with no penalty, per this
  /// task's Context/Decisions).
  final VoidCallback? onQuit;

  /// Test seam threaded down to the `LudoGame` (and, via [SettingsScreen],
  /// to whatever settings link the pause dialog offers): enabling it makes
  /// hop/flight/tumble animations resolve on the next microtask instead of
  /// over several real-duration frames, so tests never have to wait on a
  /// live game loop to go idle. `null` (the default) still leaves motion
  /// enabled in production, but this screen always allocates one concrete
  /// [ReducedMotionSetting] instance either way (see [_reducedMotion]) so
  /// toggling it from the settings screen reached through the pause dialog
  /// measurably affects *this* running match's components, not a
  /// throwaway instance.
  final ReducedMotionSetting? reducedMotion;

  /// Test seam: persists sound/reduced-motion toggles changed from the
  /// settings screen reached through the pause dialog. `null` (the
  /// default) disables persistence.
  final LudoSettingsStore? settingsStore;

  /// The shared, persisted board-layout setting (Corner Pods by default).
  /// Offered in the pause dialog's picker and listened to by the board so a
  /// change re-lays the screen out live. `null` (the default) means no
  /// picker and the default Corner Pods layout.
  final LudoBoardLayoutSetting? boardLayout;

  /// The shared dice-position setting, offered in the pause dialog and
  /// listened to like [boardLayout]. `null` (the default) falls back to the
  /// app-level scope's, else Centre.
  final LudoDicePositionSetting? dicePosition;

  /// Test seam: the telemetry sink `ludo_match_finished`/
  /// `ludo_turn_timed_out` record through. `null` (the default) resolves a
  /// fresh production [LudoTelemetry].
  final LudoTelemetry? telemetry;

  /// How long the bot-turn runner (task 12) pauses between each automated
  /// roll/move so the board animation is perceptible. Tests pass
  /// [Duration.zero] so a full bot sequence resolves without a real wait.
  final Duration botTurnDelay;

  /// Whether the local human's only real choice is played automatically
  /// (see `game_board_screen_auto_move.dart`). Tests that exercise a
  /// manual tap on a lone legal token turn it off.
  final bool autoMove;

  /// Task 25: when non-null, this match is online — `_state`/`_turnDeadline`
  /// are driven entirely by [LudoOnlineMatchSession.stateSource] instead of
  /// local `ludo_rules` calls, [initialState] supplies the first-known
  /// state (from the create/join response), and the pause dialog's Quit
  /// action sends a surrender/claim-timeout command through it instead of
  /// just popping the screen. `null` (the default) preserves every local
  /// (Computer/Pass N Play) behavior unchanged.
  final LudoOnlineMatchSession? onlineMatch;
  final Widget? tableScore;
  final VoidCallback? tableRematch;

  /// Task 26: which telemetry variant an online match's `ludo_match_finished`
  /// event uses — `online` for a matchmaking-search match, `room` for a
  /// private-room match. Required whenever [onlineMatch] is non-null;
  /// ignored (and may be left `null`) for a local match.
  final LudoMatchVariant? onlineVariant;

  /// Task 26e: the cached wallet/level state a finished match's XP claim
  /// applies its result onto. `null` (the default, and always in widget
  /// tests that don't care about the economy) disables XP submission
  /// entirely — this screen never constructs its own [LudoWalletState]/
  /// [LudoGateway]/[LudoAuthController], since doing so would mean
  /// throwaway instances disconnected from the shared ones the lobby/HUD
  /// read from.
  final LudoWalletState? walletState;

  /// Test seam: persists/coalesces/retries a pending XP delta when
  /// [gateway]'s claim can't reach the server. `null` (the default)
  /// resolves the production queue (`LudoOfflineXpQueue.production`)
  /// lazily, the same pattern [localSave] uses — but XP submission only
  /// ever runs at all once [walletState]/[gateway]/[authController] are
  /// all non-`null` too.
  final LudoOfflineXpQueue? offlineXpQueue;

  /// Task 26e: the gateway the `xp/claim` call goes through.
  final LudoGateway? gateway;

  /// Task 26e: mints the game token the `xp/claim` call authenticates
  /// with.
  final LudoAuthController? authController;

  /// Test seam: the clock the turn ring measures its remaining time
  /// against. `null` (the default) uses [DateTime.now].
  final DateTime Function()? nowForTest;

  @override
  State<GameBoardScreen> createState() => _GameBoardScreenState();
}

class _GameBoardScreenState extends State<GameBoardScreen>
    with WidgetsBindingObserver {
  late LudoGame _game;
  late LudoMatchState _state;
  late DeterministicRng _rng;
  late ReducedMotionSetting _reducedMotion;
  late Future<LudoLocalSave> _localSaveFuture;
  late Future<LudoOfflineXpQueue> _offlineXpQueueFuture;
  late LudoTelemetry _telemetry;
  late final DateTime _matchStartedAt;

  /// The layout setting this screen listens to (the widget's, else the
  /// app-level scope's, else none) and the layout currently shown.
  LudoBoardLayoutSetting? _layoutSetting;
  LudoBoardLayout _layout = LudoBoardLayout.cornerPods;

  /// Keeps the Flame widget (and its game's attachment) alive when a layout
  /// change swaps the whole chrome around it.
  final GlobalKey _boardKey = GlobalKey(debugLabel: 'ludo-board');

  /// Each seat's most recent roll and the one-line description of the last
  /// move, both fed from the events applied to the board.
  final Map<int, int> _lastRollBySeat = {};

  /// Counts rolls (per seat and overall) so the HUD dice tumble on every
  /// roll, including a repeat of the same value.
  final Map<int, int> _rollSerialBySeat = {};
  int _rollSerial = 0;

  /// How many pops (a token home, a capture) each seat has earned and the
  /// kind of the latest, so its pod can play a short "+1" (see
  /// `_noteEvents`).
  final Map<int, int> _popSerialBySeat = {};
  final Map<int, LudoPodPopKind> _popKindBySeat = {};

  /// The dice-position setting this screen listens to, the latest roll the
  /// centre die shows, and where its throws start from.
  LudoDicePositionSetting? _dicePositionSetting;
  LudoCentreRoll? _centreRoll;
  int _centreThrowSerial = 0;
  final LudoDiceAnchors _diceAnchors = LudoDiceAnchors();

  /// The seat the "your turn" chime last played for (`null` while a seat
  /// nobody on this device plays is up).
  int? _alertedSeat;
  String? _lastEventMessage;
  DateTime? _turnDeadline;
  Timer? _turnTimeoutTimer;
  StreamSubscription<LudoMatchView>? _onlineStatesSubscription;
  StreamSubscription<bool>? _onlineConnectedSubscription;
  StreamSubscription<LudoApiException>? _onlineUnavailableSubscription;

  /// `true` from the moment the local seat's roll/move is accepted for
  /// sending until its response (and the follow-up resync) settles. Set
  /// *synchronously* in the command entry point — before its first `await`
  /// — so a second tap (the overlay and the Flame token can both fire for
  /// one physical tap) can never send a second POST.
  bool _commandInFlight = false;
  bool _canReclaimSeat = false;

  /// `true` after a command failed in a way that leaves its outcome
  /// unknown (network/5xx) until a resync or state update reaches the
  /// server again; shows [LudoReconnectingBanner] even when the state
  /// source itself still reports connected.
  bool _commandOffline = false;

  /// The unsettled command attempt, kept after a transient failure so the
  /// retry reuses its idempotency key (the server replays rather than
  /// acting twice). Cleared on success and on any API rejection.
  _OnlineAttempt? _attempt;

  /// Dedupe/ordering/animation bookkeeping for [_applyOnlineViewNow]:
  /// [_lastViewKey] identifies the last applied view exactly (state +
  /// newest event sequence), [_lastViewUpdatedAt] orders views so a laggy
  /// stream can't roll the board backwards, and [_eventWatermark] is the
  /// newest event sequence already rendered (`null` until the first view
  /// establishes the baseline).
  String? _lastViewKey;
  DateTime? _lastViewUpdatedAt;
  int? _eventWatermark;

  /// The newest not-yet-applied view and whether a drain loop is already
  /// running; views that arrive during an animation collapse to the
  /// latest one (its `recent_events` window covers what was skipped, or a
  /// detected gap snaps).
  LudoMatchView? _queuedView;
  bool _applyingViews = false;

  /// The transient notice shown by [LudoNoticePill], and the timer that
  /// clears it.
  String? _notice;
  Timer? _noticeTimer;

  /// Pending auto-move and its board state (`game_board_screen_auto_move`).
  Timer? _autoMoveTimer;
  Object? _autoMoveFor;

  /// While non-null and equal to [_lastViewKey], a command the server
  /// accepted has not yet been reflected by any newer applied view, so the
  /// board must not accept another command against the stale state.
  String? _awaitingBaseline;

  /// `true` unless the active [LudoOnlineMatchSession.stateSource] most
  /// recently reported a connectivity drop ([LudoMatchStateSource.connected]
  /// emitting `false`) — drives [LudoReconnectingBanner]. Always `true` for
  /// a local (non-online) match, which never subscribes to this stream.
  bool _connected = true;

  /// `true` once the state source reported that the match can no longer be
  /// fetched by this player ([LudoMatchPermanentFailureSource]: repeated
  /// 403/404). Replaces the reconnect banner with a "Leave match" pill so
  /// the player is never stuck on a board that will never update.
  bool _matchUnavailable = false;

  /// Set once "don't show again" is checked on a Pass N Play interstitial;
  /// suppresses every further interstitial for the rest of this running
  /// screen instance (a session, per this task's Context/Decisions).
  bool _suppressPassAndPlayInterstitial = false;

  /// Guards against re-entrant bot-turn/interstitial handling while one is
  /// already in flight; a turn change arriving meanwhile sets
  /// [_turnAdvanceQueued] and is handled once the current one finishes.
  bool _turnAdvanceInFlight = false;
  bool _turnAdvanceQueued = false;

  /// `true` while a roll/move's board animation (`_game.applyEvents`,
  /// e.g. the dice tumble or a token hop) is still resolving.
  ///
  /// Root cause of the stuck-turn bug this task fixes: `_state` (and thus
  /// `_canRoll`/`_canMove`, both phase-gate checks) was updated via
  /// `setState` *before* `_game.applyEvents` finished animating, so the
  /// board/dice zone looked interactive again — and genuinely accepted a
  /// human tap — while the previous action's animation was still
  /// in-flight. A second concurrent `_rollDice`/`_handleTokenTap` call
  /// then re-entered `LudoGame.applyEvents` while the first call was still
  /// awaiting it, and because `LudoDiceComponent`/`LudoTokenComponent`
  /// silently drop an in-flight animation's completer when a new one
  /// starts (see the fixes in those files), the *first* call's `await`
  /// never resolved — permanently stranding the turn-advance logic
  /// (`_handleTurnAdvanced`, which starts the bot-turn runner) that was
  /// chained after it, even though `_state` already showed the next
  /// seat's turn. Gating `_canRoll`/`_canMove` on this flag closes the
  /// window entirely: no second `applyEvents` call can start before the
  /// first one's animation has actually finished.
  bool _boardBusy = false;

  /// Guards [_maybeNavigateToResults] against recording `ludo_match_finished`
  /// (and navigating to results) more than once for the same finished match
  /// — see that method's doc comment.
  bool _matchFinishedRecorded = false;

  /// Guards [_leaveEndedMatch] against popping twice when more than one
  /// terminal-status view arrives (stream plus poll).
  bool _endedMatchHandled = false;

  /// `true` from a confirmed online Quit until the board is popped.
  bool _quitting = false;

  /// Online seats already known to have left (see [_noteDepartures]).
  final Set<int> _departedSeats = {};

  @override
  void initState() {
    super.initState();
    assert(widget.seatIdentities.length == widget.config.seats.length);
    unawaited(LudoArtManifest.setMusicDucked(true));
    _rng = DeterministicRng(
      widget.diceSeed ?? DateTime.now().millisecondsSinceEpoch,
    );
    _reducedMotion =
        widget.reducedMotion ??
        LudoSettingsScope.read(context)?.reducedMotion ??
        ReducedMotionSetting();
    _telemetry = widget.telemetry ?? LudoTelemetry();
    _matchStartedAt = DateTime.now();
    _localSaveFuture = widget.localSave != null
        ? Future.value(widget.localSave)
        : LudoLocalSave.production();
    _offlineXpQueueFuture = widget.offlineXpQueue != null
        ? Future.value(widget.offlineXpQueue)
        : LudoOfflineXpQueue.production();
    _state =
        widget.initialState ??
        LudoMatchState.initial(
          ruleset: widget.config.ruleset,
          subjects: [
            for (var i = 0; i < widget.config.seats.length; i++)
              widget.config.seats[i].isBot ? 'bot-$i' : 'local-$i',
          ],
        );
    _game = LudoGame(
      initialState: _state,
      reducedMotion: _reducedMotion,
      skin: skinFor(_layout),
      view: _viewFor(_layout),
      dimmedColors: _emptySeatColors(),
    )..onTokenTap = _handleTokenTap;
    if (widget.onlineMatch != null) {
      _isTable = widget.onlineMatch!.friendTableId != null;
      _tableState = widget.onlineMatch!.initialTableState;
      _canReclaimSeat = widget.onlineMatch!.initialCanReclaimSeat;
      WidgetsBinding.instance.addObserver(this);
      if (_isTable) _checkPresence();
      // No deadline is known yet until the state source delivers its
      // first update (both implementations fetch/listen immediately on
      // construction, so this is a very short-lived gap); the timer ring
      // simply renders nothing until then rather than a stale local one.
      _turnDeadline = null;
      _onlineStatesSubscription = widget.onlineMatch!.stateSource.states.listen(
        _applyOnlineView,
      );
      _onlineConnectedSubscription = widget.onlineMatch!.stateSource.connected
          .listen((value) {
            if (!mounted) return;
            setState(() {
              _connected = value;
              if (value) _commandOffline = false;
            });
          });
      final source = widget.onlineMatch!.stateSource;
      if (source is LudoMatchPermanentFailureSource) {
        _onlineUnavailableSubscription =
            (source as LudoMatchPermanentFailureSource).permanentFailures
                .listen((_) {
                  if (mounted) setState(() => _matchUnavailable = true);
                });
      }
      return;
    }
    _armDeadlineForCurrentTurn();
    // Seat 0 is always the local human player, so a *freshly-started*
    // match never opens on a bot's turn — but a *resumed* match (task 11)
    // can, if the app was killed right after the human's turn handed off
    // to a bot. Cover that case at construction time too, so resuming
    // mid-bot-sequence doesn't strand the match waiting on a seat that
    // will never act.
    if (widget.config.seats[_state.currentPlayerIndex].isBot) {
      scheduleMicrotask(_runBotTurns);
    } else {
      // A resumed match can open on the human's move with one real choice.
      WidgetsBinding.instance.addPostFrameCallback((_) => _maybeAutoMove());
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _bindDicePosition();
    final setting =
        widget.boardLayout ?? LudoSettingsScope.maybeOf(context)?.boardLayout;
    if (identical(setting, _layoutSetting)) return;
    _layoutSetting?.removeListener(_onLayoutSettingChanged);
    _layoutSetting = setting;
    setting?.addListener(_onLayoutSettingChanged);
    _adoptLayout(setting?.value ?? LudoBoardLayout.cornerPods);
  }

  @override
  void didUpdateWidget(GameBoardScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.boardLayout != widget.boardLayout ||
        oldWidget.dicePosition != widget.dicePosition) {
      didChangeDependencies();
    }
  }

  void _onLayoutSettingChanged() {
    if (!mounted) return;
    setState(() => _adoptLayout(_layoutSetting!.value));
  }

  @override
  void dispose() {
    unawaited(LudoArtManifest.setMusicDucked(false));
    _layoutSetting?.removeListener(_onLayoutSettingChanged);
    _dicePositionSetting?.removeListener(_onDicePositionChanged);
    _turnTimeoutTimer?.cancel();
    _checkTimer?.cancel();
    _noticeTimer?.cancel();
    _autoMoveTimer?.cancel();
    _queuedView = null;
    if (widget.onlineMatch != null) {
      WidgetsBinding.instance.removeObserver(this);
    }
    unawaited(_onlineStatesSubscription?.cancel());
    unawaited(_onlineConnectedSubscription?.cancel());
    unawaited(_onlineUnavailableSubscription?.cancel());
    // Disposes the state source too (cancels its polling timer/Firestore
    // subscription) — without this, an online match's background polling
    // would keep running forever after this screen is popped/replaced.
    // `LudoOnlineMatchSession.dispose`/`LudoMatchStateSource.dispose` are
    // both documented safe to call more than once.
    widget.onlineMatch?.dispose();
    super.dispose();
  }

  /// Task 25 reconnect handling: on returning to the foreground during an
  /// online match, re-fetch state via the gateway (ground truth) rather
  /// than continuing to show whatever was in memory before backgrounding —
  /// a stale state must never be shown as current.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _checkTimer?.cancel();
    if (state == AppLifecycleState.resumed && widget.onlineMatch != null) {
      if (_isTable) _checkPresence();
      unawaited(_refreshPrivateView());
    }
  }

  /// Persists [_state] to [_localSaveFuture]'s save after every applied
  /// move (task 11), or clears it once the match reaches
  /// [LudoMatchPhase.finished] so no stale resumable save is left behind.
  Future<void> _persistLocalSave() async {
    final save = await _localSaveFuture;
    if (_state.phase == LudoMatchPhase.finished) {
      await save.clear();
      return;
    }
    await save.save(
      LudoLocalMatchSave(
        state: _state,
        config: widget.config,
        seatIdentities: widget.seatIdentities,
      ),
    );
  }

  void _armDeadlineForCurrentTurn() {
    _turnTimeoutTimer?.cancel();
    _turnDeadline = DateTime.now().add(ludoTurnDuration);
    // Only a human seat's turn is worth tracking a real timeout for; a
    // bot's own "turn" is driven synchronously by the bot-turn runner and
    // never sits idle. This timer only ever records telemetry — no local
    // auto-pass/forfeit action follows from it, matching this task's
    // Context/Decisions (turn-timeout *enforcement* is server-authoritative
    // online play, task 19).
    final seatIndex = _state.currentPlayerIndex;
    if (_state.phase != LudoMatchPhase.finished &&
        !widget.config.seats[seatIndex].isBot) {
      _turnTimeoutTimer = Timer(
        ludoTurnDuration,
        () => _telemetry.turnTimedOut(seatIndex: seatIndex),
      );
    }
  }

  bool _isTable = false;
  bool get _tablePaused => _tableState?.controls?.away.isNotEmpty ?? false;
  Timer? _checkTimer;
  bool _checking = false;
  bool _tableBusy = false;
  ludo_wire.LudoMatchState? _tableState;
  int? _serverStamp;
  DateTime? _testAnchor;
  final _serverElapsed = Stopwatch();
  int? get _serverNow {
    final stamp = _serverStamp;
    if (stamp == null) return null;
    final elapsed = _testAnchor == null
        ? _serverElapsed.elapsed
        : widget.nowForTest!().difference(_testAnchor!);
    return stamp + elapsed.inMilliseconds;
  }

  void _learnServerTime(LudoMatchView view) {
    final stamp = DateTime.tryParse(view.publishedAt)?.millisecondsSinceEpoch;
    if (stamp == null || stamp <= (_serverNow ?? 0)) return;
    _serverStamp = stamp;
    _testAnchor = widget.nowForTest?.call();
    _serverElapsed
      ..reset()
      ..start();
  }

  void _checkPresence() {
    _checkTimer?.cancel();
    if (!_isTable ||
        _quitting ||
        _matchUnavailable ||
        _tableState?.status != ludo_wire.LudoMatchStatus.active ||
        WidgetsBinding.instance.lifecycleState != AppLifecycleState.resumed) {
      return;
    }
    unawaited(_tableAction('check'));
    _checkTimer = Timer.periodic(
      const Duration(seconds: 15),
      (_) => unawaited(_tableAction('check')),
    );
  }

  Future<void> _tableAction(String action, [int? seat]) async {
    if (!mounted || _quitting || _matchUnavailable || _matchFinishedRecorded) {
      return;
    }
    final check = action == 'check';
    if (check ? _checking : _tableBusy) return;
    if (check) {
      _checking = true;
    } else {
      setState(() => _tableBusy = true);
    }
    try {
      final session = widget.onlineMatch!;
      final controls = _tableState?.controls;
      final view = await session.gateway.tablePlay(
        await session.currentGameToken(),
        session.matchId,
        {
          'action': action,
          if (!check)
            'revision': controls?.until == null
                ? controls?.revision
                : controls?.electorate,
          'seat': ?seat,
        },
      );
      if (!mounted) return;

      if (_commandOffline) setState(() => _commandOffline = false);
      _applyOnlineView(view);
    } on Object catch (error) {
      if (!mounted) return;
      if (!check) {
        _showOnlineNotice(
          error is LudoApiException && error.isConflict
              ? 'The table changed.'
              : 'Could not reach the table.',
        );
      }
      if (!check) await _refreshPrivateView();
      if (check) setState(() => _commandOffline = true);
    } finally {
      if (check) {
        _checking = false;
      } else if (mounted) {
        setState(() => _tableBusy = false);
      }
    }
  }

  bool get _isOnline => widget.onlineMatch != null;

  /// Whether the seat that is up has a deadline worth counting down on its
  /// pod. Only the server enforces one; a local turn's 30 s clock just feeds
  /// the `turnTimedOut` telemetry, so showing it would threaten a timeout
  /// that never comes.
  bool get _deadlineTracked =>
      _isOnline &&
      _turnDeadline != null &&
      _state.phase != LudoMatchPhase.finished;

  /// Whether it's a local human seat's turn to roll right now. Any seat
  /// that isn't a bot may act when it's their turn — seat 0 in a
  /// vs-Computer match, or whichever seat is active in a Pass N Play
  /// match sharing this device.
  ///
  /// Online (milestone M1) only the local seat ([LudoOnlineMatchSession.
  /// localSeat]) may act, and only when the server state says it is that
  /// seat's turn to roll and no command/animation/sync is outstanding.
  bool get _canRoll => _isOnline
      ? _isLocalSeatsTurn &&
            _state.phase == LudoMatchPhase.awaitingRoll &&
            !_onlineInputBlocked
      : !_boardBusy &&
            _state.phase == LudoMatchPhase.awaitingRoll &&
            !widget.config.seats[_state.currentPlayerIndex].isBot;

  /// Whether it's a local human seat's turn to move a legal token. See
  /// [_canRoll]'s doc comment for the online rule.
  bool get _canMove => _isOnline
      ? _isLocalSeatsTurn &&
            _state.phase == LudoMatchPhase.awaitingMove &&
            !_onlineInputBlocked
      : !_boardBusy &&
            _state.phase == LudoMatchPhase.awaitingMove &&
            !widget.config.seats[_state.currentPlayerIndex].isBot;

  Future<void> _rollDice() async {
    // Online branch first: it must return before any of the local
    // `_armDeadlineForCurrentTurn`/rules-engine code below ever runs.
    if (_isOnline) return _rollDiceOnline();
    if (!_canRoll) return;
    final previousSeat = _state.currentPlayerIndex;
    final result = rollDice(
      _state,
      FunctionDiceSource(() => _rng.nextInt(6) + 1),
    );
    _noteEvents(result.events);
    setState(() {
      _state = result.state;
      _boardBusy = true;
      _armDeadlineForCurrentTurn();
    });
    try {
      await _game.applyEvents(result.events, result.state);
    } finally {
      if (mounted) setState(() => _boardBusy = false);
    }
    await _persistLocalSave();
    if (_maybeNavigateToResults()) return;
    if (_state.currentPlayerIndex != previousSeat) {
      await _letCentreDieSettle();
    }
    if (!mounted) return;
    await _handleTurnAdvanced(previousSeat);
    _maybeAutoMove();
  }

  Future<void> _handleTokenTap(LudoColor color, int tokenId) async {
    // See `_rollDice`: the online branch returns before any local code.
    if (_isOnline) return _moveTokenOnline(color, tokenId);
    if (!_canMove) return;
    final previousSeat = _state.currentPlayerIndex;
    final localColor = _state.players[_state.currentPlayerIndex].color;
    if (color != localColor) return;
    if (!legalMoves(_state).contains(tokenId)) return;
    final result = applyMove(_state, tokenId);
    _noteEvents(result.events);
    setState(() {
      _state = result.state;
      _boardBusy = true;
      _armDeadlineForCurrentTurn();
    });
    try {
      await _game.applyEvents(result.events, result.state);
    } finally {
      if (mounted) setState(() => _boardBusy = false);
    }
    await _persistLocalSave();
    if (_maybeNavigateToResults()) return;
    await _handleTurnAdvanced(previousSeat);
  }

  /// Shows the Pass N Play "Pass to `<player>`" interstitial for
  /// [seatIndex] and awaits its dismissal before returning, so play only
  /// resumes once the device has (ostensibly) actually changed hands.
  Future<void> _showPassAndPlayInterstitial(int seatIndex) async {
    if (!mounted) return;
    final identity = widget.seatIdentities[seatIndex];
    final dontShowAgain = await Navigator.of(context).push<bool>(
      MaterialPageRoute<bool>(
        builder: (routeContext) => PassAndPlayInterstitial(
          playerName: identity.name,
          avatarId: identity.avatarId,
          onContinue: (value) => Navigator.of(routeContext).pop(value),
        ),
      ),
    );
    if (dontShowAgain == true) {
      _suppressPassAndPlayInterstitial = true;
    }
  }

  void _openPauseDialog() {
    showPauseQuitDialog(
      context,
      soundSettings: widget.soundSettings,
      reducedMotion: _reducedMotion,
      settingsStore:
          widget.settingsStore ?? LudoSettingsScope.read(context)?.store,
      boardLayout: _layoutSetting,
      dicePosition: _dicePositionSetting,
      telemetry: _telemetry,
      wallet: widget.walletState,
      forfeitsOnQuit: _isOnline && !_isTable,
      table: _isTable,
      onQuit: widget.onQuit ?? _defaultOnQuit,
    );
  }

  /// The Quit action's default effect when the caller supplies no
  /// [GameBoardScreen.onQuit] override. A local match pops immediately; an
  /// online match is forfeited first — see [_quitOnlineMatch].
  void _defaultOnQuit() {
    if (widget.onlineMatch == null) {
      Navigator.of(context).maybePop();
      return;
    }
    unawaited(_quitOnlineMatch());
  }

  /// Whether leaving the board would abandon a live online match, which only
  /// Quit may do: system back and the swipe gesture open the pause dialog.
  bool get _backNeedsQuit =>
      _isOnline &&
      !_matchUnavailable &&
      !_endedMatchHandled &&
      _state.phase != LudoMatchPhase.finished;

  void _onBoardPop(bool didPop, Object? result) {
    if (!didPop && !_quitting) _openPauseDialog();
  }

  @override
  Widget build(BuildContext context) {
    return PopScope<Object?>(
      canPop: !_backNeedsQuit,
      onPopInvokedWithResult: _onBoardPop,
      child: _buildScaffold(),
    );
  }

  Widget _buildScaffold() {
    final size = MediaQuery.sizeOf(context);
    final landscape =
        _isOnline && size.width > size.height && size.height < 500;
    final inDock =
        _isTable && !landscape && _layout == LudoBoardLayout.cornerPods;
    final bar = _isTable
        ? SafeArea(
            top: false,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (!inDock)
                  SizedBox(
                    height: landscape ? size.height * 0.55 : 148,
                    child: _tableBar(),
                  ),
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 5),
                  child: Text(
                    'Just for fun, no XP',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      height: 1.13,
                      fontFamily: 'Nunito',
                      color: Color(0xff9fe5bb),
                      fontSize: 14,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ],
            ),
          )
        : _canReclaimSeat && !_matchUnavailable && !_quitting
        ? _SeatReturnBar(onPressed: _commandInFlight ? null : _reclaimSeat)
        : null;
    final board = buildBoardLayout(_layout, _chromeData(inDock: inDock));
    return Scaffold(
      backgroundColor: LudoThemeTokens.backgroundDeepBlue,
      bottomNavigationBar: landscape ? null : bar,
      body: Stack(
        fit: StackFit.expand,
        children: [
          if (landscape)
            Row(
              children: [
                Expanded(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: SizedBox(width: 360, height: 640, child: board),
                  ),
                ),
                if (bar != null) Expanded(child: bar),
              ],
            )
          else if (_isOnline)
            LayoutBuilder(
              builder: (context, constraints) {
                if (inDock &&
                    constraints.maxHeight -
                            MediaQuery.paddingOf(context).vertical >=
                        455) {
                  return board;
                }
                if (constraints.maxHeight -
                        MediaQuery.paddingOf(context).vertical >=
                    480) {
                  return board;
                }
                return FittedBox(
                  fit: BoxFit.scaleDown,
                  child: SizedBox(width: 320, height: 560, child: board),
                );
              },
            )
          else
            board,
          if (_diceInCentre && !_tablePaused) _buildCentreDice(),
          SafeArea(
            child: Stack(
              children: [
                if (widget.onlineMatch != null && _matchUnavailable)
                  _MatchUnavailablePill(onLeave: _leaveBoard)
                else if (widget.onlineMatch != null &&
                    (!_connected || _commandOffline))
                  const LudoReconnectingBanner(),
                if (_notice != null)
                  LudoNoticePill(
                    key: const Key('online-command-notice'),
                    message: _notice!,
                  ),
              ],
            ),
          ),
          if (_quitting) const _LeavingMatchOverlay(),
        ],
      ),
    );
  }
}

/// One local-seat command attempt: its idempotency [key], and the [stamp]
/// (the key of the server view it was issued against) that scopes reuse of
/// that key — see `_GameBoardScreenState._attemptFor`.
final class _OnlineAttempt {
  const _OnlineAttempt({
    required this.kind,
    required this.tokenId,
    required this.stamp,
    required this.key,
  });

  final String kind;
  final int? tokenId;
  final String stamp;
  final String key;
}
