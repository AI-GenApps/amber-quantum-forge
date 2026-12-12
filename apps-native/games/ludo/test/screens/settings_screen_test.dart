import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:platform_core/platform_core.dart';

import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_firebase_gateway.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/screens/how_to_play_screen.dart';
import 'package:ludo/src/screens/pause_quit_dialog.dart';
import 'package:ludo/src/screens/settings_screen.dart';
import 'package:ludo/src/state/ludo_settings_store.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/widgets/ludo_wallet_hud.dart';

final class _UnavailableFirebaseAuth implements LudoFirebaseAuthGateway {
  const _UnavailableFirebaseAuth();

  @override
  LudoFirebaseUser? get currentUser => null;

  @override
  Future<LudoFirebaseUser> signInAnonymously() async {
    throw const LudoFirebaseUnavailableException();
  }

  @override
  Future<LudoFirebaseUser> signInWithCredential(
    LudoAuthCredential credential,
  ) => signInAnonymously();

  @override
  Future<void> signOut() async {}
}

final class _NoOpGoogleSignIn implements LudoGoogleSignInGateway {
  const _NoOpGoogleSignIn();

  @override
  Future<LudoGoogleSignInResult?> signIn() async => null;

  @override
  Future<void> signOut() async {}
}

Widget _wrap(Widget child) =>
    MaterialApp(theme: ThemeData(useMaterial3: true), home: child);

void main() {
  testWidgets('toggles mutate the shared LudoSoundSettings/ReducedMotion', (
    tester,
  ) async {
    final sound = LudoSoundSettings();
    final reducedMotion = ReducedMotionSetting();
    await tester.pumpWidget(
      _wrap(SettingsScreen(soundSettings: sound, reducedMotion: reducedMotion)),
    );

    await tester.tap(find.byKey(const Key('settings-sound-switch')));
    await tester.pump();
    expect(sound.soundEnabled, isFalse);

    await tester.tap(find.byKey(const Key('settings-music-switch')));
    await tester.pump();
    expect(sound.musicEnabled, isFalse);

    await tester.tap(find.byKey(const Key('settings-vibration-switch')));
    await tester.pump();
    expect(sound.vibrationEnabled, isFalse);

    expect(reducedMotion.value, isFalse);
    await tester.tap(find.byKey(const Key('settings-reduced-motion-switch')));
    await tester.pump();
    expect(reducedMotion.value, isTrue);
  });

  testWidgets(
    'pause dialog and settings screen bound to the same LudoSoundSettings '
    'stay consistent within one session',
    (tester) async {
      final sound = LudoSoundSettings();
      final reducedMotion = ReducedMotionSetting();
      await tester.pumpWidget(
        _wrap(
          Builder(
            builder: (context) => Column(
              children: [
                ElevatedButton(
                  onPressed: () => showPauseQuitDialog(
                    context,
                    soundSettings: sound,
                    reducedMotion: reducedMotion,
                    onQuit: () {},
                  ),
                  child: const Text('open pause'),
                ),
                Expanded(
                  child: SettingsScreen(
                    soundSettings: sound,
                    reducedMotion: reducedMotion,
                  ),
                ),
              ],
            ),
          ),
        ),
      );

      // Change from the settings screen; the pause dialog (constructed
      // fresh on open, bound to the very same `sound` instance) must
      // reflect it immediately.
      await tester.tap(find.byKey(const Key('settings-music-switch')));
      await tester.pump();
      expect(sound.musicEnabled, isFalse);

      await tester.tap(find.text('open pause'));
      await tester.pumpAndSettle();
      final dialogFinder = find.byType(PauseQuitDialog);
      final musicTile = tester.widget<SwitchListTile>(
        find.descendant(
          of: dialogFinder,
          matching: find.widgetWithText(SwitchListTile, 'Music'),
        ),
      );
      expect(musicTile.value, isFalse);

      // Change from the pause dialog; the settings screen underneath (the
      // same `sound` instance) must reflect it once the dialog closes.
      await tester.tap(
        find.descendant(
          of: dialogFinder,
          matching: find.widgetWithText(SwitchListTile, 'Sound'),
        ),
      );
      await tester.pump();
      expect(sound.soundEnabled, isFalse);
      await tester.tap(find.text('Resume'));
      await tester.pumpAndSettle();

      final soundSwitch = tester.widget<SwitchListTile>(
        find.byKey(const Key('settings-sound-switch')),
      );
      expect(soundSwitch.value, isFalse);
    },
  );

  testWidgets('persists every toggle change through the supplied store', (
    tester,
  ) async {
    final sound = LudoSoundSettings();
    final reducedMotion = ReducedMotionSetting();
    final store = LudoSettingsStore(
      saveStore: MemorySaveStore(),
      appContext: runtimeAppContext(identity: ludoSettingsIdentity),
    );

    await tester.pumpWidget(
      _wrap(
        SettingsScreen(
          soundSettings: sound,
          reducedMotion: reducedMotion,
          store: store,
        ),
      ),
    );

    await tester.tap(find.byKey(const Key('settings-sound-switch')));
    await tester.pump();
    await tester.pumpAndSettle();

    final reloadedSound = LudoSoundSettings();
    final reloadedReducedMotion = ReducedMotionSetting();
    await store.load(reloadedSound, reloadedReducedMotion);
    expect(reloadedSound.soundEnabled, isFalse);
  });

  testWidgets('how-to-play link opens HowToPlayScreen', (tester) async {
    await tester.pumpWidget(
      _wrap(
        SettingsScreen(
          soundSettings: LudoSoundSettings(),
          reducedMotion: ReducedMotionSetting(),
        ),
      ),
    );

    expect(find.byType(HowToPlayScreen), findsNothing);
    await tester.tap(find.byKey(const Key('settings-how-to-play-link')));
    await tester.pumpAndSettle();
    expect(find.byType(HowToPlayScreen), findsOneWidget);
  });

  testWidgets(
    'every interactive control has a Semantics label and 48dp+ tap target',
    (tester) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _wrap(
          SettingsScreen(
            soundSettings: LudoSoundSettings(),
            reducedMotion: ReducedMotionSetting(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      for (final label in [
        'Sound',
        'Music',
        'Vibration',
        'Reduce motion: Skip token/dice/particle animations',
        'How to play',
      ]) {
        final finder = find.bySemanticsLabel(label);
        expect(finder, findsOneWidget, reason: label);
        final size = tester.getSize(finder);
        expect(size.width, greaterThanOrEqualTo(48.0), reason: label);
        expect(size.height, greaterThanOrEqualTo(48.0), reason: label);
      }

      handle.dispose();
    },
  );

  testWidgets('hides the Account section when no authController is supplied', (
    tester,
  ) async {
    await tester.pumpWidget(
      _wrap(
        SettingsScreen(
          soundSettings: LudoSoundSettings(),
          reducedMotion: ReducedMotionSetting(),
        ),
      ),
    );

    expect(find.byKey(const Key('settings-account-status')), findsNothing);
  });

  testWidgets(
    'signing in shows the unavailable error when Firebase has no config',
    (tester) async {
      final controller = LudoAuthController(
        gateway: LudoGateway(
          config: LudoNetworkConfig(
            apiBaseUri: Uri.parse('https://api.example.test/'),
            environment: 'debug',
          ),
          transport: _UnreachableTransport(),
        ),
        firebaseAuth: const _UnavailableFirebaseAuth(),
        googleSignIn: const _NoOpGoogleSignIn(),
      );
      await tester.pumpWidget(
        _wrap(
          SettingsScreen(
            soundSettings: LudoSoundSettings(),
            reducedMotion: ReducedMotionSetting(),
            authController: controller,
          ),
        ),
      );

      await tester.ensureVisible(find.byKey(const Key('ludo-sign-in-google')));
      await tester.tap(find.byKey(const Key('ludo-sign-in-google')));
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('settings-account-error')), findsOneWidget);
      expect(
        find.text('Online is not available on this build.'),
        findsOneWidget,
      );
    },
  );
  testWidgets('hides the wallet/level panel when no wallet state is supplied', (
    tester,
  ) async {
    await tester.pumpWidget(
      _wrap(
        SettingsScreen(
          soundSettings: LudoSoundSettings(),
          reducedMotion: ReducedMotionSetting(),
        ),
      ),
    );

    expect(find.text('Wallet & Level'), findsNothing);
    expect(find.byType(LudoWalletHud), findsNothing);
  });

  testWidgets('shows the wallet/level panel when a wallet state is supplied', (
    tester,
  ) async {
    final wallet = _testWallet();
    await tester.pumpWidget(
      _wrap(
        SettingsScreen(
          soundSettings: LudoSoundSettings(),
          reducedMotion: ReducedMotionSetting(),
          wallet: wallet,
        ),
      ),
    );

    expect(find.text('Wallet & Level'), findsOneWidget);
    expect(find.byType(LudoWalletHud), findsOneWidget);
  });

  testWidgets('the wallet/level panel is reachable from the real pause-dialog '
      '-> Settings navigation, not just a direct SettingsScreen construction', (
    tester,
  ) async {
    final wallet = _testWallet();
    await tester.pumpWidget(
      _wrap(
        Builder(
          builder: (context) => ElevatedButton(
            onPressed: () => showPauseQuitDialog(
              context,
              soundSettings: LudoSoundSettings(),
              reducedMotion: ReducedMotionSetting(),
              wallet: wallet,
              onQuit: () {},
            ),
            child: const Text('open pause'),
          ),
        ),
      ),
    );

    await tester.tap(find.text('open pause'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('pause-dialog-settings-button')));
    await tester.pumpAndSettle();

    expect(find.byType(SettingsScreen), findsOneWidget);
    expect(find.text('Wallet & Level'), findsOneWidget);
    expect(find.byType(LudoWalletHud), findsOneWidget);
  });
}

/// A [LudoWalletState] with a never-resolving gateway call underneath —
/// sufficient for asserting the panel/HUD is present, since these tests
/// never await a [LudoWalletState.refresh].
LudoWalletState _testWallet() => LudoWalletState(
  gateway: LudoGateway(
    config: LudoNetworkConfig(
      apiBaseUri: Uri.parse('https://api.example.test/'),
      environment: 'debug',
    ),
    transport: _UnreachableTransport(),
  ),
  authController: LudoAuthController(
    gateway: LudoGateway(
      config: LudoNetworkConfig(
        apiBaseUri: Uri.parse('https://api.example.test/'),
        environment: 'debug',
      ),
      transport: _UnreachableTransport(),
    ),
    firebaseAuth: const _UnavailableFirebaseAuth(),
    googleSignIn: const _NoOpGoogleSignIn(),
  ),
);

final class _UnreachableTransport implements LudoHttpTransport {
  @override
  Future<LudoHttpResponse> send({
    required String method,
    required Uri uri,
    required Map<String, String> headers,
    required Object? body,
    required Duration timeout,
    required int maxRequestBytes,
    required int maxResponseBytes,
  }) {
    throw StateError(
      'Should never be called: Firebase is unavailable before any HTTP call',
    );
  }
}
