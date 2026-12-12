// How the daily reward state tells "signed out" from "offline", and that the
// app's bundled preview calendar (shown in those states) matches the server's.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_rewards_models.dart';

import 'ludo_rewards_test_support.dart';
import 'ludo_store_test_support.dart';

void main() {
  for (final status in [401, 403]) {
    test(
      'a $status refusal of the identity is signed out, not offline',
      () async {
        final harness = RewardsHarness.create(
          script: {
            'POST api/auth/exchange': [apiError('unauthorized', status)],
          },
        );
        await harness.daily.load();

        expect(harness.daily.isSignedOut, isTrue);
        expect(harness.daily.isOffline, isFalse);
        expect(harness.daily.isClaimable, isFalse);
      },
    );
  }

  test('a dead network or a server error is offline, not signed out', () async {
    final dead = RewardsHarness.create();
    dead.transport.failingKeys.add('POST api/auth/exchange');
    final broken = RewardsHarness.create(
      script: {
        'GET daily-reward': [apiError('ludo_internal', 500)],
      },
    );
    for (final harness in [dead, broken]) {
      await harness.daily.load();
      expect(harness.daily.isOffline, isTrue);
      expect(harness.daily.isSignedOut, isFalse);
    }
  });

  test('a claim refused with 401 becomes signed out', () async {
    final harness = RewardsHarness.create(
      script: {
        'POST daily-reward/claim': [apiError('unauthorized', 401)],
      },
    );
    await harness.daily.load();

    expect(await harness.daily.claim(), isFalse);
    expect(harness.daily.isSignedOut, isTrue);
    expect(harness.daily.errorMessage, 'Sign in to claim your reward.');
  });

  test('the preview calendar mirrors the server economy config', () {
    final source = File(
      '../../../packages/api/src/games/ludo/economy-config.ts',
    ).readAsStringSync();
    final block = RegExp(
      r'dailyRewards: \[(.*?)\n  \],',
      dotAll: true,
    ).firstMatch(source)!.group(1)!;
    final server = [
      for (final m in RegExp(
        r'day: (\d+), coins: (\d+), diamonds: (\d+)',
      ).allMatches(block))
        (int.parse(m[1]!), int.parse(m[2]!), int.parse(m[3]!)),
    ];

    expect(server, hasLength(7));
    expect([
      for (final day in ludoDailyRewardPreviewCalendar)
        (day.day, day.coins, day.diamonds),
    ], server);
  });
}
