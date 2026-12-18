import 'dart:async' show unawaited;

import 'package:flutter/material.dart';

import 'src/app.dart';
import 'src/audio/ludo_audio_bootstrap.dart';
import 'src/net/ludo_ads.dart' show prepareLudoAdsConsent;
import 'src/net/ludo_deep_link_bootstrap.dart' show wireLudoDeepLinks;
import 'src/net/ludo_firebase_gateway.dart' show ensureLudoFirebaseInitialized;
import 'src/state/ludo_board_layout_setting.dart';
import 'src/state/ludo_dice_position_setting.dart';
import 'src/state/ludo_settings_store.dart';
import 'src/state/ludo_sound_settings.dart';
import 'src/state/reduced_motion_setting.dart';
import 'src/telemetry/ludo_analytics_runtime.dart' show LudoAnalyticsRuntime;
import 'src/telemetry/ludo_crash_reporter.dart'
    show LudoCrashReporting, createLudoCrashReporter;

Future<void> main() async {
  // Guarded, optional bootstrap: nothing here depends on Firebase or any
  // network/config service. The app must boot straight to local/offline
  // modes even when no Firebase config (e.g. google-services.json) is
  // present.
  WidgetsFlutterBinding.ensureInitialized();
  // Task 27: install the global error handlers first so framework and
  // platform errors during startup are not lost. They forward to a
  // `NullCrashReporter` until Firebase initializes (below), and a failing
  // reporter never breaks error handling.
  LudoCrashReporting.instance.install();
  // Task 30: every `LudoTelemetry()` built from here on forwards to the
  // analytics hub. The hub drops events until `start` (below) picks the real
  // implementation, and keeps them for it if Firebase finishes first.
  LudoAnalyticsRuntime.instance.installTelemetrySink();
  // Fire-and-forget: `ensureLudoFirebaseInitialized` never throws (it
  // swallows and reports `false` for a missing/invalid Firebase config),
  // and nothing in `runApp` below waits on it — every local mode (Computer,
  // Pass N Play) works whether this resolves `true` or `false`. Only the
  // guest/Google online auth flow (`LudoAuthController`, task 24) and the
  // still-disabled Online/Play-with-Friends lobby tiles (task 08, enabled
  // in task 26) depend on its result, and both re-check availability
  // lazily rather than blocking startup on it.
  unawaited(_initFirebaseAndCrashReporting());
  // Same "fire-and-forget, never gates startup" contract (task 26x): a
  // routed room-invite code only ever reaches `HomeLobbyScreen` once it is
  // mounted and online is available (see `ludo_deep_link_router.dart`),
  // never blocking the local/offline modes this app boots straight to.
  unawaited(wireLudoDeepLinks());
  // Task 26h: refresh Google UMP consent info in the background (no form is
  // shown here; the consent form appears just before the first rewarded ad
  // request). Same "never throws, never gates startup" contract: with ads
  // unconfigured or on an unsupported platform this is a no-op.
  unawaited(prepareLudoAdsConsent());
  // Load the persisted settings (board layout, dice position,
  // sound/music/vibration and reduced motion) before the first frame so a returning player never sees
  // a flash of the defaults, and so every later Settings save starts from
  // the stored values rather than overwriting them. Never throws and never
  // blocks startup on failure: a missing/corrupt save leaves the defaults.
  final boardLayout = LudoBoardLayoutSetting();
  final dicePosition = LudoDicePositionSetting();
  final soundSettings = LudoSoundSettings();
  final reducedMotion = ReducedMotionSetting();
  LudoSettingsStore? settingsStore;
  try {
    settingsStore = await LudoSettingsStore.production();
    await settingsStore.load(
      soundSettings,
      reducedMotion,
      boardLayout: boardLayout,
      dicePosition: dicePosition,
    );
  } on Object {
    // Keep the defaults; persistence stays best-effort.
  }
  // Sound, music and haptics: never blocks the first frame.
  unawaited(startLudoAudio(soundSettings));
  runApp(
    LudoApp(
      boardLayout: boardLayout,
      dicePosition: dicePosition,
      soundSettings: soundSettings,
      reducedMotion: reducedMotion,
      settingsStore: settingsStore,
    ),
  );
}

/// Initializes Firebase, then (only if that succeeded) swaps the real
/// Crashlytics reporter into the already-installed crash handlers, and starts
/// analytics. Never throws: with no Firebase config the `NullCrashReporter`
/// stays active and analytics is a no-op.
Future<void> _initFirebaseAndCrashReporting() async {
  final available = await ensureLudoFirebaseInitialized();
  LudoCrashReporting.instance.activate(
    createLudoCrashReporter(firebaseAvailable: available),
  );
  // Task 30: analytics, install attribution and (when configured) Meta, all
  // behind the UMP consent gate. Never throws; nothing waits on it.
  unawaited(LudoAnalyticsRuntime.instance.start(firebaseAvailable: available));
}
