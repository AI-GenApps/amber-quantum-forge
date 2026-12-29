import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_wire_json.dart';
import 'package:ludo/src/state/ludo_offline_xp_queue.dart';
import 'package:ludo/src/state/ludo_player_data.dart';
import 'package:ludo/src/telemetry/ludo_crash_reporter.dart';
import 'package:platform_core/platform_core.dart';

import '../net/ludo_account_fakes.dart';
import '../net/ludo_test_support.dart';
import 'ludo_store_test_support.dart';
import 'ludo_xp_recovery_test.dart' show earn, open;

const cap = LudoApiException(
  statusCode: 429,
  code: 'ludo_xp_daily_cap_exceeded',
  message: 'cap',
  diagnosticId: 'test',
);

final class _Reporter implements LudoCrashReporter {
  final errors = <String>[];
  @override
  Future<void> recordError(
    Object error,
    StackTrace? stack, {
    String? reason,
    bool fatal = false,
  }) async {
    errors.add(error.toString());
  }

  @override
  Future<void> log(String message) async {}
  @override
  Future<void> recordFlutterError(
    FlutterErrorDetails details, {
    bool fatal = false,
  }) async {}
}

void main() {
  test('permanent refusal reports only the allowlisted error code', () async {
    final log = _Reporter();
    final reporting = LudoCrashReporting.instance;
    final before = reporting.reporter;
    addTearDown(() => reporting.activate(before));
    reporting.activate(log);
    final queue = open(MemorySaveStore());
    await earn(queue, 40);
    await queue.flush<void>(
      uid: 'uid-1',
      claim: (_) async => throw const LudoApiException(
        statusCode: 422,
        code: 'ludo_xp_claim_invalid',
        message: 'sensitive',
        diagnosticId: 'private',
      ),
    );
    expect(log.errors.single, contains('ludo_xp_claim_invalid'));
    expect(
      log.errors.single,
      isNot(contains(RegExp('uid-1|sensitive|private'))),
    );
  });
  test('cap uses HTTP Date regardless of phone day', () async {
    final queue = open(MemorySaveStore());
    await earn(queue, 100);
    final h = StoreHarness.create(
      script: {
        'POST xp/claim': [
          LudoHttpResponse(
            statusCode: 429,
            body: jsonResponse(ludoFixtureError(cap.code)).body,
            headers: const {'date': 'Wed, 01 Jan 2025 12:00:00 GMT'},
          ),
        ],
      },
    );
    await h.wallet.flushXp(queue, 'uid-1');
    var attempts = 0;
    for (final day in [1, 2]) {
      await queue.flush<void>(
        uid: 'uid-1',
        now: () => DateTime.utc(2025, 1, day),
        claim: (_) async {
          attempts++;
        },
      );
      expect(attempts, day - 1);
    }
  });
  for (final partial in [true, false]) {
    test(
      'reports earlier level gain after second claim, partial=$partial',
      () async {
        final queue = open(MemorySaveStore());
        await earn(queue, 100, 0);
        await earn(queue, 40, 0);
        final h = StoreHarness.create(
          script: {
            'POST xp/claim': [
              jsonResponse({
                'idempotent': false,
                'xp': 100,
                'level': 2,
                'xpRequiredForNextLevel': 300,
                'levelsGained': 1,
              }),
              if (partial)
                jsonResponse(ludoFixtureError(cap.code), statusCode: 429)
              else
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
        final result = await h.wallet.flushXp(queue, 'uid-1');
        expect(result?.levelsGained, 1);
        expect(result?.pending, partial);
        expect(result?.xp, partial ? 100 : 140);
        expect(await queue.load(), partial ? isNotNull : isNull);
      },
    );
  }
  test('cap survives restart and smaller claim still fits', () async {
    final store = MemorySaveStore();
    final queue = open(store);
    await earn(queue, 100, 0);
    final calls = <int>[];
    Future<void> claim(LudoPendingXpDelta batch) async {
      calls.add(batch.xpDelta);
      if (batch.xpDelta == 100) throw cap;
    }

    await queue.flush<void>(uid: 'uid-1', claim: claim);
    final restarted = open(store);
    await earn(restarted, 40, 0);
    await restarted.flush<void>(uid: 'uid-1', claim: claim);
    expect(calls, [100, 40]);
    await open(store).flush<void>(
      uid: 'uid-1',
      now: () => DateTime.now().subtract(const Duration(days: 2)),
      claim: (batch) async {
        calls.add(batch.xpDelta);
      },
    );
    expect(calls, [100, 40, 100]);
  });

  test('two queue objects serialize writes to the same save', () async {
    final store = MemorySaveStore();
    await Future.wait([earn(open(store), 40), earn(open(store), 100)]);
    expect((await open(store).load())!.xpDelta, 140);
  });

  for (final google in [false, true]) {
    test(
      'offline launch, restart and first sign-in via ${google ? 'Google' : 'guest'}',
      () async {
        final original = await LudoOfflineXpQueue.production();
        addTearDown(original.clear);
        await original.enqueue(
          uid: null,
          xpDelta: 100,
          elapsedMs: 30000,
          matchesCompleted: 1,
        );
        final restarted = open(original.saveStore);
        final h = AccountHarness();
        final auth = LudoAuthController(
          gateway: h.gateway,
          firebaseAuth: h.auth,
          googleSignIn: h.google,
          onAccountReplaced: clearLudoPlayerData,
          onAuthenticated: bindLudoPlayerXp,
          onAccountSwitched: () => clearLudoPlayerData(preserveUnbound: true),
        );
        if (google) {
          h.auth.addProfile(LudoSignInProvider.google, 'existing');
          await auth.signInExisting(LudoSignInProvider.google);
        }
        await auth.ensureGameToken();
        final uid = auth.state!.uid;
        expect(uid, google ? 'existing' : 'guest-1');
        final saved = await original.saveStore.read(original.appContext);
        expect(saved!.payload['uid'], uid);
        expect((saved.payload['batches'] as List).single['sent'], false);
        final credits = <String, int>{};
        await restarted.flush<void>(
          uid: uid,
          claim: (batch) async {
            credits[batch.claimId] = batch.xpDelta;
            throw StateError('lost reply');
          },
        );
        final attempts = <String>[];
        for (final who in ['another', uid, uid]) {
          await open(original.saveStore).flush<void>(
            uid: who,
            claim: (batch) async {
              attempts.add(who);
              credits.putIfAbsent(batch.claimId, () => batch.xpDelta);
            },
          );
        }
        expect(attempts, [uid]);
        expect(credits.values, [100]);
        expect(await original.load(), isNull);
      },
    );
  }
}
