import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_auth_controller.dart';
import 'package:ludo/src/state/ludo_offline_xp_queue.dart';
import 'package:ludo/src/state/ludo_player_data.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';

import '../net/ludo_account_fakes.dart';

void main() {
  test(
    'a sign-out racing token acquisition cannot send XP as the new guest',
    () async {
      final h = AccountHarness();
      final queue = await LudoOfflineXpQueue.production();
      addTearDown(queue.clear);
      final wallet = LudoWalletState(
        gateway: h.gateway,
        authController: h.controller,
      );
      await h.controller.ensureGameToken();
      await queue.enqueue(
        uid: 'guest-1',
        xpDelta: 100,
        elapsedMs: 20000,
        matchesCompleted: 1,
      );
      final sending = wallet.flushXp(queue, 'guest-1');
      await h.controller.signOut();
      await sending;
      expect(h.controller.state?.uid, 'guest-2');
      expect(h.server.requests, isNot(contains('POST xp/claim')));
      expect((await queue.load())!.xpDelta, 100);
    },
  );

  test(
    'confirmed deletion clears pending claims before another guest signs in',
    () async {
      final h = AccountHarness();
      final controller = LudoAuthController(
        gateway: h.gateway,
        firebaseAuth: h.auth,
        googleSignIn: h.google,
        onAccountReplaced: clearLudoPlayerData,
      );
      await controller.ensureGameToken();
      final queue = await LudoOfflineXpQueue.production();
      await queue.enqueue(
        uid: 'guest-1',
        xpDelta: 100,
        elapsedMs: 20000,
        matchesCompleted: 1,
      );
      await controller.deleteAccount();
      expect(controller.state?.uid, 'guest-2');
      expect(await queue.load(), isNull);
    },
  );
}
