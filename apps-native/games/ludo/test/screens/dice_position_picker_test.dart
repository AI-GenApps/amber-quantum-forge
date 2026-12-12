/// Both "Dice position" pickers (Settings and the pause dialog) switch the
/// shared setting and persist it; a fresh app starts on Centre.
library;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/app.dart';
import 'package:ludo/src/screens/pause_quit_dialog.dart';
import 'package:ludo/src/screens/settings_screen.dart';
import 'package:ludo/src/state/ludo_dice_position_setting.dart';
import 'package:ludo/src/state/ludo_profile_settings.dart';
import 'package:ludo/src/state/ludo_settings_scope.dart';
import 'package:ludo/src/state/ludo_settings_store.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:platform_core/platform_core.dart';

LudoSettingsStore _store() => LudoSettingsStore(
  saveStore: MemorySaveStore(),
  appContext: runtimeAppContext(identity: ludoSettingsIdentity),
);

Future<Object?> _saved(LudoSettingsStore store) async =>
    (await store.saveStore.read(store.appContext))?.payload['dice_position'];

void main() {
  testWidgets('the app hands out a Centre setting by default', (tester) async {
    await tester.pumpWidget(
      LudoApp(
        profileSettings: LudoProfileSettings(),
        profileStore: LudoProfileStore(
          saveStore: MemorySaveStore(),
          appContext: runtimeAppContext(
            identity: appIdentityFor('ludo', subtitle: 'test'),
          ),
        ),
      ),
    );
    final scope = LudoSettingsScope.read(
      tester.element(find.byType(Navigator)),
    )!;
    expect(scope.dicePosition!.value, LudoDicePosition.centre);
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
  });

  testWidgets('Settings switches the position and persists it', (tester) async {
    final setting = LudoDicePositionSetting();
    final store = _store();
    final sink = MemoryTelemetrySink();
    await tester.pumpWidget(
      MaterialApp(
        home: SettingsScreen(
          soundSettings: LudoSoundSettings(),
          reducedMotion: ReducedMotionSetting(),
          store: store,
          telemetry: LudoTelemetry(sink: sink),
          dicePosition: setting,
        ),
      ),
    );
    for (final position in [
      LudoDicePosition.byPlayer,
      LudoDicePosition.centre,
    ]) {
      final option = find.byKey(Key('dice-position-option-${position.name}'));
      await tester.ensureVisible(option);
      await tester.pumpAndSettle();
      await tester.tap(option);
      await tester.pumpAndSettle();
      expect(setting.value, position);
      expect(await _saved(store), position.name);
    }
  });

  testWidgets('the pause dialog switches the position and persists it', (
    tester,
  ) async {
    final setting = LudoDicePositionSetting();
    final store = _store();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: PauseQuitDialog(
            soundSettings: LudoSoundSettings(),
            settingsStore: store,
            telemetry: LudoTelemetry(sink: MemoryTelemetrySink()),
            dicePosition: setting,
            onQuit: () {},
          ),
        ),
      ),
    );
    for (final position in [
      LudoDicePosition.byPlayer,
      LudoDicePosition.centre,
    ]) {
      final chip = find.byKey(Key('dice-position-compact-${position.name}'));
      await tester.ensureVisible(chip);
      await tester.pumpAndSettle();
      expect(tester.getSize(chip).height, greaterThanOrEqualTo(48));
      await tester.tap(chip);
      await tester.pumpAndSettle();
      expect(setting.value, position);
      expect(await _saved(store), position.name);
    }
  });
}
