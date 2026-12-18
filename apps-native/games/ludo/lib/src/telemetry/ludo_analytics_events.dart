/// The one place that lists every analytics event Ludo may send to Firebase,
/// and the exact parameter keys each may carry (task 30).
///
/// Everything that reaches the network goes through [sanitizeLudoEvent], so a
/// new event or parameter cannot leave the device until it is added here, and
/// the privacy test iterates this registry. No entry may ever carry a display
/// name, email, Firebase UID, token, room code, ticket or match id, or any
/// free text: every value is a fixed vocabulary word, a count, a duration, a
/// store product id or an amount of money.
library;

/// Firebase limits (event names 40 chars, 25 params, string values 100).
const ludoMaxEventNameLength = 40;
const ludoMaxEventParams = 25;
const ludoMaxParamValueLength = 100;

/// Firebase user property limits (names 24 chars, values 36 chars).
const ludoMaxUserPropertyNameLength = 24;
const ludoMaxUserPropertyValueLength = 36;

/// Names of the user properties this app may set.
const ludoUserPropertyInstallSource = 'install_source';
const ludoUserPropertyInstallCampaign = 'install_campaign';
const ludoUserPropertyInstallContent = 'install_content';

/// The only user properties the app may set (anonymous install attribution).
const ludoAllowedUserProperties = <String>{
  ludoUserPropertyInstallSource,
  ludoUserPropertyInstallCampaign,
  ludoUserPropertyInstallContent,
};

/// Our own paid-ad revenue event. Not named `ad_impression`: with the AdMob
/// link Firebase logs `ad_impression` automatically, and a manual one would
/// count every paid ad twice.
const ludoAdRevenueEvent = 'ludo_ad_revenue';

/// Firebase's standard purchase event (only with `LUDO_FIREBASE_LOG_PURCHASE`).
const ludoStandardPurchaseEvent = 'purchase';

/// Every event the app may emit -> the parameter keys it may carry.
///
/// 10 reused task 12/26 events (`ludo_bot_fill_triggered` has no client
/// emitter: the server reports `bot_filled`), 9 new `ludo_` events, the custom
/// `ludo_ad_revenue` and Firebase's standard `purchase`: 21 in total, under the 24 budget.
const ludoAnalyticsEvents = <String, Set<String>>{
  // Reused (task 12 / 26). Their field names are mapped from the shared
  // platform_core allow-list names (action, rule_version, score, ticks) onto
  // readable parameter names by [ludoLegacyParamNames].
  'ludo_onboarding_completed': <String>{},
  'ludo_onboarding_skipped': <String>{},
  'ludo_match_started': {'mode', 'ruleset', 'seat_count'},
  'ludo_match_finished': {'mode', 'ruleset', 'result', 'duration_seconds'},
  'ludo_turn_timed_out': {'reason'},
  'ludo_settings_changed': {'setting'},
  'ludo_room_created': {'ruleset', 'seat_target'},
  'ludo_room_joined': {'ruleset', 'seat_target'},
  'ludo_matchmaking_started': {'ruleset', 'seat_target'},
  'ludo_matchmaking_matched': {'ruleset', 'seat_count', 'search_seconds'},
  // New (task 30).
  'ludo_session_started': {'is_first_session'},
  'ludo_tutorial_step_completed': {'step'},
  'ludo_first_session_step': {'step'},
  'ludo_rewarded_ad_requested': {'placement'},
  'ludo_rewarded_ad_shown': {'placement'},
  'ludo_rewarded_ad_completed': {'placement'},
  'ludo_purchase_started': {'product_id'},
  'ludo_purchase_completed': {'product_id', 'value', 'currency'},
  'ludo_purchase_failed': {'product_id', 'reason'},
  // Paid-ad revenue (custom) and Firebase's standard purchase event.
  ludoAdRevenueEvent: {
    'value',
    'currency',
    'ad_platform',
    'ad_source',
    'ad_format',
    'ad_unit_name',
  },
  ludoStandardPurchaseEvent: {'value', 'currency', 'transaction_id'},
};

/// How the shared `platform_core` field names used by the reused events map
/// onto the parameter names sent to Firebase, per event. Fields not listed
/// for an event are dropped (for example the winning seat index).
const ludoLegacyParamNames = <String, Map<String, String>>{
  'ludo_match_started': {
    'action': 'mode',
    'rule_version': 'ruleset',
    'score': 'seat_count',
  },
  'ludo_match_finished': {
    'action': 'mode',
    'rule_version': 'ruleset',
    'result': 'result',
    'ticks': 'duration_seconds',
  },
  'ludo_turn_timed_out': {'reason': 'reason'},
  'ludo_settings_changed': {'action': 'setting'},
  'ludo_room_created': {'rule_version': 'ruleset', 'score': 'seat_target'},
  'ludo_room_joined': {'rule_version': 'ruleset', 'score': 'seat_target'},
  'ludo_matchmaking_started': {
    'rule_version': 'ruleset',
    'score': 'seat_target',
  },
  'ludo_matchmaking_matched': {
    'rule_version': 'ruleset',
    'score': 'seat_count',
    'ticks': 'search_seconds',
  },
};

/// Returns the parameters that may be sent for [name], or `null` when [name]
/// is not a registered event (the caller must then send nothing).
///
/// Keys outside the event's allow-list are dropped, `bool` becomes `1`/`0`
/// (Firebase accepts only strings and numbers), strings are cut to Firebase's
/// 100 character limit, and non-finite numbers and other types are dropped.
Map<String, Object>? sanitizeLudoEvent(
  String name,
  Map<String, Object?> params,
) {
  final allowed = ludoAnalyticsEvents[name];
  if (allowed == null || name.length > ludoMaxEventNameLength) return null;
  final safe = <String, Object>{};
  for (final entry in params.entries) {
    if (!allowed.contains(entry.key)) continue;
    final value = _sanitizeParamValue(entry.value);
    if (value == null) continue;
    safe[entry.key] = value;
    if (safe.length >= ludoMaxEventParams) break;
  }
  return safe;
}

Object? _sanitizeParamValue(Object? value) {
  if (value is bool) return value ? 1 : 0;
  if (value is int) return value;
  if (value is double) return value.isFinite ? value : null;
  if (value is String) {
    return value.length <= ludoMaxParamValueLength
        ? value
        : value.substring(0, ludoMaxParamValueLength);
  }
  return null;
}

/// Truncates a user property value to Firebase's 36 character limit.
String clipUserPropertyValue(String value) =>
    value.length <= ludoMaxUserPropertyValueLength
    ? value
    : value.substring(0, ludoMaxUserPropertyValueLength);
