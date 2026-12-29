/// What this device keeps on behalf of the signed-in player, dropped when
/// another player takes over (switch, sign out, account deletion).
///
/// The profile name and avatar, the settings and a saved local match belong
/// to the device and are kept.
library;

import 'ludo_equip_store.dart';
import 'ludo_offline_xp_queue.dart';

/// XP queued while offline must not be claimed by the next player, and their
/// inventory may not include the previous one's equipped themes.
Future<void> clearLudoPlayerData({bool preserveUnbound = false}) async {
  final queue = await LudoOfflineXpQueue.production();
  if (preserveUnbound) {
    await queue.clearBound();
  } else {
    await queue.clear();
  }
  await (await LudoEquipStore.production()).save(const {});
}

Future<void> bindLudoPlayerXp(String uid) async {
  final queue = await LudoOfflineXpQueue.production();
  await queue.bindUnowned(uid);
}
