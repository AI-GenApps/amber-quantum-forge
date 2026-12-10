/// Shared helpers for the Patrol device tests in this directory.
///
/// Patrol tests run inside the real app process on a simulator or device, so
/// `main()` is not used: [launchLudo] reproduces the parts of `lib/main.dart`
/// that matter for online play (Firebase) and pumps `LudoApp` itself. It
/// deliberately skips what Patrol's docs say not to do inside a test:
/// `WidgetsFlutterBinding.ensureInitialized()`, `runApp()` and the crash
/// reporter's `FlutterError.onError` hook.
///
/// A Flame game is on screen for most of the app (tutorial, boards), so a
/// frame is always scheduled and `pumpAndSettle` never returns. The config
/// below therefore uses [SettlePolicy.noSettle] and tests pump explicitly.
library;

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/app.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart'
    show ensureLudoFirebaseInitialized;
import 'package:path_provider/path_provider.dart';
import 'package:patrol/patrol.dart';

/// Tester config shared by every Ludo Patrol test.
const ludoPatrolConfig = PatrolTesterConfig(
  settlePolicy: SettlePolicy.noSettle,
  existsTimeout: Duration(seconds: 20),
  visibleTimeout: Duration(seconds: 20),
  printLogs: true,
);

final Stopwatch _clock = Stopwatch()..start();

/// Prints a greppable timing line (`PATROL_STEP <ms> <label>`) that the
/// runner script collects from the patrol output.
void ludoStep(String label) {
  // ignore: avoid_print
  print('PATROL_STEP ${_clock.elapsedMilliseconds} $label');
}

/// Deletes the persisted profile so the next launch is a first run
/// (onboarding shown), whatever earlier runs left in the app container.
Future<void> resetLudoProfile() async {
  final supportDir = await getApplicationSupportDirectory();
  final save = Directory('${supportDir.path}/save');
  if (save.existsSync()) await save.delete(recursive: true);
}

/// Initializes Firebase (like `main()` does, so the online tiles can enable)
/// and pumps the real [LudoApp].
Future<void> launchLudo(PatrolIntegrationTester $) async {
  await ensureLudoFirebaseInitialized();
  await $.pumpWidget(const LudoApp());
  ludoStep('app pumped');
}

/// Pumps frames for [total] without ever calling `pumpAndSettle`.
Future<void> pumpFor(
  PatrolIntegrationTester $,
  Duration total, {
  Duration step = const Duration(milliseconds: 100),
}) async {
  var elapsed = Duration.zero;
  while (elapsed < total) {
    await $.pump(step);
    elapsed += step;
  }
}

/// Accepts a native permission dialog (for example notifications) if one is
/// showing. Cheap when nothing is showing: [timeout] bounds the native probe.
Future<bool> dismissNativePermissionDialog(
  PatrolIntegrationTester $, {
  Duration timeout = const Duration(seconds: 1),
}) async {
  final mobile = $.platform.mobile;
  if (!await mobile.isPermissionDialogVisible(timeout: timeout)) return false;
  await mobile.grantPermissionWhenInUse();
  ludoStep('native permission dialog granted');
  return true;
}
