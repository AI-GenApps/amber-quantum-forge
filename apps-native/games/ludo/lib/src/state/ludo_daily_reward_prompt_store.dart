/// Remembers the local day the daily reward calendar was last shown, so it
/// opens on its own at most once a day.
///
/// Same [SaveStore]/[SaveEnvelope] mechanism as `ludo_settings_store.dart`,
/// under its own [AppIdentity] so neither save ever rewrites the other.
library;

import 'package:platform_core/platform_core.dart';

import 'ludo_profile_settings.dart' show ludoDefaultSaveStore;

const ludoDailyRewardPromptSchemaVersion = 1;

final ludoDailyRewardPromptIdentity = AppIdentity(
  stableId: 'ludo_daily_reward',
  canonicalName: 'Ludo Daily Reward',
  publicTitle: 'Ludo Daily Reward',
  subtitle: 'Ludo Daily Reward',
);

class LudoDailyRewardPromptStore {
  LudoDailyRewardPromptStore({
    required this.saveStore,
    required this.appContext,
  });

  final SaveStore saveStore;
  final AppContext appContext;

  static Future<LudoDailyRewardPromptStore> production() async {
    return LudoDailyRewardPromptStore(
      saveStore: await ludoDefaultSaveStore(),
      appContext: runtimeAppContext(identity: ludoDailyRewardPromptIdentity),
    );
  }

  /// The saved `YYYY-MM-DD`, or `null` when nothing usable is saved.
  Future<String?> lastShownDay() async {
    try {
      final day = (await saveStore.read(appContext))?.payload['last_shown_day'];
      return day is String ? day : null;
    } on SaveValidationException {
      return null;
    } on FormatException {
      return null;
    }
  }

  Future<void> saveLastShownDay(
    String day, {
    DateTime Function() now = DateTime.now,
  }) async {
    await saveStore.write(
      appContext,
      SaveEnvelope.create(
        context: appContext,
        schemaVersion: ludoDailyRewardPromptSchemaVersion,
        savedAt: now(),
        payload: {'last_shown_day': day},
      ),
    );
  }
}
