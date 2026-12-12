// The Settings "Account" section and its dialogs, over the account fakes.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_online_client.dart';
import 'package:ludo/src/net/ludo_online_controller.dart';
import 'package:ludo/src/screens/home_lobby_screen.dart';
import 'package:ludo/src/screens/settings_screen.dart';
import 'package:ludo/src/state/ludo_profile_settings.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:ludo/src/widgets/ludo_account_actions.dart';

import '../net/ludo_account_fakes.dart';

const _apple = Key('ludo-sign-in-apple');
const _google = Key('ludo-sign-in-google');
const _existing = Key('settings-existing-profile');
const _signOut = Key('settings-sign-out');
const _delete = Key('settings-delete-account');
const _notice = Key('settings-account-notice');
const _error = Key('settings-account-error');

Future<void> _pumpSettings(WidgetTester tester, AccountHarness harness) async {
  tester.view.physicalSize = const Size(1200, 4200);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      theme: ThemeData(useMaterial3: true),
      home: SettingsScreen(
        soundSettings: LudoSoundSettings(),
        reducedMotion: ReducedMotionSetting(),
        authController: harness.controller,
      ),
    ),
  );
}

Future<void> _tap(WidgetTester tester, Key key) async {
  await tester.ensureVisible(find.byKey(key));
  await tester.tap(find.byKey(key));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('a guest is offered Apple, Google, sign in and deletion', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await _pumpSettings(tester, AccountHarness());

    expect(find.text('Save your progress'), findsOneWidget);
    for (final key in [_apple, _google, _existing, _delete]) {
      expect(find.byKey(key), findsOneWidget);
      expect(tester.getSize(find.byKey(key)).height, greaterThanOrEqualTo(48));
    }
    expect(
      tester.getSize(find.byKey(_apple)),
      tester.getSize(find.byKey(_google)),
    );
    expect(find.bySemanticsLabel('Sign in with Apple'), findsOneWidget);
    expect(find.byKey(_signOut), findsNothing);
    handle.dispose();
  });

  testWidgets('Apple is hidden where the device does not offer it', (
    tester,
  ) async {
    await _pumpSettings(tester, AccountHarness(appleAvailable: false));
    expect(find.byKey(_apple), findsNothing);
    expect(find.byKey(_google), findsOneWidget);
  });

  testWidgets('signing in with Apple shows the saved state', (tester) async {
    await _pumpSettings(tester, AccountHarness());

    await _tap(tester, _apple);

    expect(find.text('Saved with Apple'), findsOneWidget);
    expect(find.byKey(_apple), findsNothing);
    expect(find.byKey(_google), findsNothing);
    expect(find.byKey(_signOut), findsOneWidget);
    expect(find.byKey(_notice), findsOneWidget);
  });

  testWidgets('a taken account asks first; keeping the guest changes nothing', (
    tester,
  ) async {
    final harness = AccountHarness()
      ..auth.addProfile(LudoSignInProvider.google, 'saved-uid');
    await _pumpSettings(tester, harness);

    await _tap(tester, _google);
    expect(
      find.text('This Google account already has a saved profile.'),
      findsOneWidget,
    );
    expect(find.textContaining('left behind'), findsOneWidget);
    await _tap(tester, const Key('ludo-conflict-keep'));

    expect(find.text('Save your progress'), findsOneWidget);
    expect(harness.auth.signInCredentials, isEmpty);
  });

  testWidgets('switching from a taken Apple ID loads its profile', (
    tester,
  ) async {
    final harness = AccountHarness()
      ..auth.addProfile(LudoSignInProvider.apple, 'saved-uid');
    await _pumpSettings(tester, harness);

    await _tap(tester, _apple);
    expect(
      find.text('This Apple ID already has a saved profile.'),
      findsOneWidget,
    );
    await _tap(tester, const Key('ludo-conflict-switch'));

    expect(find.text('Saved with Apple'), findsOneWidget);
    expect(harness.controller.state?.uid, 'saved-uid');
  });

  testWidgets('"Already have a profile?" signs in through the sheet', (
    tester,
  ) async {
    final harness = AccountHarness()
      ..auth.addProfile(LudoSignInProvider.google, 'saved-uid');
    await _pumpSettings(tester, harness);

    await _tap(tester, _existing);
    expect(find.textContaining('not carried over'), findsOneWidget);
    // The sheet's button, over the one still on the screen behind it.
    await tester.tap(find.byKey(_google).last);
    await tester.pumpAndSettle();

    expect(find.text('Saved with Google'), findsOneWidget);
    expect(harness.controller.state?.uid, 'saved-uid');
  });

  testWidgets('sign out warns, then starts a fresh guest', (tester) async {
    final harness = AccountHarness();
    await _pumpSettings(tester, harness);
    await _tap(tester, _google);

    await _tap(tester, _signOut);
    expect(find.textContaining('starts over as a new guest'), findsOneWidget);
    await _tap(tester, const Key('ludo-sign-out-cancel'));
    expect(find.text('Saved with Google'), findsOneWidget);

    await _tap(tester, _signOut);
    await _tap(tester, const Key('ludo-sign-out-confirm'));

    expect(find.text('Save your progress'), findsOneWidget);
    expect(harness.auth.signOutCalls, 1);
  });

  testWidgets('deletion needs both confirmations', (tester) async {
    final harness = AccountHarness();
    await _pumpSettings(tester, harness);

    await _tap(tester, _delete);
    expect(find.textContaining('coins and diamonds'), findsOneWidget);
    expect(find.text('Your guest login is deleted too.'), findsOneWidget);
    await _tap(tester, const Key('ludo-delete-cancel'));

    await _tap(tester, _delete);
    await _tap(tester, const Key('ludo-delete-continue'));
    expect(find.text('This cannot be undone.'), findsOneWidget);
    await _tap(tester, const Key('ludo-delete-cancel'));
    expect(harness.server.deletionTokens, isEmpty);

    await _tap(tester, _delete);
    await _tap(tester, const Key('ludo-delete-continue'));
    await _tap(tester, const Key('ludo-delete-confirm'));

    expect(harness.server.deletionTokens, hasLength(1));
    expect(
      find.text('Account deleted. You are playing as a new guest.'),
      findsOneWidget,
    );
  });

  testWidgets('a saved profile is told its sign-in is kept', (tester) async {
    await _pumpSettings(tester, AccountHarness());
    await _tap(tester, _apple);

    await _tap(tester, _delete);

    expect(find.textContaining('Your Apple sign-in is shared'), findsOneWidget);
    expect(find.textContaining('support@games.w3dev.app'), findsOneWidget);
  });

  testWidgets('a failed deletion says so and keeps the profile', (
    tester,
  ) async {
    final harness = AccountHarness()..server.deletionStatuses.add(503);
    await _pumpSettings(tester, harness);
    await _tap(tester, _apple);

    await _tap(tester, _delete);
    await _tap(tester, const Key('ludo-delete-continue'));
    await _tap(tester, const Key('ludo-delete-confirm'));

    expect(find.byKey(_error), findsOneWidget);
    expect(find.text('Saved with Apple'), findsOneWidget);
    expect(harness.auth.signOutCalls, 0);
  });

  testWidgets('the daily reward sign-in offers Apple and Google', (
    tester,
  ) async {
    final harness = AccountHarness();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Builder(
            builder: (context) => TextButton(
              onPressed: () => showLudoSignInSheet(context, harness.controller),
              child: const Text('open'),
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    expect(find.byKey(_apple), findsOneWidget);
    await tester.tap(find.byKey(_google));
    await tester.pumpAndSettle();

    expect(harness.controller.accountKind, LudoAccountKind.google);
    expect(find.text('Saved with Google.'), findsOneWidget);
  });

  testWidgets('the lobby drops the previous player\'s wallet on sign out', (
    tester,
  ) async {
    final harness = AccountHarness();
    await harness.controller.link(LudoSignInProvider.google);
    final wallet = LudoWalletState(
      gateway: harness.gateway,
      authController: harness.controller,
    );
    await tester.pumpWidget(
      MaterialApp(
        home: HomeLobbyScreen(
          profile: LudoProfileSettings(),
          wallet: wallet,
          onlineClient: LudoOnlineClient(
            gateway: harness.gateway,
            authController: harness.controller,
            onlineController: LudoOnlineController(
              gateway: harness.gateway,
              authController: harness.controller,
              telemetry: LudoTelemetry(),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    wallet.applyWalletSnapshot(coins: 500, diamonds: 5);

    await harness.controller.signOut();
    await tester.pumpAndSettle();

    expect(wallet.coins, 0);
    expect(wallet.diamonds, 0);
    // ...after asking the server for the new guest's.
    expect(
      harness.server.requests.skipWhile((r) => r != 'POST session').toList(),
      contains('GET wallet'),
    );
  });
}
