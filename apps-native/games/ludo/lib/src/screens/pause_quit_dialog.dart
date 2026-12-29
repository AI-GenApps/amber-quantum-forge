/// The pause/quit dialog (task 09): sound/music/vibration toggles bound to
/// task 06's [LudoSoundSettings], a Resume action, and a Quit action. Task
/// 10 adds a Settings action opening [SettingsScreen] on the *same*
/// [soundSettings]/[reducedMotion] instances this dialog itself reads, so a
/// toggle changed from either place is reflected in the other within the
/// same session.
///
/// Quitting a local match ends it immediately with no penalty. Quitting an
/// online match forfeits it (`LudoOnlineMatchSession.quit` in
/// `../net/ludo_match_state_source.dart`), which this dialog says above Quit
/// when [PauseQuitDialog.forfeitsOnQuit] is set. It exposes a single
/// [onQuit] callback the caller supplies — it never hardcodes forfeit logic
/// itself, local or online.
library;

import 'package:flutter/material.dart';

import '../state/ludo_board_layout_setting.dart';
import '../state/ludo_dice_position_setting.dart';
import '../state/ludo_settings_store.dart';
import '../state/ludo_sound_settings.dart';
import '../state/ludo_wallet_state.dart';
import '../state/reduced_motion_setting.dart';
import '../telemetry/ludo_telemetry.dart';
import '../theme/ludo_theme_tokens.dart';
import '../widgets/ludo_board_layout_picker.dart';
import '../widgets/ludo_dice_position_picker.dart';
import '../widgets/ludo_dialog_frame.dart';
import 'settings_screen.dart';

const _minTapTarget = 48.0;

/// What Quit costs in an online match.
const ludoQuitForfeitWarning = 'Quitting forfeits this online match.';

/// The warning when the server allows coin tables: the forfeited match may
/// have been a staked one. Never shown while coin tables are flagged off
/// (v1), so a free match's quit dialog never mentions staked coins.
const ludoQuitForfeitStakedWarning =
    'Quitting forfeits this online match. Any coins you staked on it are lost.';

/// Shows the pause/quit dialog. Returns once the dialog is dismissed
/// (Resume, Quit, or barrier tap).
Future<void> showPauseQuitDialog(
  BuildContext context, {
  required LudoSoundSettings soundSettings,
  required VoidCallback onQuit,
  ReducedMotionSetting? reducedMotion,
  LudoSettingsStore? settingsStore,
  LudoTelemetry? telemetry,
  LudoWalletState? wallet,
  LudoBoardLayoutSetting? boardLayout,
  LudoDicePositionSetting? dicePosition,
  bool forfeitsOnQuit = false,
  bool table = false,
}) {
  return showDialog<void>(
    context: context,
    builder: (_) => PauseQuitDialog(
      soundSettings: soundSettings,
      reducedMotion: reducedMotion,
      settingsStore: settingsStore,
      telemetry: telemetry,
      wallet: wallet,
      boardLayout: boardLayout,
      dicePosition: dicePosition,
      forfeitsOnQuit: forfeitsOnQuit,
      table: table,
      onQuit: onQuit,
    ),
  );
}

/// The pause/quit dialog widget itself.
class PauseQuitDialog extends StatelessWidget {
  const PauseQuitDialog({
    super.key,
    required this.soundSettings,
    required this.onQuit,
    this.reducedMotion,
    this.settingsStore,
    this.telemetry,
    this.wallet,
    this.boardLayout,
    this.dicePosition,
    this.forfeitsOnQuit = false,
    this.table = false,
  });

  final LudoSoundSettings soundSettings;

  /// The shared reduced-motion instance opened onto [SettingsScreen]. A
  /// dialog with no Settings action available (e.g. a caller not yet
  /// wired for it) leaves this `null`.
  final ReducedMotionSetting? reducedMotion;

  /// Forwarded to [SettingsScreen]'s persistence.
  final LudoSettingsStore? settingsStore;

  /// Task 26e: forwarded to [SettingsScreen]'s wallet/level panel. `null`
  /// (the default) hides that panel, matching [SettingsScreen.wallet]'s
  /// own precedent.
  final LudoWalletState? wallet;

  /// The shared board-layout setting. When non-null this dialog shows a
  /// compact "Board layout" picker (and forwards it to [SettingsScreen]);
  /// a change updates the setting at once — the board listens and re-lays
  /// itself out live — and persists through [settingsStore] if supplied.
  final LudoBoardLayoutSetting? boardLayout;

  /// The shared dice-position setting; shown, forwarded and persisted like
  /// [boardLayout].
  final LudoDicePositionSetting? dicePosition;

  /// Test seam: the telemetry sink `ludo_settings_changed` records
  /// through, both for this dialog's own toggles and (forwarded) for
  /// [SettingsScreen]'s. `null` (the default) resolves a fresh production
  /// [LudoTelemetry].
  final LudoTelemetry? telemetry;

  /// Whether quitting forfeits an online match, adding
  /// [ludoQuitForfeitWarning] next to the Quit button.
  final bool forfeitsOnQuit;
  final bool table;

  /// Invoked exactly once when Quit is tapped, after the dialog closes
  /// itself. The caller decides what quitting actually does (end a local
  /// match with no penalty, forfeit an online one, etc.).
  final VoidCallback onQuit;

  @override
  Widget build(BuildContext context) {
    final telemetryRecorder = telemetry ?? LudoTelemetry();
    // `LudoFramedDialog` supplies the `Material` ancestor
    // `SwitchListTile`/`TextButton`/`FilledButton` below need, without the
    // theme's gold dialog border behind `LudoDialogFrame`'s own panel.
    return LudoFramedDialog(
      child: LudoDialogFrame(
        title: table ? 'Table' : 'Paused',
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // The toggles, layout picker and Settings link scroll within the
            // dialog's available height so Resume/Quit below stay visible
            // and reachable on short screens (320x568, system bars, large
            // text).
            Flexible(
              child: SingleChildScrollView(
                key: const Key('pause-dialog-scroll'),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    AnimatedBuilder(
                      animation: soundSettings,
                      builder: (context, _) {
                        return Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            _PauseDialogSwitch(
                              table: table,
                              keyValue: 'pause-dialog-sound-switch',
                              label: 'Sound',
                              value: soundSettings.soundEnabled,
                              onChanged: (value) {
                                soundSettings.soundEnabled = value;
                                telemetryRecorder.settingsChanged(
                                  toggle: 'sound',
                                );
                              },
                            ),
                            _PauseDialogSwitch(
                              table: table,
                              keyValue: 'pause-dialog-music-switch',
                              label: 'Music',
                              value: soundSettings.musicEnabled,
                              onChanged: (value) {
                                soundSettings.musicEnabled = value;
                                telemetryRecorder.settingsChanged(
                                  toggle: 'music',
                                );
                              },
                            ),
                            _PauseDialogSwitch(
                              table: table,
                              keyValue: 'pause-dialog-vibration-switch',
                              label: 'Vibration',
                              value: soundSettings.vibrationEnabled,
                              onChanged: (value) {
                                soundSettings.vibrationEnabled = value;
                                telemetryRecorder.settingsChanged(
                                  toggle: 'vibration',
                                );
                              },
                            ),
                          ],
                        );
                      },
                    ),
                    const SizedBox(height: LudoThemeTokens.spaceMd),
                    if (boardLayout != null) ...[
                      LudoBoardLayoutCompactPicker(
                        setting: boardLayout!,
                        onChanged: (_) {
                          settingsStore?.saveBoardLayout(boardLayout!);
                          telemetryRecorder.settingsChanged(
                            toggle: 'board_layout',
                          );
                        },
                      ),
                      const SizedBox(height: LudoThemeTokens.spaceMd),
                    ],
                    if (reducedMotion != null) ...[
                      Semantics(
                        button: true,
                        label: 'Settings',
                        excludeSemantics: true,
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(
                            minHeight: _minTapTarget,
                          ),
                          child: TextButton(
                            key: const Key('pause-dialog-settings-button'),
                            onPressed: () => Navigator.of(context).push(
                              MaterialPageRoute<void>(
                                builder: (_) => SettingsScreen(
                                  soundSettings: soundSettings,
                                  reducedMotion: reducedMotion!,
                                  store: settingsStore,
                                  telemetry: telemetry,
                                  wallet: wallet,
                                  boardLayout: boardLayout,
                                  dicePosition: dicePosition,
                                ),
                              ),
                            ),
                            child: const Text('Settings'),
                          ),
                        ),
                      ),
                      const SizedBox(height: LudoThemeTokens.spaceSm),
                    ],
                    if (dicePosition != null) ...[
                      LudoDicePositionCompactPicker(
                        setting: dicePosition!,
                        onChanged: (_) {
                          settingsStore?.saveDicePosition(dicePosition!);
                          telemetryRecorder.settingsChanged(
                            toggle: 'dice_position',
                          );
                        },
                      ),
                      const SizedBox(height: LudoThemeTokens.spaceSm),
                    ],
                  ],
                ),
              ),
            ),
            const SizedBox(height: LudoThemeTokens.spaceSm),
            Semantics(
              button: true,
              label: 'Resume',
              excludeSemantics: true,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: _minTapTarget),
                child: FilledButton(
                  style: table
                      ? FilledButton.styleFrom(
                          backgroundColor: LudoThemeTokens.gold,
                          foregroundColor: LudoThemeTokens.textOutline,
                        )
                      : null,
                  onPressed: () => Navigator.of(context).pop(),
                  child: const Text('Resume'),
                ),
              ),
            ),
            const SizedBox(height: LudoThemeTokens.spaceSm),
            if (table)
              const Text(
                'Your seat is safe.',
                style: TextStyle(fontSize: 14),
                textAlign: TextAlign.center,
              ),
            if (forfeitsOnQuit) ...[
              Text(
                wallet?.coinTablesEnabled == true
                    ? ludoQuitForfeitStakedWarning
                    : ludoQuitForfeitWarning,
                key: const Key('pause-dialog-forfeit-warning'),
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodySmall,
              ),
              const SizedBox(height: LudoThemeTokens.spaceSm),
            ],
            Semantics(
              button: true,
              label: table ? 'Leave board' : 'Quit',
              excludeSemantics: true,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: _minTapTarget),
                child: OutlinedButton(
                  style: table
                      ? OutlinedButton.styleFrom(
                          foregroundColor: const Color(0xffff9494),
                          side: const BorderSide(color: Color(0xffff9494)),
                          padding: const EdgeInsets.symmetric(horizontal: 6),
                        )
                      : null,
                  onPressed: () {
                    Navigator.of(context).pop();
                    onQuit();
                  },
                  child: Text(table ? 'Leave board' : 'Quit'),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// One toggle row in [PauseQuitDialog], carrying its own [Semantics] label
/// and a 48dp+ minimum tap target — task 09 shipped this dialog's
/// `SwitchListTile`s without either (see this task's Context/Decisions).
class _PauseDialogSwitch extends StatelessWidget {
  final bool table;
  const _PauseDialogSwitch({
    required this.table,
    required this.keyValue,
    required this.label,
    required this.value,
    required this.onChanged,
  });

  final String keyValue;
  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      toggled: value,
      label: label,
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _minTapTarget),
        child: SwitchListTile(
          key: Key(keyValue),
          contentPadding: table ? EdgeInsets.zero : null,
          title: table
              ? FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(label),
                )
              : Text(label),
          value: value,
          onChanged: onChanged,
        ),
      ),
    );
  }
}
