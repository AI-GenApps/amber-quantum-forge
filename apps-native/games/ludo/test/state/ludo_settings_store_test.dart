import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_settings_store.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:platform_core/platform_core.dart';

LudoSettingsStore _store() => LudoSettingsStore(
  saveStore: MemorySaveStore(),
  appContext: runtimeAppContext(identity: ludoSettingsIdentity),
);

Future<void> _writeRaw(LudoSettingsStore store, Map<String, Object?> payload) {
  return store.saveStore.write(
    store.appContext,
    SaveEnvelope.create(
      context: store.appContext,
      schemaVersion: ludoSettingsSchemaVersion,
      savedAt: DateTime.utc(2026),
      payload: payload,
    ),
  );
}

void main() {
  test('round-trips sound, reduced motion and board layout', () async {
    final store = _store();
    final sound = LudoSoundSettings()..musicEnabled = false;
    final reducedMotion = ReducedMotionSetting(enabled: true);
    final layout = LudoBoardLayoutSetting(
      layout: LudoBoardLayout.vortexTabletop,
    );
    await store.save(sound, reducedMotion, boardLayout: layout);

    final loadedSound = LudoSoundSettings();
    final loadedMotion = ReducedMotionSetting();
    final loadedLayout = LudoBoardLayoutSetting();
    await store.load(loadedSound, loadedMotion, boardLayout: loadedLayout);
    expect(loadedSound.musicEnabled, isFalse);
    expect(loadedMotion.value, isTrue);
    expect(loadedLayout.value, LudoBoardLayout.vortexTabletop);

    final envelope = await store.saveStore.read(store.appContext);
    expect(envelope!.payload['board_layout'], 'vortexTabletop');
    expect(envelope.schemaVersion, 1);
  });

  test('a legacy save without board_layout loads as cornerPods', () async {
    final store = _store();
    await _writeRaw(store, {
      'sound_enabled': false,
      'music_enabled': true,
      'vibration_enabled': true,
      'reduced_motion_enabled': false,
    });
    final layout = LudoBoardLayoutSetting(layout: LudoBoardLayout.orbitArena);
    final sound = LudoSoundSettings();
    await store.load(sound, ReducedMotionSetting(), boardLayout: layout);
    expect(sound.soundEnabled, isFalse);
    expect(layout.value, LudoBoardLayout.cornerPods);
  });

  test('an unknown or non-string board_layout loads as cornerPods', () async {
    final store = _store();
    await _writeRaw(store, {'board_layout': 'hexagon'});
    final layout = LudoBoardLayoutSetting(layout: LudoBoardLayout.orbitArena);
    await store.loadBoardLayout(layout);
    expect(layout.value, LudoBoardLayout.cornerPods);

    await _writeRaw(store, {'board_layout': 7});
    layout.value = LudoBoardLayout.orbitArena;
    await store.loadBoardLayout(layout);
    expect(layout.value, LudoBoardLayout.cornerPods);
  });

  test('nothing saved leaves the layout untouched', () async {
    final layout = LudoBoardLayoutSetting(layout: LudoBoardLayout.orbitArena);
    await _store().loadBoardLayout(layout);
    expect(layout.value, LudoBoardLayout.orbitArena);
  });

  test('save without boardLayout keeps the previously saved layout', () async {
    final store = _store();
    final layout = LudoBoardLayoutSetting(
      layout: LudoBoardLayout.astralDiamond,
    );
    await store.save(
      LudoSoundSettings(),
      ReducedMotionSetting(),
      boardLayout: layout,
    );
    await store.save(LudoSoundSettings(), ReducedMotionSetting());
    final reloaded = LudoBoardLayoutSetting();
    await store.loadBoardLayout(reloaded);
    expect(reloaded.value, LudoBoardLayout.astralDiamond);
  });

  test('saveBoardLayout merges without touching other toggles', () async {
    final store = _store();
    await store.save(
      LudoSoundSettings()..soundEnabled = false,
      ReducedMotionSetting(enabled: true),
    );
    await store.saveBoardLayout(
      LudoBoardLayoutSetting(layout: LudoBoardLayout.orbitArena),
    );

    final sound = LudoSoundSettings();
    final motion = ReducedMotionSetting();
    final layout = LudoBoardLayoutSetting();
    await store.load(sound, motion, boardLayout: layout);
    expect(sound.soundEnabled, isFalse);
    expect(motion.value, isTrue);
    expect(layout.value, LudoBoardLayout.orbitArena);
  });

  test('saveBoardLayout works with no prior save', () async {
    final store = _store();
    await store.saveBoardLayout(
      LudoBoardLayoutSetting(layout: LudoBoardLayout.vortexTabletop),
    );
    final layout = LudoBoardLayoutSetting();
    await store.loadBoardLayout(layout);
    expect(layout.value, LudoBoardLayout.vortexTabletop);
  });

  group('corrupt saves', () {
    // A file store throws a [FormatException] when the bytes on disk are not
    // valid JSON; [MemorySaveStore] can only simulate that by throwing.
    LudoSettingsStore corruptStore() => LudoSettingsStore(
      saveStore: _CorruptReadSaveStore(),
      appContext: runtimeAppContext(identity: ludoSettingsIdentity),
    );

    test('load treats an undecodable file as nothing saved', () async {
      final sound = LudoSoundSettings();
      final motion = ReducedMotionSetting();
      final layout = LudoBoardLayoutSetting(layout: LudoBoardLayout.orbitArena);
      await corruptStore().load(sound, motion, boardLayout: layout);
      expect(sound.musicEnabled, isTrue);
      expect(motion.value, isFalse);
      expect(layout.value, LudoBoardLayout.orbitArena);
      await corruptStore().loadBoardLayout(layout);
      expect(layout.value, LudoBoardLayout.orbitArena);
    });

    test('save and saveBoardLayout recover over an undecodable file', () async {
      final store = corruptStore();
      await store.save(LudoSoundSettings(), ReducedMotionSetting());
      await store.saveBoardLayout(LudoBoardLayoutSetting());
      final saveStore = store.saveStore as _CorruptReadSaveStore;
      expect(saveStore.writes, 2);
    });
  });

  test('save carries over nothing when the saved board_layout is not a '
      'string', () async {
    final store = _store();
    await _writeRaw(store, {'board_layout': 7});
    await store.save(LudoSoundSettings(), ReducedMotionSetting());
    final payload = (await store.saveStore.read(store.appContext))!.payload;
    expect(payload.containsKey('board_layout'), isFalse);
  });
}

/// A [SaveStore] whose reads throw a [FormatException], like a file store
/// holding corrupt JSON; writes are only counted.
class _CorruptReadSaveStore implements SaveStore {
  int writes = 0;

  @override
  Future<SaveEnvelope?> read(AppContext context) async =>
      throw const FormatException('corrupt settings file');

  @override
  Future<void> write(AppContext context, SaveEnvelope envelope) async {
    writes++;
  }

  @override
  Future<void> delete(AppContext context) async {}
}
