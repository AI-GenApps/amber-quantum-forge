import 'package:flutter/material.dart';
import 'package:platform_core/platform_core.dart';

import 'screens/home_lobby_screen.dart' show ludoRouteObserver;
import 'screens/splash_screen.dart';
import 'state/ludo_settings_scope.dart';
import 'state/ludo_board_layout_setting.dart';
import 'state/ludo_dice_position_setting.dart';
import 'state/ludo_profile_settings.dart';
import 'state/ludo_settings_store.dart';
import 'state/ludo_sound_settings.dart';
import 'state/reduced_motion_setting.dart';
import 'telemetry/ludo_telemetry.dart';
import 'theme/ludo_theme.dart';

export 'screens/home_lobby_screen.dart' show HomeLobbyScreen;

/// The generated identity for this app (public title, save/telemetry
/// namespaces, environment). Backed by the `games:codegen`-generated Dart
/// registry, never hardcoded.
final ludoIdentity = appIdentityFor(
  'ludo',
  subtitle: 'Roll, race, and capture',
);

/// Root widget for the Ludo client.
///
/// Boots straight to [SplashScreen] (no Firebase or network dependency
/// anywhere in this app), which then routes to onboarding (task 07) on
/// first run, or past it once `onboardingComplete` is persisted, and from
/// there to [HomeLobbyScreen] (task 08). Real board rendering and game
/// state arrive in later Ludo tasks.
final class LudoApp extends StatefulWidget {
  const LudoApp({
    super.key,
    this.profileSettings,
    this.profileStore,
    this.reducedMotion,
    this.soundSettings,
    this.telemetry,
    this.diceSeed,
    this.boardLayout,
    this.dicePosition,
    this.settingsStore,
  });

  /// Test seam: the profile settings [SplashScreen] loads onto. Defaults to
  /// a fresh [LudoProfileSettings] in production.
  final LudoProfileSettings? profileSettings;

  /// Test seam: the store [SplashScreen] loads/saves through. Defaults to
  /// the production file-backed store in production (never touched by
  /// widget tests, which always pass one explicitly).
  final LudoProfileStore? profileStore;

  /// The one shared reduced-motion flag, already loaded from
  /// [settingsStore] by `main`. Threaded to the onboarding screens and, via
  /// [LudoSettingsScope], to every match and the Settings screen. Defaults
  /// to a fresh (motion-enabled) setting.
  final ReducedMotionSetting? reducedMotion;

  /// The one shared sound/music/vibration toggles, already loaded from
  /// [settingsStore] by `main`. Defaults to a fresh all-enabled instance.
  final LudoSoundSettings? soundSettings;

  /// Test seam: forwarded to [SplashScreen] and every screen beyond it.
  /// `null` (the default) resolves a fresh production [LudoTelemetry] at
  /// each screen that needs one.
  final LudoTelemetry? telemetry;

  /// Test seam: forwarded all the way to `HomeLobbyScreen`'s Computer/Pass
  /// N Play tiles, seeding the dice source of the match they start. `null`
  /// (the default) in production, where the dice source seeds itself from
  /// the current time.
  final int? diceSeed;

  /// The shared board-layout setting every match screen and the pause
  /// dialog edit, already loaded from [settingsStore] by `main`. Defaults
  /// to a fresh Corner Pods setting (tests).
  final LudoBoardLayoutSetting? boardLayout;

  /// The shared dice-position setting, loaded like [boardLayout]. Defaults
  /// to a fresh Centre setting (tests).
  final LudoDicePositionSetting? dicePosition;

  /// The store [boardLayout] persists through. `null` (the default, and
  /// always in widget tests) disables persistence.
  final LudoSettingsStore? settingsStore;

  @override
  State<LudoApp> createState() => _LudoAppState();
}

class _LudoAppState extends State<LudoApp> {
  late final LudoBoardLayoutSetting _boardLayout =
      widget.boardLayout ?? LudoBoardLayoutSetting();
  late final LudoDicePositionSetting _dicePosition =
      widget.dicePosition ?? LudoDicePositionSetting();
  late final LudoSoundSettings _soundSettings =
      widget.soundSettings ?? LudoSoundSettings();
  late final ReducedMotionSetting _reducedMotion =
      widget.reducedMotion ?? ReducedMotionSetting();

  @override
  Widget build(BuildContext context) {
    final profileSettings = widget.profileSettings;
    final profileStore = widget.profileStore;
    final telemetry = widget.telemetry;
    final diceSeed = widget.diceSeed;
    return MaterialApp(
      builder: (context, child) => LudoSettingsScope(
        boardLayout: _boardLayout,
        dicePosition: _dicePosition,
        soundSettings: _soundSettings,
        reducedMotion: _reducedMotion,
        store: widget.settingsStore,
        child: child ?? const SizedBox.shrink(),
      ),
      title: ludoIdentity.publicTitle,
      debugShowCheckedModeBanner: false,
      navigatorObservers: [ludoRouteObserver],
      theme: buildLudoTheme(),
      home: SplashScreen(
        settings: profileSettings ?? LudoProfileSettings(),
        profileStore: profileStore,
        reducedMotion: _reducedMotion,
        telemetry: telemetry,
        diceSeed: diceSeed,
      ),
    );
  }
}
