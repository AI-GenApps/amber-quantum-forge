import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/screens/pause_quit_dialog.dart';
import 'package:ludo/src/screens/settings_screen.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_settings_store.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/widgets/ludo_board_layout_picker.dart';
import 'package:platform_core/platform_core.dart';

Widget _wrap(Widget child) =>
    MaterialApp(theme: ThemeData(useMaterial3: true), home: child);

LudoSettingsStore _store() => LudoSettingsStore(
  saveStore: MemorySaveStore(),
  appContext: runtimeAppContext(identity: ludoSettingsIdentity),
);

Finder _option(LudoBoardLayout layout) =>
    find.byKey(Key('board-layout-option-${layout.name}'));

void main() {
  group('Settings screen board layout panel', () {
    testWidgets('is hidden when no setting is supplied', (tester) async {
      await tester.pumpWidget(
        _wrap(
          SettingsScreen(
            soundSettings: LudoSoundSettings(),
            reducedMotion: ReducedMotionSetting(),
          ),
        ),
      );
      expect(find.byType(LudoBoardLayoutPanel), findsNothing);
    });

    testWidgets('defaults to Corner Pods and shows all four options', (
      tester,
    ) async {
      final setting = LudoBoardLayoutSetting();
      await tester.pumpWidget(
        _wrap(
          SettingsScreen(
            soundSettings: LudoSoundSettings(),
            reducedMotion: ReducedMotionSetting(),
            boardLayout: setting,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Board layout'), findsOneWidget);
      for (final layout in LudoBoardLayout.values) {
        await tester.ensureVisible(_option(layout));
        expect(_option(layout), findsOneWidget);
        expect(find.text(layout.displayName), findsOneWidget);
        expect(find.text(layout.description), findsOneWidget);
      }
      expect(
        find.descendant(
          of: _option(LudoBoardLayout.cornerPods),
          matching: find.byIcon(Icons.check_circle),
        ),
        findsOneWidget,
      );
      expect(find.byIcon(Icons.check_circle), findsOneWidget);
    });

    testWidgets('tapping Orbit Arena selects, persists and updates value', (
      tester,
    ) async {
      final setting = LudoBoardLayoutSetting();
      final store = _store();
      await tester.pumpWidget(
        _wrap(
          SettingsScreen(
            soundSettings: LudoSoundSettings(),
            reducedMotion: ReducedMotionSetting(),
            boardLayout: setting,
            store: store,
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.ensureVisible(_option(LudoBoardLayout.orbitArena));
      await tester.tap(_option(LudoBoardLayout.orbitArena));
      await tester.pumpAndSettle();

      expect(setting.value, LudoBoardLayout.orbitArena);
      expect(
        find.descendant(
          of: _option(LudoBoardLayout.orbitArena),
          matching: find.byIcon(Icons.check_circle),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: _option(LudoBoardLayout.cornerPods),
          matching: find.byIcon(Icons.check_circle),
        ),
        findsNothing,
      );

      final reloaded = LudoBoardLayoutSetting();
      await store.loadBoardLayout(reloaded);
      expect(reloaded.value, LudoBoardLayout.orbitArena);
    });

    testWidgets('options expose button + selected semantics', (tester) async {
      final handle = tester.ensureSemantics();
      final setting = LudoBoardLayoutSetting(
        layout: LudoBoardLayout.astralDiamond,
      );
      await tester.pumpWidget(
        _wrap(
          SettingsScreen(
            soundSettings: LudoSoundSettings(),
            reducedMotion: ReducedMotionSetting(),
            boardLayout: setting,
          ),
        ),
      );
      await tester.pumpAndSettle();

      for (final layout in LudoBoardLayout.values) {
        final data = tester
            .getSemantics(
              find.bySemanticsLabel(RegExp('^${layout.displayName}\\.')),
            )
            .getSemanticsData();
        expect(
          data.flagsCollection.isSelected,
          layout == LudoBoardLayout.astralDiamond
              ? Tristate.isTrue
              : Tristate.isFalse,
          reason: layout.name,
        );
        expect(data.flagsCollection.isButton, isTrue, reason: layout.name);
        final size = tester.getSize(
          find.bySemanticsLabel(RegExp('^${layout.displayName}\\.')),
        );
        expect(size.height, greaterThanOrEqualTo(48.0));
      }
      handle.dispose();
    });
  });

  group('pause dialog board layout picker', () {
    Future<void> openDialog(
      WidgetTester tester, {
      LudoBoardLayoutSetting? setting,
      LudoSettingsStore? store,
    }) async {
      await tester.pumpWidget(
        _wrap(
          Scaffold(
            body: Builder(
              builder: (context) => ElevatedButton(
                onPressed: () => showPauseQuitDialog(
                  context,
                  soundSettings: LudoSoundSettings(),
                  boardLayout: setting,
                  settingsStore: store,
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
    }

    testWidgets('is hidden when no setting is supplied', (tester) async {
      await openDialog(tester);
      expect(find.byType(LudoBoardLayoutCompactPicker), findsNothing);
    });

    testWidgets('selecting a chip updates the setting and persists', (
      tester,
    ) async {
      final setting = LudoBoardLayoutSetting();
      final store = _store();
      await openDialog(tester, setting: setting, store: store);

      expect(find.byType(LudoBoardLayoutCompactPicker), findsOneWidget);
      await tester.tap(
        find.byKey(const Key('board-layout-compact-astralDiamond')),
      );
      await tester.pumpAndSettle();

      expect(setting.value, LudoBoardLayout.astralDiamond);
      final reloaded = LudoBoardLayoutSetting();
      await store.loadBoardLayout(reloaded);
      expect(reloaded.value, LudoBoardLayout.astralDiamond);

      final semantics = tester.ensureSemantics();
      final selected = tester.getSemantics(
        find.bySemanticsLabel('Board layout Astral Diamond'),
      );
      expect(
        selected.getSemanticsData().flagsCollection.isSelected,
        Tristate.isTrue,
      );
      semantics.dispose();
    });

    testWidgets('fits a narrow phone without overflow', (tester) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await openDialog(tester, setting: LudoBoardLayoutSetting());
      expect(tester.takeException(), isNull);
      expect(find.byType(LudoBoardLayoutCompactPicker), findsOneWidget);
    });

    testWidgets('works without a store', (tester) async {
      final setting = LudoBoardLayoutSetting();
      await openDialog(tester, setting: setting);
      await tester.tap(
        find.byKey(const Key('board-layout-compact-orbitArena')),
      );
      await tester.pumpAndSettle();
      expect(setting.value, LudoBoardLayout.orbitArena);
    });
  });
}
