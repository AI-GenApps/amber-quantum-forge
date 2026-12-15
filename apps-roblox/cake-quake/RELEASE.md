# Wobblecake!

Internal package slug: `cake-quake`

## Store listing

**Title:** Wobblecake!

**Short description:** Stack forever, earn a crown every eight layers, and race live rival towers.

**Description:** Stack cakes without a finish line. Every eight successful layers earns a crown and coins, then the tower keeps climbing until one miss topples it. Choose a bakery theme, beat your saved best, and race up to five live rival towers in your current server. Touch, click, Space, or controller A to drop. Best stack, coins, and theme unlocks save to this Roblox experience; rival towers are server-local.

**Supported input:** Touch on mobile and tablets, mouse click or Space on desktop, and controller A where supported by the Roblox client. Platform availability follows Roblox's client support; this slice has not been playtested on every device.

## What this build includes

- An endless tower run, with a crown and coin reward every eight successful placements.
- Server timed horizontal movement that gets faster as the tower grows.
- Eight data-driven bakery themes with saved ownership and equipped theme selection.
- Placement feedback for perfect drops, ordinary landings, close saves, and a topple.
- A retry loop that keeps the run best and crown count in Roblox progression storage.
- A shared server milestone and celebration every twelve successful landings.
- Up to five visible same-server rival towers with a bounded twelve-layer render window.
- Roblox Chat and PlayerList enabled; the game uses platform chat and adds no custom chat.
- A client side slow motion replay of the recent ending from the current run.

Best stack, coins, crown count, and theme unlocks are saved through Roblox DataStore progression. Shared team landings and rival towers live only in the active server and reset when the player leaves.

## Progression and commerce

- Player profiles, daily claim streaks, and processed purchase receipts use Roblox DataStore. The global best leaderboard uses Roblox OrderedDataStore.
- The common progression service grants 500 coins through `ProcessReceipt` with durable purchase-ID deduplication and applies the 2× earnings pass to server-earned coins.
- `COIN_BUNDLE_PRODUCT_ID` and `DOUBLE_EARN_PASS_ID` are both `0` placeholders. Marketplace purchase controls remain disabled until Roblox IDs are configured.
- Studio progression uses isolated in-memory storage. Before release, enable production DataStore access and verify first claims, same-day duplicate claims, one-time receipts, pass ownership, and best-score publication on a published test server.

## Replay and clip boundary

The in experience replay recreates gameplay in the local scene from the recent stack positions. It is not a video file and does not record, export, upload, or share clips. It ends when the player leaves the experience. This build does not call Roblox CaptureService. Roblox's video capture API, when an experience chooses to use it, limits a recording to 30 seconds and mutes user voices; gallery access and sharing are separate, user prompted flows. See [CaptureService](https://create.roblox.com/docs/reference/engine/classes/CaptureService).

## Audience and publication checklist

The intended audience is ages 9–10, within Roblox Select's 9–15 account tier. The planned content maturity is Minimal, subject to the completed questionnaire and Roblox review. Roblox Select can access Minimal, Mild, and Moderate (9+) experiences. Self-declared Select accounts have chat off; chat is gradually introduced to age-checked Select accounts with safeguards. This game has no custom chat, user created text, external contact prompt, or gameplay requirement to talk to other players.

Before a public release for users under 16:

- Keep the creator account in good standing and age checked.
- Complete creator verification and enable two step verification.
- Complete the Content Ratings Questionnaire accurately for the most mature content players can encounter.
- Satisfy the current publishing fee or subscription requirement.
- Pass Roblox's under 16 evaluation, including a safety review and the required 100 unique highly engaged, age checked 16+ plays in a 60 day window.

See [Roblox Kids and Select](https://create.roblox.com/docs/production/publishing/kids-and-select) and [Content ratings](https://create.roblox.com/docs/production/promotion/content-ratings) before publishing. Account age, regional availability, and parental controls determine each player's access. The game does not rely on chat and does not ask players for personal information.

## Discovery and onboarding plan

Roblox's [Discovery guide](https://create.roblox.com/docs/discovery) says Home recommendations use per player behavior from players who arrive through Recommended for You. The guide lists play through, first play bounce, play days, playtime, qualified sessions, intentional co-play, and spending signals. It also says a custom thumbnail is required for Home recommendation impressions, and recommends original, accurate metadata that matches the game.

For this experience:

- Use an original cake tower thumbnail that shows the continuing stack and crown milestone.
- Keep the title, description, icon, and gameplay consistent; do not lead with Robux, giveaways, or unrelated keywords.
- Put the drop action and next layer goal on screen immediately.
- Keep the opening drops forgiving, then make overlap and tower balance matter as the stack grows.
- Track first drop, stack of three, first crown, and replay after a miss with Roblox AnalyticsService only in published servers. No rival names, chat content, or custom identifiers are sent as fields; Roblox AnalyticsService receives the player context for its built-in aggregation. The funnel's steps stay in order; Roblox treats skipped funnel steps as completed, so the crown and post-miss replay steps only follow the earlier milestones.

The Creator Hub's [onboarding guide](https://create.roblox.com/docs/production/game-design/onboarding) recommends teaching essential controls, reaching the fun quickly, and iterating against onboarding completion and Day 1 retention. Review the funnel alongside Day 1 and Day 7 retention, average session length, and acquisition source after updates. Do not treat longer playtime as success if players are confused or stuck.

## Why Wobblecake!

The choice between the three early concepts was a design comparison, not a market test.

| Concept | Design tradeoff |
| --- | --- |
| Cloud Pop | One tap launches a giant bubble toward a moving cloud hoop to catch a tiny weather creature or burst into a funny shape. The surprise payoff is clear, while repeated timing and balance skill are less central. |
| Doodle Dash Delivery | One swipe draws a short-lived path for a tiny courier to roll a parcel to its target. The path gesture and route result add more to explain in the first session. |
| Wobblecake! | One drop action, visible timing and balance, and a repeating eight-layer crown milestone. Each placement produces an immediate result that is easy to understand in a short session. |

Wobblecake! is the current selection because its core loop can be understood from one action and one visible result. The alternatives have not been prototyped or compared with player data; these tradeoffs are hypotheses to check in playtests.

## Research notes

- Roblox's [2026 Replay](https://about.roblox.com/newsroom/2026/12/the-2026-roblox-replay-what-players-searched-wore-and-watched-and-what-comes-next) reports that the average player tried about 18 new games and played about 26 games per month, across four or more genres. It supports clear genre and gameplay cues for exploration; it does not show that any one concept will retain players.
- Roblox's [Creator Spotlight on 99 Nights in the Forest](https://devforum.roblox.com/t/creator-spotlight-the-story-behind-99-nights-in-the-forest/4036940) describes a small team shipping a focused game quickly, iterating, and recommending early feedback and observing where players actually get stuck. We use that as a process lesson: validate the first minute and improve it before expanding systems.
- ROLearn's [82 day Top Trending chart study](https://rolearn.dev/insights/how-games-reach-roblox-trending-page/) recorded 1,111 games from September 14 to December 4, 2026, with a median of eight days on the chart and a median entrant age of 37 days. ROLearn says Roblox has not published the ranking formula; its observations cannot reveal Roblox's recommendation signals, causal chart effects, retention, or spending. The study also has limited coverage for smaller games. Treat it as a snapshot of a fast moving chart, not a launch threshold or a promise of discovery.
- Roblox's [AnalyticsService reference](https://create.roblox.com/docs/reference/engine/classes/AnalyticsService) documents the onboarding funnel API. The [funnel guide](https://create.roblox.com/docs/production/analytics/funnel-events) explains that skipped steps are considered complete. This is why the telemetry only logs monotonic onboarding milestones.

## Release status

This repository contains a Roblox Studio slice. The listing copy and local game rules are not evidence that the experience has passed Roblox moderation, creator eligibility checks, platform QA, or publication review.

Roblox requires the experience to be public before private servers can be enabled. Private-server setup remains a publication follow-up; no live experience settings were changed for this task.

Before enabling purchases, set both marketplace IDs and verify developer-product receipt retries and pass ownership in a published test server. Production DataStore and OrderedDataStore access also needs an end-to-end check after publication.
