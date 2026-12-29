/// Typed HTTP gateway for every Ludo backend route added by tasks 15-22
/// (`packages/api/src/games/ludo/routes.ts`), plus the pre-existing generic
/// Firebase-token exchange route (`packages/api/src/routes/auth-tokens.ts`)
/// the auth controller (task 24) needs to obtain the API access token a
/// Ludo game-token session is minted from.
///
/// Every method decodes the server's actual wire shape via the DTOs in
/// `ludo_match_models.dart`/`ludo_event_models.dart`/
/// `ludo_session_models.dart` — never ad hoc `Map` indexing at the call
/// site — so a server-side field rename fails a gateway test rather than
/// surfacing as a silent runtime bug in a screen.
library;

import 'dart:io' show HttpDate;

import 'friends_table.dart';
import 'ludo_active_match_models.dart';
import 'ludo_command_models.dart';
import 'ludo_http.dart';
import 'ludo_http_cupertino.dart';
import 'ludo_match_models.dart';
import 'ludo_net_log.dart';
import 'ludo_rewards_models.dart';
import 'ludo_session_models.dart';
import 'ludo_store_models.dart';
import 'ludo_relay_wire.dart';
import 'ludo_wire_json.dart';

/// A coin-table tier (`packages/api/src/games/ludo/economy-config.ts`'s
/// `LudoCoinTableTier`, sent as the optional `coin_tier` request field).
/// Free play is the *absence* of a tier (`null`), never a fourth value, so
/// a request without a tier is byte-identical to one sent before coin
/// tables existed.
enum LudoCoinTier {
  low('low', 500),
  mid('mid', 2000),
  high('high', 10000);

  const LudoCoinTier(this.wire, this.entryFee);

  /// The `coin_tier` wire value.
  final String wire;

  /// Coins staked to sit at this table, mirroring the server's
  /// `coinTables[tier].entryFee`. Display-only: the server is authoritative and
  /// answers `ludo_insufficient_balance` if the balance is short.
  final int entryFee;
}

/// The API access token pair minted by `POST /api/auth/exchange`.
final class LudoApiAuthTokens {
  const LudoApiAuthTokens({
    required this.accessToken,
    required this.refreshToken,
    required this.expiresIn,
    required this.uid,
  });

  final String accessToken;
  final String refreshToken;
  final int expiresIn;

  /// The Firebase UID this token pair authenticates, read from the
  /// `/exchange` response's nested `user.uid`. `null` for a `/refresh`
  /// response, which carries no `user` object — the caller already knows
  /// the UID from the original exchange and keeps it unchanged across a
  /// refresh (refreshing never re-identifies the caller).
  final String? uid;

  static LudoApiAuthTokens fromExchangeWire(LudoJson value) {
    requireFields(value, {
      'accessToken',
      'refreshToken',
      'expiresIn',
      'tokenType',
      'user',
    }, 'auth exchange response');
    final user = asJsonObject(value['user'], 'user');
    requireFields(
      user,
      {'uid'},
      'auth exchange user',
      optional: {'email', 'displayName', 'photoURL'},
    );
    return LudoApiAuthTokens(
      accessToken: readText(value, 'accessToken', 4096),
      refreshToken: readText(value, 'refreshToken', 4096),
      expiresIn: readInteger(value, 'expiresIn'),
      uid: readText(user, 'uid', 256),
    );
  }

  /// `/refresh`'s response carries no `user` object (see
  /// `packages/api/src/routes/auth-tokens.ts`'s `/refresh` handler).
  static LudoApiAuthTokens fromRefreshWire(LudoJson value) {
    requireFields(value, {
      'accessToken',
      'refreshToken',
      'expiresIn',
      'tokenType',
    }, 'auth refresh response');
    return LudoApiAuthTokens(
      accessToken: readText(value, 'accessToken', 4096),
      refreshToken: readText(value, 'refreshToken', 4096),
      expiresIn: readInteger(value, 'expiresIn'),
      uid: null,
    );
  }
}

/// The result of a create/join/command call: the resulting match state,
/// and whether this call replayed an already-committed idempotency key.
final class LudoMatchStateResult {
  const LudoMatchStateResult({
    required this.matchState,
    required this.idempotent,
  });

  final LudoMatchState matchState;
  final bool idempotent;
}

final class LudoTicketResult {
  const LudoTicketResult({required this.ticket, this.idempotent = false});

  final LudoMatchmakingTicket ticket;
  final bool idempotent;
}

final class LudoCreateRoomResult {
  const LudoCreateRoomResult({
    required this.room,
    required this.inviteLink,
    required this.idempotent,
  });

  final LudoRoom room;
  final String inviteLink;
  final bool idempotent;
}

final class LudoJoinRoomResult {
  const LudoJoinRoomResult({
    required this.room,
    required this.matchState,
    required this.idempotent,
  });

  final LudoRoom room;
  final LudoMatchState matchState;
  final bool idempotent;
}

/// `GET /games/ludo/:environment/wallet` (task 26b): `{coins, diamonds,
/// coin_tables_enabled}`.
final class LudoWallet {
  const LudoWallet({
    required this.coins,
    required this.diamonds,
    this.coinTablesEnabled = false,
  });

  final int coins;
  final int diamonds;

  /// The server's `coinTablesEnabled` economy-config flag (online coin-stake
  /// tables). Owner decision 2026-12-14: off for v1. Absent or non-boolean
  /// (an older server) reads as `false`: coin tables stay hidden unless the
  /// server says `true`.
  final bool coinTablesEnabled;

  static LudoWallet fromWire(LudoJson value) {
    requireFields(
      value,
      {'coins', 'diamonds'},
      'wallet response',
      optional: {'coin_tables_enabled'},
    );
    return LudoWallet(
      coins: readInteger(value, 'coins'),
      diamonds: readInteger(value, 'diamonds'),
      coinTablesEnabled: value['coin_tables_enabled'] == true,
    );
  }
}

/// `GET /games/ludo/:environment/profile` (task 26b): `{level, xp,
/// xpRequiredForNextLevel}`.
final class LudoProfileProgression {
  const LudoProfileProgression({
    required this.level,
    required this.xp,
    required this.xpRequiredForNextLevel,
  });

  final int level;
  final int xp;
  final int xpRequiredForNextLevel;

  static LudoProfileProgression fromWire(LudoJson value) {
    requireFields(value, {
      'level',
      'xp',
      'xpRequiredForNextLevel',
    }, 'profile response');
    return LudoProfileProgression(
      level: readInteger(value, 'level'),
      xp: readInteger(value, 'xp'),
      xpRequiredForNextLevel: readInteger(value, 'xpRequiredForNextLevel'),
    );
  }
}

/// One owned row from `GET .../inventory`'s `inventory` array.
final class LudoOwnedInventoryItem {
  const LudoOwnedInventoryItem({
    required this.itemId,
    required this.itemType,
    required this.acquiredVia,
    required this.acquiredAt,
  });

  final String itemId;
  final String itemType;
  final String acquiredVia;
  final String acquiredAt;

  static LudoOwnedInventoryItem fromWire(LudoJson value) {
    requireFields(value, {
      'item_id',
      'item_type',
      'acquired_via',
      'acquired_at',
    }, 'owned inventory item');
    return LudoOwnedInventoryItem(
      itemId: readText(value, 'item_id', 128),
      itemType: readText(value, 'item_type', 32),
      acquiredVia: readText(value, 'acquired_via', 32),
      acquiredAt: readText(value, 'acquired_at', 64),
    );
  }
}

/// One row from `GET .../inventory`'s `catalog` array (the versioned
/// economy config's theme list, served regardless of ownership).
final class LudoCatalogItem {
  const LudoCatalogItem({
    required this.itemId,
    required this.displayName,
    required this.itemType,
    required this.priceCoins,
    required this.priceDiamonds,
  });

  final String itemId;
  final String displayName;
  final String itemType;

  /// `null` for a free/starter item never sold for coins.
  final int? priceCoins;

  /// `null` for a free/starter item never sold for diamonds.
  final int? priceDiamonds;

  static LudoCatalogItem fromWire(LudoJson value) {
    requireFields(
      value,
      {'item_id', 'display_name', 'item_type'},
      'catalog item',
      optional: {'price_coins', 'price_diamonds'},
    );
    return LudoCatalogItem(
      itemId: readText(value, 'item_id', 128),
      displayName: readText(value, 'display_name', 128),
      itemType: readText(value, 'item_type', 32),
      priceCoins: readOptionalInteger(value, 'price_coins'),
      priceDiamonds: readOptionalInteger(value, 'price_diamonds'),
    );
  }
}

/// `GET /games/ludo/:environment/inventory` (task 26b).
final class LudoInventoryResult {
  const LudoInventoryResult({
    required this.inventory,
    required this.catalog,
    this.iapProducts = const [],
  });

  final List<LudoOwnedInventoryItem> inventory;
  final List<LudoCatalogItem> catalog;

  /// Real-money products (task 26g); empty when the server predates the
  /// `iap_products` field.
  final List<LudoIapProductInfo> iapProducts;

  static LudoInventoryResult fromWire(LudoJson value) {
    requireFields(value, {'inventory', 'catalog'}, 'inventory response');
    return LudoInventoryResult(
      inventory: [
        for (final entry in asJsonList(value['inventory'], 'inventory'))
          LudoOwnedInventoryItem.fromWire(
            asJsonObject(entry, 'inventory item'),
          ),
      ],
      catalog: [
        for (final entry in asJsonList(value['catalog'], 'catalog'))
          LudoCatalogItem.fromWire(asJsonObject(entry, 'catalog item')),
      ],
      iapProducts: [
        if (value['iap_products'] != null)
          for (final entry in asJsonList(value['iap_products'], 'iap_products'))
            LudoIapProductInfo.fromWire(asJsonObject(entry, 'iap product')),
      ],
    );
  }
}

sealed class LudoXpOutcome {
  const LudoXpOutcome();
}

enum LudoXpFailure implements LudoXpOutcome { notSaved }

/// `POST /games/ludo/:environment/xp/claim` (task 26b)'s response.
///
/// The route itself only ever reports `levelsGained` — never the actual
/// coin/diamond/theme amounts a level-up granted (that would need a
/// backend route change, out of scope for task 26e; see
/// `game_board_screen.dart`'s `_submitMatchXp`, which derives the
/// celebration's reward honestly from a `GET wallet` diff instead of
/// trusting a field this response doesn't carry).
final class LudoXpClaimResult extends LudoXpOutcome {
  const LudoXpClaimResult({
    required this.idempotent,
    required this.xp,
    required this.level,
    required this.xpRequiredForNextLevel,
    required this.levelsGained,
    this.pending = false,
    this.refused = false,
  });

  final bool idempotent;
  final int xp;
  final int level;
  final int xpRequiredForNextLevel;

  /// How many level boundaries this claim crossed. `0` for an idempotent
  /// replay or a claim that didn't reach the next level's threshold.
  final int levelsGained;
  final bool pending;
  final bool refused;

  static LudoXpClaimResult fromWire(LudoJson value) {
    requireFields(value, {
      'idempotent',
      'xp',
      'level',
      'xpRequiredForNextLevel',
      'levelsGained',
    }, 'xp claim response');
    return LudoXpClaimResult(
      idempotent: readBoolean(value, 'idempotent'),
      xp: readInteger(value, 'xp'),
      level: readInteger(value, 'level'),
      xpRequiredForNextLevel: readInteger(value, 'xpRequiredForNextLevel'),
      levelsGained: readInteger(value, 'levelsGained'),
    );
  }
}

/// `POST /games/ludo/:environment/starter-grant` (task 26b)'s response.
final class LudoStarterGrantResult {
  const LudoStarterGrantResult({
    required this.granted,
    required this.coins,
    required this.diamonds,
  });

  final bool granted;
  final int coins;
  final int diamonds;

  static LudoStarterGrantResult fromWire(LudoJson value) {
    requireFields(value, {
      'granted',
      'coins',
      'diamonds',
    }, 'starter grant response');
    return LudoStarterGrantResult(
      granted: readBoolean(value, 'granted'),
      coins: readInteger(value, 'coins'),
      diamonds: readInteger(value, 'diamonds'),
    );
  }
}

/// `POST /games/ludo/:environment/daily-reward/claim` (tasks 26b/26h)'s
/// response. [coinsGranted]/[diamondsGranted] are the totals credited,
/// including any Vortex Pass bonus the server already applied
/// ([bonusCoins]/[bonusDiamonds], [passBonusApplied]); the client only
/// renders them.
final class LudoDailyRewardClaimResult {
  const LudoDailyRewardClaimResult({
    required this.streakDay,
    required this.coinsGranted,
    required this.diamondsGranted,
    required this.coins,
    required this.diamonds,
    this.bonusCoins = 0,
    this.bonusDiamonds = 0,
    this.passBonusApplied = false,
  });

  final int streakDay;
  final int coinsGranted;
  final int diamondsGranted;
  final int coins;
  final int diamonds;
  final int bonusCoins;
  final int bonusDiamonds;
  final bool passBonusApplied;

  static LudoDailyRewardClaimResult fromWire(LudoJson value) {
    requireFields(value, {
      'streakDay',
      'coinsGranted',
      'diamondsGranted',
      'coins',
      'diamonds',
    }, 'daily reward claim response');
    return LudoDailyRewardClaimResult(
      streakDay: readInteger(value, 'streakDay'),
      coinsGranted: readInteger(value, 'coinsGranted'),
      diamondsGranted: readInteger(value, 'diamondsGranted'),
      coins: readInteger(value, 'coins'),
      diamonds: readInteger(value, 'diamonds'),
      bonusCoins: readOptionalInteger(value, 'bonusCoins') ?? 0,
      bonusDiamonds: readOptionalInteger(value, 'bonusDiamonds') ?? 0,
      passBonusApplied: value['passBonusApplied'] == true,
    );
  }
}

final class LudoGateway {
  LudoGateway({
    required this.config,
    LudoHttpTransport? transport,
    this.transportDeadlineGrace = const Duration(seconds: 2),
  }) : transport = transport ?? createDefaultLudoHttpTransport();

  final LudoNetworkConfig config;
  final LudoHttpTransport transport;
  DateTime? _serverDate;
  final _sinceDate = Stopwatch();
  DateTime xpNow() => _serverDate?.add(_sinceDate.elapsed) ?? DateTime.now();

  /// Slack the gateway's own deadline gives the transport's before giving
  /// up on a request itself.
  final Duration transportDeadlineGrace;

  /// The app went to the background: see [LudoConnectionLifecycle].
  void onAppBackgrounded() {
    final Object lifecycle = transport;
    if (lifecycle is LudoConnectionLifecycle) lifecycle.onAppBackgrounded();
  }

  /// The app is back in the foreground: see [LudoConnectionLifecycle].
  void onAppForegrounded() {
    final Object lifecycle = transport;
    if (lifecycle is LudoConnectionLifecycle) lifecycle.onAppForegrounded();
  }

  /// `GET /games/ludo/:environment/matches/active`: the caller's own
  /// waiting/active matches with a live seat (resume after a kill).
  Future<List<LudoActiveMatchSummary>> getActiveMatches({
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'GET',
      uri: config.gameEndpoint('matches/active'),
      bearerToken: gameToken,
    );
    friendsTableEnabled = data['friends_table'] == true;
    return LudoActiveMatchSummary.listFromWire(data);
  }

  Future<LudoMatchView> tablePlay(
    String token,
    String matchId,
    LudoJson command,
  ) async {
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('friends-tables/$matchId/play'),
      body: command,
      bearerToken: token,
    );
    return LudoMatchView.fromWire(
      asJsonObject(data['match_view'], 'match_view'),
    );
  }

  bool? friendsTableEnabled;
  Future<List<FriendsTable>> friendsTables(
    String token,
    LudoJson command,
  ) async {
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('friends-tables'),
      body: command,
      bearerToken: token,
    );
    return [
      for (final entry in asJsonList(data['tables'], 'tables'))
        FriendsTable.fromWire(asJsonObject(entry, 'table')),
    ];
  }

  Future<LudoJson> _request({
    required String method,
    required Uri uri,
    Object? body,
    String? bearerToken,
  }) async {
    final headers = <String, String>{
      'Accept': 'application/json',
      if (body != null) 'Content-Type': 'application/json',
      if (bearerToken != null) 'Authorization': 'Bearer $bearerToken',
    };
    final stopwatch = ludoNetLogEnabled ? (Stopwatch()..start()) : null;
    final LudoHttpResponse response;
    try {
      // The gateway's own hard deadline, on top of the transport's: no
      // transport (or a bug in one) may hold a caller, and so a poll loop
      // that awaits each request, past `timeout` plus a small grace.
      response = await transport
          .send(
            method: method,
            uri: uri,
            headers: headers,
            body: body,
            timeout: config.timeout,
            maxRequestBytes: config.maxRequestBytes,
            maxResponseBytes: config.maxResponseBytes,
          )
          .timeout(
            config.timeout + transportDeadlineGrace,
            onTimeout: () => throw LudoTransportException(
              'Request exceeded its ${config.timeout.inMilliseconds}ms deadline',
            ),
          );
    } on Object catch (error) {
      if (stopwatch != null) {
        ludoNetLog(
          '$method ${_endpointLabel(uri)} ERR ${stopwatch.elapsedMilliseconds}ms '
          '${error.runtimeType}',
        );
      }
      rethrow;
    }
    if (stopwatch != null) {
      ludoNetLog(
        '$method ${_endpointLabel(uri)} ${response.statusCode} '
        '${stopwatch.elapsedMilliseconds}ms'
        '${ludoServerTimingSuffix(response.headers)}',
      );
    }
    final date = response.headers['date'];
    if (date != null) {
      try {
        _serverDate = HttpDate.parse(date);
        _sinceDate
          ..reset()
          ..start();
      } on FormatException {
        ludoNetLog('Invalid server date');
      }
    }
    if (response.statusCode >= 200 && response.statusCode < 300) {
      try {
        return decodeJsonObject(
          response.body,
          maxBytes: config.maxResponseBytes,
        );
      } on LudoProtocolException {
        rethrow;
      } on Object {
        throw const LudoProtocolException('Invalid Ludo response');
      }
    }
    throw decodeApiError(response.statusCode, response.body);
  }

  /// `matchmaking/tickets/<id>` for a game route, `api/auth/exchange` for
  /// the rest: short enough for one device-log line per request.
  String _endpointLabel(Uri uri) {
    final gamePrefix = config.gameEndpoint('').path;
    final path = uri.path;
    if (path.startsWith(gamePrefix)) return path.substring(gamePrefix.length);
    final basePath = config.apiBaseUri.path;
    return path.startsWith(basePath) ? path.substring(basePath.length) : path;
  }

  /// `POST /api/auth/exchange`: verifies a Firebase ID token and returns an
  /// API access/refresh token pair (`packages/api/src/routes/
  /// auth-tokens.ts`). Not a `games/ludo/*` route, but the prerequisite
  /// step every session/game-token call below depends on.
  Future<LudoApiAuthTokens> exchangeFirebaseIdToken(
    String firebaseIdToken,
  ) async {
    final data = await _request(
      method: 'POST',
      uri: config.endpoint('api/auth/exchange'),
      body: {'idToken': firebaseIdToken},
    );
    return LudoApiAuthTokens.fromExchangeWire(data);
  }

  /// `POST /api/auth/refresh`: exchanges a refresh token for a new API
  /// access token once the previous one has expired.
  Future<LudoApiAuthTokens> refreshApiAccessToken(String refreshToken) async {
    final data = await _request(
      method: 'POST',
      uri: config.endpoint('api/auth/refresh'),
      body: {'refreshToken': refreshToken},
    );
    return LudoApiAuthTokens.fromRefreshWire(data);
  }

  /// `DELETE /api/games/ludo/account`: deletes the caller's Ludo data in
  /// every environment (and a guest's sign-in). Safe to repeat. Takes the
  /// API access token, so a retry still works if the first call got as far
  /// as removing the game data.
  Future<void> deleteAccount({required String apiAccessToken}) async {
    final data = await _request(
      method: 'DELETE',
      uri: config.endpoint('api/games/ludo/account'),
      bearerToken: apiAccessToken,
    );
    if (data['deleted'] != true) {
      throw const LudoProtocolException('Invalid account deletion response');
    }
  }

  /// `POST /games/ludo/:environment/session` (task 15): mints a
  /// short-lived Ludo game token from a valid API access token.
  Future<LudoSessionResponse> exchangeSession({
    required String apiAccessToken,
  }) async {
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('session'),
      body: const <String, Object?>{},
      bearerToken: apiAccessToken,
    );
    return LudoSessionResponse.fromWire(data);
  }

  /// `POST /games/ludo/:environment/matches` (task 15/18).
  Future<LudoMatchStateResult> createMatch({
    required LudoCreateMatchCommand command,
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('matches'),
      body: command.toWire(),
      bearerToken: gameToken,
    );
    requireFields(data, {'match_state', 'idempotent'}, 'create match response');
    return LudoMatchStateResult(
      matchState: LudoMatchState.fromWire(
        asJsonObject(data['match_state'], 'match_state'),
      ),
      idempotent: readBoolean(data, 'idempotent'),
    );
  }

  /// `GET /games/ludo/:environment/matches/:matchId` (task 18).
  Future<LudoMatchState> getMatchState({
    required String matchId,
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'GET',
      uri: config.gameEndpoint('matches/$matchId'),
      bearerToken: gameToken,
    );
    requireFields(data, {'match_state'}, 'match state response');
    return LudoMatchState.fromWire(
      asJsonObject(data['match_state'], 'match_state'),
    );
  }

  /// `POST /games/ludo/matches/:matchId/relay-token` (epic 33): a token for
  /// the match's room on the realtime relay, and the socket address to open.
  /// Takes the API access token (the route is shared by every game, so it
  /// sits outside the per-environment Ludo routes and is not behind a game
  /// token). Answers 503 while the relay is off and 404 for a caller who is
  /// not seated in the match.
  Future<LudoRelayToken> createRelayToken({
    required String matchId,
    required String apiAccessToken,
  }) async {
    final data = await _request(
      method: 'POST',
      uri: config.endpoint(
        'api/games/ludo/matches/${Uri.encodeComponent(matchId)}/relay-token',
      ),
      body: const <String, Object?>{},
      bearerToken: apiAccessToken,
    );
    return LudoRelayToken.fromWire(data);
  }

  /// `GET /api/config/app-metadata` (public, no token): the server's app
  /// config. The Ludo client reads `match_relay` and `feature_flags` from it.
  Future<LudoJson> getAppMetadata() =>
      _request(method: 'GET', uri: config.endpoint('api/config/app-metadata'));

  /// `GET /games/ludo/:environment/matches/:matchId/state` (task 22): the
  /// HTTP polling fallback for clients without Firestore connectivity
  /// (task 25 consumes this directly).
  Future<LudoMatchView> getMatchView({
    required String matchId,
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'GET',
      uri: config.gameEndpoint('matches/$matchId/state'),
      bearerToken: gameToken,
    );
    requireFields(data, {'match_view'}, 'match view response');
    return LudoMatchView.fromWire(
      asJsonObject(data['match_view'], 'match_view'),
    );
  }

  /// `POST /games/ludo/:environment/matches/:matchId/commands` (task 18):
  /// `roll_dice`, `move_token`, `join_match`, `claim_timeout`, `surrender`
  /// and `rematch` all post here.
  Future<LudoMatchStateResult> sendCommand({
    required LudoCommand command,
    required String gameToken,
  }) async {
    final matchId = switch (command) {
      LudoJoinMatchCommand(:final matchId) => matchId,
      LudoRollDiceCommand(:final matchId) => matchId,
      LudoMoveTokenCommand(:final matchId) => matchId,
      LudoClaimTimeoutCommand(:final matchId) => matchId,
      LudoReclaimSeatCommand(:final matchId) => matchId,
      LudoSurrenderCommand(:final matchId) => matchId,
      LudoRematchCommand(:final matchId) => matchId,
      LudoCreateMatchCommand() => throw ArgumentError(
        'create_match is sent via createMatch(), not sendCommand()',
      ),
    };
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('matches/$matchId/commands'),
      body: command.toWire(),
      bearerToken: gameToken,
    );
    requireFields(data, {'match_state', 'idempotent'}, 'command response');
    return LudoMatchStateResult(
      matchState: LudoMatchState.fromWire(
        asJsonObject(data['match_state'], 'match_state'),
      ),
      idempotent: readBoolean(data, 'idempotent'),
    );
  }

  /// `POST /games/ludo/:environment/matchmaking/tickets` (task 20).
  ///
  /// [coinTier] `null` (the default) is free play and omits `coin_tier`
  /// from the body entirely, exactly as before coin tables existed; a
  /// non-null tier queues for that coin table only (the server never pairs
  /// tickets across tiers, so a free ticket never meets a 500-coin one).
  Future<LudoTicketResult> createMatchmakingTicket({
    required LudoMode mode,
    required int seatTarget,
    required String idempotencyKey,
    required String gameToken,
    LudoCoinTier? coinTier,
  }) async {
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('matchmaking/tickets'),
      body: {
        'mode': mode.toWire(),
        'seat_target': seatTarget,
        'idempotency_key': idempotencyKey,
        if (coinTier != null) 'coin_tier': coinTier.wire,
      },
      bearerToken: gameToken,
    );
    requireFields(data, {'ticket', 'idempotent'}, 'ticket response');
    return LudoTicketResult(
      ticket: LudoMatchmakingTicket.fromWire(
        asJsonObject(data['ticket'], 'ticket'),
      ),
      idempotent: readBoolean(data, 'idempotent'),
    );
  }

  /// `GET /games/ludo/:environment/matchmaking/tickets/:ticketId` (task 26):
  /// the only way the client learns a ticket transitioned to `matched`
  /// (and which match it landed in) — the matchmaking-search screen polls
  /// this rather than replaying `createMatchmakingTicket`, whose own
  /// idempotent lookup only ever finds a still-`searching` ticket.
  Future<LudoMatchmakingTicket> getMatchmakingTicket({
    required String ticketId,
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'GET',
      uri: config.gameEndpoint('matchmaking/tickets/$ticketId'),
      bearerToken: gameToken,
    );
    requireFields(data, {'ticket'}, 'ticket response');
    return LudoMatchmakingTicket.fromWire(
      asJsonObject(data['ticket'], 'ticket'),
    );
  }

  /// `GET /games/ludo/:environment/matchmaking/tickets/by-key/:idempotencyKey`:
  /// the ticket a [createMatchmakingTicket] with [idempotencyKey] made for
  /// the caller, in whatever status it is now, without creating one. Used
  /// when a create's response was lost and the user then cancels. Throws a
  /// 404 [LudoApiException] (`ludo_ticket_not_found`) if that create never
  /// landed on the server.
  Future<LudoMatchmakingTicket> getMatchmakingTicketByKey({
    required String idempotencyKey,
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'GET',
      uri: config.gameEndpoint(
        'matchmaking/tickets/by-key/${Uri.encodeComponent(idempotencyKey)}',
      ),
      bearerToken: gameToken,
    );
    requireFields(data, {'ticket'}, 'ticket response');
    return LudoMatchmakingTicket.fromWire(
      asJsonObject(data['ticket'], 'ticket'),
    );
  }

  /// `DELETE /games/ludo/:environment/matchmaking/tickets/:ticketId` (task 20).
  Future<LudoMatchmakingTicket> cancelMatchmakingTicket({
    required String ticketId,
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'DELETE',
      uri: config.gameEndpoint('matchmaking/tickets/$ticketId'),
      bearerToken: gameToken,
    );
    requireFields(data, {'ticket'}, 'ticket response');
    return LudoMatchmakingTicket.fromWire(
      asJsonObject(data['ticket'], 'ticket'),
    );
  }

  /// `POST /games/ludo/:environment/rooms` (task 21). [coinTier] as for
  /// [createMatchmakingTicket]: `null` is a free room. [displayName] is the
  /// player's own profile name, which the server shows to the friend who
  /// joins (private rooms only; it sanitizes the value and falls back to a
  /// generated name when it is absent or unusable).
  Future<LudoCreateRoomResult> createRoom({
    required LudoMode mode,
    required int seatTarget,
    required String idempotencyKey,
    required String gameToken,
    LudoCoinTier? coinTier,
    String? displayName,
  }) async {
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('rooms'),
      body: {
        'mode': mode.toWire(),
        'seat_target': seatTarget,
        'idempotency_key': idempotencyKey,
        if (coinTier != null) 'coin_tier': coinTier.wire,
        if (displayName != null && displayName.trim().isNotEmpty)
          'display_name': displayName,
      },
      bearerToken: gameToken,
    );
    requireFields(data, {
      'room',
      'invite_link',
      'idempotent',
    }, 'create room response');
    return LudoCreateRoomResult(
      room: LudoRoom.fromWire(asJsonObject(data['room'], 'room')),
      inviteLink: readText(data, 'invite_link', 512),
      idempotent: readBoolean(data, 'idempotent'),
    );
  }

  /// `GET /games/ludo/:environment/rooms/:roomCode` (task 26): the room
  /// creator's only way to learn another player joined and filled it — a
  /// joining caller already gets `match_state` back synchronously from
  /// [joinRoom] and never needs this.
  Future<LudoRoom> getRoom({
    required String roomCode,
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'GET',
      uri: config.gameEndpoint('rooms/$roomCode'),
      bearerToken: gameToken,
    );
    requireFields(data, {'room'}, 'room response');
    return LudoRoom.fromWire(asJsonObject(data['room'], 'room'));
  }

  /// `POST /games/ludo/:environment/rooms/:roomCode/join` (task 21).
  /// [displayName] as for [createRoom].
  Future<LudoJoinRoomResult> joinRoom({
    required String roomCode,
    required String idempotencyKey,
    required String gameToken,
    String? displayName,
  }) async {
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('rooms/$roomCode/join'),
      body: {
        'idempotency_key': idempotencyKey,
        if (displayName != null && displayName.trim().isNotEmpty)
          'display_name': displayName,
      },
      bearerToken: gameToken,
    );
    requireFields(data, {
      'room',
      'match_state',
      'idempotent',
    }, 'join room response');
    return LudoJoinRoomResult(
      room: LudoRoom.fromWire(asJsonObject(data['room'], 'room')),
      matchState: LudoMatchState.fromWire(
        asJsonObject(data['match_state'], 'match_state'),
      ),
      idempotent: readBoolean(data, 'idempotent'),
    );
  }

  // Task 26e: wallet/profile/inventory/progression, mirroring task 26b's
  // routes (`packages/api/src/games/ludo/wallet-routes.ts`) field-for-field.

  /// `GET /games/ludo/:environment/wallet`.
  Future<LudoWallet> getWallet({required String gameToken}) async {
    final data = await _request(
      method: 'GET',
      uri: config.gameEndpoint('wallet'),
      bearerToken: gameToken,
    );
    return LudoWallet.fromWire(data);
  }

  /// `GET /games/ludo/:environment/profile`.
  Future<LudoProfileProgression> getProfile({required String gameToken}) async {
    final data = await _request(
      method: 'GET',
      uri: config.gameEndpoint('profile'),
      bearerToken: gameToken,
    );
    return LudoProfileProgression.fromWire(data);
  }

  /// `GET /games/ludo/:environment/inventory`.
  Future<LudoInventoryResult> getInventory({required String gameToken}) async {
    final data = await _request(
      method: 'GET',
      uri: config.gameEndpoint('inventory'),
      bearerToken: gameToken,
    );
    return LudoInventoryResult.fromWire(data);
  }

  /// `POST /games/ludo/:environment/xp/claim`: submits a pending local XP
  /// delta plus the plausibility payload
  /// (`elapsed_ms`/`matches_completed`) task 26b's replay-sanity check
  /// expects.
  Future<LudoXpClaimResult> claimXp({
    required int xpDelta,
    required String claimId,
    required int elapsedMs,
    required int matchesCompleted,
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('xp/claim'),
      body: {
        'xp_delta': xpDelta,
        'claim_id': claimId,
        'elapsed_ms': elapsedMs,
        'matches_completed': matchesCompleted,
      },
      bearerToken: gameToken,
    );
    return LudoXpClaimResult.fromWire(data);
  }

  /// `POST /games/ludo/:environment/starter-grant`: idempotent, safe to
  /// call every time a fresh player reaches the lobby.
  Future<LudoStarterGrantResult> starterGrant({
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('starter-grant'),
      body: const <String, Object?>{},
      bearerToken: gameToken,
    );
    return LudoStarterGrantResult.fromWire(data);
  }

  /// `GET /games/ludo/:environment/daily-reward` (task 26h): the calendar
  /// screen's read model.
  Future<LudoDailyRewardStatus> getDailyRewardStatus({
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'GET',
      uri: config.gameEndpoint('daily-reward'),
      bearerToken: gameToken,
    );
    return LudoDailyRewardStatus.fromWire(data);
  }

  /// `GET /games/ludo/:environment/ads/rewarded/status` (task 26h): the
  /// per-type remaining ad allowance and the SSV user id.
  Future<LudoRewardedAdsStatus> getRewardedAdsStatus({
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'GET',
      uri: config.gameEndpoint('ads/rewarded/status'),
      bearerToken: gameToken,
    );
    return LudoRewardedAdsStatus.fromWire(data);
  }

  /// `POST /games/ludo/:environment/daily-reward/claim`.
  Future<LudoDailyRewardClaimResult> claimDailyReward({
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('daily-reward/claim'),
      body: const <String, Object?>{},
      bearerToken: gameToken,
    );
    return LudoDailyRewardClaimResult.fromWire(data);
  }

  /// `POST /games/ludo/:environment/inventory/purchase` (task 26g): a
  /// coin/diamond spend on a theme item. [currency] is `coins` or
  /// `diamonds`. Safe to retry with the same [idempotencyKey]: the server
  /// replays instead of debiting twice.
  Future<LudoPurchaseResult> purchaseInventoryItem({
    required String itemId,
    required String currency,
    required String idempotencyKey,
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('inventory/purchase'),
      body: {
        'item_id': itemId,
        'currency': currency,
        'idempotency_key': idempotencyKey,
      },
      bearerToken: gameToken,
    );
    return LudoPurchaseResult.fromWire(data);
  }

  /// `POST /games/ludo/:environment/revenuecat/sync` (task 26d): asks the
  /// server to reconcile RevenueCat state into the wallet/entitlements.
  /// Called after every real-money purchase and restore; the server, not
  /// the client's purchase result, decides what was granted.
  Future<LudoRevenueCatSyncResult> syncRevenueCat({
    required String gameToken,
  }) async {
    final data = await _request(
      method: 'POST',
      uri: config.gameEndpoint('revenuecat/sync'),
      body: const <String, Object?>{},
      bearerToken: gameToken,
    );
    return LudoRevenueCatSyncResult.fromWire(data);
  }
}
