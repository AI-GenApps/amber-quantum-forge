---
title: Ludo Vortex analytics and install attribution
description: Events, user properties, consent behaviour, how to read D1 and revenue per user, what the data can and cannot tell about Meta campaigns, owner setup for Firebase, AdMob and Meta, and DebugView steps for Ludo Vortex.
---

For the first `paid-ua-test` run (Meta app-install ads, India, Android). Task:
`tasks/epics/15-ludo-launch/30-analytics-and-install-attribution.md`.

Policy and Data safety wording for all of this is **pending owner approval**
(see [`ludo-data-safety.md`](ludo-data-safety.md) and
[`ludo-privacy-policy.md`](ludo-privacy-policy.md)). The hosted policy at
`/ludo/privacy` must be live **before** a build with these SDKs reaches players.

## What the data can and cannot do

- **Can:** D1 retention per install cohort, ad and purchase revenue per user,
  and a split by `install_source`: whatever `utm_source` the install link
  carries (it can be empty, so some installs have no source at all).
- **Cannot:** split installs by Meta campaign or creative inside Firebase. Meta
  encrypts that data in the install referrer, so the app stores the word
  `opaque` instead. Reading it needs server-side decryption on Meta's side, which
  is a follow-up, not part of this task. `opaque` is also only a hint: it means
  "not readable text", not "this install came from Meta".
- **So:** run **one Meta campaign at a time** for the test, and read
  creative-level installs and cost in **Meta Ads Manager**. Use Firebase for
  what happens after the install (retention, revenue) for that one campaign.

## Privacy behaviour in one place

- Users are anonymous. The Firebase **app instance id** identifies an install.
  `setUserId` is never called, and no display name, email, Firebase UID or token
  is in any event or user property.
- Anonymous product analytics (`analytics_storage`) is on in every region. There
  is no in-app switch to turn it off. Do not tell anyone there is one.
- Ad-related collection starts **only** where Google's consent check (UMP) says
  consent is **not required** in the player's region:
  - Firebase `ad_storage` and `ad_user_data` are granted;
  - the Meta SDK starts (only if `LUDO_META_APP_ID` and `LUDO_META_CLIENT_TOKEN`
    are both set);
  - the app reads the Play install referrer.
- Where consent **is** required (for example the EEA and UK), all three stay off
  whatever the player answers, refusal or acceptance.
- `ad_personalization` is never granted.
- Ads must be configured in the build. If they are not, the consent check never
  runs and none of the above starts.
- Once `ad_storage` is granted, Firebase Analytics also collects the advertising
  ID. Firebase's own SDK reads the install referrer for its install
  measurement, and the Meta SDK sends the install referrer to Meta. These are
  outside the app's own referrer read and are covered in the policy.
- Debug builds send nothing unless built with
  `--dart-define=LUDO_ANALYTICS_DEBUG=true` (see DebugView below).

## Events

All custom event names start with `ludo_`, use `snake_case`, and stay within
Firebase limits (name up to 40 characters, 25 params, param value up to 100
characters). Firebase also collects `first_open`, `session_start`,
`user_engagement`, `app_remove` and `os_update` on its own; the app does not
re-log them. `first_open` is what retention cohorts key on.

| Event | Params | When |
|---|---|---|
| `ludo_session_started` | `is_first_session` | App session starts |
| `ludo_onboarding_completed`, `ludo_onboarding_skipped` | none | Onboarding finished or skipped |
| `ludo_tutorial_step_completed` | `step` | A tutorial step is done |
| `ludo_first_session_step` | `step`: `home_reached`, `mode_chosen`, `first_roll`, `first_capture`, `match_finished`, `rematch_tapped`, `store_opened` | Funnel steps, first session only, once each |
| `ludo_match_started` | `mode`, `ruleset`, `seat_count` | A match begins |
| `ludo_match_finished` | `mode`, `ruleset`, `result` (`win`, `loss`, `completed`, `abandoned`), `duration_seconds` | A match ends. One event, no duplicate |
| `ludo_turn_timed_out` | `reason` | A turn timer runs out |
| `ludo_settings_changed` | `setting` | A setting changes |
| `ludo_room_created`, `ludo_room_joined` | `ruleset`, `seat_target` | Private room flow |
| `ludo_matchmaking_started` | `ruleset`, `seat_target` | Quick match search starts |
| `ludo_matchmaking_matched` | `ruleset`, `seat_count`, `search_seconds` | Quick match found |
| `ludo_rewarded_ad_requested`, `ludo_rewarded_ad_shown`, `ludo_rewarded_ad_completed` | `placement` (`coin` or `diamond`) | Rewarded ad funnel |
| `ludo_ad_revenue` | `value`, `currency`, `ad_platform` (`admob`), `ad_source`, `ad_format` (`rewarded`), `ad_unit_name` | AdMob's paid event for a rewarded ad. Also fires if the ad is closed early. AdMob may only allow this for approved accounts |
| `ludo_purchase_started` | `product_id` | Purchase flow opened for a product |
| `ludo_purchase_completed` | `product_id`, `value`, `currency` | Purchase succeeded (numeric price from RevenueCat) |
| `ludo_purchase_failed` | `product_id`, `reason` | Purchase failed. Does **not** fire when the player cancels |

Where the funnel steps fire (first session only, once each): `home_reached`
when the lobby opens; `mode_chosen` from the first `ludo_match_started`,
`ludo_room_created`, `ludo_room_joined` or `ludo_matchmaking_started`, so the
lobby's Play now, the setup page's Start and every online route all count;
`first_roll` and `first_capture` for the human's own seat on the board;
`match_finished` from the first non-abandoned `ludo_match_finished`;
`rematch_tapped` on the results screen's "Play again" button; `store_opened`
when the lobby's Store button opens the store. A rematch does not emit a new
`ludo_match_started`.

Never sent by the client: `ludo_bot_fill_triggered` (the server reports bot
fills). Firebase's standard `purchase` event is off by default
(`LUDO_FIREBASE_LOG_PURCHASE`).

**Do not sum `ad_impression` and `ludo_ad_revenue`.** If AdMob is linked to
Firebase (owner step below), Firebase logs its own `ad_impression` for the same
impressions. The app's revenue event is the separate custom `ludo_ad_revenue`
so the two can be compared but never added.

**Purchase revenue has exactly one source:** `ludo_purchase_completed` (`value`
and `currency`). Firebase may also log its own `in_app_purchase` on Android; use
it only as a cross-check, never add it to `ludo_purchase_completed`. Meta gets
one purchase per transaction: Meta's automatic purchase logging is controlled in
the Meta dashboard, and the app's explicit purchase mirror to Meta is **off by
default** (`LUDO_META_LOG_PURCHASE`).

## User properties

| Property | Value | Set |
|---|---|---|
| `install_source` | `utm_source` from the Play Install Referrer, cut to 36 characters | Once per install, only where consent is not required |
| `install_campaign` | `utm_campaign`, cut to 36 characters | Same |
| `install_content` | `utm_content`, cut to 36 characters | Same |

Only these three keys are stored. For Meta app-install ads the referrer is an
encrypted payload or contains a click identifier; the app then stores the word
`opaque` for that value. There is no raw fallback. `install_source` is whatever
the install link says (it may be a Meta host name, another word, or empty): do
not assume a particular value, and read what the first test installs actually
produce. `install_content` = `opaque` is a second hint that an install may be
from a Meta ad, not proof; Meta installs cannot be split further in Firebase
(see above).

The properties arrive a moment after `first_open`, so use each user's latest
value, not the `first_open` row's value (the sample query does).

Firebase limits: property name 24 characters, value 36 characters, 25 properties
per app.

## Meta events

The Meta SDK logs app install and app activation itself. The app mirrors only:
match completed (`ludo_match_finished`), first tutorial completed, and first
rewarded ad completed. The SDK is off unless both `LUDO_META_APP_ID` and
`LUDO_META_CLIENT_TOKEN` are set at build time **and** the consent check says
consent is not required.

## Reading the numbers

### D1 retention (Firebase console)

1. Firebase console, Analytics, **Retention**: day 1 retention by cohort date.
2. Register `install_source`, `install_campaign` and `install_content` as
   **user-scoped** custom dimensions first (owner setup below). They can take up
   to 24 hours to show.
3. Read D1 per cohort. Read the playbook gate in
   `.claude/skills/paid-ua-test/SKILL.md` before judging the test.

### D1 and revenue per user (BigQuery)

Needs the BigQuery export linked **before** the test starts (no backfill, see
owner setup). Data lands in `analytics_<property id>.events_YYYYMMDD` (daily)
and `events_intraday_*`. The query reads daily tables only.

**NOT RUN against data.** This query has been parsed with sqlglot (BigQuery
dialect) but never executed. Replace `PROJECT` and `PROPERTY_ID`, run it on a
small date range, and check the first rows by hand before trusting any total.

How it works:

- `event_date` in the export is in the **property's reporting time zone**, so
  "D1" means the next calendar day in that time zone, not 24 hours.
- A user is active on a day if they have `session_start` or `user_engagement`
  that day.
- Cohorts that have not matured are excluded: an install day counts only when
  the following day is in a complete daily table (`install_date < last_complete`).
- Ad revenue comes only from `ludo_ad_revenue`. Purchase revenue comes only from
  `ludo_purchase_completed`. `ad_impression`, `in_app_purchase` and `purchase`
  are never read. Revenue is in each event's own currency, so it is grouped by
  currency and never added across currencies.

```sql
-- D1 and revenue per install, by install source, campaign and creative. NOT RUN.
DECLARE start_date STRING DEFAULT '20261220';
DECLARE end_date   STRING DEFAULT '20261231';
DECLARE last_complete DATE DEFAULT (
  SELECT MAX(PARSE_DATE('%Y%m%d', _TABLE_SUFFIX))
  FROM `PROJECT.analytics_PROPERTY_ID.events_*`
  WHERE _TABLE_SUFFIX BETWEEN start_date AND end_date
);

WITH events AS (
  SELECT * FROM `PROJECT.analytics_PROPERTY_ID.events_*`
  WHERE _TABLE_SUFFIX BETWEEN start_date AND end_date
),
installs AS (
  SELECT user_pseudo_id, MIN(PARSE_DATE('%Y%m%d', event_date)) AS install_date
  FROM events
  WHERE event_name = 'first_open'
    -- first_open rows from an app UPDATE (a user who had the app before analytics
    -- was added) are not new installs. NOT CONFIRMED: check the first export that
    -- update_with_analytics is the key GA4 writes and that these rows look right.
    AND NOT EXISTS (
      SELECT 1 FROM UNNEST(event_params) AS ep
      WHERE ep.key = 'update_with_analytics' AND ep.value.int_value = 1
    )
  GROUP BY user_pseudo_id
),
-- install_* arrive after first_open, so take each user's latest value from any event.
props AS (
  SELECT
    e.user_pseudo_id,
    ARRAY_AGG(IF(up.key = 'install_source', up.value.string_value, NULL) IGNORE NULLS
              ORDER BY e.event_timestamp DESC LIMIT 1)[SAFE_OFFSET(0)] AS source,
    ARRAY_AGG(IF(up.key = 'install_campaign', up.value.string_value, NULL) IGNORE NULLS
              ORDER BY e.event_timestamp DESC LIMIT 1)[SAFE_OFFSET(0)] AS campaign,
    ARRAY_AGG(IF(up.key = 'install_content', up.value.string_value, NULL) IGNORE NULLS
              ORDER BY e.event_timestamp DESC LIMIT 1)[SAFE_OFFSET(0)] AS creative
  FROM events AS e, UNNEST(e.user_properties) AS up
  WHERE up.key IN ('install_source', 'install_campaign', 'install_content')
  GROUP BY e.user_pseudo_id
),
active_days AS (
  SELECT DISTINCT user_pseudo_id, PARSE_DATE('%Y%m%d', event_date) AS active_date
  FROM events
  WHERE event_name IN ('session_start', 'user_engagement')
),
d1 AS (
  SELECT DISTINCT i.user_pseudo_id
  FROM installs AS i
  JOIN active_days AS a
    ON a.user_pseudo_id = i.user_pseudo_id
   AND a.active_date = DATE_ADD(i.install_date, INTERVAL 1 DAY)
),
per_user AS (  -- one row per matured install, so joins cannot multiply revenue
  SELECT
    i.user_pseudo_id,
    IFNULL(p.source, '(none)') AS source,
    IFNULL(p.campaign, '(none)') AS campaign,
    IFNULL(p.creative, '(none)') AS creative,
    d1.user_pseudo_id IS NOT NULL AS d1_active
  FROM installs AS i
  LEFT JOIN props AS p USING (user_pseudo_id)
  LEFT JOIN d1 USING (user_pseudo_id)
  WHERE i.install_date < last_complete
),
revenue AS (
  SELECT
    user_pseudo_id,
    IF(event_name = 'ludo_ad_revenue', 'ad', 'iap') AS kind,
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'currency') AS currency,
    COALESCE(
      (SELECT value.double_value FROM UNNEST(event_params) WHERE key = 'value'),
      (SELECT value.float_value FROM UNNEST(event_params) WHERE key = 'value'),
      (SELECT CAST(value.int_value AS FLOAT64) FROM UNNEST(event_params) WHERE key = 'value'),
      0) AS amount
  FROM events
  WHERE event_name IN ('ludo_ad_revenue', 'ludo_purchase_completed')
),
cohort AS (  -- source, campaign and creative are never NULL here, so the joins below are NULL-safe
  SELECT
    source,
    campaign,
    creative,
    COUNT(*) AS installs,
    COUNTIF(d1_active) AS d1_active,
    SAFE_DIVIDE(COUNTIF(d1_active), COUNT(*)) AS d1_retention
  FROM per_user
  GROUP BY source, campaign, creative
),
cohort_revenue AS (
  SELECT
    u.source,
    u.campaign,
    u.creative,
    r.currency,
    SUM(IF(r.kind = 'ad', r.amount, 0)) AS ad_revenue,
    SUM(IF(r.kind = 'iap', r.amount, 0)) AS purchase_revenue
  FROM per_user AS u
  JOIN revenue AS r USING (user_pseudo_id)
  GROUP BY u.source, u.campaign, u.creative, r.currency
)
SELECT
  c.source,
  c.campaign,
  c.creative,
  c.installs,
  c.d1_active,
  c.d1_retention,
  r.currency,
  SAFE_DIVIDE(r.ad_revenue, c.installs) AS ad_revenue_per_install,
  SAFE_DIVIDE(r.purchase_revenue, c.installs) AS purchase_revenue_per_install
FROM cohort AS c
LEFT JOIN cohort_revenue AS r USING (source, campaign, creative)
ORDER BY c.installs DESC, r.currency;
```

Remember: for Meta installs `campaign` and `creative` will often read `opaque`
(see "What the data can and cannot do"), and `source` is whatever the link says.
Use this query to compare sources and for the one running campaign, not to rank
creatives.

Revenue is "revenue to date" for the matured installs, not D1 revenue. AdMob
revenue can be corrected later (invalid traffic), so treat it as an estimate.

## Owner setup

### Firebase

1. Firebase console, project **w3dev-games**, Project settings, Integrations:
   enable Google Analytics for the project. Confirm data collection is on for
   the Android app `app.w3dev.ludo`.
2. Re-download `google-services.json` (it now carries the Analytics app id),
   base64-encode it, and update the secret `LUDO_GOOGLE_SERVICES_JSON` in the
   `games-ludo-release` environment. The file stays gitignored; never commit it.
3. **Required:** link the BigQuery export (Project settings, Integrations,
   BigQuery) and enable the daily export **before the test starts**. There is
   no backfill: events from before the link are not exported. The SQL above and
   per-user revenue need it.
4. Analytics, Custom definitions:
   - user-scoped: `install_source`, `install_campaign`, `install_content`;
   - event-scoped: `mode`, `result`, `step`, `placement`, `product_id`, `reason`
     (so these params show in reports; they are in BigQuery either way).

### AdMob

1. AdMob, app `app.w3dev.ludo`, App settings, Linked services: link the Firebase
   project. This makes ad revenue appear in Firebase and on user cohorts.
2. Check with AdMob that impression-level ad revenue is allowed for this
   account. The app logs `ludo_ad_revenue` from AdMob's paid event, and AdMob
   may only allow this for approved accounts. If it is not allowed, per-user ad
   revenue will be empty or approximate.
3. See [`ludo-revenuecat-admob-runbook.md`](ludo-revenuecat-admob-runbook.md) for
   the other values the build needs (`LUDO_ADMOB_*`, `REVENUECAT_API_KEY`).

### Meta

1. Create a Meta developer app for Android package `app.w3dev.ludo`. The
   launcher activity class name is `app.w3dev.ludo.MainActivity`. Add the key
   hashes for the upload key and for the Play app signing key.
2. Copy the **App ID** (Settings, Basic) and the **Client token** (Settings,
   Advanced).
3. In GitHub, environment `games-ludo-release`: variable `LUDO_META_APP_ID` and
   secret `LUDO_META_CLIENT_TOKEN`. The release workflow warns when either is
   missing; the build still succeeds, but the Meta SDK stays off.
4. Optional build values (variables, no warning when unset):
   `LUDO_FIREBASE_LOG_PURCHASE` (log Firebase's standard `purchase`; leave unset
   unless a device check shows revenue is missing) and `LUDO_META_LOG_PURCHASE`
   (explicit purchase mirror to Meta; leave unset unless Meta's automatic
   purchase logging is off in the dashboard).
5. Add the app to the ad account and set the app-install optimization event in
   Events Manager. Check Meta's automatic purchase logging setting in the
   dashboard.
6. Do not paste the client token into chat, docs or issues.

Ad spend is a separate decision: gate 1 of `paid-ua-test`.

## DebugView check (physical Android device)

DebugView shows events live from one device and never mixes with the
production stream. A debug build sends nothing unless it is built with the debug
switch.

1. Build and run a debug build with the switch, from the repo root:
   `LUDO_ANALYTICS_DEBUG=true bun run games:run -- --app ludo --device-id <id>`
   (physical devices only; emulators return `NOT RUN`). `games:run` reads the
   Ludo build settings from the environment and forwards them as
   `--dart-define` (`LUDO_ANALYTICS_DEBUG`, the Meta ids, the purchase
   switches); the value must be exactly `true` or `false`. Set `LUDO_META_APP_ID`
   and `LUDO_META_CLIENT_TOKEN` the same way to test Meta. A failed run has the
   token and the RevenueCat key redacted from its error output. Debug builds use
   Google's sample ad units, so the consent check runs.
2. Turn debug mode on for the debug package:
   `adb shell setprop debug.firebase.analytics.app app.w3dev.ludo.debug`
3. Firebase console, Analytics, **DebugView**, pick the device.
4. Play one local match and watch one rewarded ad. Expect `first_open`,
   `ludo_session_started`, `ludo_match_started`, `ludo_match_finished` and a
   `ludo_ad_revenue` with `value`, `currency` and `ad_platform`. If AdMob is
   linked, a separate `ad_impression` may also appear; do not add them.
5. Referrer test: install from a Play internal-test link with
   `&referrer=utm_source%3Dmeta%26utm_campaign%3Dtest%26utm_content%3Dcreative1`.
   An `adb` install-referrer broadcast does not work with the Play Install
   Referrer service, so do not use it. Check that `install_source`,
   `install_campaign` and `install_content` show up as user properties. Use a
   device whose region does not require consent, or the referrer is not read.
6. One license-tester purchase: check one `ludo_purchase_completed` with `value`
   and `currency`, note whether Firebase also logged `in_app_purchase`, and
   check Meta Events Manager, Test events, for exactly one purchase event.
7. Meta: Events Manager, Test events, with real Meta ids in the build: expect the
   install or activate event and the mirrored match completed event.
8. Turn DebugView off when done:
   `adb shell setprop debug.firebase.analytics.app .none.`
9. Save screenshots under `.agents/resources/<date>/ludo-vortex-analytics/`.

## Open device checks

These need a physical Android device and cannot be settled from code:

1. Whether Firebase logs its own `in_app_purchase` for one license-tester
   purchase, and that Meta shows exactly one purchase.
2. What a real Meta test install puts in the referrer: which of
   `install_source`, `install_campaign` and `install_content` are readable and
   which read `opaque`. Do not assume; record it.
3. Whether AdMob allows impression-level revenue for this account (the
   `ludo_ad_revenue` event carries a non-zero value).
4. That the merged release manifest declares `AD_ID` exactly once.
5. The first real run of the SQL against exported data.
