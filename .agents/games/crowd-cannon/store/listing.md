# Glimmerhorn store listing copy (milestone R3)

Ready-to-paste text for every store, written against the real game (60 levels in 4 worlds, offline play, a daily challenge, an optional account that syncs
progress, a global daily leaderboard in the apps, no ads, no in-app purchases). Publisher and developer name everywhere: **ZyberStudio**. Free. iPhone only
(no iPad). Playgama is ON HOLD (synthesised SFX, see `release-portals.md`), so it has no copy here.

Character counts below were measured by script on the exact text in the code blocks (every character, including spaces and line breaks; no emoji).
Every store limit given in the brief was asserted when this file was written: nothing exceeds its limit.

## URLs

| Use | URL |
|---|---|
| Marketing / website | `https://mobile-games-backend.vercel.app/glimmerhorn` |
| Privacy policy | `https://mobile-games-backend.vercel.app/glimmerhorn/privacy` |
| Support | `https://mobile-games-backend.vercel.app/glimmerhorn/support` |
| Account deletion (Play requires it) | `https://mobile-games-backend.vercel.app/glimmerhorn/delete-account` |
| Contact email (OPEN QUESTION, see below) | `support@games.w3dev.app` |

## Apple App Store (iPhone only)

| Field | Limit | Count | Value |
|---|---:|---:|---|
| Name | 30 | 24 / 30 | Glimmerhorn: Gate Cannon |
| Subtitle | 30 | 27 / 30 | Multiply glims, topple Murk |
| Promotional text | 170 | 151 / 170 | see below |
| Keywords | 100 | 96 / 100 | see below |
| Description | 4000 | 2929 / 4000 | see below |
| What's New (1.0) | 4000 | 364 / 4000 | see below |
| Support URL | | | `https://mobile-games-backend.vercel.app/glimmerhorn/support` |
| Privacy Policy URL | | | `https://mobile-games-backend.vercel.app/glimmerhorn/privacy` |
| Marketing URL | | | `https://mobile-games-backend.vercel.app/glimmerhorn` |
| Primary category | | | Games, subcategory **Action** |
| Secondary category | | | Games, subcategory **Casual** |
| Age rating | | | 9+ (see `compliance.md`) |
| Price | | | Free; no in-app purchases |
| Copyright | | | `2026 ZyberStudio` |

The name keeps "Glimmerhorn" first, so the home-screen name (`CFBundleDisplayName`, "Glimmerhorn") and the store name agree on the brand. Keywords repeat no
word of the name or subtitle (checked), use no spaces after the commas, and leave out "game" and "free" (Apple ignores them).

Promotional text (can be changed without a new build):
```text
Slide the horn, send your glims through x2 and x3 gates and topple the Murk spire. 60 levels and a new daily challenge every day. No ads, no purchases.
```

Keywords:
```text
tower,defence,arcade,offline,lantern,crowd,swipe,casual,strategy,champions,daily,upgrade,fantasy
```

Description:
```text
Blow the horn. Light the way. Topple the Murk.

You are the keeper of the Glimmerhorn, a brass horn-cannon on a lantern hill. Every blast is a stream of glims, tiny lantern sprites. Slide the horn with one thumb, steer the stream through gates that multiply it, and watch a trickle of glims turn into a glowing flood that washes over the Murk and brings down its spire.

HOW IT PLAYS
• Slide the horn left and right. It fires on its own, so the only skill is where you stand.
• Light-gates multiply your glims (x2, x3, x4) or add a bonus pool. Toll gates and halving gates take some away, so choose your lane with care.
• Every glim cancels one piece of Murk. Hulks and Wardens soak up whole crowds before they fall.
• Topple the spire at the top of the hill before the Murk reaches your horn, and win up to three stars on every level.

60 LEVELS, FOUR WORLDS
Travel from Mossglow Meadows through Cinder Quarry and Drowned Reach to Frostspire Crown. Each level teaches one new idea: pool gates, moving gates, prism splitters that fan your stream out, and dark barriers that swallow glims. Boss levels bring the Warden and a spire with a few tricks of its own.

LANTERN SWAP
From level 10, your horn can switch between warm and cool light. A glim keeps the colour it was fired with, and only gates of that colour (or colourless gates) change it. Feed the right gate, dodge the toll of the other colour, and time your swaps.

CALL A CHAMPION
Fight and the charge meter fills. When it glows, call a champion to turn the battle:
• Kiln Golem stomps the Murk and pounds the spire.
• Lumen Weaver blooms forty glims at once and doubles your fire rate for a few seconds.
• Sunlance Knight charges through the Murk for one enormous blow.
• Hush Bell freezes every Murk nearby, then tolls to hurt them all.
• Gale Heron zaps the Murk nearest your horn, again and again.

GROW YOUR HILL
Spend the coins you earn on four upgrade tracks (horn speed, glim hardiness, muster size and charge rate) and build up the Lantern Isle between battles. Eight buildings with five levels each give small, steady bonuses. Unlock champions, and pick one of three cannon finishes: Brass, Verdigris or Moonsilver.

A NEW CHALLENGE EVERY DAY
Clear level 5 to open the daily challenge: one seeded level a day for everyone, one scored try, unlimited practice, and a streak that pays more the longer you keep it. In the app, your daily score goes onto a global leaderboard.

PLAY YOUR WAY
• Works fully offline. All 60 levels, upgrades and the daily challenge need no connection.
• Optional sign-in with Apple or Google keeps a cloud copy of your progress, so you can pick up on another device.
• Free to play, with no ads and no in-app purchases. Coins and gems are earned by playing.
• One thumb, portrait, short sessions. Pause any time and come back later.

Glimmerhorn is made by ZyberStudio. Questions or feedback: see the support page from the link below.
```

What's New, version 1.0:
```text
Welcome to Glimmerhorn, version 1.0.

• 60 levels across four worlds, with boss fights
• Five champions to call into battle
• Lantern Swap, pool gates, moving gates and prism splitters
• Upgrades and the Lantern Isle to build up between battles
• A new daily challenge every day, with a global leaderboard
• Works offline. Free, with no ads and no in-app purchases
```

Screenshots: `store/screenshots/appstore-6.9/` (1320x2868, required) and `store/screenshots/appstore-6.5/` (1284x2778). No iPad screenshots (iPhone only). Order: 01 glim stream through x2 gates, 02 champion, 03 Murk barrier, 04 victory, 05 Lantern Isle, 06 daily challenge, 07 campaign map, 08 home. Apple takes up to 10; use all 8.

## Google Play

| Field | Limit | Count | Value |
|---|---:|---:|---|
| App name | 30 | 24 / 30 | Glimmerhorn: Gate Cannon |
| Short description | 80 | 79 / 80 | Slide the horn, multiply glims through gates and topple the Murk. Free, no ads. |
| Full description | 4000 | 2843 / 4000 | see below |
| App or game | | | Game |
| Category | | | **Casual** (alternative: Action or Arcade; owner's call) |
| Tags (pick up to 5 in the console) | | | Arcade, Tower defense, Casual, Strategy, Single player |
| Contact email | | | `support@games.w3dev.app` (OPEN QUESTION) |
| Website | | | `https://mobile-games-backend.vercel.app/glimmerhorn` |
| Privacy policy | | | `https://mobile-games-backend.vercel.app/glimmerhorn/privacy` |
| Account deletion URL | | | `https://mobile-games-backend.vercel.app/glimmerhorn/delete-account` |
| Price | | | Free; contains ads: No; in-app purchases: No |
| Developer name | | | ZyberStudio (W3 Dev organisation account) |
| Target audience | | | 13 and over (see `compliance.md`) |

Short description:
```text
Slide the horn, multiply glims through gates and topple the Murk. Free, no ads.
```

Full description (it differs from the App Store text only in the sign-in line, because Sign in with Apple is hidden in the Android app):
```text
Blow the horn. Light the way. Topple the Murk.

You are the keeper of the Glimmerhorn, a brass horn-cannon on a lantern hill. Every blast is a stream of glims, tiny lantern sprites. Slide the horn with one thumb, steer the stream through gates that multiply it, and watch a trickle of glims turn into a glowing flood that washes over the Murk and brings down its spire.

HOW IT PLAYS
• Slide the horn left and right. It fires on its own, so the only skill is where you stand.
• Light-gates multiply your glims (x2, x3, x4) or add a bonus pool. Toll gates and halving gates take some away, so choose your lane with care.
• Every glim cancels one piece of Murk. Hulks and Wardens soak up whole crowds before they fall.
• Topple the spire at the top of the hill before the Murk reaches your horn, and win up to three stars on every level.

60 LEVELS, FOUR WORLDS
Travel from Mossglow Meadows through Cinder Quarry and Drowned Reach to Frostspire Crown. Each level teaches one new idea: pool gates, moving gates, prism splitters that fan your stream out, and dark barriers that swallow glims. Boss levels bring the Warden and a spire with a few tricks of its own.

LANTERN SWAP
From level 10, your horn can switch between warm and cool light. A glim keeps the colour it was fired with, and only gates of that colour (or colourless gates) change it. Feed the right gate, dodge the toll of the other colour, and time your swaps.

CALL A CHAMPION
Fight and the charge meter fills. When it glows, call a champion to turn the battle:
• Kiln Golem stomps the Murk and pounds the spire.
• Lumen Weaver blooms forty glims at once and doubles your fire rate for a few seconds.
• Sunlance Knight charges through the Murk for one enormous blow.
• Hush Bell freezes every Murk nearby, then tolls to hurt them all.
• Gale Heron zaps the Murk nearest your horn, again and again.

GROW YOUR HILL
Spend the coins you earn on four upgrade tracks (horn speed, glim hardiness, muster size and charge rate) and build up the Lantern Isle between battles. Eight buildings with five levels each give small, steady bonuses. Unlock champions, and pick one of three cannon finishes: Brass, Verdigris or Moonsilver.

A NEW CHALLENGE EVERY DAY
Clear level 5 to open the daily challenge: one seeded level a day for everyone, one scored try, unlimited practice, and a streak that pays more the longer you keep it. Your daily score goes onto a global leaderboard.

PLAY YOUR WAY
• Works fully offline. All 60 levels, upgrades and the daily challenge need no connection.
• Optional sign-in with Google keeps a cloud copy of your progress, so you can pick up on another device.
• Free to play, with no ads and no in-app purchases. Coins and gems are earned by playing.
• One thumb, portrait, short sessions. Pause any time and come back later.

Glimmerhorn is made by ZyberStudio.
```

Graphics: phone screenshots `store/screenshots/google-play-phone/` (1080x1920, 2 to 8 required; use all 8). Feature graphic 1024x500 and the 512x512 icon are pending from Codex (see `README.md`).

## CrazyGames

Title: **Glimmerhorn** (11 characters)

Description (920 characters):
```text
Blow the horn, light the way and topple the Murk!

Glimmerhorn is a lane-defence arcade game. You keep a brass horn-cannon on a lantern hill. It fires a stream of glims, tiny lantern sprites, and you slide it left and right to steer that stream through light-gates. Gates multiply your glims (x2, x3, x4) or add a bonus pool, while toll gates and halving gates take some away. Every glim cancels one piece of Murk, and the Murk spire at the top of the hill falls when enough glims reach it.

Play 60 levels across four worlds, from Mossglow Meadows to Frostspire Crown. Swap your lantern between warm and cool light to feed the right gate, call one of five champions when the charge meter fills, spend coins on upgrades and build up the Lantern Isle between battles. A new daily challenge is waiting every day, and you can win up to three stars on every level.

Your progress is saved in your browser. No sign-in needed.
```

Controls (321 characters):
```text
Move the mouse or drag to slide the horn. The horn fires by itself.
Left and right arrows or A and D: slide the horn.
Space or Enter (or the champion button): call your champion.
S or Q (or the swap button): swap the lantern light.
P or Escape: pause.
On a phone or tablet, drag to slide the horn and tap the two buttons.
```

Tags: `arcade, tower defense, casual, strategy, upgrade, idle, fantasy, cannon, shooter, one-thumb, single player, offline` (pick the ones the form offers; the form has its own tag list)

Form settings: orientation portrait (it also plays landscape), mobile support yes, Progress Save yes (Data module), no ads in the build (Basic Launch). Screenshots `store/screenshots/crazygames/` (1920x1080), preview video `store/video/crazygames-gameplay-1080p.mp4` (1920x1080, 19 s, no audio). Covers are pending from Codex.

## itch.io

Title: **Glimmerhorn**

Short tagline (70 characters; itch.io shows it under the title and in listings):
```text
Slide the horn, multiply your glims through gates and topple the Murk.
```

Description (1484 characters, itch.io Markdown):
```text
# Glimmerhorn

**Blow the horn. Light the way. Topple the Murk.**

Glimmerhorn is a lane-defence arcade game you play with one hand. A brass horn-cannon on a lantern hill fires a stream of glims, tiny lantern sprites. Slide the horn to steer the stream through light-gates that multiply it, and bring down the Murk spire before the Murk reaches your horn.

## Features

- **60 levels in four worlds**, from Mossglow Meadows to Frostspire Crown, with boss fights and up to three stars per level
- **Gate maths you can read at a glance**: multiply gates (x2, x3, x4), pool gates, toll gates, halving gates, moving gates and prism splitters
- **Lantern Swap**: switch your horn between warm and cool light; a glim keeps the colour it was fired with and only matching gates change it
- **Five champions** with their own abilities: Kiln Golem, Lumen Weaver, Sunlance Knight, Hush Bell and Gale Heron
- **Upgrades and the Lantern Isle**: four upgrade tracks, eight buildings and three cannon finishes
- **A new daily challenge** every day on a seeded level, with unlimited practice
- **Plays offline** and saves your progress in your browser. No sign-in, no ads, no purchases

## Controls

- Drag or move the mouse: slide the horn (the horn fires by itself)
- Left and right arrows, or A and D: slide the horn
- Space or Enter: call your champion
- S or Q: swap the lantern light
- P or Escape: pause
- Phone or tablet: drag to slide, tap the two buttons

Made by ZyberStudio. Free to play.
```

Controls (use the page's "How to play" / controls field, 258 characters):
```text
Drag or move the mouse to slide the horn. Left and right arrows or A and D also slide it.
Space or Enter calls your champion. S or Q swaps the lantern light. P or Escape pauses.
On a touch screen, drag to slide the horn and tap the champion and swap buttons.
```

Genre and tags: Genre: Action (alternative: Strategy). Tags: arcade, tower-defense, casual, singleplayer, one-button, 2D, fantasy, cute, offline, touch-friendly, pixijs, mobile-friendly

Settings: Kind of project HTML, upload `glimmerhorn-itch.zip` ("played in the browser"), mobile friendly on, scrollbars off, price free, AI disclosure below.

AI-generated art disclosure text:
```text
AI disclosure (tick "Generative AI" for game assets, and describe it in the AI disclosure box):

All of the game's artwork was generated with an AI image generator and then selected and placed by the developer. That covers the app icon, key art, the four world backdrops, the glims, Murk creatures and spires, the five champions, the cannon, gates, buildings and interface icons. No stock or downloaded images were used. All sound effects and music are synthesised in code with the Web Audio API, with no recorded samples or AI-generated audio. Parts of the code were written with AI assistance. The game's name, world, rules and levels are original.
```

Screenshots: `store/screenshots/itch/` (1280x720, 3 to 5; all 5 can be uploaded). Cover 630x500 is pending from Codex.

## YouTube Playables

Title: **Glimmerhorn** (11 characters; no branding or logos in the title, description or thumbnails)

Description (308 characters):
```text
Slide your brass horn-cannon, steer a stream of glowing glims through gates that multiply them and topple the Murk spire. Play 60 levels in four worlds, call a champion when the meter fills, upgrade your hill and take on a new daily challenge every day. One thumb, short sessions, and your progress is saved.
```

Genre: Arcade. Developer and publisher: ZyberStudio. Thumbnails (several aspect ratios) and the 512x512 icon are pending from Codex.

## Open questions

1. **Support email.** `support@games.w3dev.app` is used on the legal pages and in every contact field above, and may not receive mail. Confirm it, or give a ZyberStudio address; the pages keep it in one constant (`apps/web/app/glimmerhorn/legal-page.tsx`) and this file lists it in three places.
2. **Store name suffix.** "Gate Cannon" in the App Store and Play name is a descriptor I chose for search; the brand is just "Glimmerhorn". Use the bare name if you prefer.
3. **Play category.** Casual (as `release-native.md`) or Action/Arcade to match the App Store primary category.
4. **Name search.** Trademark and store-name search for "Glimmerhorn" is still open (Q1 in `open-questions.md`).
