/// The home lobby (task 08): the post-onboarding landing screen with four
/// entry cards matching Ludo King's structure per
/// `.agents/resources/2026-09-19/ludo-reference/study.md` — Computer, Pass N
/// Play, Play with Friends, Online.
///
/// Computer and Pass N Play are enabled and route to task 09's mode/setup
/// sheet, then to the game board screen with the chosen local config. Play
/// with Friends and Online (task 26) are enabled once an online client
/// actually resolves — Firebase init succeeded (task 24) and an API base
/// URL is configured (`ludo_online_client.dart`) — and stay visibly and
/// semantically disabled with a "coming soon" badge and no tap action
/// otherwise (a config-absent build): this screen must never let a tap on
/// a disabled tile silently do nothing while looking tappable.
///
/// No King Pass/subscription offer, coin/diamond purchase prompt, or ad of
/// any kind appears here, matching task 07's product decision.
library;

import 'dart:async' show Completer, TimeoutException, unawaited;

import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show SliverConstraints;
import 'package:ludo_rules/ludo_rules.dart' show LudoColor, LudoRuleset;

import 'friends_table_screen.dart';
import 'friends_table_widgets.dart';
import '../app.dart' show ludoIdentity;
import '../assets/ludo_art_manifest.dart' show LudoArtManifest, LudoArtSlot;
import '../automation/ludo_automation.dart' show ludoAutomationIdentifier;
import '../net/ludo_active_match_models.dart' show LudoActiveMatchSummary;
import '../net/ludo_auth_controller.dart' show LudoAuthController;
import '../net/ludo_deep_link_router.dart' show LudoDeepLinkRouter;
import '../net/ludo_gateway.dart' show LudoCoinTier, LudoGateway;
import '../net/ludo_engine_state_codec.dart' show ludoEngineStateFromWire;
import '../net/ludo_match_models.dart' as ludo_wire;
import '../net/ludo_net_log.dart' show ludoNetLog;
import '../net/ludo_match_state_source.dart'
    show LudoOnlineMatchSession, createLudoMatchStateSource;
import '../net/ludo_online_client.dart';
import '../net/ludo_online_controller.dart';
import '../net/ludo_online_preview_mode.dart' show LudoOnlinePreviewMode;
import '../net/ludo_preview_online.dart' show createLudoPreviewOnlineClient;
import '../net/ludo_wire_json.dart' show LudoApiException;
import '../state/ludo_settings_scope.dart';
import '../state/ludo_daily_reward_prompt_store.dart';
import '../state/ludo_daily_reward_state.dart';
import '../state/ludo_last_setup_store.dart';
import '../state/ludo_local_save.dart';
import '../state/ludo_profile_settings.dart';
import '../state/ludo_sound_settings.dart';
import '../state/reduced_motion_setting.dart';
import '../state/ludo_wallet_state.dart';
import '../telemetry/ludo_telemetry.dart';
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import '../widgets/ludo_3d_button.dart' show Ludo3dButton;
import '../widgets/ludo_avatar.dart'
    show LudoAvatarMotif, LudoAvatarView, ludoAvatarIds, ludoAvatars;
import '../widgets/ludo_dialog_frame.dart';
import '../widgets/ludo_play_now_hero.dart';
import '../widgets/ludo_panel.dart';
import '../widgets/ludo_level_up_celebration.dart';
import '../widgets/ludo_wallet_hud.dart';
import 'daily_reward_auto_open.dart';
import 'daily_reward_launcher.dart';
import 'game_board_screen.dart';
import 'matchmaking_search_screen.dart';
import 'settings_screen.dart';
import 'mode_setup_sheet.dart';
import 'store_launcher.dart';

const _minTapTarget = 48.0;

/// Told about every route change by the app's navigator, so the lobby learns
/// when it becomes the visible screen again (a match quit midway, "Home" from
/// the results) and re-reads what it can offer to resume. Installed in
/// `navigatorObservers` by `LudoApp`; a lobby pumped without it simply does
/// not subscribe.
final RouteObserver<ModalRoute<Object?>> ludoRouteObserver =
    RouteObserver<ModalRoute<Object?>>();

/// How long a local start waits for the online client (and, for "Play now",
/// the active-online-match check) before starting anyway: long enough for a
/// normal cold start to finish so the match can claim its XP and a live
/// online game is never abandoned, short enough that offline play is not held
/// up.
const ludoOnlineReadyWait = Duration(seconds: 2);

/// Builds the seat identities a freshly-started local match shows on its
/// player panels: seat 0 is always "You" (the local human), a bot seat is
/// labeled "Bot N", and any other human seat (Pass N Play) is labeled
/// "Player N". Real onboarding-profile name/avatar wiring for seat 0 is a
/// later task's concern (this screen has no profile dependency).
List<LudoSeatIdentity> _defaultSeatIdentities(LudoLocalMatchConfig config) {
  return [
    for (var seat = 0; seat < config.seats.length; seat++)
      LudoSeatIdentity(
        // "You" only when one person holds the device (vs Computer).
        name: seat == 0 && config.isComputerMatch
            ? 'You'
            : (config.seats[seat].isBot ? 'Bot $seat' : 'Player ${seat + 1}'),
        avatarId: _avatarIdForColor(config.seats[seat].color),
      ),
  ];
}

/// The stable "-face" avatar id for [color] (always present — every
/// [LudoColor] has both a face and spark motif in [ludoAvatars]).
String _avatarIdForColor(LudoColor color) => ludoAvatars
    .firstWhere(
      (avatar) => avatar.color == color && avatar.motif == LudoAvatarMotif.face,
    )
    .id;

/// [serverAvatarId] when it names an avatar this build ships, otherwise the
/// seat [color]'s face avatar (an older server sends none).
String _serverAvatarOrColor(String? serverAvatarId, LudoColor color) =>
    serverAvatarId != null && ludoAvatarIds.contains(serverAvatarId)
    ? serverAvatarId
    : _avatarIdForColor(color);

/// Opens the Match Setup page ([ModeSetupSheet]) for [isComputerMatch] and,
/// once a config is chosen, starts it through [launchLudoLocalMatch]. Leaving
/// the page without starting (`null` result) navigates nowhere.
///
/// [initialSetup] is the remembered setup the page opens on, and
/// [onConfigChosen] is told which config was started (before the board
/// opens), so the caller can remember it.
Future<void> startLudoLocalMatch(
  BuildContext context, {
  required bool isComputerMatch,
  LudoTelemetry? telemetry,
  int? diceSeed,
  LudoWalletState? walletState,
  LudoGateway? gateway,
  LudoAuthController? authController,
  LudoModeSetup? initialSetup,
  void Function(LudoLocalMatchConfig config)? onConfigChosen,
}) async {
  final config = await ModeSetupSheet.show(
    context,
    isComputerMatch: isComputerMatch,
    initialSetup: initialSetup,
    // The match's XP is only claimed with all three of these (see
    // `GameBoardScreen`'s results navigation), so only then is it promised.
    showXpReward:
        walletState != null && gateway != null && authController != null,
  );
  if (config == null || !context.mounted) return;
  onConfigChosen?.call(config);
  await launchLudoLocalMatch(
    context,
    config: config,
    telemetry: telemetry,
    diceSeed: diceSeed,
    walletState: walletState,
    gateway: gateway,
    authController: authController,
  );
}

/// Records `ludo_match_started` for [config] and pushes [GameBoardScreen] for
/// it: the one launch path shared by the setup page's Start and the lobby's
/// "Play now", so telemetry, the wallet/XP wiring, sounds and resume behave
/// identically whichever way a local match was started.
Future<void> launchLudoLocalMatch(
  BuildContext context, {
  required LudoLocalMatchConfig config,
  LudoTelemetry? telemetry,
  int? diceSeed,
  LudoWalletState? walletState,
  LudoGateway? gateway,
  LudoAuthController? authController,
}) async {
  (telemetry ?? LudoTelemetry()).matchStarted(
    variant: config.isComputerMatch
        ? LudoMatchVariant.vsComputer
        : LudoMatchVariant.passAndPlay,
    ruleset: config.ruleset.id,
    seatCount: config.playerCount,
  );
  final layoutScope = LudoSettingsScope.read(context);
  await Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => GameBoardScreen(
        config: config,
        seatIdentities: _defaultSeatIdentities(config),
        soundSettings: layoutScope?.soundSettings ?? LudoSoundSettings(),
        reducedMotion: layoutScope?.reducedMotion,
        boardLayout: layoutScope?.boardLayout,
        settingsStore: layoutScope?.store,
        telemetry: telemetry,
        diceSeed: diceSeed,
        // Task 26e: wires this local match's XP claim into the same
        // wallet/gateway the lobby's HUD chips read from, whenever one
        // resolved (production or the debug preview client) — `null`
        // (unresolved online client) simply disables XP submission for
        // this match, per `GameBoardScreen`'s own "any of the four
        // `null` disables it" doc comment.
        walletState: walletState,
        gateway: gateway,
        authController: authController,
      ),
    ),
  );
}

/// Builds the [LudoLocalMatchConfig]/seat-identity list [GameBoardScreen]
/// needs from an online match's wire state — the online counterpart of
/// [_defaultSeatIdentities]. [localSeat] is labelled "You"; every other seat
/// shows the name the server sent for it (`display_name`: a generated
/// persona in public matches, the player's own profile name in a private
/// room), or "Player N" from a server that predates personas.
///
/// Every online seat is a plain seat here, never a client-run bot: the
/// server plays any bot seat itself and deliberately does not say which seat
/// that is (epic 33), so no seat is flagged as a bot and the match is never a
/// "computer match".
(LudoLocalMatchConfig, List<LudoSeatIdentity>) _onlineConfigAndIdentities({
  required ludo_wire.LudoMatchState wire,
  required int localSeat,
}) {
  final ruleset = LudoRuleset.byId[wire.mode.toWire()]!;
  final seats = <LudoSeatConfig>[];
  final identities = <LudoSeatIdentity>[];
  for (final player in wire.players) {
    final color = LudoColor.values.byName(player.color.toWire());
    seats.add(LudoSeatConfig(color: color, isBot: false));
    identities.add(
      LudoSeatIdentity(
        name: player.seat == localSeat
            ? 'You'
            : (player.displayName ?? 'Player ${player.seat + 1}'),
        // The server's persona avatar when it sent one that this build knows,
        // else the seat colour's face avatar.
        avatarId: _serverAvatarOrColor(player.avatarId, color),
      ),
    );
  }
  return (
    LudoLocalMatchConfig(
      ruleset: ruleset,
      seats: seats,
      isComputerMatch: false,
    ),
    identities,
  );
}

/// Pushes [GameBoardScreen] for a ready online match, recording the
/// online-mode `ludo_match_started` variant first (task 26).
Future<void> _launchOnlineMatch(
  BuildContext context, {
  required LudoOnlineClient onlineClient,
  required LudoOnlineMatchReadyResult ready,
  required LudoMatchVariant variant,
  LudoTelemetry? telemetry,

  /// Task 26e fix: forwarded to `GameBoardScreen` alongside
  /// [onlineClient]'s gateway/auth controller so `_submitMatchXp` (and
  /// therefore the level-up celebration) actually runs for an online
  /// match instead of silently no-op'ing — see
  /// `GameBoardScreen._submitMatchXp`'s doc comment on why all three of
  /// walletState/gateway/authController must be non-null together.
  LudoWalletState? walletState,

  /// `false` when re-entering a match already under way (the lobby's
  /// "Resume match" banner), so `ludo_match_started` is not counted twice.
  bool recordStart = true,
}) async {
  if (!context.mounted) return;
  final (config, identities) = _onlineConfigAndIdentities(
    wire: ready.wireMatchState,
    localSeat: ready.localSeat,
  );
  final effectiveTelemetry =
      telemetry ?? onlineClient.onlineController.telemetry;
  if (recordStart) {
    effectiveTelemetry.matchStarted(
      variant: variant,
      ruleset: config.ruleset.id,
      seatCount: config.playerCount,
    );
  }
  final firestoreAndPolling = createLudoMatchStateSource(
    gateway: onlineClient.gateway,
    appId: ludoIdentity.stableId,
    environment: ready.wireMatchState.environment,
    matchId: ready.matchId,
    gameToken: ready.gameToken,
    // Game tokens expire after 300s, but a match can run longer: both the
    // polling source and the command session re-mint (cached, refreshed
    // ahead of expiry) instead of reusing the launch-time token forever.
    gameTokenProvider: onlineClient.authController.ensureGameToken,
  );
  // Epic 33: when the server offers the realtime relay, it is preferred, with
  // Firestore and the HTTP poll kept underneath as the fallback.
  final stateSource =
      onlineClient.relay?.wrap(firestoreAndPolling, matchId: ready.matchId) ??
      firestoreAndPolling;
  final onlineMatch = LudoOnlineMatchSession(
    friendTableId: ready.wireMatchState.friendTableId,
    initialTableState: ready.wireMatchState.friendTableId == null
        ? null
        : ready.wireMatchState,
    initialCanReclaimSeat: ready.wireMatchState.canReclaimSeat,
    gateway: onlineClient.gateway,
    matchId: ready.matchId,
    gameToken: ready.gameToken,
    localSeat: ready.localSeat,
    stateSource: stateSource,
    gameTokenProvider: onlineClient.authController.ensureGameToken,
  );
  ludoNetLog(
    'state board match=${ready.matchId} seat=${ready.localSeat} '
    'status=${ready.wireMatchState.status.name}',
  );
  final layoutScope = LudoSettingsScope.read(context);
  await Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => GameBoardScreen(
        config: config,
        seatIdentities: identities,
        soundSettings: layoutScope?.soundSettings ?? LudoSoundSettings(),
        reducedMotion: layoutScope?.reducedMotion,
        boardLayout: layoutScope?.boardLayout,
        settingsStore: layoutScope?.store,
        initialState: ludoEngineStateFromWire(ready.wireMatchState),
        telemetry: effectiveTelemetry,
        onlineMatch: onlineMatch,
        tableScore: onlineMatch.friendTableId == null
            ? null
            : FriendsScore(
                call: onlineClient.onlineController.friendsTables,
                id: onlineMatch.friendTableId!,
              ),
        tableRematch:
            onlineMatch.friendTableId == null ||
                onlineClient.gateway.friendsTableEnabled != true
            ? null
            : () {
                if (!context.mounted) return;
                Navigator.pop(context);
                unawaited(
                  startLudoOnlineFriendsFlow(
                    context,
                    onlineClient: onlineClient,
                    tableId: onlineMatch.friendTableId,
                    telemetry: telemetry,
                    walletState: walletState,
                  ),
                );
              },
        onlineVariant: variant,
        walletState: walletState,
        gateway: onlineClient.gateway,
        authController: onlineClient.authController,
      ),
    ),
  );
}

/// Automation identifier of the lobby's "Resume match" banner for an online
/// match still under way (non-release builds only).
const ludoResumeMatchId = 'ludo-resume-match';

/// Re-opens the board for [match] (an entry of `GET .../matches/active`)
/// through the same launch path a finished room/matchmaking wait uses:
/// the full match state is read first, then [_launchOnlineMatch] pushes
/// the board with a fresh state source and command session.
Future<void> resumeLudoOnlineMatch(
  BuildContext context, {
  required LudoOnlineClient onlineClient,
  required LudoActiveMatchSummary match,
  LudoTelemetry? telemetry,
  LudoWalletState? walletState,
}) async {
  final ready = await onlineClient.onlineController.resumeMatch(
    matchId: match.matchId,
  );
  if (!context.mounted) return;
  await _launchOnlineMatch(
    context,
    onlineClient: onlineClient,
    ready: ready,
    variant: match.origin == 'matchmaking'
        ? LudoMatchVariant.online
        : LudoMatchVariant.room,
    telemetry: telemetry,
    walletState: walletState,
    recordStart: false,
  );
}

/// Drives the "Play with Friends" tile: create-room or join-room, then
/// (for create) waits for a friend to fill the room before launching the
/// board, or (for join) launches immediately — a join always completes the
/// room.
Future<void> startLudoOnlineFriendsFlow(
  BuildContext context, {
  required LudoOnlineClient onlineClient,
  LudoTelemetry? telemetry,

  /// Task 26e fix: forwarded to [_launchOnlineMatch] so an online match
  /// started from this flow wires the wallet/XP path — see
  /// [_launchOnlineMatch]'s `walletState` doc comment.
  LudoWalletState? walletState,

  /// Test seam: overrides the native share-sheet call. `null` (the
  /// default) in production, where it calls `Share.share`. Overridden in
  /// tests (never a real platform channel, which doesn't exist in a
  /// `flutter test` host process).
  Future<void> Function(String inviteLink)? shareInviteLink,

  /// Pre-fills the Join tab with a room code and opens on it directly —
  /// set by a routed invite link (task 26x's `ludo_deep_link_router.dart`).
  /// `null` (the default) opens on the Create tab as before.
  String? initialJoinCode,
  String? tableId,

  /// The player's own profile name. Sent with a create or join so the friend
  /// in the private room sees it (the server never shows it in public
  /// matches, which use generated personas).
  String? profileName,
}) async {
  final tableLink = initialJoinCode?.length == 8;
  if (tableLink && onlineClient.gateway.friendsTableEnabled == null) {
    try {
      await onlineClient.onlineController.activeMatches();
    } on Object catch (e) {
      ludoNetLog('Table invite unavailable: ${e.runtimeType}');
    }
  }
  if (!context.mounted) return;
  if (onlineClient.gateway.friendsTableEnabled == true &&
      (initialJoinCode == null || tableLink)) {
    final result = await Navigator.push<String>(
      context,
      MaterialPageRoute(
        builder: (_) => FriendsTableScreen(
          call: onlineClient.onlineController.friendsTables,
          name: profileName,
          code: initialJoinCode,
          id: tableId,
          share: shareInviteLink,
        ),
      ),
    );
    if (result == null || !context.mounted) return;
    if (result.startsWith('match:')) {
      try {
        final ready = await onlineClient.onlineController.resumeMatch(
          matchId: result.substring(6),
        );
        if (context.mounted) {
          await _launchOnlineMatch(
            context,
            onlineClient: onlineClient,
            ready: ready,
            variant: LudoMatchVariant.room,
            telemetry: telemetry,
            walletState: walletState,
          );
        }
      } on Object catch (e) {
        if (context.mounted) await _showRoomJoinError(context, e);
      }
      return;
    }
    initialJoinCode = result == 'room:' ? null : result.substring(5);
  } else if (tableLink) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Friends Table is unavailable.')),
    );
    return;
  }
  // Refresh first (not awaited) so the coin-tier selector, which listens
  // to the wallet, reflects the server balance rather than a stale cache.
  unawaited(walletState?.refresh());
  final choice = await FriendsSetupSheet.show(
    context,
    allowTableCode: onlineClient.gateway.friendsTableEnabled == true,
    initialJoinCode: initialJoinCode,
    wallet: walletState,
  );
  if (choice == null || !context.mounted) return;
  switch (choice) {
    case LudoFriendsCreateChoice(
      :final mode,
      :final seatTarget,
      :final coinTier,
    ):
      final LudoCreatedRoom created;
      // The sheet has already closed, so without this the player sits on
      // the bare lobby for as long as the create request takes (seen on
      // device: the lobby came back and the room only showed up later).
      final rootNavigator = Navigator.of(context, rootNavigator: true);
      unawaited(
        _showProgressDialog(
          context,
          key: const Key('room-creating-dialog'),
          title: 'Creating room...',
          message: 'Setting up your room',
        ),
      );
      try {
        created = await onlineClient.onlineController.createRoom(
          mode: mode,
          seatTarget: seatTarget,
          coinTier: coinTier,
          profileName: profileName,
        );
      } on Object catch (error) {
        if (rootNavigator.mounted) rootNavigator.pop();
        if (!context.mounted) return;
        // Safe to retry: the server's createRoom replays the caller's
        // existing waiting room for the same mode/seats/tier.
        await _showOnlineErrorDialog(
          context,
          title: 'Create failed',
          message: _roomCreateErrorMessage(error),
          okKey: const Key('room-create-error-ok-button'),
        );
        return;
      }
      if (rootNavigator.mounted) rootNavigator.pop();
      if (!context.mounted) return;
      final wait = onlineClient.onlineController.awaitRoomFilled(
        roomCode: created.roomCode,
      );
      // Task 26x: the room code is shown on-screen with its own copy/share
      // affordances (`MatchmakingSearchScreen`'s `_RoomCodeChip`) instead
      // of blindly firing the native share sheet the moment the room is
      // created — the player decides whether/how to share it.
      final ready = await MatchmakingSearchScreen.show(
        context,
        wait,
        title: 'Waiting for a friend...',
        roomCode: created.roomCode,
        inviteLink: created.inviteLink,
        shareInviteLink: shareInviteLink,
      );
      if (ready == null || !context.mounted) return;
      await _launchOnlineMatch(
        context,
        onlineClient: onlineClient,
        ready: ready,
        variant: LudoMatchVariant.room,
        telemetry: telemetry,
        walletState: walletState,
      );
    case LudoFriendsJoinChoice(:final roomCode):
      if (roomCode.length == 8) {
        return startLudoOnlineFriendsFlow(
          context,
          onlineClient: onlineClient,
          telemetry: telemetry,
          walletState: walletState,
          shareInviteLink: shareInviteLink,
          initialJoinCode: roomCode,
          profileName: profileName,
        );
      }
      final LudoOnlineMatchReadyResult ready;
      // The join sheet has already closed by now, so show a lightweight
      // "Joining..." overlay while the request is in flight (it can take a
      // few seconds) instead of leaving the user on a silent lobby.
      final rootNavigator = Navigator.of(context, rootNavigator: true);
      unawaited(
        _showProgressDialog(
          context,
          key: const Key('room-joining-dialog'),
          title: 'Joining...',
          message: 'Joining the room',
        ),
      );
      try {
        ready = await onlineClient.onlineController.joinRoom(
          roomCode: roomCode,
          profileName: profileName,
        );
      } on Object catch (error) {
        if (rootNavigator.mounted) rootNavigator.pop();
        if (!context.mounted) return;
        await _showRoomJoinError(context, error);
        return;
      }
      if (rootNavigator.mounted) rootNavigator.pop();
      if (!context.mounted) return;
      await _launchOnlineMatch(
        context,
        onlineClient: onlineClient,
        ready: ready,
        variant: LudoMatchVariant.room,
        telemetry: telemetry,
        walletState: walletState,
      );
  }
}

/// A non-dismissible progress dialog ("Joining...", "Creating room...")
/// shown while a room request is in flight. The caller dismisses it by
/// popping the root navigator once the request settles.
Future<void> _showProgressDialog(
  BuildContext context, {
  required Key key,
  required String title,
  required String message,
}) {
  return showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (dialogContext) => PopScope(
      canPop: false,
      child: LudoFramedDialog(
        key: key,
        child: LudoDialogFrame(
          title: title,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(strokeWidth: 3),
              ),
              const SizedBox(width: LudoThemeTokens.spaceLg),
              Flexible(child: Text(message, style: LudoTextStyles.body)),
            ],
          ),
        ),
      ),
    ),
  );
}

const _insufficientBalanceMessage =
    "You don't have enough coins for that table's entry fee. Pick a lower "
    'table or play free.';

String _roomCreateErrorMessage(Object error) => switch (error) {
  LudoApiException(code: 'ludo_insufficient_balance') =>
    _insufficientBalanceMessage,
  LudoApiException(code: 'ludo_coin_tables_disabled') =>
    ludoCoinTablesUnavailableMessage,
  _ => "Couldn't create the room. Check your connection and try again.",
};

/// Surfaces a failed room join (invalid code, expired room, or a
/// network/server error) as a themed [LudoDialogFrame] dialog instead of
/// letting the exception propagate unhandled (task 26x: the documented gap
/// left by task 26, which never wrapped `joinRoom` in a `try`/`catch` at
/// all).
Future<void> _showRoomJoinError(BuildContext context, Object error) async {
  final message = switch (error) {
    LudoApiException(code: 'ludo_room_not_found') =>
      "That room code doesn't exist. Double-check it and try again.",
    LudoApiException(code: 'ludo_room_expired') =>
      'This invite has expired. Ask your friend for a new one.',
    LudoApiException(code: 'ludo_match_not_joinable') =>
      'That room is already full or its match has started. Ask your friend '
          'for a new code.',
    LudoApiException(code: 'ludo_insufficient_balance') =>
      _insufficientBalanceMessage,
    LudoApiException(code: 'ludo_coin_tables_disabled') =>
      ludoCoinTablesUnavailableMessage,
    _ => "Couldn't join that room. Check your connection and try again.",
  };
  await _showOnlineErrorDialog(
    context,
    title: 'Join failed',
    message: message,
    okKey: const Key('room-join-error-ok-button'),
  );
}

Future<void> _showOnlineErrorDialog(
  BuildContext context, {
  required String title,
  required String message,
  required Key okKey,
}) async {
  await showDialog<void>(
    context: context,
    builder: (dialogContext) => LudoFramedDialog(
      child: LudoDialogFrame(
        title: title,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              message,
              style: LudoTextStyles.body,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: LudoThemeTokens.spaceLg),
            SizedBox(
              width: double.infinity,
              child: Ludo3dButton(
                key: okKey,
                semanticLabel: 'OK',
                onPressed: () => Navigator.of(dialogContext).pop(),
                child: const Text('OK'),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

/// Drives the "Online" tile: ruleset/player-count pick, then a cancelable
/// matchmaking search, then the board once matched.
Future<void> startLudoOnlineMatchmakingFlow(
  BuildContext context, {
  required LudoOnlineClient onlineClient,
  LudoTelemetry? telemetry,

  /// Task 26e fix: forwarded to [_launchOnlineMatch] — see its
  /// `walletState` doc comment.
  LudoWalletState? walletState,

  /// The remembered ruleset/player count the setup page opens on.
  LudoModeSetup? initialSetup,

  /// Told the ruleset and player count of the search the player started, so
  /// the caller can remember them (never the coin tier).
  void Function(LudoOnlineSetupChoice choice)? onSetupChosen,
}) async {
  // See startLudoOnlineFriendsFlow: the tier selector reads the balance.
  unawaited(walletState?.refresh());
  final choice = await OnlineModeSetupSheet.show(
    context,
    wallet: walletState,
    initialSetup: initialSetup,
  );
  if (choice == null || !context.mounted) return;
  onSetupChosen?.call(choice);
  final wait = onlineClient.onlineController.startMatchmaking(
    mode: choice.mode,
    seatTarget: choice.seatTarget,
    coinTier: choice.coinTier,
  );
  final ready = await MatchmakingSearchScreen.show(context, wait);
  if (ready == null || !context.mounted) return;
  await _launchOnlineMatch(
    context,
    onlineClient: onlineClient,
    ready: ready,
    variant: LudoMatchVariant.online,
    telemetry: telemetry,
    walletState: walletState,
  );
}

/// The kind of local match a [LudoResumableMatchSummary] describes.
enum LudoResumableMatchMode {
  /// A match against the local computer/bot opponent(s).
  computer,

  /// A local pass-and-play match (multiple humans sharing one device).
  passAndPlay,
}

/// A summary of an in-progress local match to resume, shown by the home
/// lobby's resume affordance instead of (or alongside) the four entry
/// cards.
///
/// This is only an integration point for task 11's real save/restore
/// mechanism: this task defines the shape and renders it when supplied,
/// but never constructs one itself (the lobby's default is `null`, i.e. no
/// resumable match).
final class LudoResumableMatchSummary {
  const LudoResumableMatchSummary({
    required this.mode,
    required this.description,
  });

  /// Which local mode the in-progress match was started in.
  final LudoResumableMatchMode mode;

  /// A short human-readable summary shown on the resume card, e.g.
  /// "Classic - 2 players - Turn 5".
  final String description;
}

/// The four home lobby entry cards, plus (task 11) a resume affordance for
/// an in-progress local match.
class HomeLobbyScreen extends StatefulWidget {
  const HomeLobbyScreen({
    super.key,
    this.resumableMatch,
    this.onResume,
    this.onPlayComputer,
    this.onPlayPassAndPlay,
    this.localSave,
    this.telemetry,
    this.diceSeed,
    this.profile,
    this.profileStore,
    this.onlineClient,
    this.loadOnlineClient,
    this.onPlayFriends,
    this.onPlayOnline,
    this.shareInviteLink,
    this.wallet,
    this.onOpenStore,
    this.dailyReward,
    this.onOpenDailyRewards,
    this.dailyRewardPromptStore,
    this.apiConfigured,
    this.lastSetupStore,
  });

  /// Test seam: a summary to show the resume affordance for, bypassing this
  /// screen's own load from [localSave] entirely. `null` (the default) in
  /// production, where the screen loads whatever `ludo_local_save.dart` has
  /// saved (if anything) on init instead.
  final LudoResumableMatchSummary? resumableMatch;

  /// Test seam: overrides tapping the resume affordance. `null` (the
  /// default) in production, where a tap instead pushes [GameBoardScreen]
  /// with the loaded save's state/config/identities.
  final VoidCallback? onResume;

  /// Invoked when the Computer card is tapped. Defaults to a no-op
  /// placeholder push until task 09's mode/setup sheet exists.
  final VoidCallback? onPlayComputer;

  /// Invoked when the Pass N Play card is tapped. Defaults to a no-op
  /// placeholder push until task 09's mode/setup sheet exists.
  final VoidCallback? onPlayPassAndPlay;

  /// Test seam: the save this screen loads a resumable match from when
  /// [resumableMatch] is not explicitly supplied. `null` (the default)
  /// resolves the production save (`LudoLocalSave.production`) lazily.
  final LudoLocalSave? localSave;

  /// Test seam: the telemetry sink `ludo_match_started` records through
  /// (and forwards to the pushed `GameBoardScreen`). `null` (the default)
  /// resolves a fresh production [LudoTelemetry].
  final LudoTelemetry? telemetry;

  /// Test seam: forwarded to `startLudoLocalMatch`'s pushed
  /// `GameBoardScreen` when the Computer/Pass N Play tiles use their
  /// default (non-overridden) navigation. `null` (the default) in
  /// production, where the dice source seeds itself from the current time.
  final int? diceSeed;

  /// Test seam: the profile identity (avatar + name) the lobby header
  /// shows, bypassing this screen's own load from [profileStore] entirely.
  /// `null` (the default) in production, where the screen loads whatever
  /// `ludo_profile_settings.dart` has saved (falling back to the generated
  /// default name/avatar if onboarding was skipped) on init instead.
  final LudoProfileSettings? profile;

  /// Test seam: the store this screen loads [profile] from when it is not
  /// explicitly supplied. `null` (the default) resolves the production
  /// store (`LudoProfileStore.production`) lazily, the same pattern
  /// `splash_screen.dart` uses.
  final LudoProfileStore? profileStore;

  /// Task 26e: the cached wallet/level state the HUD chips read from.
  /// `null` (the default, and always in widget tests that don't care about
  /// the economy) hides the HUD chips entirely — this screen never
  /// constructs a [LudoWalletState] itself, since doing so needs a
  /// [LudoAuthController] this screen has no other reason to depend on.
  final LudoWalletState? wallet;

  /// Test seam: the resolved online client this screen's Play-with-Friends/
  /// Online tiles use, bypassing this screen's own async
  /// [loadOnlineClient] resolution entirely. `null` (the default) in
  /// production, where the screen calls [loadOnlineClient] on init and
  /// enables the tiles only if it resolves non-null (Firebase init
  /// succeeded and an API base URL is configured) — see
  /// `ludo_online_client.dart`'s doc comment.
  final LudoOnlineClient? onlineClient;

  /// Test seam: the async resolver this screen calls when [onlineClient]
  /// is not explicitly supplied. `null` (the default) resolves the
  /// production client (`createLudoOnlineClientForApp`) lazily.
  final Future<LudoOnlineClient?> Function()? loadOnlineClient;

  /// Test seam: overrides tapping the Play-with-Friends card once online
  /// is available. `null` (the default) in production, where a tap starts
  /// [startLudoOnlineFriendsFlow].
  final VoidCallback? onPlayFriends;

  /// Test seam: overrides tapping the Online card once online is
  /// available. `null` (the default) in production, where a tap starts
  /// [startLudoOnlineMatchmakingFlow].
  final VoidCallback? onPlayOnline;

  /// Test seam forwarded to [startLudoOnlineFriendsFlow]'s own
  /// `shareInviteLink` parameter. `null` (the default) in production.
  final Future<void> Function(String inviteLink)? shareInviteLink;

  /// Test seam (task 26g): overrides tapping the header's Store button.
  /// `null` (the default) in production, where a tap opens the store via
  /// [openLudoStore].
  final VoidCallback? onOpenStore;

  /// Task 26h: the daily reward calendar state the header's rewards button
  /// and its "ready to claim" badge read from. `null` (the default) derives
  /// one from whichever online client resolves, exactly like [wallet].
  final LudoDailyRewardState? dailyReward;

  /// Test seam (task 26h): overrides tapping the rewards button. `null` (the
  /// default) in production, where a tap opens [openLudoDailyRewards].
  final VoidCallback? onOpenDailyRewards;

  /// Test seam: where the calendar's last auto-shown day is kept. `null` (the
  /// default) resolves [LudoDailyRewardPromptStore.production] lazily.
  final LudoDailyRewardPromptStore? dailyRewardPromptStore;

  /// Test seam: whether this build has an API to reach, which is what shows
  /// the rewards button even before (or without) an online client. `null`
  /// (the default) reads the build's API base URL.
  final bool? apiConfigured;

  /// Test seam: where the last-used setup is remembered, which "Play now"
  /// starts and the setup pages open on. `null` (the default) resolves
  /// [LudoLastSetupStore.production] lazily.
  final LudoLastSetupStore? lastSetupStore;

  @override
  State<HomeLobbyScreen> createState() => _HomeLobbyScreenState();
}

class _HomeLobbyScreenState extends State<HomeLobbyScreen>
    with WidgetsBindingObserver, RouteAware {
  /// Fallback toggle state for the lobby's Settings screen when no
  /// [LudoSettingsScope] is installed (widget tests that pump the lobby
  /// directly). In the app the scope's single loaded instances are used.
  final LudoSoundSettings _fallbackSound = LudoSoundSettings();
  final ReducedMotionSetting _fallbackReducedMotion = ReducedMotionSetting();

  LudoLocalSave? _resolvedSave;
  LudoLocalMatchSave? _loadedMatch;

  /// Whether the saved local match has been read at least once. Until then
  /// the hero does not say what "Play now" would start, since it may turn out
  /// to be "Continue match" instead.
  bool _savedMatchChecked = false;

  /// The remembered setup per mode; `null` until the first read settles.
  LudoLastSetup? _lastSetup;
  Future<void> _lastSetupLoad = Future<void>.value();
  LudoLastSetupStore? _lastSetupStore;

  /// A local start (Play now, a mode tile or a resume) is under way: further
  /// taps are ignored so a double tap can never launch two matches.
  bool _localStartBusy = false;
  LudoProfileSettings? _loadedProfile;
  LudoOnlineClient? _loadedOnlineClient;

  /// The caller's online match still under way on the server (ludo-e2e r6
  /// S10: after a kill and relaunch the lobby must offer a way back in, or
  /// the seat times out and, on a coin table, forfeits its stake). `null`
  /// when there is none or it could not be checked.
  LudoActiveMatchSummary? _activeOnlineMatch;
  bool _resumingOnlineMatch = false;
  int _activeMatchCheck = 0;

  /// An invite code routed before the online client resolved (the cold-launch
  /// race: the router delivers it in `initState`, while `_loadOnlineClient`
  /// is still awaiting). Replayed once the client resolves; dropped if the
  /// client resolves to `null` (no online play in this build).
  String? _pendingInviteCode;

  /// Task 26e: a wallet state derived from whichever online client
  /// resolves (production or, on a device with no real backend deployed
  /// yet, the debug preview client), used only when [widget.wallet] was
  /// not explicitly supplied. `null` until an online client resolves, or
  /// permanently `null` in a config-absent/Firebase-unavailable build —
  /// the HUD chips simply don't appear, matching every other online
  /// affordance's "coming soon" degradation.
  LudoWalletState? _derivedWallet;

  /// The controller whose player changes this screen follows.
  LudoAuthController? _watchedAuth;

  /// Task 26h: derived alongside [_derivedWallet] from the same online
  /// client; used only when [widget.dailyReward] was not supplied.
  LudoDailyRewardState? _derivedDailyReward;

  /// Once-a-day bookkeeping for the calendar opening by itself.
  late final _rewardPrompt = LudoDailyRewardAutoOpenController(
    store: widget.dailyRewardPromptStore,
  );

  /// The in-flight [_loadOnlineClient], so an early tap on the rewards button
  /// waits for it rather than showing the offline state.
  Future<void>? _clientLoad;

  /// Set once the first [_refreshActiveOnlineMatch] has settled: until then
  /// the lobby may still have a match to resume.
  bool _activeMatchChecked = false;

  /// Completes with the first settled active-match check, so a start that
  /// must not run over a live online match can wait for it.
  final Completer<void> _firstActiveCheck = Completer<void>();

  /// [_clientLoad] has finished (with a client, `null` or an error).
  bool _clientSettled = false;

  ModalRoute<Object?>? _subscribedRoute;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (widget.resumableMatch == null) {
      unawaited(_loadSavedMatch());
    }
    _lastSetupLoad = _loadLastSetup();
    if (widget.profile == null) {
      _loadProfile();
    }
    if (widget.onlineClient == null) {
      _clientLoad = _loadOnlineClient().whenComplete(
        () => _clientSettled = true,
      );
    } else {
      _clientSettled = true;
      _watchPlayerChanges(widget.onlineClient!);
    }
    // Task 26e: refresh the cached wallet/level snapshot on lobby entry
    // (this screen's own foreground-equivalent — the lobby is what a
    // resumed/foregrounded app always lands on first). A failed refresh
    // is silently absorbed by `LudoWalletState.refresh` itself (flips
    // `isOffline`, keeps the last-synced snapshot) — never awaited here,
    // so a slow/offline network never delays this screen's first frame.
    unawaited(widget.wallet?.refreshWithPendingXp(_showXpLevelUp));
    // Task 26h: same non-blocking refresh for the rewards badge.
    unawaited(widget.dailyReward?.load());
    // Task 26x: routes a room code from a cold-launch or warm-start invite
    // link (`ludo_deep_link_router.dart`) into the join-by-code flow. This
    // screen is the only registrant; a code routed before it mounts is
    // held and delivered on this call (see the router's own doc comment).
    LudoDeepLinkRouter.instance.register(_handleInviteRoomCode);
    // Cold-start safety net: once the lobby is built, re-read the platform's
    // recorded links in case the early read in `main()` raced the native
    // side recording the launch URL (a no-op if nothing new was recorded).
    WidgetsBinding.instance.addPostFrameCallback((_) {
      unawaited(LudoDeepLinkRouter.instance.requestPoll('lobby built'));
      // A client supplied up front is ready now; a loaded one checks once
      // it resolves (`_loadOnlineClient`).
      if (widget.onlineClient != null) unawaited(_refreshActiveOnlineMatch());
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final route = ModalRoute.of(context);
    if (route != null && !identical(route, _subscribedRoute)) {
      ludoRouteObserver.unsubscribe(this);
      _subscribedRoute = route;
      ludoRouteObserver.subscribe(this, route);
    }
  }

  /// A route above the lobby went away (a match quit or finished, results
  /// left through "Home" or "Play again", a setup page backed out of): what
  /// the lobby can resume may have changed under it, whichever way the
  /// player got back.
  @override
  void didPopNext() {
    if (!mounted) return;
    if (widget.resumableMatch == null) unawaited(_loadSavedMatch());
    unawaited(_refreshActiveOnlineMatch());
  }

  @override
  void dispose() {
    ludoRouteObserver.unsubscribe(this);
    WidgetsBinding.instance.removeObserver(this);
    _watchedAuth?.playerChanges.removeListener(_handlePlayerChange);
    LudoDeepLinkRouter.instance.register(null);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Coins can change while the app is backgrounded (an admin grant, a
    // purchase completed elsewhere, a settled coin match), and a refresh
    // that failed earlier (offline) only flips `isOffline` — so re-sync on
    // every return to the foreground.
    if (state == AppLifecycleState.resumed) {
      _refreshEconomy();
      unawaited(_refreshActiveOnlineMatch());
      // A link opened while backgrounded whose stream event was missed.
      unawaited(LudoDeepLinkRouter.instance.requestPoll('resumed'));
    }
  }

  void _showXpLevelUp(int level, int coins, int diamonds) {
    if (!mounted) return;
    unawaited(
      showLudoLevelUpCelebration(
        context,
        newLevel: level,
        reward: LudoLevelUpReward(coins: coins, diamonds: diamonds),
        reducedMotion:
            LudoSettingsScope.read(context)?.reducedMotion ??
            _fallbackReducedMotion,
      ),
    );
  }

  /// Non-blocking re-sync of the HUD wallet and the rewards badge. Both
  /// absorb their own failures (each flips `isOffline`), so this never
  /// throws.
  void _refreshEconomy() {
    unawaited(_wallet?.refreshWithPendingXp(_showXpLevelUp));
    unawaited(_dailyReward?.load());
  }

  /// Runs an online/match flow that pushes routes over the lobby, then
  /// re-syncs coins once the player is back (a stake, a payout, or a
  /// refund may have settled while they were away).
  Future<void> _runOnlineFlow(Future<void> Function() flow) async {
    try {
      await flow();
    } finally {
      if (mounted) {
        _refreshEconomy();
        unawaited(_refreshActiveOnlineMatch());
      }
    }
  }

  /// Asks the server for an online match this player can get back into and
  /// shows (or hides) the "Resume match" banner. Failures keep whatever was
  /// shown: the check runs again on the next resume or return to the lobby.
  Future<void> _refreshActiveOnlineMatch() async {
    final client = _onlineClient;
    if (client == null || !mounted) return;
    final check = ++_activeMatchCheck;
    try {
      final matches = await client.onlineController.activeMatches();
      if (!mounted || check != _activeMatchCheck) return;
      LudoActiveMatchSummary? resumable;
      for (final match in matches) {
        if (match.isResumable) {
          resumable = match;
          break;
        }
      }
      setState(() => _activeOnlineMatch = resumable);
    } on Object catch (error) {
      ludoNetLog('state active-matches failed ${error.runtimeType}');
    } finally {
      // A superseded check must not mark the lobby ready while the newer
      // one may still find a resumable match.
      if (mounted && check == _activeMatchCheck && !_activeMatchChecked) {
        setState(() => _activeMatchChecked = true);
      }
      if (check == _activeMatchCheck) _signalActiveCheck();
    }
  }

  void _signalActiveCheck() {
    if (!_firstActiveCheck.isCompleted) _firstActiveCheck.complete();
  }

  /// Waits, for at most [ludoOnlineReadyWait], until the online client has
  /// resolved and (with [activeCheck]) its active-match check has settled:
  /// a match started before then would run without a wallet (its XP lost) and
  /// could abandon a live online game. Returns at once when there is nothing
  /// to wait for, and never throws: a client that fails to load, or is too
  /// slow, just means "start without it".
  Future<void> _awaitOnlineReady({required bool activeCheck}) async {
    bool ready() =>
        _clientSettled &&
        (!activeCheck || _onlineClient == null || _activeMatchChecked);
    if (ready()) return;
    Future<void> settle() async {
      try {
        await _clientLoad;
      } on Object {
        // Handled by the loader's own logging; start without a client.
      }
      if (activeCheck && _onlineClient != null && !_activeMatchChecked) {
        await _firstActiveCheck.future;
      }
    }

    try {
      await settle().timeout(ludoOnlineReadyWait);
    } on TimeoutException {
      ludoNetLog('local start did not wait further for the online client');
    }
  }

  Future<void> _resumeOnlineMatch() async {
    final client = _onlineClient;
    final match = _activeOnlineMatch;
    if (client == null || match == null || _resumingOnlineMatch) return;
    setState(() => _resumingOnlineMatch = true);
    try {
      await _runOnlineFlow(
        () => resumeLudoOnlineMatch(
          context,
          onlineClient: client,
          match: match,
          telemetry: widget.telemetry,
          walletState: _wallet,
        ),
      );
    } on Object catch (error) {
      ludoNetLog('state resume-failed ${error.runtimeType}');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text("Couldn't reopen the match. Try again."),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _resumingOnlineMatch = false);
    }
  }

  void _handleInviteRoomCode(String roomCode) {
    _rewardPrompt.suppressForInvite();
    final client = _onlineClient;
    // No online client yet: hold the code and replay it once
    // `_loadOnlineClient` resolves one (see `_replayPendingInvite`). If it
    // never resolves (a config-absent build) the invite is dropped, the
    // same "coming soon" degradation the disabled tiles already show.
    if (client == null) {
      ludoNetLog('deeplink waiting for online client $roomCode');
      _pendingInviteCode = roomCode;
      return;
    }
    if (!mounted) return;
    ludoNetLog('deeplink handled $roomCode (opening Join sheet)');
    unawaited(
      _runOnlineFlow(
        () => startLudoOnlineFriendsFlow(
          context,
          onlineClient: client,
          telemetry: widget.telemetry,
          walletState: _wallet,
          initialJoinCode: roomCode,
          profileName: _profile?.name,
        ),
      ),
    );
  }

  Future<void> _loadOnlineClient() async {
    // Debug-only online preview mode (task 26x): armed via the settings
    // toggle or a long-press on the lobby logo (see below), it replaces
    // the production loader with the fake-transport-backed preview
    // client for the remainder of this app session. `kDebugMode`-guarded
    // so this branch is unreachable in a release build even though
    // `LudoOnlinePreviewMode.isArmed` itself always reads `false` there
    // (nothing ever arms it outside a debug build either).
    if (kDebugMode && LudoOnlinePreviewMode.isArmed) {
      final client = createLudoPreviewOnlineClient();
      setState(() {
        _loadedOnlineClient = client;
        // The preview has no server-side match to resume.
        _activeMatchChecked = true;
      });
      _signalActiveCheck();
      _deriveWalletFrom(client);
      _replayPendingInvite();
      return;
    }
    final loader = widget.loadOnlineClient ?? createLudoOnlineClientForApp;
    LudoOnlineClient? client;
    try {
      client = await loader();
    } on Object catch (error) {
      // No online play this session; the local modes never depend on it.
      ludoNetLog('online client failed to load ${error.runtimeType}');
    }
    if (!mounted) return;
    setState(() => _loadedOnlineClient = client);
    _deriveWalletFrom(client);
    _replayPendingInvite();
    unawaited(_refreshActiveOnlineMatch());
  }

  /// Delivers an invite code held by [_handleInviteRoomCode] while the
  /// online client was still resolving. Clears it either way, so a client
  /// that resolves to `null` drops the invite instead of replaying later.
  void _replayPendingInvite() {
    final pending = _pendingInviteCode;
    if (pending == null) return;
    _pendingInviteCode = null;
    if (_onlineClient == null) {
      ludoNetLog('deeplink dropped $pending (online unavailable)');
      return;
    }
    _handleInviteRoomCode(pending);
  }

  void _watchPlayerChanges(LudoOnlineClient client) {
    final auth = client.authController;
    if (identical(auth, _watchedAuth)) return;
    _watchedAuth?.playerChanges.removeListener(_handlePlayerChange);
    _watchedAuth = auth..playerChanges.addListener(_handlePlayerChange);
  }

  /// Another player took over (switch, sign out, account deletion): drop what
  /// the lobby shows about the previous one and load theirs.
  void _handlePlayerChange() {
    if (!mounted) return;
    _wallet?.reset();
    _dailyReward?.reset();
    setState(() => _activeOnlineMatch = null);
    _refreshEconomy();
    unawaited(_refreshActiveOnlineMatch());
  }

  /// Task 26e: builds [_derivedWallet] from [client]'s gateway/auth
  /// controller and kicks off its first [LudoWalletState.refresh] — a
  /// no-op when [widget.wallet] was explicitly supplied, or when [client]
  /// itself is `null` (no online client resolved).
  void _deriveWalletFrom(LudoOnlineClient? client) {
    if (client == null) return;
    _watchPlayerChanges(client);
    var wallet = widget.wallet;
    if (wallet == null) {
      wallet = LudoWalletState(
        gateway: client.gateway,
        authController: client.authController,
      );
      setState(() => _derivedWallet = wallet);
      unawaited(wallet.refreshWithPendingXp(_showXpLevelUp));
    }
    if (widget.dailyReward == null) {
      final dailyReward = LudoDailyRewardState(
        gateway: client.gateway,
        authController: client.authController,
        walletState: wallet,
      );
      setState(() => _derivedDailyReward = dailyReward);
      unawaited(dailyReward.load());
    }
  }

  /// The calendar state behind the rewards button: [widget.dailyReward] if
  /// supplied (a test seam), otherwise [_derivedDailyReward].
  LudoDailyRewardState? get _dailyReward =>
      widget.dailyReward ?? _derivedDailyReward;

  Future<void> _openDailyRewards() async {
    unawaited(_rewardPrompt.markShown());
    if (_onlineClient == null && _clientLoad != null) {
      // The store opens this from above the lobby, so compare rather than
      // require the lobby on top: only a change during the wait (a second
      // tap, another route) drops the request.
      final wasCurrent = ModalRoute.of(context)?.isCurrent;
      await _clientLoad;
      if (!mounted || ModalRoute.of(context)?.isCurrent != wasCurrent) return;
    }
    await openLudoDailyRewards(
      context,
      onlineClient: _onlineClient,
      walletState: _wallet,
      dailyReward: _dailyReward,
    );
  }

  /// Shown whenever there is something to open: a calendar state, or an API
  /// this build could reach (the screen then explains why it cannot yet).
  bool get _showRewards =>
      _dailyReward != null ||
      (widget.apiConfigured ?? resolveLudoApiBaseUri() != null);

  /// Nothing on the lobby is more pressing than the daily reward: onboarding
  /// is done and there is no online match waiting to be resumed.
  bool get _readyForRewardPrompt {
    final onboarded = _profile?.onboardingComplete ?? false;
    final checked = _onlineClient == null || _activeMatchChecked;
    final ready =
        onboarded &&
        !_resumingOnlineMatch &&
        _activeOnlineMatch == null &&
        checked;
    final why =
        'onboarded=$onboarded resuming=$_resumingOnlineMatch '
        'onlineMatch=${_activeOnlineMatch != null} checked=$checked';
    if (why != _lastRewardReadiness) {
      _lastRewardReadiness = why;
      ludoNetLog('daily-reward lobby $why');
    }
    return ready;
  }

  String? _lastRewardReadiness;

  /// The wallet state the HUD chips read from: [widget.wallet] if
  /// explicitly supplied (a test seam), otherwise [_derivedWallet].
  LudoWalletState? get _wallet => widget.wallet ?? _derivedWallet;

  /// Long-press entry point for the debug-only online preview mode (task
  /// 26x), armed the same way the settings-screen toggle does. Compiled
  /// out of a release build by the `kDebugMode` guard on the
  /// `GestureDetector` that calls this (below) — not merely hidden behind
  /// a runtime flag.
  void _armPreviewModeFromLogo() {
    LudoOnlinePreviewMode.arm();
    unawaited(_loadOnlineClient());
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('Online preview mode armed')));
  }

  /// The resolved online client, if online play is available. `null`
  /// (the tiles stay disabled) until [_loadOnlineClient] resolves, or
  /// permanently `null` for a config-absent/Firebase-unavailable build.
  LudoOnlineClient? get _onlineClient =>
      widget.onlineClient ?? _loadedOnlineClient;

  /// Whether the Play-with-Friends/Online tiles are enabled — only once an
  /// online client actually resolved (Firebase init succeeded and an API
  /// base URL is configured). A config-absent build's tiles stay disabled
  /// forever, per task 08/24's original "coming soon" state.
  bool get _onlineAvailable => _onlineClient != null;

  Future<void> _loadProfile() async {
    final store =
        widget.profileStore ?? await LudoProfileStore.production(ludoIdentity);
    final settings = LudoProfileSettings();
    await store.load(settings);
    if (!mounted) return;
    setState(() => _loadedProfile = settings);
  }

  /// The profile identity to show in the header, if any is available yet.
  LudoProfileSettings? get _profile => widget.profile ?? _loadedProfile;

  Future<void> _loadSavedMatch() async {
    final save =
        _resolvedSave ?? widget.localSave ?? await LudoLocalSave.production();
    final loaded = await save.load();
    if (!mounted) return;
    setState(() {
      _resolvedSave = save;
      _loadedMatch = loaded;
      _savedMatchChecked = true;
    });
  }

  Future<LudoLastSetupStore> _resolveLastSetupStore() async =>
      _lastSetupStore ??=
          widget.lastSetupStore ?? await LudoLastSetupStore.production();

  Future<void> _loadLastSetup() async {
    final store = await _resolveLastSetupStore();
    final loaded = await store.load();
    if (!mounted) return;
    // A start that landed while this read was in flight already holds the
    // newer choice; keep it.
    setState(() => _lastSetup ??= loaded);
  }

  /// Remembers [setup] as [mode]'s last-used choices (and, for a local mode,
  /// as what "Play now" starts), in memory at once and on disk in the
  /// background.
  void _remember(LudoSetupMode mode, LudoModeSetup setup) {
    final next = (_lastSetup ?? LudoLastSetup.defaults).withMode(mode, setup);
    if (mounted) {
      setState(() => _lastSetup = next);
    } else {
      _lastSetup = next;
    }
    unawaited(_resolveLastSetupStore().then((store) => store.save(next)));
  }

  void _rememberLocalConfig(LudoLocalMatchConfig config) {
    final mode = config.isComputerMatch
        ? LudoSetupMode.computer
        : LudoSetupMode.passAndPlay;
    _remember(mode, config.toModeSetup(previous: _lastSetup?.forMode(mode)));
  }

  void _setLocalStartBusy(bool busy) {
    _localStartBusy = busy;
    if (mounted) setState(() {});
  }

  /// Opens [mode]'s setup page on its remembered choices and starts whatever
  /// the player confirms, through [startLudoLocalMatch].
  Future<void> _openLocalSetup(LudoSetupMode mode) async {
    if (_localStartBusy) return;
    _setLocalStartBusy(true);
    try {
      // The page this opens decides whether the match can claim XP, from the
      // wallet and gateway read below: give a client still loading its turn.
      await _awaitOnlineReady(activeCheck: false);
      if (!mounted) return;
      await startLudoLocalMatch(
        context,
        isComputerMatch: mode == LudoSetupMode.computer,
        telemetry: widget.telemetry,
        diceSeed: widget.diceSeed,
        walletState: _wallet,
        gateway: _onlineClient?.gateway,
        authController: _onlineClient?.authController,
        initialSetup: _lastSetup?.forMode(mode),
        onConfigChosen: _rememberLocalConfig,
      );
    } finally {
      _setLocalStartBusy(false);
      // The match just played may have left an unfinished save behind.
      if (mounted && widget.resumableMatch == null) {
        unawaited(_loadSavedMatch());
      }
    }
  }

  /// "Play now": starts the last local setup at once, through the same
  /// launch path the setup page's Start uses. Never starts over a match that
  /// can be resumed: the saved match is read afresh first, and if there is
  /// one the hero turns into "Continue match" instead of discarding it.
  Future<void> _playNow() async {
    if (_localStartBusy) return;
    _setLocalStartBusy(true);
    try {
      // Hold the start (hero shows its busy state) until the online client
      // and the active-match check are in, so the match has its wallet for
      // XP and never starts over a live online game.
      await _awaitOnlineReady(activeCheck: true);
      await _lastSetupLoad;
      if (!mounted) return;
      if (widget.resumableMatch == null) await _loadSavedMatch();
      if (!mounted) return;
      // Something to continue (a local match, or an online one still under
      // way): the hero already turned into "Continue match".
      if (_summary != null || _activeOnlineMatch != null) return;
      final last = _lastSetup ?? LudoLastSetup.defaults;
      final mode = last.lastLocalMode;
      await launchLudoLocalMatch(
        context,
        config: LudoLocalMatchConfig.fromSetup(
          last.forMode(mode),
          isComputerMatch: mode == LudoSetupMode.computer,
        ),
        telemetry: widget.telemetry,
        diceSeed: widget.diceSeed,
        walletState: _wallet,
        gateway: _onlineClient?.gateway,
        authController: _onlineClient?.authController,
      );
    } finally {
      _setLocalStartBusy(false);
      // The match just played may have left an unfinished save behind.
      if (mounted && widget.resumableMatch == null) {
        unawaited(_loadSavedMatch());
      }
    }
  }

  /// The summary to show, if any: [widget.resumableMatch] when explicitly
  /// supplied (test seam), otherwise derived from whatever
  /// [_loadSavedMatch] loaded.
  LudoResumableMatchSummary? get _summary {
    if (widget.resumableMatch != null) return widget.resumableMatch;
    final loaded = _loadedMatch;
    if (loaded == null) return null;
    return LudoResumableMatchSummary(
      mode: loaded.config.isComputerMatch
          ? LudoResumableMatchMode.computer
          : LudoResumableMatchMode.passAndPlay,
      description:
          '${loaded.config.isComputerMatch ? 'vs Computer' : 'Pass N Play'}'
          ' - ${loaded.config.ruleset.id == 'quick' ? 'Quick' : 'Classic'}'
          ' - ${loaded.config.playerCount} players',
    );
  }

  /// Opens [SettingsScreen] from the header's gear, with the shared, already
  /// loaded settings and store from [LudoSettingsScope] (as the pause dialog
  /// does from a match), so a toggle never saves defaults over stored values.
  Future<void> _openSettings() async {
    final scope = LudoSettingsScope.read(context);
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => SettingsScreen(
          soundSettings: scope?.soundSettings ?? _fallbackSound,
          reducedMotion: scope?.reducedMotion ?? _fallbackReducedMotion,
          store: scope?.store,
          telemetry: widget.telemetry,
          authController: _onlineClient?.authController,
          wallet: _wallet,
          boardLayout: scope?.boardLayout,
          dicePosition: scope?.dicePosition,
        ),
      ),
    );
  }

  Future<void> _handleResume() async {
    if (widget.onResume != null) {
      widget.onResume!();
      return;
    }
    final loaded = _loadedMatch;
    final save = _resolvedSave;
    if (loaded == null || save == null || _localStartBusy) return;
    _setLocalStartBusy(true);
    try {
      final layoutScope = LudoSettingsScope.read(context);
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => GameBoardScreen(
            config: loaded.config,
            seatIdentities: loaded.seatIdentities,
            soundSettings: layoutScope?.soundSettings ?? LudoSoundSettings(),
            reducedMotion: layoutScope?.reducedMotion,
            boardLayout: layoutScope?.boardLayout,
            settingsStore: layoutScope?.store,
            initialState: loaded.state,
            localSave: save,
            telemetry: widget.telemetry,
            walletState: _wallet,
            gateway: _onlineClient?.gateway,
            authController: _onlineClient?.authController,
          ),
        ),
      );
    } finally {
      _setLocalStartBusy(false);
      // Finished, the match cleared its save; quit, it left one behind.
      if (mounted) unawaited(_loadSavedMatch());
    }
  }

  /// The hero card (and, when a second match is waiting, its smaller
  /// resume card) above the mode tiles, with the gap that follows.
  ///
  /// Priority: an online match still under way (its seat times out and may
  /// forfeit a stake) comes first, then an unfinished local match, else
  /// "Play now" with the last local setup. Whatever can be resumed turns the
  /// hero into "Continue match"; "Play now" never starts over it.
  List<Widget> _heroSection(LudoResumableMatchSummary? summary) {
    final online = _activeOnlineMatch;
    const gap = SizedBox(height: LudoThemeTokens.spaceMd);
    if (online != null) {
      return [
        _OnlineContinueHero(
          match: online,
          busy: _resumingOnlineMatch,
          onTap: _resumeOnlineMatch,
          showCoinTable: _wallet?.coinTablesEnabled ?? false,
        ),
        gap,
        if (summary != null) ...[
          _ResumeCard(
            summary: summary,
            onTap: () => unawaited(_handleResume()),
          ),
          gap,
        ],
      ];
    }
    if (summary != null) {
      final modeLabel = switch (summary.mode) {
        LudoResumableMatchMode.computer => 'Computer match',
        LudoResumableMatchMode.passAndPlay => 'Pass N Play match',
      };
      return [
        LudoPlayNowHero(
          title: 'Continue match',
          caption: summary.description,
          semanticLabel: 'Continue $modeLabel: ${summary.description}',
          icon: Icons.play_circle_outline,
          buttonKey: const Key('lobby-continue-button'),
          busy: _localStartBusy,
          onPressed: () => unawaited(_handleResume()),
        ),
        gap,
      ];
    }
    final last = _lastSetup;
    final mode = last?.lastLocalMode ?? LudoSetupMode.computer;
    return [
      LudoPlayNowHero(
        title: 'Play now',
        caption:
            last == null ||
                !(_savedMatchChecked || widget.resumableMatch != null)
            ? null
            : ludoPlayNowCaption(mode, last.forMode(mode)),
        busy: _localStartBusy,
        onPressed: () => unawaited(_playNow()),
        onChange: () {
          final override = mode == LudoSetupMode.computer
              ? widget.onPlayComputer
              : widget.onPlayPassAndPlay;
          if (override != null) {
            override();
          } else {
            unawaited(_openLocalSetup(mode));
          }
        },
      ),
      gap,
    ];
  }

  /// The least height one mode tile keeps: room for its art, the panel
  /// padding and most of the title and two subtitle lines at the current text
  /// scale (the tile scales its text down a little before it would grow
  /// without bound). Below this the lobby scrolls rather than squeezing the
  /// tiles further.
  double _minTileHeight(BuildContext context) {
    final scaler = MediaQuery.textScalerOf(context);
    final text = scaler.scale(20) * 1.2 + scaler.scale(12) * 1.3 * 2;
    return 72 + text * 0.7;
  }

  /// The four mode tiles. They fill the viewport left under the top content
  /// (so a phone shows no bare band), but never get less than
  /// [_minTileHeight] each: a short viewport scrolls instead.
  Widget _tileArea(SliverConstraints constraints) {
    const gap = 12.0;
    final minHeight = _minTileHeight(context) * 2 + gap;
    final free =
        constraints.viewportMainAxisExtent - constraints.precedingScrollExtent;
    final height = free > minHeight ? free : minHeight;
    return SizedBox(
      height: height,
      child: Column(
        children: [
          Expanded(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(
                  child: _LobbyCard(
                    title: 'Computer',
                    subtitle: 'Play locally vs. the bot',
                    glyph: _LobbyGlyph.computer,
                    enabled: true,
                    onTap:
                        widget.onPlayComputer ??
                        () => _openLocalSetup(LudoSetupMode.computer),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _LobbyCard(
                    title: 'Pass N Play',
                    subtitle: 'Share this device, take turns',
                    glyph: _LobbyGlyph.passAndPlay,
                    enabled: true,
                    onTap:
                        widget.onPlayPassAndPlay ??
                        () => _openLocalSetup(LudoSetupMode.passAndPlay),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Expanded(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(
                  child: _LobbyCard(
                    title: 'Play with Friends',
                    subtitle: _onlineAvailable
                        ? 'Create or join a room'
                        : 'Not available yet',
                    glyph: _LobbyGlyph.friends,
                    enabled: _onlineAvailable,
                    onTap: _onlineAvailable
                        ? (widget.onPlayFriends ??
                              () => _runOnlineFlow(
                                () => startLudoOnlineFriendsFlow(
                                  context,
                                  onlineClient: _onlineClient!,
                                  telemetry: widget.telemetry,
                                  walletState: _wallet,
                                  shareInviteLink: widget.shareInviteLink,
                                  profileName: _profile?.name,
                                ),
                              ))
                        : null,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _LobbyCard(
                    title: 'Online',
                    subtitle: _onlineAvailable
                        ? 'Random matchmaking'
                        : 'Not available yet',
                    glyph: _LobbyGlyph.online,
                    enabled: _onlineAvailable,
                    onTap: _onlineAvailable
                        ? (widget.onPlayOnline ??
                              () => _runOnlineFlow(
                                () => startLudoOnlineMatchmakingFlow(
                                  context,
                                  onlineClient: _onlineClient!,
                                  telemetry: widget.telemetry,
                                  walletState: _wallet,
                                  initialSetup: _lastSetup?.online,
                                  onSetupChosen: (choice) => _remember(
                                    LudoSetupMode.online,
                                    LudoModeSetup(
                                      ruleset: LudoRuleset
                                          .byId[choice.mode.toWire()]!,
                                      playerCount: choice.seatTarget,
                                    ),
                                  ),
                                ),
                              ))
                        : null,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final summary = _summary;
    final openRewards = widget.onOpenDailyRewards ?? _openDailyRewards;
    final lobby = Scaffold(
      body: _LobbyBackground(
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(16),
            // The top content (logo, header, hero) takes its natural
            // height and the four mode tiles fill whatever viewport is left
            // below it, so a phone shows no scrolling and no bare band. When
            // the viewport is too short for the tiles to keep a usable
            // height (landscape, very large text) the whole lobby scrolls
            // instead of squeezing them to nothing: see `_tileArea`.
            child: CustomScrollView(
              physics: const ClampingScrollPhysics(),
              slivers: [
                SliverToBoxAdapter(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Padding(
                        padding: const EdgeInsets.only(
                          bottom: LudoThemeTokens.spaceSm,
                        ),
                        child: Align(
                          alignment: Alignment.center,
                          child: Semantics(
                            label: ludoIdentity.publicTitle,
                            // Task 12h: ~80% of the lobby's content width,
                            // matching `mockup-a.png`/`mockup-b.png`'s scale —
                            // up from the previous fixed 200x54 (a small
                            // top-left header wordmark). `LayoutBuilder` reads
                            // the content column's actual available width so
                            // this stays correct across device sizes rather
                            // than hardcoding a pixel width.
                            child: LayoutBuilder(
                              builder: (context, constraints) {
                                final width = constraints.maxWidth * 0.8;
                                final logo = LudoArtSlot(
                                  slot: LudoArtManifest.logoWideSlot,
                                  fallbackPainter: LudoArtManifest.logoWide,
                                  size: Size(width, width * 54 / 200),
                                );
                                // Debug-only online preview mode entry point
                                // (task 26x), the same shape as the settings
                                // toggle above: `kDebugMode`-guarded here, at
                                // the call site that attaches the gesture, so a
                                // release build never wraps the logo in a
                                // `GestureDetector` at all — not merely a
                                // runtime flag hiding it.
                                if (!kDebugMode) return logo;
                                // `container: true`: a separate SemanticsNode
                                // boundary so this debug-only button's own label
                                // never merges upward into (and so never
                                // overwrites) the enclosing "Ludo Vortex"
                                // wordmark label above.
                                return Semantics(
                                  container: true,
                                  button: true,
                                  label: 'Debug: arm online preview mode',
                                  child: GestureDetector(
                                    key: const Key(
                                      'lobby-logo-preview-trigger',
                                    ),
                                    onLongPress: _armPreviewModeFromLogo,
                                    child: logo,
                                  ),
                                );
                              },
                            ),
                          ),
                        ),
                      ),
                      _ProfileHeader(
                        profile: _profile,
                        wallet: _wallet,
                        dailyReward: _dailyReward,
                        onOpenDailyRewards: _showRewards ? openRewards : null,
                        onOpenSettings: () => unawaited(_openSettings()),
                        onOpenStore:
                            widget.onOpenStore ??
                            () => unawaited(
                              openLudoStore(
                                context,
                                onlineClient: _onlineClient,
                                walletState: _wallet,
                                onOpenRewards: _showRewards
                                    ? openRewards
                                    : null,
                              ),
                            ),
                      ),
                      const SizedBox(height: LudoThemeTokens.spaceMd),
                      ..._heroSection(summary),
                    ],
                  ),
                ),
                SliverLayoutBuilder(
                  builder: (context, constraints) =>
                      SliverToBoxAdapter(child: _tileArea(constraints)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    return LudoDailyRewardAutoOpen(
      controller: _rewardPrompt,
      dailyReward: _dailyReward,
      lobbyReady: _readyForRewardPrompt,
      onOpen: () => openRewards(),
      child: lobby,
    );
  }
}

/// The home lobby's full-bleed background (task 12h): the user-approved
/// `bg-b.png` "vortex galaxy" art via the [LudoArtManifest] bitmap-slot
/// mechanism, covering the whole screen behind [child], falling back to
/// the same code-drawn deep-blue/gold look every other screen renders
/// (via `LudoArtManifest.lobbyBackground`) when no bitmap is bundled.
/// Sized from a [LayoutBuilder] (rather than [Size.infinite], which
/// [LudoArtSlot]'s `Image.asset` can't cover with) so [BoxFit.cover] has
/// real dimensions to fill.
class _LobbyBackground extends StatelessWidget {
  const _LobbyBackground({this.child});

  final Widget? child;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final size = Size(constraints.maxWidth, constraints.maxHeight);
        return Stack(
          fit: StackFit.expand,
          children: [
            LudoArtSlot(
              slot: LudoArtManifest.lobbyBackgroundSlot,
              fallbackPainter: LudoArtManifest.lobbyBackground,
              size: size,
              fit: BoxFit.cover,
            ),
            ?child,
          ],
        );
      },
    );
  }
}

/// The lobby header: the player's avatar and display name, using the same
/// [LudoAvatarView] the onboarding/results screens already render identity
/// with — no second avatar presentation invented here. Shows nothing
/// (renders as an empty box) until a profile has loaded, so the lobby
/// never flashes a placeholder identity.
class _ProfileHeader extends StatelessWidget {
  const _ProfileHeader({
    required this.profile,
    this.wallet,
    required this.onOpenStore,
    required this.onOpenSettings,
    this.dailyReward,
    this.onOpenDailyRewards,
  });

  final LudoProfileSettings? profile;

  /// Task 26h: drives the rewards button's "ready to claim" badge.
  final LudoDailyRewardState? dailyReward;

  /// `null` hides the rewards button.
  final VoidCallback? onOpenDailyRewards;

  /// Task 26g: opens the store.
  final VoidCallback onOpenStore;

  /// Opens the Settings screen.
  final VoidCallback onOpenSettings;

  /// Task 26e: coin/diamond/level HUD chips shown alongside the profile
  /// name/avatar. `null` hides the chip row entirely.
  final LudoWalletState? wallet;

  @override
  Widget build(BuildContext context) {
    final profile = this.profile;
    if (profile == null) return const SizedBox.shrink();
    final wallet = this.wallet;
    return LudoPanel(
      padding: const EdgeInsets.symmetric(
        horizontal: LudoThemeTokens.spaceMd,
        vertical: LudoThemeTokens.spaceSm,
      ),
      // Task 26e: the HUD chips get their own row below the name/avatar
      // rather than sharing the name's row — three chips squeezed onto
      // that row pushed a normal-length name down to an unreadable
      // "Playe…" ellipsis on a real device; stacking keeps both fully
      // legible at any name length.
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              LudoAvatarView(avatarId: profile.avatarId, size: 48),
              const SizedBox(width: LudoThemeTokens.spaceMd),
              // Three buttons share this row, so the name shrinks to fit
              // rather than being cut off.
              Expanded(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(
                    profile.name,
                    style: LudoTextStyles.displaySmall,
                    maxLines: 1,
                  ),
                ),
              ),
              const SizedBox(width: LudoThemeTokens.spaceSm),
              if (onOpenDailyRewards != null) ...[
                _DailyRewardsButton(
                  dailyReward: dailyReward,
                  onPressed: onOpenDailyRewards,
                ),
                const SizedBox(width: LudoThemeTokens.spaceSm),
              ],
              ConstrainedBox(
                constraints: const BoxConstraints(
                  minWidth: _minTapTarget,
                  minHeight: _minTapTarget,
                ),
                child: Ludo3dButton(
                  key: const Key('lobby-settings-button'),
                  semanticLabel: 'Settings',
                  onPressed: onOpenSettings,
                  padding: const EdgeInsets.all(LudoThemeTokens.spaceSm),
                  child: const Icon(
                    Icons.settings,
                    size: 28,
                    color: LudoThemeTokens.textOutline,
                  ),
                ),
              ),
              const SizedBox(width: LudoThemeTokens.spaceSm),
              ConstrainedBox(
                constraints: const BoxConstraints(
                  minWidth: _minTapTarget,
                  minHeight: _minTapTarget,
                ),
                child: Ludo3dButton(
                  key: const Key('lobby-store-button'),
                  semanticLabel: 'Store',
                  onPressed: onOpenStore,
                  padding: const EdgeInsets.all(LudoThemeTokens.spaceSm),
                  child: const Icon(
                    Icons.storefront,
                    size: 28,
                    color: LudoThemeTokens.textOutline,
                  ),
                ),
              ),
            ],
          ),
          if (wallet != null) ...[
            const SizedBox(height: LudoThemeTokens.spaceSm),
            Align(
              alignment: Alignment.centerRight,
              child: LudoWalletHud(wallet: wallet),
            ),
          ],
        ],
      ),
    );
  }
}

/// The header's daily rewards button (task 26h): a gift icon with a red
/// badge while today's reward can be claimed.
class _DailyRewardsButton extends StatelessWidget {
  const _DailyRewardsButton({required this.dailyReward, this.onPressed});

  final LudoDailyRewardState? dailyReward;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: Listenable.merge([?dailyReward]),
      builder: (context, _) {
        final ready = dailyReward?.isClaimable ?? false;
        return Stack(
          clipBehavior: Clip.none,
          children: [
            ConstrainedBox(
              constraints: const BoxConstraints(
                minWidth: _minTapTarget,
                minHeight: _minTapTarget,
              ),
              child: Ludo3dButton(
                key: const Key('lobby-daily-rewards-button'),
                semanticLabel: ready
                    ? 'Daily rewards, reward ready to claim'
                    : 'Daily rewards',
                onPressed: onPressed,
                padding: const EdgeInsets.all(LudoThemeTokens.spaceSm),
                child: const Icon(
                  Icons.card_giftcard,
                  size: 28,
                  color: LudoThemeTokens.textOutline,
                ),
              ),
            ),
            if (ready)
              Positioned(
                top: -4,
                right: -4,
                child: Container(
                  key: const Key('lobby-daily-rewards-badge'),
                  width: 16,
                  height: 16,
                  decoration: BoxDecoration(
                    color: LudoThemeTokens.seatRed,
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: LudoThemeTokens.textOnDark,
                      width: 2,
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

/// The resume-in-progress affordance shown above the four entry cards when
/// a [LudoResumableMatchSummary] is supplied.
class _ResumeCard extends StatelessWidget {
  const _ResumeCard({required this.summary, this.onTap});

  final LudoResumableMatchSummary summary;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final modeLabel = switch (summary.mode) {
      LudoResumableMatchMode.computer => 'Computer match',
      LudoResumableMatchMode.passAndPlay => 'Pass N Play match',
    };
    return Semantics(
      button: true,
      label: 'Resume $modeLabel: ${summary.description}',
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _minTapTarget),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: onTap,
              child: LudoPanel(
                child: Row(
                  children: [
                    const Icon(
                      Icons.play_circle_outline,
                      size: 32,
                      color: LudoThemeTokens.gold,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Resume $modeLabel',
                            style: LudoTextStyles.bodyStrong,
                          ),
                          Text(
                            summary.description,
                            style: LudoTextStyles.caption,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The hero for an online match still under way on the server (see
/// `_HomeLobbyScreenState._activeOnlineMatch`): "Continue match", through the
/// same resume logic the old "Resume match" banner used.
class _OnlineContinueHero extends StatelessWidget {
  const _OnlineContinueHero({
    required this.match,
    required this.busy,
    required this.onTap,
    this.showCoinTable = false,
  });

  final LudoActiveMatchSummary match;
  final bool busy;
  final VoidCallback onTap;

  /// Whether the server allows coin tables; only then does the card name the
  /// table's stake. Off (v1): no table wording at all.
  final bool showCoinTable;

  @override
  Widget build(BuildContext context) {
    final mode = match.mode.name == 'quick' ? 'Quick' : 'Classic';
    final table = switch (match.coinTier) {
      _ when !showCoinTable => null,
      null => 'Free table',
      final LudoCoinTier tier => '${tier.entryFee} coin table',
    };
    final turn = match.yourTurn ? 'Your turn!' : 'Match in progress';
    final description = [
      'Online',
      mode,
      '${match.seatCount} players',
      ?table,
      turn,
    ].join(' - ');
    return Semantics(
      container: true,
      identifier: ludoAutomationIdentifier(ludoResumeMatchId),
      child: LudoPlayNowHero(
        title: 'Continue match',
        caption: description,
        semanticLabel: 'Continue online match: $description',
        icon: Icons.wifi_tethering,
        buttonKey: const Key('lobby-online-resume'),
        busy: busy,
        onPressed: onTap,
      ),
    );
  }
}

/// Which code-drawn glyph a [_LobbyCard] paints as its fallback (never a
/// photographic icon, matching task 08's Context/Decisions) — and, per
/// task 12h, which [LudoArtManifest] bitmap slot the card resolves art
/// through first via [LudoArtSlot].
enum _LobbyGlyph { computer, passAndPlay, friends, online }

/// The [LudoArtManifest] bitmap slot name for [_LobbyGlyph]'s tile art
/// (task 12h) — the user-approved "Style A" tile set.
extension on _LobbyGlyph {
  String get manifestSlot => switch (this) {
    _LobbyGlyph.computer => LudoArtManifest.lobbyTileComputerSlot,
    _LobbyGlyph.passAndPlay => LudoArtManifest.lobbyTilePassAndPlaySlot,
    _LobbyGlyph.friends => LudoArtManifest.lobbyTileFriendsSlot,
    _LobbyGlyph.online => LudoArtManifest.lobbyTileOnlineSlot,
  };
}

/// One of the four home lobby entry cards, enabled or disabled.
class _LobbyCard extends StatelessWidget {
  const _LobbyCard({
    required this.title,
    required this.subtitle,
    required this.glyph,
    required this.enabled,
    this.onTap,
  });

  final String title;
  final String subtitle;
  final _LobbyGlyph glyph;
  final bool enabled;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final semanticsLabel = enabled ? title : '$title, coming soon, unavailable';

    return Semantics(
      button: enabled,
      enabled: enabled,
      label: semanticsLabel,
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(
          minWidth: _minTapTarget,
          minHeight: _minTapTarget,
        ),
        child: Opacity(
          opacity: enabled ? 1.0 : 0.5,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                // Disabled tiles get no tap handler at all (not merely a
                // dimmed color) so no navigation can ever be triggered.
                onTap: enabled ? onTap : null,
                child: LudoPanel(
                  padding: const EdgeInsets.all(12),
                  child: LayoutBuilder(
                    builder: (context, panelConstraints) {
                      // Compact tile: a fixed-size art box over a one-line
                      // title and a two-line subtitle box, centred as one
                      // block, so the titles of the tiles in a row share a
                      // baseline whatever their subtitles say. The art
                      // takes whatever height the text leaves (up to about
                      // half the tile's width), so the tiles shrink with
                      // the viewport instead of leaving empty bands.
                      final scaler = MediaQuery.textScalerOf(context);
                      final titleHeight = scaler.scale(20) * 1.2;
                      final subtitleHeight = scaler.scale(12) * 1.3 * 2;
                      // Room kept clear for the "Coming soon" pill.
                      final badgeRoom = enabled ? 0.0 : 30.0;
                      const gaps = 8.0 + 4.0;
                      final width = panelConstraints.hasBoundedWidth
                          ? panelConstraints.maxWidth
                          : 140.0;
                      final heightForArt = panelConstraints.hasBoundedHeight
                          ? panelConstraints.maxHeight -
                                titleHeight -
                                subtitleHeight -
                                gaps -
                                badgeRoom
                          : 88.0;
                      final artSize = heightForArt.clamp(
                        36.0,
                        (width * 0.7).clamp(36.0, 132.0),
                      );
                      return Stack(
                        alignment: Alignment.topCenter,
                        children: [
                          // `FittedBox` only ever scales this stack down (a
                          // very short viewport, or a large text scale)
                          // rather than overflowing; the `SizedBox` pins its
                          // width so texts wrap inside the tile instead of
                          // measuring unbounded and shrinking sideways.
                          Positioned.fill(
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              alignment: Alignment.center,
                              child: SizedBox(
                                width: width,
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    SizedBox(height: badgeRoom),
                                    LudoArtSlot(
                                      slot: glyph.manifestSlot,
                                      fallbackPainter: (canvas, rect) =>
                                          _LobbyGlyphPainter(glyph)
                                              .paint(canvas, rect.size),
                                      size: Size.square(artSize),
                                    ),
                                    const SizedBox(height: 8),
                                    SizedBox(
                                      width: width,
                                      child: FittedBox(
                                        fit: BoxFit.scaleDown,
                                        child: Text(
                                          title,
                                          maxLines: 1,
                                          textAlign: TextAlign.center,
                                          style: LudoTextStyles.displaySmall,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    SizedBox(
                                      height: subtitleHeight,
                                      child: Text(
                                        subtitle,
                                        maxLines: 2,
                                        overflow: TextOverflow.ellipsis,
                                        textAlign: TextAlign.center,
                                        style: LudoTextStyles.caption,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                          if (!enabled)
                            const Positioned(
                              top: 0,
                              right: 0,
                              child: _ComingSoonBadge(),
                            ),
                        ],
                      );
                    },
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The "Coming soon" pill shown on a disabled lobby tile.
class _ComingSoonBadge extends StatelessWidget {
  const _ComingSoonBadge();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: LudoThemeTokens.gold,
        borderRadius: BorderRadius.circular(LudoThemeTokens.radiusPill),
        border: Border.all(color: LudoThemeTokens.goldDeep, width: 1.5),
      ),
      child: Text('Coming soon', style: LudoTextStyles.caption),
    );
  }
}

/// Paints a small, simple, code-drawn geometric glyph for each
/// [_LobbyGlyph] — a monitor+die for Computer, two dice for Pass N Play,
/// two overlapping avatar circles for Friends, and a globe grid for
/// Online. Every mark is plain `Canvas` drawing, never a bitmap/photo.
class _LobbyGlyphPainter extends CustomPainter {
  const _LobbyGlyphPainter(this.glyph);

  final _LobbyGlyph glyph;

  @override
  void paint(Canvas canvas, Size size) {
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = size.shortestSide * 0.08
      ..strokeCap = StrokeCap.round
      ..color = LudoThemeTokens.gold;
    final fill = Paint()..color = LudoThemeTokens.gold;
    final rect = Offset.zero & size;

    switch (glyph) {
      case _LobbyGlyph.computer:
        final screen = Rect.fromLTWH(
          rect.width * 0.1,
          rect.height * 0.08,
          rect.width * 0.8,
          rect.height * 0.55,
        );
        canvas.drawRRect(
          RRect.fromRectAndRadius(screen, const Radius.circular(4)),
          stroke,
        );
        canvas.drawLine(
          Offset(rect.width * 0.5, screen.bottom),
          Offset(rect.width * 0.5, rect.height * 0.82),
          stroke,
        );
        canvas.drawLine(
          Offset(rect.width * 0.3, rect.height * 0.9),
          Offset(rect.width * 0.7, rect.height * 0.9),
          stroke,
        );
        canvas.drawCircle(screen.center, size.shortestSide * 0.08, fill);
      case _LobbyGlyph.passAndPlay:
        for (final dx in [-1.0, 1.0]) {
          final center = rect.center.translate(dx * size.width * 0.2, 0);
          final die = Rect.fromCenter(
            center: center,
            width: size.width * 0.42,
            height: size.width * 0.42,
          );
          canvas.drawRRect(
            RRect.fromRectAndRadius(die, const Radius.circular(6)),
            stroke,
          );
          canvas.drawCircle(center, size.shortestSide * 0.06, fill);
        }
      case _LobbyGlyph.friends:
        for (final dx in [-1.0, 1.0]) {
          final center = rect.center.translate(dx * size.width * 0.16, 0);
          canvas.drawCircle(
            center,
            size.shortestSide * 0.28,
            Paint()
              ..style = PaintingStyle.stroke
              ..strokeWidth = size.shortestSide * 0.07
              ..color = LudoThemeTokens.gold.withValues(
                alpha: dx < 0 ? 1 : 0.7,
              ),
          );
        }
      case _LobbyGlyph.online:
        final center = rect.center;
        final radius = size.shortestSide * 0.38;
        canvas.drawCircle(center, radius, stroke);
        canvas.drawOval(
          Rect.fromCenter(center: center, width: radius * 2, height: radius),
          stroke,
        );
        canvas.drawLine(
          center.translate(0, -radius),
          center.translate(0, radius),
          stroke,
        );
    }
  }

  @override
  bool shouldRepaint(covariant _LobbyGlyphPainter oldDelegate) =>
      oldDelegate.glyph != glyph;
}
