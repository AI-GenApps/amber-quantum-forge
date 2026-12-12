import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_dice_position_setting.dart';
import 'package:ludo/src/state/ludo_settings_store.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:platform_core/platform_core.dart';

LudoSettingsStore _store() => LudoSettingsStore(
  saveStore: MemorySaveStore(),
  appContext: runtimeAppContext(identity: ludoSettingsIdentity),
);

Future<LudoDicePosition> _reload(LudoSettingsStore store) async {
  final setting = LudoDicePositionSetting(position: LudoDicePosition.byPlayer);
  await store.load(
    LudoSoundSettings(),
    ReducedMotionSetting(),
    dicePosition: setting,
  );
  return setting.value;
}

void main() {
  test('the default is Centre, also for unknown values', () {
    expect(LudoDicePositionSetting().value, LudoDicePosition.centre);
    expect(LudoDicePosition.fromName(null), LudoDicePosition.centre);
    expect(LudoDicePosition.fromName('sideways'), LudoDicePosition.centre);
    expect(LudoDicePosition.fromName('byPlayer'), LudoDicePosition.byPlayer);
  });

  test('a save without dice_position loads as Centre', () async {
    final store = _store();
    await store.save(LudoSoundSettings(), ReducedMotionSetting());
    expect(await _reload(store), LudoDicePosition.centre);
  });

  test('By player round-trips and survives a save that omits it', () async {
    final store = _store();
    final sound = LudoSoundSettings();
    final motion = ReducedMotionSetting();
    await store.save(
      sound,
      motion,
      dicePosition: LudoDicePositionSetting(
        position: LudoDicePosition.byPlayer,
      ),
    );
    expect(await _reload(store), LudoDicePosition.byPlayer);

    await store.save(sound, motion, boardLayout: LudoBoardLayoutSetting());
    expect(await _reload(store), LudoDicePosition.byPlayer);
  });

  test('saveDicePosition and saveBoardLayout keep each other', () async {
    final store = _store();
    await store.saveBoardLayout(
      LudoBoardLayoutSetting(layout: LudoBoardLayout.orbitArena),
    );
    await store.saveDicePosition(
      LudoDicePositionSetting(position: LudoDicePosition.byPlayer),
    );
    final layout = LudoBoardLayoutSetting();
    await store.loadBoardLayout(layout);
    expect(layout.value, LudoBoardLayout.orbitArena);
    expect(await _reload(store), LudoDicePosition.byPlayer);
  });
}
