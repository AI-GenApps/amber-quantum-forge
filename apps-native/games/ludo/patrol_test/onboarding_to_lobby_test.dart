/// Test A: first launch -> Welcome -> Get Started -> name -> Continue ->
/// tutorial Skip -> lobby, and the online tiles are enabled.
///
/// Run: `bun run ludo:patrol -- onboarding` (see docs-internal/gaming/ludo-patrol.md).
library;

import 'package:flutter/material.dart' show TextField;
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/app.dart' show HomeLobbyScreen;
import 'package:ludo/src/screens/onboarding_profile_screen.dart';
import 'package:ludo/src/screens/onboarding_tutorial_screen.dart';
import 'package:ludo/src/screens/onboarding_welcome_screen.dart';
import 'package:patrol/patrol.dart';

import 'support/ludo_patrol.dart';

void main() {
  patrolTest(
    'fresh install: onboarding reaches the lobby with online tiles enabled',
    config: ludoPatrolConfig,
    ($) async {
      await resetLudoProfile();
      await launchLudo($);

      // Splash has a minimum display time, then the welcome screen.
      await $(OnboardingWelcomeScreen).waitUntilVisible();
      await dismissNativePermissionDialog($);
      ludoStep('welcome visible');
      await $('Get Started').tap();

      await $(OnboardingProfileScreen).waitUntilVisible();
      await $(TextField).enterText('Patrol');
      await $('Continue').tap();
      ludoStep('profile submitted');

      await $(OnboardingTutorialScreen).waitUntilVisible();
      await $('Skip').tap();

      await $(HomeLobbyScreen).waitUntilVisible();
      ludoStep('lobby visible');
      await dismissNativePermissionDialog($);

      // The tiles' subtitles flip from "Not available yet" to these once the
      // online client (Firebase + API base URL) has resolved; wait for it.
      await $('Create or join a room')
          .waitUntilExists(timeout: const Duration(seconds: 30));
      await $('Random matchmaking')
          .waitUntilExists(timeout: const Duration(seconds: 30));
      expect($('Not available yet'), findsNothing);
      expect($('Play with Friends'), findsOneWidget);
      expect($('Online'), findsOneWidget);
      ludoStep('online tiles enabled');
    },
  );
}
