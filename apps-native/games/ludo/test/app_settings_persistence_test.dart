/// Regression: opening Settings mid-match (or from the lobby gear) used to
/// save fresh defaults over the stored music/sound/vibration/reduced-motion
/// toggles, because each match/Settings route built its own default
/// instances. `LudoApp` now holds ONE loaded set of settings in
/// `LudoSettingsScope`; these tests drive the real app and read the store
/// back.
library;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/app.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/screens/settings_screen.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_local_save.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:ludo_rules/ludo_rules.dart';
import 'package:ludo/src/state/ludo_profile_settings.dart';
import 'package:ludo/src/state/ludo_settings_scope.dart';
import 'package:ludo/src/widgets/ludo_board_layout_picker.dart';
import 'package:ludo/src/state/ludo_settings_store.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:platform_core/platform_core.dart';

/// Same reason as `app_flow_test.dart`: the lobby's real match start resolves
/// `LudoLocalSave.production()`, whose `path_provider` call hangs under
/// `flutter test` unless it is made to fail fast.
void _mockMissingPathProvider() {
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMethodCallHandler(
        const MethodChannel('plugins.flutter.io/path_provider'),
        (call) async => throw MissingPluginException(),
      );
}

LudoProfileStore _profileStore() => LudoProfileStore(
  saveStore: MemorySaveStore(),
  appContext: AppContext(
    identity: ludoIdentity,
    environment: AppEnvironment.debug,
    appVersion: '0.1.0',
    sessionId: 'test-session',
  ),
);

Future<void> _pumpFor(WidgetTester tester, Duration total) async {
  const step = Duration(milliseconds: 100);
  var elapsed = Duration.zero;
  while (elapsed < total) {
    await tester.pump(step);
    elapsed += step;
  }
}

/// A store holding music off, vibration off, reduced motion on and the Orbit
/// Arena layout, loaded onto shared instances exactly as `main()` does.
Future<
  ({
    LudoSettingsStore store,
    LudoSoundSettings sound,
    ReducedMotionSetting motion,
    LudoBoardLayoutSetting layout,
  })
>
_loadedSettings() async {
  final store = LudoSettingsStore(
    saveStore: MemorySaveStore(),
    appContext: runtimeAppContext(identity: ludoSettingsIdentity),
  );
  await store.save(
    LudoSoundSettings(musicEnabled: false, vibrationEnabled: false),
    ReducedMotionSetting(enabled: true),
    boardLayout: LudoBoardLayoutSetting(layout: LudoBoardLayout.orbitArena),
  );
  final sound = LudoSoundSettings();
  final motion = ReducedMotionSetting();
  final layout = LudoBoardLayoutSetting();
  await store.load(sound, motion, boardLayout: layout);
  return (store: store, sound: sound, motion: motion, layout: layout);
}

Future<void> _expectStoreKept(
  LudoSettingsStore store, {
  required String layout,
}) async {
  final payload = (await store.saveStore.read(store.appContext))!.payload;
  expect(payload['music_enabled'], isFalse, reason: 'music clobbered');
  expect(payload['vibration_enabled'], isFalse, reason: 'vibration clobbered');
  expect(payload['sound_enabled'], isTrue);
  expect(payload['reduced_motion_enabled'], isTrue, reason: 'motion clobbered');
  expect(payload['board_layout'], layout);
}

void main() {
  setUp(_mockMissingPathProvider);

  testWidgets('a match started from the lobby shares the loaded settings, so '
      'Pause -> Settings -> change layout keeps the stored toggles', (
    tester,
  ) async {
    final loaded = await _loadedSettings();
    await tester.pumpWidget(
      LudoApp(
        profileSettings: LudoProfileSettings(),
        profileStore: _profileStore(),
        diceSeed: 1,
        boardLayout: loaded.layout,
        soundSettings: loaded.sound,
        reducedMotion: loaded.motion,
        settingsStore: loaded.store,
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Skip'));
    await tester.pumpAndSettle();
    expect(find.byType(HomeLobbyScreen), findsOneWidget);

    await tester.tap(find.text('Computer'));
    await tester.pumpAndSettle();
    expect(find.byType(ModeSetupSheet), findsOneWidget);
    await tester.tap(find.text('Quick'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('2'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('mode-setup-start-button')));
    await _pumpFor(tester, const Duration(milliseconds: 500));
    expect(find.byType(GameBoardScreen), findsOneWidget);

    final board = tester.widget<GameBoardScreen>(find.byType(GameBoardScreen));
    expect(board.soundSettings, same(loaded.sound));
    expect(board.reducedMotion, same(loaded.motion));
    expect(board.soundSettings.musicEnabled, isFalse);

    await tester.tap(find.byKey(const Key('game-board-menu-button')));
    await _pumpFor(tester, const Duration(milliseconds: 500));
    await tester.tap(find.byKey(const Key('pause-dialog-settings-button')));
    await _pumpFor(tester, const Duration(milliseconds: 500));
    expect(find.byType(SettingsScreen), findsOneWidget);

    final option = find.byKey(
      Key('board-layout-option-${LudoBoardLayout.astralDiamond.name}'),
    );
    await tester.ensureVisible(option);
    await tester.tap(option);
    await _pumpFor(tester, const Duration(milliseconds: 300));

    expect(loaded.layout.value, LudoBoardLayout.astralDiamond);
    await _expectStoreKept(loaded.store, layout: 'astralDiamond');
    expect(loaded.sound.musicEnabled, isFalse);
  });

  testWidgets('the lobby settings gear edits the same loaded settings', (
    tester,
  ) async {
    final loaded = await _loadedSettings();
    await tester.pumpWidget(
      LudoApp(
        profileSettings: LudoProfileSettings(),
        profileStore: _profileStore(),
        diceSeed: 1,
        boardLayout: loaded.layout,
        soundSettings: loaded.sound,
        reducedMotion: loaded.motion,
        settingsStore: loaded.store,
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Skip'));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('lobby-settings-button')));
    await tester.pumpAndSettle();
    final screen = tester.widget<SettingsScreen>(find.byType(SettingsScreen));
    expect(screen.soundSettings, same(loaded.sound));
    expect(screen.reducedMotion, same(loaded.motion));

    final option = find.byKey(
      Key('board-layout-option-${LudoBoardLayout.vortexTabletop.name}'),
    );
    await tester.ensureVisible(option);
    await tester.tap(option);
    await tester.pumpAndSettle();

    await _expectStoreKept(loaded.store, layout: 'vortexTabletop');
  });

  testWidgets('a board without its own layout setting offers the scope\'s '
      'setting in the pause dialog', (tester) async {
    final loaded = await _loadedSettings();
    await tester.pumpWidget(
      MaterialApp(
        builder: (context, child) => LudoSettingsScope(
          boardLayout: loaded.layout,
          soundSettings: loaded.sound,
          reducedMotion: loaded.motion,
          store: loaded.store,
          child: child!,
        ),
        home: GameBoardScreen(
          config: const LudoLocalMatchConfig(
            ruleset: LudoRuleset.quick,
            isComputerMatch: true,
            seats: [
              LudoSeatConfig(color: LudoColor.red, isBot: false),
              LudoSeatConfig(
                color: LudoColor.yellow,
                isBot: true,
                botDifficulty: 'easy',
              ),
            ],
          ),
          seatIdentities: const [
            LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
            LudoSeatIdentity(name: 'Bot', avatarId: 'yellow-face'),
          ],
          soundSettings: loaded.sound,
          localSave: LudoLocalSave(
            saveStore: MemorySaveStore(),
            appContext: runtimeAppContext(identity: ludoLocalMatchIdentity),
          ),
          telemetry: LudoTelemetry(sink: MemoryTelemetrySink()),
        ),
      ),
    );
    await tester.pump();
    await tester.tap(find.byKey(const Key('game-board-menu-button')));
    await tester.pump(const Duration(milliseconds: 500));

    final picker = tester.widget<LudoBoardLayoutCompactPicker>(
      find.byType(LudoBoardLayoutCompactPicker),
    );
    expect(picker.setting, same(loaded.layout));
    // The board also picked up the scope's loaded reduced-motion flag.
    expect(loaded.motion.value, isTrue);
  });
}
