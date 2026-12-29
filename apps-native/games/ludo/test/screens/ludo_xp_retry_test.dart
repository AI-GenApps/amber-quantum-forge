import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/screens/home_lobby_screen.dart';
import 'package:ludo/src/state/ludo_offline_xp_queue.dart';
import 'package:ludo/src/state/ludo_profile_settings.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';
import 'package:platform_core/platform_core.dart';
import 'package:ludo/src/theme/ludo_theme.dart';

import '../net/ludo_test_support.dart';
import '../state/ludo_store_test_support.dart';

void main() {
  testWidgets('signed-in lobby retries XP on startup and foreground', (
    tester,
  ) async {
    const route = 'POST xp/claim';
    final harness = StoreHarness.create(
      script: {
        'GET profile': [
          jsonResponse({'level': 1, 'xp': 0, 'xpRequiredForNextLevel': 100}),
          jsonResponse({'level': 1, 'xp': 0, 'xpRequiredForNextLevel': 100}),
          jsonResponse({'level': 2, 'xp': 140, 'xpRequiredForNextLevel': 300}),
        ],
        route: [
          jsonResponse({
            'idempotent': false,
            'xp': 100,
            'level': 2,
            'xpRequiredForNextLevel': 300,
            'levelsGained': 1,
          }),
          jsonResponse({
            'idempotent': false,
            'xp': 140,
            'level': 2,
            'xpRequiredForNextLevel': 300,
            'levelsGained': 0,
          }),
        ],
      },
    );
    harness.transport.failingKeys.add(route);
    final queue = LudoOfflineXpQueue(
      saveStore: MemorySaveStore(),
      appContext: runtimeAppContext(identity: ludoOfflineXpQueueIdentity),
    );
    await queue.enqueue(
      uid: 'uid-1',
      xpDelta: 100,
      elapsedMs: 30000,
      matchesCompleted: 1,
    );
    await tester.pumpWidget(
      MaterialApp(
        theme: buildLudoTheme(),
        home: HomeLobbyScreen(
          wallet: LudoWalletState(
            gateway: harness.gateway,
            authController: harness.auth,
            offlineXpQueue: queue,
          ),
          profile: LudoProfileSettings(
            name: 'Rae',
            avatarId: 'red-face',
            onboardingComplete: true,
          ),
          loadOnlineClient: () async => null,
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(harness.transport.requestsFor(route), hasLength(1));
    expect((await queue.load())!.xpDelta, 100);
    await queue.enqueue(
      uid: 'uid-1',
      xpDelta: 40,
      elapsedMs: 30000,
      matchesCompleted: 1,
    );
    harness.transport.failingKeys.clear();
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(harness.transport.requestsFor(route), hasLength(3));
    expect(find.text('LEVEL UP!'), findsOneWidget);
    expect(await queue.load(), isNull);
  });
}
