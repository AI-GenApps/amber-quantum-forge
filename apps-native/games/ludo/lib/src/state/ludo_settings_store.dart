/// Local persistence for [LudoSoundSettings], [ReducedMotionSetting] and
/// [LudoBoardLayoutSetting] (task 10).
///
/// Reuses the exact mechanism `ludo_profile_settings.dart` (task 07)
/// established for this app — `platform_core`'s [SaveStore]/[SaveEnvelope]
/// — rather than introducing a second persistence approach (e.g.
/// `shared_preferences`), per this task's Context/Decisions note. It shares
/// [ludoDefaultSaveStore]'s file-backed root but writes under its own
/// [AppIdentity] (`ludo_settings`, distinct from `ludo_profile_settings.dart`'s
/// `ludo` identity) so the two saves never collide on the same namespaced
/// file.
library;

import 'package:platform_core/platform_core.dart';

import 'ludo_board_layout_setting.dart';
import 'ludo_profile_settings.dart' show ludoDefaultSaveStore;
import 'ludo_sound_settings.dart';
import 'reduced_motion_setting.dart';

/// Schema version for the payload [LudoSettingsStore] reads/writes.
const ludoSettingsSchemaVersion = 1;

/// The identity this store's saves are namespaced under. Constructed
/// directly (not via `appIdentityFor`, which only resolves ids known to the
/// generated game registry) since this is a sub-namespace of the `ludo` app
/// rather than a registry entry of its own.
final ludoSettingsIdentity = AppIdentity(
  stableId: 'ludo_settings',
  canonicalName: 'Ludo Settings',
  publicTitle: 'Ludo Settings',
  subtitle: 'Ludo Settings',
);

/// Loads and saves [LudoSoundSettings] + [ReducedMotionSetting] through a
/// [SaveStore].
class LudoSettingsStore {
  LudoSettingsStore({required this.saveStore, required this.appContext});

  final SaveStore saveStore;
  final AppContext appContext;

  /// Builds the production store: [ludoDefaultSaveStore] namespaced under
  /// [ludoSettingsIdentity].
  static Future<LudoSettingsStore> production() async {
    return LudoSettingsStore(
      saveStore: await ludoDefaultSaveStore(),
      appContext: runtimeAppContext(identity: ludoSettingsIdentity),
    );
  }

  /// The saved payload, or `null` when nothing usable is saved: no file, a
  /// failed envelope validation, or a corrupt file that cannot even be
  /// decoded ([FormatException]) all count as "nothing saved".
  Future<Map<String, Object?>?> _readPayload() async {
    try {
      return (await saveStore.read(appContext))?.payload;
    } on SaveValidationException {
      return null;
    } on FormatException {
      return null;
    }
  }

  /// Loads any previously-saved toggles onto [sound]/[reducedMotion] (and
  /// [boardLayout], when given). A no-op if nothing was saved yet, or if the
  /// saved envelope fails validation (corrupt/foreign save). A save without
  /// a `board_layout` key (written before the setting existed) leaves
  /// [boardLayout] at [LudoBoardLayout.cornerPods].
  Future<void> load(
    LudoSoundSettings sound,
    ReducedMotionSetting reducedMotion, {
    LudoBoardLayoutSetting? boardLayout,
  }) async {
    final payload = await _readPayload();
    if (payload == null) return;
    final soundEnabled = payload['sound_enabled'];
    final musicEnabled = payload['music_enabled'];
    final vibrationEnabled = payload['vibration_enabled'];
    final reducedMotionEnabled = payload['reduced_motion_enabled'];
    if (soundEnabled is bool) sound.soundEnabled = soundEnabled;
    if (musicEnabled is bool) sound.musicEnabled = musicEnabled;
    if (vibrationEnabled is bool) sound.vibrationEnabled = vibrationEnabled;
    if (reducedMotionEnabled is bool) {
      reducedMotion.value = reducedMotionEnabled;
    }
    if (boardLayout != null) {
      boardLayout.value = _layoutFrom(payload['board_layout']);
    }
  }

  /// Loads only the saved board layout onto [boardLayout], leaving every
  /// other persisted toggle alone.
  Future<void> loadBoardLayout(LudoBoardLayoutSetting boardLayout) async {
    final payload = await _readPayload();
    if (payload == null) return;
    boardLayout.value = _layoutFrom(payload['board_layout']);
  }

  static LudoBoardLayout _layoutFrom(Object? raw) =>
      LudoBoardLayout.fromName(raw is String ? raw : null);

  /// Persists [sound]/[reducedMotion]'s current values, plus [boardLayout]'s
  /// when given. Without [boardLayout] any previously saved `board_layout`
  /// is carried over unchanged rather than dropped.
  Future<void> save(
    LudoSoundSettings sound,
    ReducedMotionSetting reducedMotion, {
    LudoBoardLayoutSetting? boardLayout,
    DateTime Function() now = DateTime.now,
  }) async {
    final String? layoutName;
    if (boardLayout != null) {
      layoutName = boardLayout.value.name;
    } else {
      final carried = (await _readPayload())?['board_layout'];
      layoutName = carried is String ? carried : null;
    }
    final envelope = SaveEnvelope.create(
      context: appContext,
      schemaVersion: ludoSettingsSchemaVersion,
      savedAt: now(),
      payload: {
        'sound_enabled': sound.soundEnabled,
        'music_enabled': sound.musicEnabled,
        'vibration_enabled': sound.vibrationEnabled,
        'reduced_motion_enabled': reducedMotion.value,
        'board_layout': ?layoutName,
      },
    );
    await saveStore.write(appContext, envelope);
  }

  /// Persists only [boardLayout], merging into whatever else is already
  /// saved (used by callers, like the pause dialog, that don't own the
  /// sound/reduced-motion instances the full [save] needs).
  Future<void> saveBoardLayout(
    LudoBoardLayoutSetting boardLayout, {
    DateTime Function() now = DateTime.now,
  }) async {
    final payload = <String, Object?>{...?await _readPayload()};
    payload['board_layout'] = boardLayout.value.name;
    final envelope = SaveEnvelope.create(
      context: appContext,
      schemaVersion: ludoSettingsSchemaVersion,
      savedAt: now(),
      payload: payload,
    );
    await saveStore.write(appContext, envelope);
  }
}
