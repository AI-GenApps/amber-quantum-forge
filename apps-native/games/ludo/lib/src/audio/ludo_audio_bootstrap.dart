/// Switches the game's sound on at app start: sets the platform audio
/// session, attaches the SFX + haptics service every gameplay call site
/// triggers through `LudoArtManifest`, starts the music loop, and pauses it
/// while the app is in the background.
library;

import 'dart:async';

import 'package:audioplayers/audioplayers.dart' as ap;
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../assets/ludo_art_manifest.dart';
import '../state/ludo_sound_settings.dart';
import 'ludo_audio_service.dart';
import 'ludo_haptics.dart';

/// Call once, after `WidgetsFlutterBinding.ensureInitialized()`. Never
/// throws: if the platform audio session can't be configured the game still
/// runs, just with the platform's default session.
Future<LudoFeedbackService> startLudoAudio(LudoSoundSettings settings) async {
  try {
    // iOS: the "ambient" category obeys the silent switch and mixes with
    // whatever the player is already listening to. Android: no audio focus,
    // so the player's own music keeps playing too.
    final config = defaultTargetPlatform == TargetPlatform.iOS
        ? ap.AudioContextConfig(respectSilence: true)
        : ap.AudioContextConfig(
            focus: ap.AudioContextConfigFocus.mixWithOthers,
          );
    await ap.AudioPlayer.global.setAudioContext(config.build());
  } on Object {
    // Best effort.
  }
  final feedback = LudoFeedbackService(
    audio: LudoAudioService(settings: settings),
    haptics: LudoHaptics(settings: settings),
  );
  LudoArtManifest.attachFeedback(feedback);
  WidgetsBinding.instance.addObserver(_LudoAudioLifecycle(feedback.audio));
  unawaited(feedback.startMusic());
  return feedback;
}

class _LudoAudioLifecycle with WidgetsBindingObserver {
  _LudoAudioLifecycle(this.audio);

  final LudoAudioService audio;

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // `inactive` (Control Centre, an incoming call banner) keeps playing.
    if (state == AppLifecycleState.inactive) return;
    unawaited(audio.setInBackground(state != AppLifecycleState.resumed));
  }
}
