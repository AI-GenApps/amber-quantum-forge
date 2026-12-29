import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_net_log.dart';
import 'package:ludo/src/net/ludo_wire_json.dart';
import 'package:ludo/src/state/ludo_player_data.dart';
import 'package:ludo/src/state/ludo_offline_xp_queue.dart';
import 'package:platform_core/platform_core.dart';

LudoOfflineXpQueue open(SaveStore store) => LudoOfflineXpQueue(
  saveStore: store,
  appContext: runtimeAppContext(identity: ludoOfflineXpQueueIdentity),
);

Future<void> earn(LudoOfflineXpQueue queue, int xp, [int ms = 30000]) => queue
    .enqueue(uid: 'uid-1', xpDelta: xp, elapsedMs: ms, matchesCompleted: 1);

void main() {
  test('lost reply then another match credits both exactly once', () async {
    final store = MemorySaveStore();
    final ledger = <String, int>{};
    final queue = open(store);
    await earn(queue, 40);
    final first = (await queue.load())!;
    await queue.flush<void>(
      uid: 'uid-1',
      claim: (batch) async {
        ledger[batch.claimId] = batch.xpDelta;
        throw TimeoutException('lost reply');
      },
    );
    final restarted = open(store);
    await earn(restarted, 100);
    await restarted.flush<void>(
      uid: 'uid-1',
      claim: (batch) async {
        ledger.putIfAbsent(batch.claimId, () => batch.xpDelta);
      },
    );
    expect(ledger.values, [40, 100]);
    expect(ledger.keys.first, first.claimId);
    expect(await restarted.load(), isNull);
  });

  test(
    'match persisted during request survives earlier acknowledgement',
    () async {
      final queue = open(MemorySaveStore());
      final entered = Completer<void>();
      final reply = Completer<void>();
      final credits = <int>[];
      await earn(queue, 40);
      final sending = queue.flush<void>(
        uid: 'uid-1',
        claim: (batch) async {
          if (!entered.isCompleted) entered.complete();
          await reply.future;
          credits.add(batch.xpDelta);
        },
      );
      await entered.future;
      await earn(queue, 100);
      reply.complete();
      await sending;
      expect(credits, [40, 100]);
    },
  );

  test(
    'restart before send, during request and after each acknowledgement',
    () async {
      final store = MemorySaveStore();
      await earn(open(store), 40);
      final queue = open(store);
      await earn(queue, 100);
      final original = (await queue.load())!;
      expect(original.xpDelta, 140);
      final snapshot = MemorySaveStore();
      await queue.flush<void>(
        uid: 'uid-1',
        claim: (batch) async {
          final context = queue.appContext;
          await snapshot.write(context, (await store.read(context))!);
        },
      );
      expect(await open(store).load(), isNull);
      final restarted = open(snapshot);
      await earn(restarted, 40);
      expect((await restarted.load())!.toJson(), original.toJson());
      await restarted.flush<void>(
        uid: 'uid-1',
        claim: (batch) async {
          if (batch.claimId != original.claimId) {
            throw TimeoutException('offline');
          }
        },
      );
      expect((await open(snapshot).load())!.xpDelta, 40);
    },
  );

  test('only one request while flushing, including on failure', () async {
    final queue = open(MemorySaveStore());
    await earn(queue, 40);
    var attempts = 0;
    Future<void> send(LudoPendingXpDelta batch) async {
      attempts++;
      throw TimeoutException('offline');
    }

    await Future.wait([
      for (var i = 0; i < 3; i++) queue.flush<void>(uid: 'uid-1', claim: send),
    ]);
    expect(attempts, 1);
    expect((await queue.load())!.xpDelta, 40);
  });

  test(
    'concurrent offline matches respect duration and cap boundaries',
    () async {
      final queue = open(MemorySaveStore());
      await Future.wait([
        earn(queue, 40, 0),
        earn(queue, 100, 0),
        for (var i = 0; i < 20; i++) earn(queue, 100, 20000),
      ]);
      final totals = <int>[];
      await queue.flush<void>(
        uid: 'uid-1',
        claim: (batch) async {
          totals.add(batch.xpDelta);
          expect(
            batch.matchesCompleted,
            lessThanOrEqualTo(batch.elapsedMs ~/ 20000 + 1),
          );
        },
      );
      expect(totals, [40, 2000, 100]);
    },
  );

  test(
    'account switch never sends another player’s batch or removes a new one',
    () async {
      final store = MemorySaveStore();
      await earn(open(store), 40);
      final queue = open(store);
      var sent = false;
      await queue.flush<void>(
        uid: 'other',
        claim: (_) async {
          sent = true;
        },
      );
      expect(sent, isFalse);
      await queue.flush<void>(
        uid: 'uid-1',
        claim: (_) async {
          await queue.clear();
          await queue.enqueue(
            uid: 'other',
            xpDelta: 100,
            elapsedMs: 20000,
            matchesCompleted: 1,
          );
        },
      );
      expect((await queue.load())!.xpDelta, 100);
    },
  );

  test('account deletion clears production XP even during delivery', () async {
    final queue = await LudoOfflineXpQueue.production();
    await earn(queue, 40);
    await queue.flush<void>(
      uid: 'uid-1',
      claim: (_) async {
        await earn(queue, 100);
        await clearLudoPlayerData();
        throw TimeoutException('lost reply');
      },
    );
    expect(await queue.load(), isNull);
  });

  test('legacy ownerless save binds to the first signed-in player', () async {
    final queue = open(MemorySaveStore());
    await queue.saveStore.write(
      queue.appContext,
      SaveEnvelope.create(
        context: queue.appContext,
        schemaVersion: 1,
        savedAt: DateTime.now(),
        payload: {
          'claim_id': 'legacy',
          'xp_delta': 40,
          'elapsed_ms': 0,
          'matches_completed': 1,
        },
      ),
    );
    expect((await queue.load())!.claimId, 'legacy');
    final sent = <String>[];
    await queue.flush<void>(
      uid: 'uid-1',
      claim: (batch) async {
        sent.add(batch.claimId);
      },
    );
    expect(sent, ['legacy']);
    await earn(queue, 100);
    expect((await queue.load())!.xpDelta, 100);
  });

  test('corrupt save is logged and a new match can be persisted', () async {
    final queue = open(MemorySaveStore());
    await queue.saveStore.write(
      queue.appContext,
      SaveEnvelope.create(
        context: queue.appContext,
        schemaVersion: ludoOfflineXpQueueSchemaVersion,
        savedAt: DateTime.now(),
        payload: {
          'uid': 'uid-1',
          'sent': true,
          'batches': [42],
        },
      ),
    );
    final logs = <String>[];
    ludoNetLogSinkForTest = logs.add;
    addTearDown(() => ludoNetLogSinkForTest = null);
    expect(await queue.load(), isNull);
    expect(logs.single, contains('unreadable'));
    await earn(queue, 100);
    expect((await queue.load())!.xpDelta, 100);
  });

  for (final (status, code) in [
    (401, 'ludo_authentication_required'),
    (503, 'ludo_unavailable'),
    (422, 'ludo_xp_claim_implausible'),
    (422, 'ludo_xp_claim_invalid'),
  ]) {
    test('handles $code without blocking later XP forever', () async {
      final queue = open(MemorySaveStore());
      await earn(queue, 40, 0);
      await earn(queue, 100, 0);
      final logs = <String>[];
      ludoNetLogSinkForTest = logs.add;
      addTearDown(() => ludoNetLogSinkForTest = null);
      final credits = <int>[];
      await queue.flush<void>(
        uid: 'uid-1',
        claim: (batch) async {
          if (batch.xpDelta == 40) {
            throw LudoApiException(
              statusCode: status,
              code: code,
              message: 'failure',
              diagnosticId: 'test',
            );
          }
          credits.add(batch.xpDelta);
        },
      );
      expect(logs.single, contains(code));
      if (status == 422) {
        expect(credits, [100]);
      } else {
        expect(credits, isEmpty);
        await queue.flush<void>(
          uid: 'uid-1',
          claim: (batch) async {
            credits.add(batch.xpDelta);
          },
        );
        expect(credits, [40, 100]);
      }
      expect(await queue.load(), isNull);
    });
  }
}
