import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:ludo/src/screens/pause_quit_dialog.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';

import '../net/ludo_test_support.dart';
import '../state/ludo_store_test_support.dart';

Widget _wrap(Widget child) =>
    MaterialApp(theme: ThemeData(useMaterial3: true), home: child);

void main() {
  testWidgets('toggles mutate ludo_sound_settings', (tester) async {
    final settings = LudoSoundSettings();
    await tester.pumpWidget(
      _wrap(
        Scaffold(
          body: Builder(
            builder: (context) => ElevatedButton(
              onPressed: () => showPauseQuitDialog(
                context,
                soundSettings: settings,
                onQuit: () {},
              ),
              child: const Text('open'),
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();

    expect(settings.soundEnabled, isTrue);
    await tester.tap(find.widgetWithText(SwitchListTile, 'Sound'));
    await tester.pump();
    expect(settings.soundEnabled, isFalse);

    expect(settings.musicEnabled, isTrue);
    await tester.tap(find.widgetWithText(SwitchListTile, 'Music'));
    await tester.pump();
    expect(settings.musicEnabled, isFalse);

    expect(settings.vibrationEnabled, isTrue);
    await tester.tap(find.widgetWithText(SwitchListTile, 'Vibration'));
    await tester.pump();
    expect(settings.vibrationEnabled, isFalse);
  });

  testWidgets('Resume closes the dialog without side effects', (tester) async {
    final settings = LudoSoundSettings();
    var quit = false;
    await tester.pumpWidget(
      _wrap(
        Scaffold(
          body: Builder(
            builder: (context) => ElevatedButton(
              onPressed: () => showPauseQuitDialog(
                context,
                soundSettings: settings,
                onQuit: () => quit = true,
              ),
              child: const Text('open'),
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    expect(find.byType(PauseQuitDialog), findsOneWidget);

    await tester.tap(find.text('Resume'));
    await tester.pumpAndSettle();

    expect(find.byType(PauseQuitDialog), findsNothing);
    expect(quit, isFalse);
    expect(settings.soundEnabled, isTrue);
    expect(settings.musicEnabled, isTrue);
    expect(settings.vibrationEnabled, isTrue);
  });

  testWidgets('Quit invokes the supplied callback exactly once', (
    tester,
  ) async {
    final settings = LudoSoundSettings();
    var quitCount = 0;
    await tester.pumpWidget(
      _wrap(
        Scaffold(
          body: Builder(
            builder: (context) => ElevatedButton(
              onPressed: () => showPauseQuitDialog(
                context,
                soundSettings: settings,
                onQuit: () => quitCount++,
              ),
              child: const Text('open'),
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Quit'));
    await tester.pumpAndSettle();

    expect(quitCount, 1);
    expect(find.byType(PauseQuitDialog), findsNothing);
  });

  // Regression: the compact board-layout picker pushed the dialog past the
  // screen on short phones (63px at 360x640 with system bars, more at
  // 320x568), cropping Resume/Quit. The body now scrolls above a fixed
  // Resume/Quit footer.
  for (final size in const [Size(320, 568), Size(360, 640)]) {
    for (final (scale, online) in const [
      (1.0, false),
      (1.3, false),
      (1.0, true),
      (1.3, true),
    ]) {
      testWidgets(
        'fits ${size.width.toInt()}x${size.height.toInt()} with system bars '
        'at ${scale}x text (online: $online); Resume/Quit stay reachable',
        (tester) async {
          tester.view.physicalSize = size;
          tester.view.devicePixelRatio = 1;
          tester.view.padding = const FakeViewPadding(top: 24, bottom: 48);
          tester.view.viewPadding = const FakeViewPadding(top: 24, bottom: 48);
          addTearDown(tester.view.reset);
          var quit = 0;
          await tester.pumpWidget(
            MaterialApp(
              theme: ThemeData(useMaterial3: true),
              home: MediaQuery.withClampedTextScaling(
                minScaleFactor: scale,
                maxScaleFactor: scale,
                child: Builder(
                  builder: (context) => Scaffold(
                    body: Center(
                      child: TextButton(
                        onPressed: () => showPauseQuitDialog(
                          context,
                          soundSettings: LudoSoundSettings(),
                          reducedMotion: ReducedMotionSetting(),
                          boardLayout: LudoBoardLayoutSetting(),
                          forfeitsOnQuit: online,
                          onQuit: () => quit++,
                        ),
                        child: const Text('open'),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          );
          await tester.tap(find.text('open'));
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);

          expect(
            find.text(ludoQuitForfeitWarning),
            online ? findsOneWidget : findsNothing,
          );
          // Resume and Quit are fully on screen and tappable without any
          // scrolling.
          final screen = Offset.zero & size;
          for (final label in const ['Resume', 'Quit']) {
            final rect = tester.getRect(find.text(label));
            expect(screen.contains(rect.center), isTrue, reason: label);
          }
          // The body can scroll to reach the Settings link.
          expect(find.byKey(const Key('pause-dialog-scroll')), findsOneWidget);
          await tester.tap(find.text('Quit'));
          await tester.pumpAndSettle();
          expect(quit, 1);
        },
      );
    }
  }
  group('forfeit warning vs coin tables', () {
    Future<void> openOnline(
      WidgetTester tester, {
      LudoWalletState? wallet,
    }) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: ThemeData(useMaterial3: true),
          home: Builder(
            builder: (context) => Scaffold(
              body: Center(
                child: TextButton(
                  onPressed: () => showPauseQuitDialog(
                    context,
                    soundSettings: LudoSoundSettings(),
                    reducedMotion: ReducedMotionSetting(),
                    boardLayout: LudoBoardLayoutSetting(),
                    wallet: wallet,
                    forfeitsOnQuit: true,
                    onQuit: () {},
                  ),
                  child: const Text('open'),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
    }

    testWidgets('a free online match never mentions staked coins', (
      tester,
    ) async {
      await openOnline(tester);
      expect(find.text(ludoQuitForfeitWarning), findsOneWidget);
      expect(find.textContaining('coins'), findsNothing);
      expect(find.text(ludoQuitForfeitStakedWarning), findsNothing);
    });

    testWidgets('names staked coins only when the server enables coin '
        'tables', (tester) async {
      final store = StoreHarness.create(
        script: {
          'GET wallet': [
            jsonResponse({
              'coins': 10,
              'diamonds': 0,
              'coin_tables_enabled': true,
            }),
          ],
        },
      );
      await store.wallet.refresh();
      await openOnline(tester, wallet: store.wallet);
      expect(find.text(ludoQuitForfeitStakedWarning), findsOneWidget);
    });
  });
}
