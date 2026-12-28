/// The last match setup the player started, remembered per mode so the setup
/// page opens on it and the lobby's "Play now" hero can start it in one tap.
///
/// Reuses the same `platform_core` [SaveStore]/[SaveEnvelope] mechanism as
/// `ludo_settings_store.dart`, under its own [AppIdentity] (`ludo_last_setup`)
/// so this save never collides with the settings, profile or match-in-progress
/// saves.
///
/// What is remembered, per mode (vs Computer, Pass N Play, Online): the
/// ruleset, the player count and (vs Computer only) each bot's difficulty.
/// Coin tiers and room codes are never remembered: a stake or a code is a
/// per-match decision, not a preference.
///
/// Reading is forgiving: a missing, corrupt, foreign or out-of-range save
/// falls back to the defaults (Classic, 4 players, Medium bots), section by
/// section, and never throws. Saving never throws either: a match start must
/// not fail because a preference could not be written.
library;

import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart';

import 'ludo_profile_settings.dart' show ludoDefaultSaveStore;

/// Schema version for the payload [LudoLastSetupStore] reads/writes.
const ludoLastSetupSchemaVersion = 1;

/// Bot difficulty tiers offered per non-human seat, matching
/// `ludoBotStrategyById`'s recognized ids.
const ludoBotDifficulties = ['easy', 'medium', 'hard'];

/// The difficulty a bot has when nothing else was chosen.
const ludoDefaultBotDifficulty = 'medium';

/// How many bot seats a table can have (seats 1 to 3 of a 4-player table).
const ludoMaxBotSeats = 3;

/// The player counts the setup offers.
const ludoSetupPlayerCounts = [2, 4];

/// The identity this store's saves are namespaced under. Constructed directly
/// (not via `appIdentityFor`) since this is a sub-namespace of the `ludo` app
/// rather than a registry entry of its own, like `ludoSettingsIdentity`.
final ludoLastSetupIdentity = AppIdentity(
  stableId: 'ludo_last_setup',
  canonicalName: 'Ludo Last Setup',
  publicTitle: 'Ludo Last Setup',
  subtitle: 'Ludo Last Setup',
);

/// The modes that remember a setup.
enum LudoSetupMode {
  /// A local match against bots.
  computer('computer'),

  /// A local match where every seat is a person sharing the device.
  passAndPlay('pass_and_play'),

  /// Random online matchmaking.
  online('online');

  const LudoSetupMode(this.wire);

  /// The stable key this mode is saved under.
  final String wire;

  /// Whether this mode can start from the lobby's one-tap "Play now" hero:
  /// the local modes only, never an online match.
  bool get isLocal => this != LudoSetupMode.online;
}

/// One mode's remembered choices.
final class LudoModeSetup {
  /// [botDifficulties] lists the difficulty of bot seats 1 to 3 in seat order;
  /// a 2-player table uses only the first.
  LudoModeSetup({
    this.ruleset = LudoRuleset.classic,
    this.playerCount = 4,
    List<String>? botDifficulties,
  }) : botDifficulties = List.unmodifiable(
         botDifficulties ??
             List.filled(ludoMaxBotSeats, ludoDefaultBotDifficulty),
       ),
       assert(
         ludoSetupPlayerCounts.contains(playerCount),
         'playerCount must be 2 or 4',
       );

  /// Today's defaults: Classic, 4 players, Medium bots.
  static final defaults = LudoModeSetup();

  final LudoRuleset ruleset;
  final int playerCount;
  final List<String> botDifficulties;

  /// The difficulty of the bot at [seat] (1 to 3), Medium when unknown.
  String botDifficultyAt(int seat) {
    final index = seat - 1;
    return index >= 0 && index < botDifficulties.length
        ? botDifficulties[index]
        : ludoDefaultBotDifficulty;
  }

  LudoModeSetup copyWith({
    LudoRuleset? ruleset,
    int? playerCount,
    List<String>? botDifficulties,
  }) => LudoModeSetup(
    ruleset: ruleset ?? this.ruleset,
    playerCount: playerCount ?? this.playerCount,
    botDifficulties: botDifficulties ?? this.botDifficulties,
  );

  Map<String, Object?> toJson() => {
    'ruleset': ruleset.id,
    'players': playerCount,
    'bots': botDifficulties,
  };

  /// Reads one mode's section, or the [defaults] when it is missing, not a
  /// map, or holds anything unrecognised. A bad field never spoils the good
  /// ones around it: each is checked on its own.
  static LudoModeSetup fromJson(Object? raw) {
    if (raw is! Map) return defaults;
    final ruleset = switch (raw['ruleset']) {
      final String id => LudoRuleset.byId[id],
      _ => null,
    };
    final players = raw['players'];
    final bots = raw['bots'];
    return LudoModeSetup(
      ruleset: ruleset ?? defaults.ruleset,
      playerCount: players is int && ludoSetupPlayerCounts.contains(players)
          ? players
          : defaults.playerCount,
      botDifficulties: [
        for (var i = 0; i < ludoMaxBotSeats; i++)
          bots is List &&
                  i < bots.length &&
                  bots[i] is String &&
                  ludoBotDifficulties.contains(bots[i])
              ? bots[i] as String
              : ludoDefaultBotDifficulty,
      ],
    );
  }

  @override
  bool operator ==(Object other) =>
      other is LudoModeSetup &&
      other.ruleset.id == ruleset.id &&
      other.playerCount == playerCount &&
      _sameList(other.botDifficulties, botDifficulties);

  @override
  int get hashCode =>
      Object.hash(ruleset.id, playerCount, Object.hashAll(botDifficulties));

  @override
  String toString() =>
      'LudoModeSetup(${ruleset.id}, $playerCount players, $botDifficulties)';
}

bool _sameList(List<String> a, List<String> b) {
  if (a.length != b.length) return false;
  for (var i = 0; i < a.length; i++) {
    if (a[i] != b[i]) return false;
  }
  return true;
}

/// Every mode's remembered setup plus which local mode was played last.
final class LudoLastSetup {
  LudoLastSetup({
    LudoModeSetup? computer,
    LudoModeSetup? passAndPlay,
    LudoModeSetup? online,
    this.lastLocalMode = LudoSetupMode.computer,
  }) : computer = computer ?? LudoModeSetup.defaults,
       passAndPlay = passAndPlay ?? LudoModeSetup.defaults,
       online = online ?? LudoModeSetup.defaults,
       assert(lastLocalMode.isLocal, 'lastLocalMode must be a local mode');

  /// Nothing remembered: vs Computer, Classic, 4 players, Medium bots.
  static final defaults = LudoLastSetup();

  final LudoModeSetup computer;
  final LudoModeSetup passAndPlay;
  final LudoModeSetup online;

  /// The local mode a match was last started in; what "Play now" starts.
  final LudoSetupMode lastLocalMode;

  /// The remembered setup for [mode].
  LudoModeSetup forMode(LudoSetupMode mode) => switch (mode) {
    LudoSetupMode.computer => computer,
    LudoSetupMode.passAndPlay => passAndPlay,
    LudoSetupMode.online => online,
  };

  /// A copy with [mode]'s setup replaced by [setup]. Starting a local match
  /// also makes [mode] the one "Play now" starts.
  LudoLastSetup withMode(LudoSetupMode mode, LudoModeSetup setup) =>
      LudoLastSetup(
        computer: mode == LudoSetupMode.computer ? setup : computer,
        passAndPlay: mode == LudoSetupMode.passAndPlay ? setup : passAndPlay,
        online: mode == LudoSetupMode.online ? setup : online,
        lastLocalMode: mode.isLocal ? mode : lastLocalMode,
      );

  Map<String, Object?> toJson() => {
    'last_local_mode': lastLocalMode.wire,
    for (final mode in LudoSetupMode.values) mode.wire: forMode(mode).toJson(),
  };

  static LudoLastSetup fromJson(Map<String, Object?> json) {
    final raw = json['last_local_mode'];
    final lastLocal = LudoSetupMode.values
        .where((mode) => mode.isLocal && mode.wire == raw)
        .firstOrNull;
    return LudoLastSetup(
      computer: LudoModeSetup.fromJson(json[LudoSetupMode.computer.wire]),
      passAndPlay: LudoModeSetup.fromJson(json[LudoSetupMode.passAndPlay.wire]),
      online: LudoModeSetup.fromJson(json[LudoSetupMode.online.wire]),
      lastLocalMode: lastLocal ?? LudoSetupMode.computer,
    );
  }

  @override
  bool operator ==(Object other) =>
      other is LudoLastSetup &&
      other.computer == computer &&
      other.passAndPlay == passAndPlay &&
      other.online == online &&
      other.lastLocalMode == lastLocalMode;

  @override
  int get hashCode => Object.hash(computer, passAndPlay, online, lastLocalMode);
}

/// Loads and saves [LudoLastSetup] through a [SaveStore].
class LudoLastSetupStore {
  LudoLastSetupStore({required this.saveStore, required this.appContext});

  final SaveStore saveStore;
  final AppContext appContext;

  /// Builds the production store: [ludoDefaultSaveStore] namespaced under
  /// [ludoLastSetupIdentity].
  static Future<LudoLastSetupStore> production() async {
    return LudoLastSetupStore(
      saveStore: await ludoDefaultSaveStore(),
      appContext: runtimeAppContext(identity: ludoLastSetupIdentity),
    );
  }

  /// The remembered setup, or [LudoLastSetup.defaults] when nothing usable is
  /// saved. Never throws.
  Future<LudoLastSetup> load() async {
    try {
      final envelope = await saveStore.read(appContext);
      if (envelope == null) return LudoLastSetup.defaults;
      // Stores validate on read already; checking again makes a foreign or
      // tampered envelope count as "nothing remembered" whatever the store.
      envelope.validate(appContext);
      return LudoLastSetup.fromJson(envelope.payload);
    } on Object {
      // A corrupt file, a failed envelope validation or an unreadable store
      // all mean "nothing remembered", never a crash on the lobby.
      return LudoLastSetup.defaults;
    }
  }

  /// Persists [setup]. Never throws: a preference that cannot be written is
  /// simply not remembered.
  Future<void> save(
    LudoLastSetup setup, {
    DateTime Function() now = DateTime.now,
  }) async {
    try {
      await saveStore.write(
        appContext,
        SaveEnvelope.create(
          context: appContext,
          schemaVersion: ludoLastSetupSchemaVersion,
          savedAt: now(),
          payload: setup.toJson(),
        ),
      );
    } on Object {
      // See above.
    }
  }
}
