import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_last_setup_store.dart';
import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart';

LudoLastSetupStore _store([SaveStore? saveStore]) => LudoLastSetupStore(
  saveStore: saveStore ?? MemorySaveStore(),
  appContext: runtimeAppContext(identity: ludoLastSetupIdentity),
);

Future<void> _writeRaw(LudoLastSetupStore store, Map<String, Object?> payload) {
  return store.saveStore.write(
    store.appContext,
    SaveEnvelope.create(
      context: store.appContext,
      schemaVersion: ludoLastSetupSchemaVersion,
      savedAt: DateTime.utc(2026),
      payload: payload,
    ),
  );
}

/// A store whose every operation fails, like a full or unreadable disk.
final class _BrokenStore implements SaveStore {
  @override
  Future<SaveEnvelope?> read(AppContext context) =>
      throw const FileSystemLikeException('read');

  @override
  Future<void> write(AppContext context, SaveEnvelope envelope) =>
      throw const FileSystemLikeException('write');

  @override
  Future<void> delete(AppContext context) =>
      throw const FileSystemLikeException('delete');
}

final class FileSystemLikeException implements Exception {
  const FileSystemLikeException(this.what);
  final String what;
}

void main() {
  test('nothing saved loads the defaults: vs Computer, Classic, 4 players, '
      'Medium bots', () async {
    final loaded = await _store().load();
    expect(loaded, LudoLastSetup.defaults);
    expect(loaded.lastLocalMode, LudoSetupMode.computer);
    for (final mode in LudoSetupMode.values) {
      final setup = loaded.forMode(mode);
      expect(setup.ruleset.id, 'classic');
      expect(setup.playerCount, 4);
      expect(setup.botDifficulties, ['medium', 'medium', 'medium']);
    }
  });

  test('round-trips each mode on its own', () async {
    final store = _store();
    final saved = LudoLastSetup()
        .withMode(
          LudoSetupMode.computer,
          LudoModeSetup(
            ruleset: LudoRuleset.quick,
            playerCount: 2,
            botDifficulties: const ['hard', 'easy', 'medium'],
          ),
        )
        .withMode(LudoSetupMode.passAndPlay, LudoModeSetup(playerCount: 2))
        .withMode(
          LudoSetupMode.online,
          LudoModeSetup(ruleset: LudoRuleset.quick),
        );
    await store.save(saved);

    final loaded = await store.load();
    expect(loaded, saved);
    expect(loaded.computer.ruleset.id, 'quick');
    expect(loaded.computer.playerCount, 2);
    expect(loaded.computer.botDifficulties, ['hard', 'easy', 'medium']);
    expect(loaded.passAndPlay.ruleset.id, 'classic');
    expect(loaded.passAndPlay.playerCount, 2);
    expect(loaded.online.ruleset.id, 'quick');
    expect(loaded.online.playerCount, 4);
    // The last mode a local match was started in: Pass N Play, then Online
    // (which is not local) leaves it alone.
    expect(loaded.lastLocalMode, LudoSetupMode.passAndPlay);
  });

  test('starting online never becomes what Play now starts', () {
    final last = LudoLastSetup.defaults.withMode(
      LudoSetupMode.online,
      LudoModeSetup(ruleset: LudoRuleset.quick, playerCount: 2),
    );
    expect(last.lastLocalMode, LudoSetupMode.computer);
    expect(last.online.playerCount, 2);
  });

  test('changing one mode leaves the others as they were', () {
    final last = LudoLastSetup.defaults.withMode(
      LudoSetupMode.passAndPlay,
      LudoModeSetup(ruleset: LudoRuleset.quick, playerCount: 2),
    );
    expect(last.computer, LudoModeSetup.defaults);
    expect(last.online, LudoModeSetup.defaults);
    expect(last.lastLocalMode, LudoSetupMode.passAndPlay);
  });

  test('never saves a coin tier, a room code or anything else beyond the '
      'ruleset, player count and bot levels', () async {
    final store = _store();
    await store.save(LudoLastSetup.defaults);
    final payload = (await store.saveStore.read(store.appContext))!.payload;
    expect(payload.keys.toSet(), {
      'last_local_mode',
      'computer',
      'pass_and_play',
      'online',
    });
    for (final mode in ['computer', 'pass_and_play', 'online']) {
      expect((payload[mode]! as Map).keys.toSet(), {
        'ruleset',
        'players',
        'bots',
      });
    }
    expect(payload.toString(), isNot(contains('coin')));
    expect(payload.toString(), isNot(contains('room')));
  });

  test('is saved under its own identity, apart from settings and the match '
      'in progress', () {
    expect(ludoLastSetupIdentity.stableId, 'ludo_last_setup');
    final others = {'ludo_settings', 'ludo_local_match', 'ludo'};
    expect(others, isNot(contains(ludoLastSetupIdentity.stableId)));
  });

  group('corrupt, foreign or out-of-range data falls back and never throws', () {
    test('a payload of the wrong shapes', () async {
      final store = _store();
      await _writeRaw(store, {
        'last_local_mode': 7,
        'computer': 'quick',
        'pass_and_play': [1, 2],
        'online': null,
      });
      expect(await store.load(), LudoLastSetup.defaults);
    });

    test('an unknown ruleset, a bad player count and unknown difficulties '
        'each fall back on their own', () async {
      final store = _store();
      await _writeRaw(store, {
        'last_local_mode': 'pass_and_play',
        'computer': {
          'ruleset': 'turbo',
          'players': 3,
          'bots': ['hard', 'impossible', 4],
        },
        'pass_and_play': {'ruleset': 'quick', 'players': 2, 'bots': 'hard'},
        'online': {'ruleset': 'quick', 'players': 99, 'bots': []},
      });
      final loaded = await store.load();
      expect(loaded.computer.ruleset.id, 'classic');
      expect(loaded.computer.playerCount, 4);
      // The good entry is kept; the bad ones are Medium.
      expect(loaded.computer.botDifficulties, ['hard', 'medium', 'medium']);
      expect(loaded.passAndPlay.ruleset.id, 'quick');
      expect(loaded.passAndPlay.playerCount, 2);
      expect(loaded.passAndPlay.botDifficulties, [
        'medium',
        'medium',
        'medium',
      ]);
      expect(loaded.online.ruleset.id, 'quick');
      expect(loaded.online.playerCount, 4);
      expect(loaded.lastLocalMode, LudoSetupMode.passAndPlay);
    });

    test('online can never be the remembered "Play now" mode', () async {
      final store = _store();
      await _writeRaw(store, {'last_local_mode': 'online'});
      expect((await store.load()).lastLocalMode, LudoSetupMode.computer);
    });

    test('a store that fails to read loads the defaults', () async {
      expect(await _store(_BrokenStore()).load(), LudoLastSetup.defaults);
    });

    test('a foreign envelope (another identity) loads the defaults', () async {
      final saveStore = MemorySaveStore();
      final other = runtimeAppContext(identity: ludoLastSetupIdentity);
      await saveStore.write(
        other,
        SaveEnvelope.create(
          context: other,
          schemaVersion: ludoLastSetupSchemaVersion,
          savedAt: DateTime.utc(2026),
          payload: const {
            'computer': {'ruleset': 'quick', 'players': 2},
          },
        ),
      );
      // Read through a context whose namespace differs from what was written.
      final wrong = LudoLastSetupStore(
        saveStore: _ForeignStore(saveStore),
        appContext: other,
      );
      expect(await wrong.load(), LudoLastSetup.defaults);
    });

    test('saving to a store that fails does not throw', () async {
      await expectLater(
        _store(_BrokenStore()).save(LudoLastSetup.defaults),
        completes,
      );
    });
  });

  group('LudoLocalMatchConfig round trip', () {
    test('a computer config remembers its bots; seat 0 is the human', () {
      final config = LudoLocalMatchConfig.fromSetup(
        LudoModeSetup(
          ruleset: LudoRuleset.quick,
          botDifficulties: const ['hard', 'easy', 'medium'],
        ),
        isComputerMatch: true,
      );
      expect(config.seats.map((s) => s.isBot), [false, true, true, true]);
      expect(config.seats.skip(1).map((s) => s.botDifficulty), [
        'hard',
        'easy',
        'medium',
      ]);
      expect(config.toModeSetup().botDifficulties, ['hard', 'easy', 'medium']);
      expect(config.toModeSetup().ruleset.id, 'quick');
    });

    test('a 2-player config only overwrites the bot that played', () {
      final previous = LudoModeSetup(
        botDifficulties: const ['easy', 'hard', 'hard'],
      );
      final config = LudoLocalMatchConfig.fromSetup(
        LudoModeSetup(
          playerCount: 2,
          botDifficulties: const ['medium', 'hard', 'hard'],
        ),
        isComputerMatch: true,
      );
      expect(config.playerCount, 2);
      expect(config.toModeSetup(previous: previous).botDifficulties, [
        'medium',
        'hard',
        'hard',
      ]);
    });

    test('a Pass N Play config has no bots and keeps the previous levels', () {
      final config = LudoLocalMatchConfig.fromSetup(
        LudoModeSetup(playerCount: 2),
        isComputerMatch: false,
      );
      expect(config.seats.every((s) => !s.isBot), isTrue);
      final remembered = config.toModeSetup(
        previous: LudoModeSetup(
          botDifficulties: const ['hard', 'hard', 'easy'],
        ),
      );
      expect(remembered.botDifficulties, ['hard', 'hard', 'easy']);
      expect(remembered.playerCount, 2);
    });
  });
}

/// Hands back an envelope written under a different namespace, as a copied or
/// foreign file would be.
final class _ForeignStore implements SaveStore {
  _ForeignStore(this.inner);
  final MemorySaveStore inner;

  @override
  Future<SaveEnvelope?> read(AppContext context) async {
    final envelope = await inner.read(context);
    return envelope?.copyWith(appId: 'somebody_else');
  }

  @override
  Future<void> write(AppContext context, SaveEnvelope envelope) =>
      inner.write(context, envelope);

  @override
  Future<void> delete(AppContext context) => inner.delete(context);
}
