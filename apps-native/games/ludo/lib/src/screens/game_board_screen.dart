/// The game board screen (task 09, restyled by task 12d, board/layout
/// fidelity by task 12d2): composes task 05's `ludo_game.dart` Flame
/// widget with surrounding chrome — one [PlayerCornerCard] per occupied
/// board corner (the active seat's card also hosts its `DiceZone` roll
/// control), the [LudoBackground] painter as the screen's base layer, and
/// a small corner pause/menu icon button opening [PauseQuitDialog] (no
/// full-width title bar). Driven by local `ludo_rules` state for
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

import '../automation/ludo_automation.dart';
import '../game/ludo_board_geometry.dart' show ludoCellCenterAt, ludoGridSize;
import '../game/ludo_bot_turn_runner.dart';
import '../game/ludo_game.dart';
import '../game/ludo_token_component.dart'
    show ludoTokenCellHeightFraction, ludoTokenCellWidthFraction;
import '../net/ludo_auth_controller.dart';
import '../net/ludo_engine_state_codec.dart';
import '../net/ludo_event_mapper.dart';
import '../net/ludo_gateway.dart';
import '../net/ludo_match_models.dart' as ludo_wire;
import '../net/ludo_match_state_source.dart';
import '../net/ludo_session_models.dart' show LudoMatchView;
import '../net/ludo_wire_json.dart' show LudoApiException;
import '../state/ludo_local_save.dart';
import '../state/ludo_offline_xp_queue.dart';
import '../state/ludo_settings_store.dart';
import '../state/ludo_sound_settings.dart';
import '../state/ludo_wallet_state.dart';
import '../state/reduced_motion_setting.dart';
import '../telemetry/ludo_telemetry.dart';
import '../theme/ludo_background_painter.dart';
import '../theme/ludo_theme_tokens.dart';
import '../widgets/ludo_3d_button.dart';
import '../widgets/ludo_level_up_celebration.dart';
import '../widgets/ludo_notice_pill.dart';
import '../widgets/ludo_reconnecting_banner.dart';
import '../widgets/player_corner_card.dart';
import 'mode_setup_sheet.dart';
import 'pass_and_play_interstitial.dart';
import 'pause_quit_dialog.dart';
import 'results_screen.dart';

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
    this.initialState,
    this.localSave,
    this.telemetry,
    this.botTurnDelay = const Duration(milliseconds: 700),
    this.onlineMatch,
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

  /// Test seam: the telemetry sink `ludo_match_finished`/
  /// `ludo_turn_timed_out` record through. `null` (the default) resolves a
  /// fresh production [LudoTelemetry].
  final LudoTelemetry? telemetry;

  /// How long the bot-turn runner (task 12) pauses between each automated
  /// roll/move so the board animation is perceptible. Tests pass
  /// [Duration.zero] so a full bot sequence resolves without a real wait.
  final Duration botTurnDelay;

  /// Task 25: when non-null, this match is online — `_state`/`_turnDeadline`
  /// are driven entirely by [LudoOnlineMatchSession.stateSource] instead of
  /// local `ludo_rules` calls, [initialState] supplies the first-known
  /// state (from the create/join response), and the pause dialog's Quit
  /// action sends a surrender/claim-timeout command through it instead of
  /// just popping the screen. `null` (the default) preserves every local
  /// (Computer/Pass N Play) behavior unchanged.
  final LudoOnlineMatchSession? onlineMatch;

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
  DateTime? _turnDeadline;
  Timer? _turnTimeoutTimer;
  StreamSubscription<LudoMatchView>? _onlineStatesSubscription;
  StreamSubscription<bool>? _onlineConnectedSubscription;
  StreamSubscription<LudoApiException>? _onlineUnavailableSubscription;

  /// Re-renders the turn ring once a second while an online match has a
  /// server deadline: the ring's remaining fraction is only recomputed on
  /// build, and a server-driven match produces no local frames of its own
  /// between state updates. `null` for a local match.
  Timer? _ringTicker;

  /// `true` from the moment the local seat's roll/move is accepted for
  /// sending until its response (and the follow-up resync) settles. Set
  /// *synchronously* in the command entry point — before its first `await`
  /// — so a second tap (the overlay and the Flame token can both fire for
  /// one physical tap) can never send a second POST.
  bool _commandInFlight = false;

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
  /// already in flight (e.g. a stray extra tap during a bot sequence).
  bool _turnAdvanceInFlight = false;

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

  /// Set when an online Quit starts, so a second tap cannot send a second
  /// surrender/claim-timeout (see [_quitOnlineMatch]).
  bool _quitInFlight = false;

  @override
  void initState() {
    super.initState();
    assert(widget.seatIdentities.length == widget.config.seats.length);
    _rng = DeterministicRng(
      widget.diceSeed ?? DateTime.now().millisecondsSinceEpoch,
    );
    _reducedMotion = widget.reducedMotion ?? ReducedMotionSetting();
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
    _game = LudoGame(initialState: _state, reducedMotion: _reducedMotion)
      ..onTokenTap = _handleTokenTap;
    if (widget.onlineMatch != null) {
      WidgetsBinding.instance.addObserver(this);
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
      _ringTicker = Timer.periodic(const Duration(seconds: 1), (_) {
        if (mounted &&
            _turnDeadline != null &&
            _state.phase != LudoMatchPhase.finished) {
          setState(() {});
        }
      });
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
    }
  }

  @override
  void dispose() {
    _turnTimeoutTimer?.cancel();
    _ringTicker?.cancel();
    _noticeTimer?.cancel();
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
    if (state == AppLifecycleState.resumed && widget.onlineMatch != null) {
      unawaited(_refetchOnlineStateOnResume());
    }
  }

  Future<void> _refetchOnlineStateOnResume() async {
    try {
      final view = await widget.onlineMatch!.stateSource.refresh();
      if (mounted) _applyOnlineView(view);
    } on Object {
      // Swallow: a briefly-unavailable network on resume must never crash
      // the board screen. The state source's own stream (Firestore or
      // polling) will pick the next update up on its own.
    }
  }

  DateTime? _parseDeadline(String? deadlineAt) =>
      deadlineAt == null ? null : DateTime.tryParse(deadlineAt);

  /// Entry point for every server-published [LudoMatchView] (the state
  /// source's stream, a resume refetch, a post-command refresh): queues it
  /// and drains the queue serially so two views never animate at once.
  void _applyOnlineView(LudoMatchView view) {
    if (!mounted) return;
    final queued = _queuedView;
    if (queued != null) {
      final incomingAt = DateTime.tryParse(view.matchState.updatedAt);
      final queuedAt = DateTime.tryParse(queued.matchState.updatedAt);
      // An older view must not replace a newer one waiting its turn.
      if (incomingAt != null &&
          queuedAt != null &&
          incomingAt.isBefore(queuedAt)) {
        return;
      }
    }
    _queuedView = view;
    unawaited(_drainOnlineViews());
  }

  Future<void> _drainOnlineViews() async {
    if (_applyingViews) return;
    _applyingViews = true;
    try {
      while (mounted) {
        final view = _queuedView;
        if (view == null) break;
        _queuedView = null;
        await _applyOnlineViewNow(view);
      }
    } finally {
      _applyingViews = false;
    }
  }

  static int? _newestSequence(LudoMatchView view) => view.recentEvents.isEmpty
      ? null
      : view.recentEvents.map((event) => event.sequence).reduce(math.max);

  /// Exactly identifies a view's content (state plus newest event), so the
  /// same view delivered twice — the Firestore stream and `refresh()` both
  /// carry it, a command response and a poll both carry it — applies once.
  static String _viewKey(LudoMatchView view) =>
      '${jsonEncode(view.matchState.toWire())}#${_newestSequence(view)}';

  /// Applies a server-published [LudoMatchView]: updates `_state` and
  /// `_turnDeadline`, then renders the transition on [_game].
  ///
  /// Server state is authoritative — nothing here runs the rules engine. The
  /// transition is animated with the existing `LudoGame.applyEvents`
  /// (dice tumble, token hops, capture flight-back, home-arrival burst)
  /// driven by the server's `recent_events` newer than the last rendered
  /// sequence. It *snaps* to the final state instead (no replay) when
  ///
  /// - this is the first view (the baseline: never replay history),
  /// - the view carries no new events to explain a state change, or
  /// - `recent_events` is a 20-event window, so a gap (the lowest new
  ///   sequence is above watermark + 1) means events were missed and a
  ///   partial replay would show a wrong sequence of moves.
  Future<void> _applyOnlineViewNow(LudoMatchView view) async {
    if (!mounted) return;
    final key = _viewKey(view);
    if (key == _lastViewKey) return;
    final updatedAt = DateTime.tryParse(view.matchState.updatedAt);
    final lastUpdatedAt = _lastViewUpdatedAt;
    if (updatedAt != null &&
        lastUpdatedAt != null &&
        updatedAt.isBefore(lastUpdatedAt)) {
      return;
    }
    _lastViewKey = key;
    if (updatedAt != null) _lastViewUpdatedAt = updatedAt;

    final engineState = _toEngineState(view.matchState);
    final watermark = _eventWatermark;
    final newestSequence = _newestSequence(view);
    final fresh = watermark == null
        ? const <int>[]
        : [
            for (final event in view.recentEvents)
              if (event.sequence > watermark) event.sequence,
          ];
    final lowestFresh = fresh.isEmpty ? null : fresh.reduce(math.min);
    final snap =
        watermark == null || lowestFresh == null || lowestFresh > watermark + 1;
    // A baseline with no events yet is -1 (sequences start at 0), so the
    // very first event of the match still replays.
    if (newestSequence != null && newestSequence > (watermark ?? -2)) {
      _eventWatermark = newestSequence;
    } else {
      _eventWatermark ??= -1;
    }
    final replayEvents = snap
        ? const <LudoReplayEvent>[]
        : ludoReplayEventsFromWire(
            view.recentEvents.where((event) => event.sequence > watermark),
          );

    setState(() {
      _state = engineState;
      _turnDeadline = _parseDeadline(view.matchState.deadlineAt);
      _commandOffline = false;
      _boardBusy = true;
    });
    try {
      if (snap) {
        await _game.setMatchState(engineState, animate: false);
      } else {
        await _game.applyEvents(replayEvents, engineState);
      }
    } finally {
      if (mounted) setState(() => _boardBusy = false);
    }
    // Task 26: a server-driven finish (the opponent's winning move, a
    // claimed timeout, a surrender) must navigate to results the same way
    // a local match's own finishing move does — `_maybeNavigateToResults`
    // is idempotent (`_matchFinishedRecorded`), so a later state-source
    // emission after this screen already navigated away is a safe no-op.
    if (_maybeNavigateToResults()) return;
    _exitIfServerMatchInactive(view.matchState.status);
  }

  /// Defensive stale-board exit: a server match that is no longer
  /// `active`/`waiting` (finished, abandoned, expired) can never accept
  /// another command, so the board must not stay a dead end. A finished
  /// match that carries a finish order is shown as results (the phase is
  /// forced to finished — a forfeit/timeout can leave a mid-turn phase
  /// behind); anything else raises the "Leave match" pill.
  void _exitIfServerMatchInactive(ludo_wire.LudoMatchStatus status) {
    if (status == ludo_wire.LudoMatchStatus.active ||
        status == ludo_wire.LudoMatchStatus.waiting) {
      return;
    }
    if (!mounted) return;
    if (status == ludo_wire.LudoMatchStatus.finished &&
        _state.winnerOrder.isNotEmpty) {
      setState(() => _state = _state.copyWith(phase: LudoMatchPhase.finished));
      if (_maybeNavigateToResults()) return;
    }
    if (!_matchUnavailable) setState(() => _matchUnavailable = true);
  }

  /// Converts the server's wire `LudoMatchState` (`ludo_match_models.dart`,
  /// mirroring `packages/api/src/games/ludo/contracts.ts`) into the
  /// `ludo_rules` engine state this screen (and [LudoGame]) render — the
  /// two types share every enum's Dart-side member names (`LudoColor`,
  /// `LudoMatchPhase`) by construction, so no server-side field rename can
  /// silently desync them without also failing `ludo_match_models.dart`'s
  /// own decode.
  LudoMatchState _toEngineState(ludo_wire.LudoMatchState wire) =>
      ludoEngineStateFromWire(wire);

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

  bool get _isOnline => widget.onlineMatch != null;

  /// An online match's input is blocked while a board animation is still
  /// resolving, while a command is in flight, and from a server-accepted
  /// command until a newer state has actually been applied (so the stale
  /// pre-command state can never accept a second command).
  bool get _onlineInputBlocked =>
      _boardBusy ||
      _commandInFlight ||
      (_awaitingBaseline != null && _awaitingBaseline == (_lastViewKey ?? ''));

  /// Whether, in the server state this screen last applied, it is the
  /// *local seat's* turn (online only).
  bool get _isLocalSeatsTurn =>
      _state.phase != LudoMatchPhase.finished &&
      _state.currentPlayerIndex == widget.onlineMatch!.localSeat;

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

  /// Online only: whether tapping [color]'s token [tokenId] would send a
  /// `move_token` right now — the local seat's turn to move, its own color,
  /// and a token the roll lets it move. `legalMoves` is used purely as a UI
  /// predicate (it is what the board's legal-move highlight already uses);
  /// the server still validates and decides the outcome.
  bool _isTokenTappableOnline(LudoColor color, int tokenId) {
    if (!_canMove) return false;
    final localColor = _state.players[widget.onlineMatch!.localSeat].color;
    return color == localColor && legalMoves(_state).contains(tokenId);
  }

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

  Future<void> _handleTokenTap(LudoColor color, int tokenId) async {
    // See `_rollDice`: the online branch returns before any local code.
    if (_isOnline) return _moveTokenOnline(color, tokenId);
    if (!_canMove) return;
    final previousSeat = _state.currentPlayerIndex;
    final localColor = _state.players[_state.currentPlayerIndex].color;
    if (color != localColor) return;
    if (!legalMoves(_state).contains(tokenId)) return;
    final result = applyMove(_state, tokenId);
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

  Future<void> _rollDiceOnline() async {
    if (!_canRoll) return;
    final online = widget.onlineMatch!;
    await _sendOnlineCommand(
      kind: 'roll_dice',
      tokenId: null,
      send: (key) => online.rollDice(idempotencyKey: key),
    );
  }

  Future<void> _moveTokenOnline(LudoColor color, int tokenId) async {
    if (!_isTokenTappableOnline(color, tokenId)) return;
    final online = widget.onlineMatch!;
    await _sendOnlineCommand(
      kind: 'move_token',
      tokenId: tokenId,
      send: (key) => online.moveToken(tokenId: tokenId, idempotencyKey: key),
    );
  }

  /// The idempotency key for a (re)attempt of [kind]/[tokenId] against the
  /// state this screen currently shows: a retry of an attempt whose outcome
  /// is unknown reuses its key (the server replays instead of acting
  /// twice), while a new action — or the same action once the board has
  /// moved on — gets a fresh one.
  _OnlineAttempt _attemptFor(String kind, int? tokenId) {
    final stamp = _lastViewKey ?? '';
    final existing = _attempt;
    if (existing != null &&
        existing.kind == kind &&
        existing.tokenId == tokenId &&
        existing.stamp == stamp) {
      return existing;
    }
    return _attempt = _OnlineAttempt(
      kind: kind,
      tokenId: tokenId,
      stamp: stamp,
      key: ludoNewIdempotencyKey('ludo-$kind'),
    );
  }

  /// Sends one local-seat command and reconciles with the server. The
  /// in-flight flag is raised synchronously (before the first `await`) so
  /// input is disabled immediately and a duplicate tap sends nothing.
  Future<void> _sendOnlineCommand({
    required String kind,
    required int? tokenId,
    required Future<LudoMatchStateResult> Function(String key) send,
  }) async {
    _commandInFlight = true;
    final baseline = _lastViewKey ?? '';
    final attempt = _attemptFor(kind, tokenId);
    setState(() {});
    try {
      await send(attempt.key);
      _attempt = null;
      if (!mounted) return;
      // `sendCommand` returns only the new match state, not events, so
      // fetch the full view (state + events) to animate from. Until some
      // newer view is applied the stale pre-command state stays locked.
      if ((_lastViewKey ?? '') == baseline) _awaitingBaseline = baseline;
      await _resyncOnline();
    } on Object catch (error) {
      await _handleOnlineCommandError(error);
    } finally {
      _commandInFlight = false;
      if (mounted) setState(() {});
    }
  }

  /// Fetches the ground-truth view and applies it directly:
  /// `FirestoreMatchStateSource.refresh()` does not emit on its `states`
  /// stream, so relying on the stream alone would never show the result of
  /// our own command. A view that also arrives via the stream is applied
  /// once (see [_viewKey]). Returns `false` (and raises the reconnect
  /// banner) when the server can't be reached.
  Future<bool> _resyncOnline() async {
    try {
      final view = await widget.onlineMatch!.stateSource.refresh();
      if (!mounted) return false;
      _applyOnlineView(view);
      return true;
    } on Object {
      if (mounted) setState(() => _commandOffline = true);
      return false;
    }
  }

  /// Classifies a failed command (`LudoApiException` status codes come from
  /// `packages/api/src/games/ludo/errors.ts`):
  ///
  /// - 403/404/409/422 (not your turn, wrong phase, illegal move, not
  ///   seated, match gone) and other 4xx: the server rejected it for the
  ///   state it saw — resync, show a short non-blocking notice, and drop
  ///   the attempt so the next tap uses a fresh idempotency key.
  /// - Anything else (transport failure, timeout, 5xx, token-mint failure):
  ///   the outcome is unknown — keep the attempt (a retry reuses its key),
  ///   show the reconnect banner, and resync.
  Future<void> _handleOnlineCommandError(Object error) async {
    if (!mounted) return;
    final rejected =
        error is LudoApiException &&
        error.statusCode >= 400 &&
        error.statusCode < 500 &&
        error.statusCode != 429;
    if (rejected) {
      _attempt = null;
      final stale = const {403, 404, 409, 422}.contains(error.statusCode);
      _showOnlineNotice(
        stale
            ? 'Board updated - that move was out of date.'
            : "Couldn't send that move. Try again.",
      );
    } else {
      setState(() => _commandOffline = true);
    }
    await _resyncOnline();
  }

  /// Shows [message] in a short-lived [LudoNoticePill] (non-blocking: it
  /// ignores pointers and clears itself).
  ///
  /// A [persistent] notice stays until replaced (the "Leaving match..."
  /// indicator, which lives until the board is popped).
  void _showOnlineNotice(String message, {bool persistent = false}) {
    _noticeTimer?.cancel();
    setState(() => _notice = message);
    if (persistent) return;
    _noticeTimer = Timer(const Duration(seconds: 2), () {
      if (mounted) setState(() => _notice = null);
    });
  }

  /// After a roll/move resolves, drives whatever the *new* active seat
  /// needs: nothing if it's still the same seat (a bonus roll), the
  /// bot-turn runner if it's a bot seat, or the Pass N Play interstitial if
  /// it's a different human seat in a Pass N Play match. Never both — a
  /// vs-Computer match has at most one human seat, and a Pass N Play match
  /// has no bot seats at all.
  Future<void> _handleTurnAdvanced(int previousSeat) async {
    if (_turnAdvanceInFlight) return;
    if (_state.phase == LudoMatchPhase.finished) return;
    final currentSeat = _state.currentPlayerIndex;
    if (currentSeat == previousSeat) return;
    _turnAdvanceInFlight = true;
    try {
      if (widget.config.seats[currentSeat].isBot) {
        await _runBotTurns();
      } else if (!widget.config.isComputerMatch &&
          !_suppressPassAndPlayInterstitial) {
        await _showPassAndPlayInterstitial(currentSeat);
      }
    } finally {
      _turnAdvanceInFlight = false;
    }
  }

  /// Drives every consecutive bot seat's turn from the current state via
  /// [LudoBotTurnRunner], applying each step's animation/persistence one at
  /// a time (never jumping straight to the end of the bot sequence), then
  /// navigates to results if that sequence ended the match.
  Future<void> _runBotTurns() async {
    final runner = LudoBotTurnRunner(
      seats: [
        for (final seat in widget.config.seats)
          LudoBotSeat(isBot: seat.isBot, difficulty: seat.botDifficulty),
      ],
      delayBetweenSteps: widget.botTurnDelay,
    );
    await runner.run(
      _state,
      _rng,
      onStep: (step) async {
        if (!mounted) return;
        setState(() {
          _state = step.state;
          _boardBusy = true;
          _armDeadlineForCurrentTurn();
        });
        try {
          await _game.applyEvents(step.events, step.state);
        } finally {
          if (mounted) setState(() => _boardBusy = false);
        }
        await _persistLocalSave();
      },
    );
    _maybeNavigateToResults();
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

  /// Pushes [ResultsScreen], replacing this screen, once [_state] reaches
  /// [LudoMatchPhase.finished] — recording `ludo_match_finished` first.
  /// Returns whether it navigated, so callers can skip any further
  /// turn-advance handling (bot runner / interstitial) once the match is
  /// over. A no-op (returns `false`) otherwise.
  bool _maybeNavigateToResults() {
    if (_state.phase != LudoMatchPhase.finished) return false;
    // Guards against double-recording/double-navigating: an online match
    // can observe more than one `finished` state-source emission (e.g. a
    // reconnect `refresh()` re-delivering the same final state after this
    // screen already handled the first one).
    if (_matchFinishedRecorded) return true;
    _matchFinishedRecorded = true;
    _telemetry.matchFinished(
      variant: widget.onlineMatch != null
          ? widget.onlineVariant!
          : (widget.config.isComputerMatch
                ? LudoMatchVariant.vsComputer
                : LudoMatchVariant.passAndPlay),
      ruleset: widget.config.ruleset.id,
      winnerSeat: _state.winnerOrder.isNotEmpty
          ? _state.winnerOrder.first
          : _state.currentPlayerIndex,
      duration: DateTime.now().difference(_matchStartedAt),
    );
    // Task 26e: fired for every mode (vs Computer, Pass N Play, online),
    // per task 26a's "XP everywhere" decision. Never awaited: XP
    // submission must never delay the results navigation below, and a
    // failed/offline claim is silently queued by `_submitMatchXp` itself
    // rather than surfaced as an error here.
    final xpEnabled =
        widget.walletState != null &&
        widget.gateway != null &&
        widget.authController != null;
    final xpClaim = xpEnabled ? _submitMatchXp() : null;
    if (!mounted) return true;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => ResultsScreen(
          state: _state,
          config: widget.config,
          seatIdentities: widget.seatIdentities,
          soundSettings: widget.soundSettings,
          reducedMotion: _reducedMotion,
          onQuit: widget.onQuit,
          walletState: widget.walletState,
          gateway: widget.gateway,
          authController: widget.authController,
          xpDelta: xpEnabled ? _matchXpDelta() : null,
          xpClaim: xpClaim,
        ),
      ),
    );
    return true;
  }

  /// The XP this finished match is worth to the local seat (win/loss, per
  /// `.agents/games/ludo-vortex/economy.md`'s 100/40 table). Seat 0 is the
  /// local human's seat in every local mode; an online match's local seat
  /// is whichever seat the server assigned this device's subject.
  int _matchXpDelta() {
    final localSeat = widget.onlineMatch?.localSeat ?? 0;
    final localSeatWon =
        _state.winnerOrder.isNotEmpty && _state.winnerOrder.first == localSeat;
    return localSeatWon ? ludoMatchWinXp : ludoMatchLossXp;
  }

  /// Task 26e: submits this finished match's XP delta (win/loss, per
  /// `.agents/games/ludo-vortex/economy.md`'s 100/40 table) through the
  /// offline queue — which persists it locally first, then attempts the
  /// `xp/claim` call, so a call that can't reach the server (no network)
  /// leaves the delta safely queued for the next successful gateway call
  /// rather than losing it. Applies the claim result onto [widget.
  /// walletState] and shows the level-up celebration on a level crossing.
  /// A no-op (resolves `null`) whenever any of the three required
  /// dependencies is `null` (see each field's doc comment).
  ///
  /// Resolves with the server's claim result, or `null` if nothing was
  /// claimed (queued offline, or the claim failed). Never throws: it is
  /// started unawaited from [_maybeNavigateToResults].
  ///
  /// This screen is replaced by [ResultsScreen] right after the claim
  /// starts, and is disposed once that route transition ends — usually
  /// *before* the network call returns. So everything that only needs
  /// [widget.walletState] (applying the result, re-syncing the wallet) runs
  /// regardless of [mounted]; only the level-up celebration, which needs a
  /// live [BuildContext], is guarded by it. [ResultsScreen] shows the same
  /// claim's outcome as its XP line.
  Future<LudoXpClaimResult?> _submitMatchXp() async {
    final walletState = widget.walletState;
    final gateway = widget.gateway;
    final authController = widget.authController;
    if (walletState == null || gateway == null || authController == null) {
      return null;
    }
    try {
      final offlineXpQueue = await _offlineXpQueueFuture;
      final xpDelta = _matchXpDelta();
      final elapsedMs = DateTime.now()
          .difference(_matchStartedAt)
          .inMilliseconds;
      // Snapshot the cached wallet balance before the claim: the `xp/claim`
      // route (`wallet-routes.ts`) only ever reports `levelsGained`, never
      // the coin/diamond amounts a level-up granted — adding those fields
      // there is explicitly out of scope for this task. Diffing
      // [walletState]'s balance before vs. after a fresh [LudoWalletState.
      // refresh] below reports the celebration's true, server-credited
      // reward without fabricating or hand-rolling the reward formula
      // client-side.
      final coinsBeforeClaim = walletState.coins;
      final diamondsBeforeClaim = walletState.diamonds;
      await offlineXpQueue.enqueue(
        xpDelta: xpDelta,
        elapsedMs: elapsedMs,
        matchesCompleted: 1,
      );
      final result = await offlineXpQueue.flush<LudoXpClaimResult>(
        claim: (pending) async {
          final gameToken = await authController.ensureGameToken();
          return gateway.claimXp(
            xpDelta: pending.xpDelta,
            claimId: pending.claimId,
            elapsedMs: pending.elapsedMs,
            matchesCompleted: pending.matchesCompleted,
            gameToken: gameToken,
          );
        },
      );
      if (result == null) return null;
      // Deliberately not guarded by `mounted`: [walletState] belongs to the
      // lobby, which outlives this screen, and is what the lobby's XP bar
      // and coin chip read.
      walletState.applyXpClaimResult(result);
      // A level-up's coin/diamond bonus (and any server-side grant for this
      // match) is credited alongside the XP claim, so re-sync the wallet;
      // a failed refresh (offline) leaves the balance unchanged.
      await walletState.refresh();
      if (result.levelsGained > 0 && mounted) {
        final coinsGranted = math.max(0, walletState.coins - coinsBeforeClaim);
        final diamondsGranted = math.max(
          0,
          walletState.diamonds - diamondsBeforeClaim,
        );
        // Not awaited: the claim's result must reach [ResultsScreen]'s XP
        // line without waiting for the player to dismiss the dialog.
        unawaited(
          showLudoLevelUpCelebration(
            context,
            newLevel: result.level,
            reward: LudoLevelUpReward(
              coins: coinsGranted,
              diamonds: diamondsGranted,
            ),
            reducedMotion: _reducedMotion,
          ),
        );
      }
      return result;
    } on Object catch (error, stackTrace) {
      // Must never surface: the match is already over and the delta is
      // persisted in the offline queue by now (when `enqueue` succeeded).
      assert(() {
        debugPrint('Ludo: XP claim failed: $error\n$stackTrace');
        return true;
      }());
      return null;
    }
  }

  void _openPauseDialog() {
    showPauseQuitDialog(
      context,
      soundSettings: widget.soundSettings,
      reducedMotion: _reducedMotion,
      settingsStore: widget.settingsStore,
      telemetry: _telemetry,
      wallet: widget.walletState,
      onQuit: widget.onQuit ?? _defaultOnQuit,
    );
  }

  /// The Quit action's default effect when the caller supplies no
  /// [GameBoardScreen.onQuit] override. A local match pops immediately. An
  /// online match sends surrender/claim-timeout through
  /// [LudoOnlineMatchSession.quit] and then pops — see [_quitOnlineMatch]
  /// for how a failed send is told apart.
  void _defaultOnQuit() {
    if (widget.onlineMatch == null) {
      Navigator.of(context).maybePop();
      return;
    }
    unawaited(_quitOnlineMatch());
  }

  /// Quit for an online match. It always leaves the board: a stale or
  /// finished match must never trap the player.
  ///
  /// Shows a persistent "Leaving match..." notice at once, guards against a
  /// second Quit starting a second command, and sends surrender/claim-timeout
  /// with a hard [_quitSendCap]. The send keeps running (best effort) after
  /// the cap or after the screen is popped — it only needs the gateway and
  /// token, not the state source. Then, whatever the outcome (accepted, 4xx
  /// rejection, 5xx, transport failure, timeout):
  ///
  /// - the server *answered* with a rejection (a [LudoApiException] other
  ///   than 401/429/5xx — match gone/not active/finished/surrender not
  ///   supported): one quick best-effort refresh; a finished match is routed
  ///   to [ResultsScreen] through [_applyOnlineView].
  /// - otherwise the board pops back to the first (lobby) route, so a second
  ///   stale board stacked underneath cannot be revealed.
  Future<void> _quitOnlineMatch() async {
    if (_quitInFlight) return;
    _quitInFlight = true;
    final online = widget.onlineMatch!;
    final navigator = Navigator.of(context);
    _showOnlineNotice(_leavingMessage, persistent: true);
    var rejected = false;
    try {
      await online
          .quit(
            currentPlayerIndex: _state.currentPlayerIndex,
            turnDeadline: _turnDeadline,
          )
          .timeout(_quitSendCap);
    } on LudoApiException catch (error) {
      rejected = !_isRetryableApiError(error);
    } on Object {
      // Transport failure, token-mint failure or the cap elapsed: leave
      // anyway; the in-flight send (if any) carries on in the background.
    }
    if (rejected && mounted) await _refreshAfterServerRejectedQuit();
    // A finished match has been (or is being) replaced by ResultsScreen;
    // popping now would pop that instead.
    if (!mounted || _matchFinishedRecorded) return;
    navigator.popUntil((route) => route.isFirst);
  }

  static const _leavingMessage = 'Leaving match...';
  static const _quitSendCap = Duration(seconds: 3);
  static const _quitRefreshCap = Duration(seconds: 2);

  /// A [LudoApiException] that says nothing definitive about the match
  /// (expired token, rate limit, server fault) rather than a rejection of
  /// the command for the match's current state.
  static bool _isRetryableApiError(LudoApiException error) =>
      error.statusCode == 401 ||
      error.statusCode == 429 ||
      error.statusCode >= 500;

  /// One best-effort, capped refresh after the server rejected the quit, so
  /// a match that did finish shows its results instead of silently
  /// vanishing.
  Future<void> _refreshAfterServerRejectedQuit() async {
    final online = widget.onlineMatch!;
    try {
      final view = await online.stateSource.refresh().timeout(_quitRefreshCap);
      if (!mounted) return;
      _applyOnlineView(view);
      await _drainOnlineViews();
    } on Object {
      // The match may be gone entirely (404): nothing to show, just leave.
    }
  }

  /// The online board: the Flame canvas plus, in non-release builds only
  /// (`ludoAutomationEnabled`), the automation layer — a transparent hit
  /// target over each token and the invisible match-id / local-seat nodes.
  /// Release builds render only the [GameWidget]; local boards never come
  /// through here at all.
  Widget _buildOnlineBoard() {
    final game = GameWidget(game: _game);
    if (!ludoAutomationEnabled) {
      return Stack(fit: StackFit.expand, children: [game]);
    }
    final online = widget.onlineMatch!;
    final localColor = _state.players[online.localSeat].color;
    return Stack(
      fit: StackFit.expand,
      children: [
        game,
        LayoutBuilder(
          builder: (context, constraints) {
            final side = math.min(constraints.maxWidth, constraints.maxHeight);
            final boardRect = Rect.fromLTWH(0, 0, side, side);
            final cell = side / ludoGridSize;
            return Stack(
              clipBehavior: Clip.none,
              children: [
                for (final placement in LudoGame.placementsFor(_state))
                  _tokenHitTarget(placement, boardRect, cell),
                _automationMarker(ludoMatchIdId, online.matchId, left: 0),
                _automationMarker(ludoLocalSeatId, localColor.name, left: 2),
              ],
            );
          },
        ),
      ],
    );
  }

  /// A 1x1 invisible, non-interactive semantics node whose label carries
  /// [label] under the automation [identifier].
  Widget _automationMarker(
    String identifier,
    String label, {
    required double left,
  }) {
    return Positioned(
      left: left,
      top: 0,
      width: 1,
      height: 1,
      child: IgnorePointer(
        child: Semantics(
          container: true,
          identifier: ludoAutomationIdentifier(identifier),
          label: label,
          excludeSemantics: true,
          child: const SizedBox.expand(),
        ),
      ),
    );
  }

  /// The transparent hit target laid over one token. Enabled only while
  /// that token is a legal move for the local seat; tapping it runs the
  /// very handler the Flame token's own tap does ([_handleTokenTap]), whose
  /// in-flight guard guarantees one tap sends exactly one command even if
  /// both the overlay and the canvas token fire.
  Widget _tokenHitTarget(
    LudoTokenPlacement placement,
    Rect boardRect,
    double cell,
  ) {
    final color = placement.color;
    final tokenId = placement.tokenId;
    final enabled = _isTokenTappableOnline(color, tokenId);
    final center = ludoCellCenterAt(placement.cell, boardRect);
    final stacked =
        placement.stackOffset.x != 0 || placement.stackOffset.y != 0;
    // Stacked tokens are fanned 0.22 cell apart, so a full pin-sized target
    // would cover its neighbors; keep stacked targets narrower than that.
    final width = stacked ? cell * 0.4 : cell * ludoTokenCellWidthFraction;
    final height = stacked ? cell * 0.4 : cell * ludoTokenCellHeightFraction;
    final cx = center.dx + placement.stackOffset.x * cell;
    final cy = center.dy + placement.stackOffset.y * cell;
    return Positioned(
      key: ValueKey('token-hit-${color.name}-$tokenId'),
      left: cx - width / 2,
      top: cy - height / 2,
      width: width,
      height: height,
      child: Semantics(
        container: true,
        identifier: ludoAutomationIdentifier(ludoTokenId(color.name, tokenId)),
        label: 'Token ${color.name} $tokenId',
        button: true,
        enabled: enabled,
        onTap: enabled
            ? () => unawaited(_handleTokenTap(color, tokenId))
            : null,
        excludeSemantics: true,
        child: enabled
            ? GestureDetector(
                behavior: HitTestBehavior.opaque,
                excludeFromSemantics: true,
                onTap: () => unawaited(_handleTokenTap(color, tokenId)),
                child: const SizedBox.expand(),
              )
            // A disabled target must not swallow taps meant for the
            // canvas underneath.
            : const IgnorePointer(child: SizedBox.expand()),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final sideMargin = MediaQuery.sizeOf(context).width * 0.025;
    return Scaffold(
      backgroundColor: LudoThemeTokens.backgroundDeepBlue,
      body: LudoBackground(
        child: SafeArea(
          child: Stack(
            children: [
              Padding(
                padding: EdgeInsets.symmetric(
                  horizontal: LudoThemeTokens.spaceXs,
                  vertical: LudoThemeTokens.spaceXs,
                ),
                child: Column(
                  children: [
                    // A small top-left pause/menu icon button occupies
                    // this space instead (see the `Positioned` button
                    // below), so the top corner cards sit right under
                    // the safe-area edge with no full-width title bar
                    // pushing them down (task 12d2 removes the "Ludo"
                    // title bar the user feedback called out).
                    const SizedBox(height: LudoThemeTokens.spaceXl),
                    _PlayerCornerRow(
                      corners: const [_Corner.topLeft, _Corner.topRight],
                      config: widget.config,
                      identities: widget.seatIdentities,
                      state: _state,
                      turnDeadline: _turnDeadline,
                      now: widget.nowForTest?.call(),
                      canRoll: _canRoll,
                      onRoll: _rollDice,
                    ),
                    Expanded(
                      // The Flame `GameWidget` fills whatever box it's
                      // given, and `LudoGame` sizes its board to the
                      // *smaller* of that box's two dimensions (see
                      // `LudoGame._boardSize`) — so without this
                      // `AspectRatio`, the `Expanded` region here is
                      // taller (or wider) than it is square, and the
                      // leftover strip the board doesn't paint into
                      // renders as a solid black rectangle (Flame's
                      // default canvas background). Constraining the
                      // widget itself to a 1:1 box before Flame ever
                      // sees it means the canvas *is* the board, with
                      // no unpainted area left over. Only a small
                      // (~2-3% of screen width) side margin separates
                      // the board from the screen edge, per task
                      // 12d2's "board fills the screen width" spec.
                      child: Center(
                        child: Padding(
                          padding: EdgeInsets.symmetric(horizontal: sideMargin),
                          child: AspectRatio(
                            aspectRatio: 1,
                            child: _isOnline
                                ? _buildOnlineBoard()
                                : GameWidget(game: _game),
                          ),
                        ),
                      ),
                    ),
                    _PlayerCornerRow(
                      corners: const [_Corner.bottomLeft, _Corner.bottomRight],
                      config: widget.config,
                      identities: widget.seatIdentities,
                      state: _state,
                      turnDeadline: _turnDeadline,
                      now: widget.nowForTest?.call(),
                      canRoll: _canRoll,
                      onRoll: _rollDice,
                    ),
                  ],
                ),
              ),
              Positioned(
                top: LudoThemeTokens.spaceXs,
                left: LudoThemeTokens.spaceXs,
                child: Ludo3dButton(
                  key: const Key('game-board-menu-button'),
                  semanticLabel: 'Pause',
                  onPressed: _openPauseDialog,
                  padding: const EdgeInsets.all(LudoThemeTokens.spaceSm),
                  borderRadius: LudoThemeTokens.radiusSm,
                  child: const Icon(
                    Icons.pause,
                    color: LudoThemeTokens.textOutline,
                    size: 20,
                  ),
                ),
              ),
              if (widget.onlineMatch != null && _matchUnavailable)
                _MatchUnavailablePill(
                  onLeave: () =>
                      Navigator.of(context).popUntil((r) => r.isFirst),
                )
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
      ),
    );
  }
}

/// Top-anchored pill shown when the server keeps answering 403/404 for this
/// match: it explains the board is frozen and offers the exit.
class _MatchUnavailablePill extends StatelessWidget {
  const _MatchUnavailablePill({required this.onLeave});

  final VoidCallback onLeave;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.topCenter,
      child: SafeArea(
        child: Container(
          key: const Key('match-unavailable-pill'),
          margin: const EdgeInsets.only(top: LudoThemeTokens.spaceSm),
          padding: const EdgeInsets.symmetric(
            horizontal: LudoThemeTokens.spaceLg,
            vertical: LudoThemeTokens.spaceXs,
          ),
          decoration: BoxDecoration(
            color: LudoThemeTokens.backgroundDeepBlue,
            borderRadius: BorderRadius.circular(LudoThemeTokens.radiusPill),
            border: Border.all(color: LudoThemeTokens.gold, width: 2),
            boxShadow: LudoThemeTokens.shadowPanel,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'This match has ended.',
                style: TextStyle(
                  fontFamily: LudoThemeTokens.fontDisplay,
                  color: LudoThemeTokens.textOnDark,
                  fontSize: 14,
                ),
              ),
              const SizedBox(width: LudoThemeTokens.spaceSm),
              Semantics(
                container: true,
                identifier: ludoAutomationIdentifier('ludo-leave-match'),
                label: 'Leave match',
                button: true,
                onTap: onLeave,
                excludeSemantics: true,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 48),
                  child: TextButton(
                    key: const Key('match-unavailable-leave-button'),
                    onPressed: onLeave,
                    child: const Text('Leave match'),
                  ),
                ),
              ),
            ],
          ),
        ),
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

/// The four board quadrants a corner card can occupy, matching this
/// screen's on-board layout (two above the board, two below).
enum _Corner { topLeft, topRight, bottomLeft, bottomRight }

/// Which corner each [LudoColor] seat renders its card in — the same
/// quadrant that color's tokens/home/base occupy on the board itself (see
/// `ludo_board_geometry.dart`'s `ludoHomeOrigin`: red top-left, green
/// top-right, yellow bottom-right, blue bottom-left). Deriving the corner
/// from the seat's own color, rather than hardcoding per-player-count
/// layouts, means a 2-player match naturally reads as top/bottom or
/// diagonal depending on which two colors were chosen (e.g. the
/// Quick-mode red+green default lands top-left/top-right, while a
/// red+yellow pairing lands diagonally) — always visually adjacent to
/// that seat's own quadrant, which is what makes the four-corner layout
/// legible at a glance (task 12d's Context/Decisions).
const _cornerForColor = {
  LudoColor.red: _Corner.topLeft,
  LudoColor.green: _Corner.topRight,
  LudoColor.yellow: _Corner.bottomRight,
  LudoColor.blue: _Corner.bottomLeft,
};

/// One row of up to two [PlayerCornerCard]s (the top pair or the bottom
/// pair). A corner with no seat assigned renders as an empty flexible
/// spacer so its sibling stays aligned to its own side; a row with
/// neither corner occupied (e.g. the bottom row in a 2-player match where
/// both seats' colors map to the top row) collapses to nothing.
class _PlayerCornerRow extends StatelessWidget {
  const _PlayerCornerRow({
    required this.corners,
    required this.config,
    required this.identities,
    required this.state,
    required this.turnDeadline,
    required this.canRoll,
    required this.onRoll,
    this.now,
  });

  final List<_Corner> corners;
  final LudoLocalMatchConfig config;
  final List<LudoSeatIdentity> identities;
  final LudoMatchState state;
  final DateTime? turnDeadline;
  final DateTime? now;
  final bool canRoll;
  final VoidCallback onRoll;

  Map<_Corner, int> get _seatByCorner {
    final map = <_Corner, int>{};
    for (var seat = 0; seat < config.seats.length; seat++) {
      map[_cornerForColor[config.seats[seat].color]!] = seat;
    }
    return map;
  }

  @override
  Widget build(BuildContext context) {
    final seatByCorner = _seatByCorner;
    if (!corners.any(seatByCorner.containsKey)) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: LudoThemeTokens.spaceXs),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final corner in corners)
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: LudoThemeTokens.spaceXs,
                ),
                child: _cornerCard(seatByCorner[corner]),
              ),
            ),
        ],
      ),
    );
  }

  Widget _cornerCard(int? seat) {
    if (seat == null) return const SizedBox.shrink();
    final isActive =
        state.phase != LudoMatchPhase.finished &&
        state.currentPlayerIndex == seat;
    return PlayerCornerCard(
      key: ValueKey('player-corner-card-$seat'),
      name: identities[seat].name,
      avatarId: identities[seat].avatarId,
      color: config.seats[seat].color,
      isActive: isActive,
      deadline: isActive ? turnDeadline : null,
      now: now,
      turnDuration: ludoTurnDuration,
      showDice: isActive,
      diceEnabled: canRoll,
      lastRoll: state.currentRoll,
      onRoll: onRoll,
      showCaptureIndicator:
          config.ruleset.winCondition ==
              LudoWinCondition.oneHomeAndOneCapture &&
          state.players[seat].hasCaptured,
    );
  }
}
