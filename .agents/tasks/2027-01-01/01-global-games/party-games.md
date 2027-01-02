# Two party games: Impostor and Charades

Build order: **Impostor, then Charades.** One agent builds one game and finishes its checklist before the next starts. Impostor also builds the shared pieces in section 2. Every rule here is settled. If the code makes one impossible, stop and report instead of inventing another.

Paths are from the repository root. Short forms:

- `CORE` = `apps-games/two-player-core/src`
- `SHARED` = `apps-games/two-player-shared/src`
- `WEB` = `apps-games/two-player`
- `MOBILE` = `apps-games/two-player-mobile`
- `WORKER` = `apps/duo-worker`
- `PROTO` = `packages/duo-protocol/src`

Times, scores and list sizes are design judgement. Nobody has play-tested them.

## 1. Decisions at a glance

| | Impostor | Charades |
|---|---|---|
| Id, slug | 125 `impostor` | 126 `charades` |
| English, Spanish, Portuguese | Impostor, El impostor, O Impostor | Charades, Mímica, Mímica |
| `archetype`, `minTouchPoints`, `hasBot`, `batch` | `CD`, 1, false, 12 | `CD`, 1, false, 12 |
| Where | Saved rooms, `roomOnly: true` | Saved rooms, `roomOnly: true` |
| Players | 3–5, one phone each, TV optional | 3–5, one phone each, TV optional |
| Secret | The word, and who did not get it | The word |
| Match | 4 rounds (5 with five players) | 9, 8 or 10 turns for 3, 4 or 5 players |
| Expected length | About 10 minutes | About 12 minutes |
| `PROTO/games.ts` list | `contests` | `contests` |
| `kind` in `capabilities.ts` | `realtime` (not in `turns`) | `realtime` (not in `turns`) |

**No version on one passed phone, for either game.** The one-phone shell is built for two seats, Red and Blue, and both games need at least three people. It would also put the word list in the web bundle. A passed-phone version is a separate project.

**No bot.** Both games depend on people talking or acting.

Both names are ordinary words. This is not a trademark check; the owner should make one before store promotion. The artwork must not show spacesuits, visors, crew members or spaceships.

## 2. Shared pieces (built with Impostor)

### 2.1 Replace the repeated slug checks

Add to `PROTO/games.ts`:

```ts
/** Room games without a seat whose turn it is. */
export const turnless = ["sketch-guess", "quiz-night", "housie", "impostor"] as const;
export function isTurnless(game: unknown): game is (typeof turnless)[number] {
  return turnless.some((g) => g === game);
}
/** People may join the room to watch while these are running. */
export function isOpen(game: unknown): boolean {
  return game !== "housie" && isTurnless(game);
}
export const minPlayers = (game: string) =>
  game === "sketch-guess" || game === "impostor" ? 3 : 2;
```

`contests` becomes `[...turnContests, ...turnless]`. Charades adds its slug in both places. Do not add `"charades"` while building Impostor: an unfinished slug fails the registry tests.

Use them here. Behaviour for the existing games must not change.

| File | Today | Use |
|---|---|---|
| `WORKER/src/table.ts` `start` | three slugs give `turn: null` | `isTurnless` |
| `WORKER/src/table.ts` `promoteSeat` | two slug chains | `isTurnless`; keep the special case for Housie's `prizes` |
| `WORKER/src/saved-round.ts` `validRound` | two slug chains | `isTurnless` |
| `WORKER/src/saved-members.ts` (two checks) | sketch and quiz | `isOpen` |
| `WORKER/src/saved-game.ts` `select` | `sketch-guess ? 3 : 2` | `minPlayers` |
| `WORKER/src/saved-validation.ts` minimum participants | sketch | `minPlayers` |
| `SHARED/online/capabilities.ts` | `sketch-guess ? 3 : 2` | `minPlayers` |
| `SHARED/shell/GameTiles.tsx` | 3 : 2 | `minPlayers` |
| `SHARED/online/party/lobby/RoomLobby.tsx` | the 3-player filter and message | `minPlayers` |
| `SHARED/online/party/Requests.tsx`, `Stage.tsx` | sketch and quiz | `isOpen` |
| `SHARED/online/party/group.ts` | sketch, quiz and housie lines | `isTurnless`. Keep the Crazy Eights and Ludo lines. Do not use `isContest`: Dart Board and Bowling also play phone to phone between two people |
| `SHARED/online/party/session.ts` move gate | quiz and housie | `isTurnless` (Sketch sends over its own socket, so this changes nothing for it) |

`isTurnless` is a type guard, because `SHARED/online/party/group.ts` needs the narrowed type. It does not narrow a state object: as in `promoteSeat`, keep an `"x" in state` or `game ===` check instead of a cast.

`lobby/messages/lobby*.ts`: rename `sketchNeeds` to `needsMore`, with the game's name filled in.

| Language | Text |
|---|---|
| English | `{game} needs at least {count} players online.` |
| Spanish | `{game} necesita al menos {count} personas conectadas.` |
| Portuguese | `{game} precisa de pelo menos {count} pessoas online.` |

### 2.2 The room's word language

The rule is already written in `docs-internal/architecture/two-player-languages.md`: each phone keeps its own interface language, and the **room** has one content language. Build exactly this:

1. In `PROTO/room-settings.ts` add `export const contentLanguage = z.enum(["en", "es", "pt-BR"])` and its type `ContentLanguage`, separate from `Language`. Add `content: contentLanguage` to `roomStyle`. It then works in the existing `editRoom` patch, the stored `s.style`, and the `settings` every phone already receives.
2. The `select` and `suggest` command gets `content: contentLanguage.optional()`. The host's phone fills it with its interface language when it selects Impostor or Charades.
3. On a successful `select` of one of these games the Worker sets `s.style = { ...s.style, content: s.style?.content ?? c.content ?? "en" }`. So the first word game uses the host's language, and the room remembers it.
4. On a successful `select` of any other game the field is ignored.
5. The choice is read once, when the match starts. A later change applies to the next match.
6. Everyone sees one line on the ready panel: **Words: Español**. The host sees the same line as a `<select>` of three languages, which sends the existing `editRoom` with `{ content }`. The same control is in Room settings.
7. Changing the language does not clear anyone's Ready. Everyone sees the new line at once.

New file `SHARED/online/party/lobby/WordLanguage.tsx`, loaded with `lazy` and only for these two games, so a cold Chess page does not grow. Language names come from the existing list in `SHARED/shell/settings.ts`; they are always written in their own language.

`select` can also come from another device of the host. If it carries no language, English is used until someone changes it. That is acceptable because the ready panel shows the language before the match starts.

### 2.3 Word lists

One file per game, in the Worker:

- `WORKER/src/impostor-words.json`
- `WORKER/src/charades-words.json`

Each row holds one idea in all three languages:

```json
{ "id": "i-animals-01", "category": "animals", "en": "Penguin", "es": "Pingüino", "pt-BR": "Pinguim" }
```

One aligned file, not one per language, so that a room that switches language never gets the same idea twice. This differs from the languages document, which describes one list per language. Update that document.

- `id` is stable and never reused.
- Spanish must be understood in Latin America and Spain. Portuguese is Brazilian.
- No brand, film, song, book, product or living person.
- Nothing about violence, weapons, sex, alcohol, drugs, gambling, religion, politics, illness, body shame, nationality or ethnicity.

How to produce the lists:

1. Write the English words for one category.
2. Write the Spanish and Portuguese for the same row by meaning, not word for word.
3. Drop the row if any language has no short, common word, or if the word has a rude second meaning in any Spanish-speaking country or Brazil. Common traps: `concha`, `coger`, `pico`, `bicho`, `polla`, `pinto`, `rapariga`, `cola`.
4. Read the whole finished list once more in each language, looking only for unsuitable rows.
5. Run the list test in section 2.4. Do not commit a generator script.

A native speaker has not checked these lists. Say so in the release notes until one has.

### 2.4 Automated list checks

`WORKER/test/party-words.test.ts` checks for each file:

- row count and rows per category as in sections 3.8 and 4.7;
- every id is unique and matches `^[ic]-[a-z]+-\d\d$`;
- every row has exactly the five keys, with no empty or padded text;
- text length is within the game's limit, counted with `Array.from`;
- no duplicate inside a language after lower-casing and removing accents, spaces and punctuation;
- no duplicate across categories;
- no word equal to its own category name in that language;
- no text on a small block list written in the test, in each language.

### 2.5 No repeats in a room

`Saved` in `WORKER/src/saved-state.ts` gets:

```ts
words?: Partial<Record<"impostor" | "charades", { used: string[]; games: number }>>;
```

- `used` holds word ids. `games` counts matches and decides who opens, as `s.sketch.games` does.
- All words of a match are marked used when it **starts**, including words that will be skipped or never reached.
- The store lives as long as the room. Changing game, language or players does not clear it.
- When too few unused words are left, drop the oldest ids and keep only those of the previous match. Then deal. The store does not record match length, so Impostor keeps the last five ids and Charades the last thirty. A word can therefore return, but never in two matches in a row.
- `saved-validation.ts` does not check `s.sketch` or `s.quizUsed` today, so `s.words` needs no check there either. `validRound` checks the deck.

`begin` in `saved-game.ts` passes `used`, `games` and `s.style?.content ?? "en"` to `start`. `start` gets one more parameter, `content: ContentLanguage = "en"`.

### 2.6 Hold-to-see card

New `SHARED/online/party/HoldCard.tsx` and `holdCard.css`.

```ts
type Props = { label: string; line: string; note: string; small?: boolean };
```

Behaviour:

- At rest it is a large button saying **Hold to see**. `line` is **not in the page at all**: not hidden text, not an attribute, not `data-*`.
- `pointerdown` shows it after the pointer is captured. `pointerup`, `pointercancel`, `lostpointercapture`, window `blur`, `visibilitychange` to hidden, and any new phase or round hide it.
- The card keeps exactly the same size in both states. Nothing around it moves.
- CSS: `touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none`. Prevent `contextmenu`.
- Holding sends nothing to the Worker. No sound. One light `feel.emit("tap")` on press, the same for everyone.
- Keyboard: Space or Enter shows it. It hides after 5 seconds, on a second press, or on blur.
- Screen readers: the button label is "Your secret card. Hold to see. Your screen reader may say it aloud, so use headphones." Activation works like the keyboard. The card is **not** a live region. The line is plain text that the reader reaches by moving to it.
- Reduced motion: no flip or fade. Others get a 120 ms fade that is the same for every card.

### 2.7 Keep the phone awake

New `SHARED/online/party/useAwake.ts`: requests `navigator.wakeLock` while the component is mounted, again after `visibilitychange`, and releases on unmount. Ignore only the two expected failures: the API is missing, or the request is refused. Use it in both games' `Phone.tsx`.

Support inside the Android and iOS app web views has not been checked. Both games must work when a phone sleeps: the socket reconnects and the view is rebuilt from the Worker.

### 2.8 How a secret stays secret

Rules for both games:

1. Only the Worker knows the deck. The state holds `deck`; no view function may spread the state. Each view names every field it returns.
2. `contestView(t)` without a seat is the public view. The TV and everyone not playing get that one.
3. The view schemas in `PROTO/contest.ts` are `z.strictObject`. An extra field throws instead of leaking.
4. `publicContest.refine` in `PROTO/tv.ts` checks the TV frame again and refuses private fields.
5. Never put a word, an option or a role in an `Error`, `console` call, metric, analytics event, summary, match history or finished board. Errors name the phase and round number only.
6. A refused move is refused silently. The reply must not depend on the role.
7. No timer, phase, sound, vibration, animation or message may depend on who holds the secret until the phase that makes it public.
8. The word files must never reach a client bundle. In `WEB/vite.config.ts` and `MOBILE/vite.config.ts` replace the two fixed names with `/\/duo-worker\/src\/(questions\.generated|[\w-]+-words)/`. This still blocks `sketch-words` and `questions.generated.json`.
9. `Session.save()` stores a phone's own view in that tab's session storage. That is only what the phone already received, so nothing more is needed.

Limits to accept, and not disguise:

- A player with browser tools can read **their own** card without holding. They are allowed to know it.
- Encrypted messages can differ by a few bytes between a word and no word. Someone recording another person's network traffic could in theory guess from that. People in the same room have easier ways to look.
- People can look over a shoulder. That is why the card must be held.
- The Worker operator can read stored matches. This is the same trust as Poker.

### 2.9 Leaving, joining and reconnecting (both games)

| Event | What happens |
|---|---|
| A phone drops or sleeps | The match continues. The normal 5-minute grace applies. On return the phone gets its full current view, including its own card. |
| Someone joins during a match | They watch and get the public view. They play from the next match. |
| A watcher leaves | Nothing changes. |
| A player leaves the room or is removed | The match ends for everyone with no result. This is today's rule for every table game. Show the existing message. |
| A player runs out of grace | The match goes on, as table games do today. They stay offline, keep their points and can still be voted for. |
| The host leaves | Ownership moves on as today, and the previous row applies if the host was playing. |
| The host chooses **Change game** | The match ends with no result. Its words stay used. |
| A watching owner leaves and a player becomes seat 1 | The seat number changes in the middle of the match. So **store roles, votes, actors and credits as row positions 0–4, never as seat numbers**, and turn them into seats only in the view. |
| Worker restarts | State, deadline and deck are loaded. An overdue phase ends at the next alarm. |

### 2.10 Timers

Both states hold `deadline?: number` and `duration: number`. The Worker copies `deadline` to `t.autoAt` after every change, so the existing alarm works. Add **one** branch to `finishRoll` in `WORKER/src/saved-alarm.ts` for both games:

```ts
if (t && "contest" in t && s.phase === "playing" && (t.state.game === "impostor" || t.state.game === "charades")) {
  const online = playing(s).filter((m) => m.online).map((m) => m.seat);
  const changed = t.state.game === "impostor"
    ? tickImpostor(t.state, online, now, fast)
    : tickCharades(t.state, online, now, fast);
  if (!changed) return false;
  settle(t); // autoAt from deadline
  t.seq++;
  played(s, now);
  if (t.state.phase === "result") {
    t.winner = t.state.winner;
    db.table(s, now);
  }
  return true;
}
```

- `finishRoll` already runs on every commit, so connecting and disconnecting also call the tick.
- One tick makes at most one phase change. It returns `true` only when something changed.
- `settle` sets or deletes `t.autoAt`. `advance` calls it too after an accepted action.
- `advance` gets a branch for both games before the turn check: parse the action, refuse when `c.seq > t.seq`, call `actImpostor` or `actCharades` with `arrival`, then `settle`, `t.seq++`, `return true`.
- In `gameCommand`, return `true` for both games where `quiz-night` does today. Only the tick ends a match.
- An action arriving after the deadline is refused.

`fast` is the existing test switch. Fast times are in each game's table.

## 3. Impostor

### 3.1 The idea

Everyone gets the same word except one person, the impostor, who only learns that they are the impostor. Each person says one clue per lap. Then everyone votes. The impostor wins points by staying hidden, or by working out the word after being caught.

Clues are spoken aloud. The app shows whose turn it is and never asks for typed clues.

### 3.2 Setup

- Rounds: 4 with three or four players, 5 with five.
- Every round gets its own word and its own impostor, both chosen with the Worker's `rng.shuffle`, which uses crypto randomness. Do not use the other `rng` methods; they come from a short seed.
- The impostor is picked **independently each round**. The same person can be impostor twice in a row, or never. Any fairer rotation would tell the table who cannot be the impostor.
- Each round in a match uses a different category.
- Each round also gets six options: the word and five others from its category, in shuffled order.
- The five wrong options come only from words this room has not used, and never from this match's other words. Otherwise the impostor could rule them out. Options are not marked used.
- A category can be dealt only if it has six or more unused words. If fewer categories than rounds qualify, apply the reset rule in 2.5 and deal again.
- The first speaker of round 1 is the first seat in the rotated order. It moves one seat each round.

### 3.3 Phases

| Phase | What happens | Ends when | Time | Fast |
|---|---|---|---|---|
| `waiting` | "Waiting for players" | 3 or more players are online | none | none |
| `look` | Hold the card, then tap **Ready** | Everyone is ready, or time runs out | 30 s | 3 s |
| `clues` | One speaker at a time, two laps | Every speaker is done | 20 s each | 1 s |
| `vote` | Talk, then vote | Everyone voted, or time runs out | 60 s | 4 s |
| `guess` | The caught impostor picks one of six words | A pick, or time runs out | 20 s | 2 s |
| `reveal` | Word, impostor, votes and points | Time runs out | 12 s | 1.5 s |
| `result` | Final standings | | | |

Order: `waiting` → `look` → `clues` → `vote` → `guess` (only if caught) → `reveal` → `waiting` or `result`. `waiting` is skipped when enough players are online.

Details:

- **Offline players.** In `look` and `vote`, when every online player has finished but someone offline has not, shorten the deadline once to at most 10 seconds from now (fast: 1 s). Store `hurried: true` so it happens once per phase. If the person returns they still have that time. With nobody online, only the normal deadline applies.
- **Speaker.** The speaker taps **Done**. If the time runs out, the next person speaks. An offline speaker's time simply runs out; do not shorten it or mark it as the impostor's. `step` counts from 0 to `2 × players − 1`. Speaker position is `(first + step) % players`, and the lap is `floor(step / players) + 1`.
- **Vote.** One vote, for anyone except yourself. It is final. Everyone sees who has voted, not for whom. The impostor votes too, and that vote counts.
- **Caught** means the impostor has strictly more votes than every other player. A tie at the top means nobody is caught and the impostor escapes.
- **Fewer than two votes** in total: the round is void. No points, no guess. The word and impostor are shown. The round still counts.
- **Guess.** The impostor is now public. Only the impostor's phone gets the six options. Everyone else sees "Mia is choosing a word." Time running out counts as a wrong guess, also when the impostor is offline.
- A player who is offline keeps their points and can still be voted for.

Worked cases:

| Players | Votes | Result |
|---|---|---|
| 3 | A→C, B→C, C→A, with C impostor | Caught, 2 to 1 |
| 3 | A→B, B→C, C→A | Three-way tie, C escapes |
| 3, one offline | A→C only, C votes A | Two votes, 1 to 1, C escapes |
| 3, two offline | One vote | Void |
| 4 | 2 to 2 | Tie, the impostor escapes |
| 5 | 2, 2, 1 | Tie, the impostor escapes |
| 5 | 2, 1, 1, 1 | Caught if the two votes are for the impostor |
| Any | Most votes for someone else | The impostor escapes |
| Any | No votes | Void |

### 3.4 Points

| What | Points |
|---|---|
| A player other than the impostor voted for the impostor | 1, even if the impostor escapes |
| Impostor caught and wrong word | 1 more for every other player, even those who voted wrongly |
| Impostor caught and right word | 2 for the impostor |
| Impostor escaped | 3 for the impostor |
| Void round | 0 for everyone |

The most in one match is 15. Points are added when `reveal` begins. The highest total after the last round wins. Equal leaders share a draw: `winner` is null and `order` lists the leaders.

### 3.5 State and functions

New `CORE/room/impostor.ts`, exported from `CORE/room/index.ts` and added to its `Contest` union. Test beside it.

```ts
type Secret = { id: string; category: string; word: string; options: string[]; impostor: number };
type State = {
  game: "impostor"; seats: number[]; turn: null; winner: number | null; attempt: 0; order: number[];
  deck: Secret[]; round: number; first: number; step: number;
  phase: "waiting" | "look" | "clues" | "vote" | "guess" | "reveal" | "result";
  duration: number; deadline?: number; hurried: boolean;
  outcome: "escaped" | "named" | "missed" | "void" | null;
  rows: { seat: number; points: number; gain: number; seen: boolean; vote: number | null }[];
};
newImpostor(seats, rng, bank, used, content)
actImpostor(state, seat, action, now): boolean
tickImpostor(state, online, now, fast): boolean
impostorView(state, seat?, now = Date.now())
validImpostor(state, terminal): boolean
```

`impostor` and `vote` are row positions. `named` means caught with the right word; `missed` means caught with a wrong one.

`validImpostor` checks: deck length equals the number of rounds; ids are unique; each secret has six different options including the word; positions are in range; no vote for oneself; `clues` step is in range; `deadline` is missing exactly in `waiting` and `result`; points are a whole number from 0 to 15; `winner` and `order` match the points at the end.

Actions, added to `contestAction`:

```ts
z.strictObject({ type: z.literal("seen"), round }),
z.strictObject({ type: z.literal("said"), round, step: n.max(9) }),
z.strictObject({ type: z.literal("vote"), round, seat }),
z.strictObject({ type: z.literal("name"), round, option: n.max(5) }),
```

`round` is `n.min(1).max(5)`. An action for another round, phase, step or person is refused. So a double tap on **Done** cannot skip the next speaker.

### 3.6 What each screen receives

Everyone gets: `game, seats, turn, winner, attempt, order, phase, round, rounds, category, duration, remaining, speaker, lap, outcome, impostor, word, rows`. Three more fields are private: `card`, `mine`, `options`.

| Field | look | clues | vote | guess | reveal and result |
|---|---|---|---|---|---|
| `category` | code | code | code | code | code |
| `speaker` (seat), `lap` | null | set | null | null | null |
| `rows[].seen`, `.voted` | yes | yes | yes | yes | yes |
| `rows[].vote` (seat) | null | null | null | set | set |
| `rows[].gain` | 0 | 0 | 0 | 0 | set |
| `impostor` (seat) | null | null | null | set | set |
| `word` | null | null | null | null | set |
| `outcome` | null | null | null | null | set |
| `card` for a player | `{ word }` | `{ word }` | `{ word }` | null | null |
| `card` for the impostor | `{ word: null }` | `{ word: null }` | `{ word: null }` | null | null |
| `card` for watchers and TV | null | null | null | null | null |
| `mine` (seat I voted for) | null | null | own | own | own |
| `options` | `[]` | `[]` | `[]` | six for the impostor, `[]` for everyone else | `[]` |

In `waiting`, everything private and every result field is empty.

- There is no `role` field. `card.word === null` is the role.
- The Worker sends the category as a code. Each phone words it in its own language. The word itself is in the room's language.
- The schema refine in `contest.ts` enforces this table for `impostor`, `word`, `vote`, `gain`, `outcome` and `card`.
- The TV refine requires `card === null`, `mine === null` and `options.length === 0` in every phase.
- `remaining` is calculated when the message is made, as in Quiz Night.

### 3.7 The card looks the same for everyone

The card always has three lines with fixed sizes:

1. Small: the category, such as **Animals**.
2. Large: the word, or the word **Impostor** in the phone's language.
3. Small: **Do not show this to anyone.**

Same background, colour, weight, size, icon and vibration for both. No red, no mask symbol, no extra sentence for the impostor. The large line has one fixed font size that fits 16 characters at 320 px; do not fit text to width, because the size would then show from across a table.

The instructions below the card are also the same for both: "You have a word, or you are the impostor. Give a clue that shows you know the word, without giving it away."

The buttons, their order and their positions are the same for everyone in `look`, `clues` and `vote`. The first visible difference is the options in `guess`, when the impostor is already public.

### 3.8 Words

300 words: 10 categories with 30 each. At most 16 characters in every language, one or two words in English and at most three in Spanish and Portuguese ("Jugo de naranja"). Every word must be a concrete thing most people over ten know, with at least four possible clues. Drop words with only one obvious clue and words that only make sense in one country.

| Code | English | Spanish | Portuguese |
|---|---|---|---|
| `animals` | Animals | Animales | Animais |
| `food` | Food and drink | Comida y bebida | Comida e bebida |
| `places` | Places | Lugares | Lugares |
| `home` | At home | En casa | Em casa |
| `clothes` | Clothes | Ropa | Roupas |
| `jobs` | Jobs | Trabajos | Profissões |
| `travel` | Travel | Viajes | Viagem |
| `nature` | Nature | Naturaleza | Natureza |
| `sports` | Sports and games | Deportes y juegos | Esportes e jogos |
| `tools` | Tools and gadgets | Herramientas y aparatos | Ferramentas e aparelhos |

Examples of good rows:

| Category | en | es | pt-BR |
|---|---|---|---|
| animals | Penguin | Pingüino | Pinguim |
| food | Pineapple | Piña | Abacaxi |
| places | Library | Biblioteca | Biblioteca |
| home | Pillow | Almohada | Travesseiro |
| nature | Rainbow | Arcoíris | Arco-íris |
| tools | Umbrella | Paraguas | Guarda-chuva |

### 3.9 Phone screen, 360 x 740

From top to bottom:

| Area | Height | Content |
|---|---|---|
| Room bar | as today | Existing room header |
| Standings | about 64 px | One chip per player: name, points, and a check mark when ready or voted |
| Line | 28 px | "Round 2 of 4 · Animals" and the seconds left |
| Main area | the rest | Depends on the phase |
| Main button | 52 px | One button, always in the same place |

- **look:** the hold card, about 300 x 210 px, then the instructions, then **Ready**. Ready works without holding the card.
- **clues:** a large line "Mia is speaking" or "Your turn: say one clue", the order of speakers as a row of names with the current one marked, a smaller hold card 120 px high, and **Done** for the speaker. Others see the same button disabled, with the text "Listen".
- **vote:** "Who is the impostor?" and one large button per other player, at least 52 px high, in seat order. Tapping selects, and **Vote** confirms. Your own name is not listed. The small hold card stays.
- **guess:** the impostor sees six options in two columns of three, each at least 56 px high. One tap is final. Others see "Mia was caught and is choosing a word."
- **reveal:** the word, "Mia was the impostor", one sentence for the outcome, each person's vote as "Ana → Mia", and points gained labelled "This round".
- **result:** the existing room result panel, with the final standings.

On 320 px nothing scrolls sideways. At 568 px high the instructions may drop to one line; the card and button must stay visible without scrolling.

Watchers see the same page without the card, with "You are watching. You will play in the next match."

Styles use the shared `duo-button` classes and `--wg-*` colours. Per-theme values go in `SHARED/themes/games.css` under `[data-duo-theme=…] .impostor`. The game's own CSS must not contain `data-duo-theme`.

Accessibility:

- Phase changes are announced once in one polite status line: "Vote now. 60 seconds." Do not announce every second; announce 10 seconds left once.
- Vote buttons: "Vote for Mia", with `aria-pressed`.
- Standings: "Mia, 4 points, has voted".
- Focus moves to the phase heading when the phase changes, but never away from a held card.
- Check marks and words carry the meaning; colour alone never does.

### 3.10 TV screen, 1920 x 1080

New `WEB/tv/Impostor.tsx` and `.css`, loaded with `lazy` from `WEB/tv/Contest.tsx`. It uses the existing `.tv-contest` grid, `.tv-panel`, `tv-standing` cards, `Backdrop`, `Confetti` and `Winner`, and sizes in `vh`. Keep all content inside the 5% safe margin.

- **Background:** the existing drifting shapes, always moving slowly. No motion, colour or sound may depend on the impostor.
- **Left two thirds:** the category in large letters, the round, and a big countdown ring.
  - `look`: "Look at your card" and five card backs, each turning to a check mark when that player is ready.
  - `clues`: the speaker's avatar and name very large, lap 1 or 2, and the next speaker smaller.
  - `vote`: "Who is the impostor?" and "3 of 5 voted". Avatars sway gently. A vote adds a check mark, with no target.
  - `guess`: the impostor's avatar moves to the centre. The line is "Mia was caught and is choosing a word."
  - `reveal`: the word, then arrows from each voter to their choice, then points counting up.
- **Right third:** standings cards for 3–5 players with points and state.
- **Result:** the existing winner view and confetti.
- Reduced motion: no sway, no ring animation, no counting; changes appear at once.

The TV never shows that a word exists beyond the category until `reveal`.

### 3.11 Artwork

One idea, drawn in five themes by `WEB/scripts/themes/impostor.ts` with the project's `studio(theme)` kit: **five speech bubbles in a ring, four filled with the same simple star and one with a question mark.** No people, masks, suits or spaceships.

| Theme | Shape |
|---|---|
| pop | Round bubbles with a dark outline on cream |
| rush | Slanted bubbles with speed cuts |
| club | Framed oval bubbles, gold line |
| puff | Cloud bubbles |
| byte | Stepped pixel edges |

`export.ts` writes `SHARED/games/125-impostor/artwork/<theme>/cover.svg` for the five themes and copies the pop cover to `SHARED/assets/thumbs/impostor.svg`.

### 3.12 Text

`SHARED/games/125-impostor/messages.ts`, `.es.ts` and `.pt.ts`. The TV uses the same file. Never put a player's gender in a sentence.

| Key | English | Spanish | Portuguese |
|---|---|---|---|
| `hold` | Hold to see | Mantén pulsado para ver | Segure para ver |
| `impostor` | Impostor | Impostor | Impostor |
| `secret` | Do not show this to anyone. | No se lo enseñes a nadie. | Não mostre a ninguém. |
| `how` | You have a word, or you are the impostor. Give a clue that shows you know the word, without giving it away. | Tienes una palabra o eres el impostor. Da una pista que muestre que la conoces, sin revelarla. | Você tem uma palavra ou é o impostor. Dê uma pista que mostre que a conhece, sem entregá-la. |
| `ready` | Ready | Listo | Pronto |
| `waiting` | Waiting for players | Esperando a los demás | Esperando os outros |
| `round` | Round {n} of {total} | Ronda {n} de {total} | Rodada {n} de {total} |
| `yourClue` | Your turn: say one clue | Te toca: di una pista | Sua vez: diga uma pista |
| `speaking` | {name} is speaking | Habla {name} | {name} está falando |
| `listen` | Listen | Escucha | Ouça |
| `done` | Done | Hecho | Feito |
| `lap` | Clue {n} of 2 | Pista {n} de 2 | Pista {n} de 2 |
| `who` | Who is the impostor? | ¿Quién es el impostor? | Quem é o impostor? |
| `vote` | Vote | Votar | Votar |
| `voteFor` | Vote for {name} | Votar por {name} | Votar em {name} |
| `voted` | {n} of {total} voted | {n} de {total} han votado | {n} de {total} votaram |
| `pick` | You were caught. Which word was it? | Te han descubierto. ¿Cuál era la palabra? | Você foi descoberto. Qual era a palavra? |
| `picking` | {name} was caught and is choosing a word. | Han descubierto a {name}. Está eligiendo una palabra. | Descobriram {name}. Agora escolhe uma palavra. |
| `was` | The impostor was {name} | El impostor era {name} | O impostor era {name} |
| `word` | The word was {word} | La palabra era {word} | A palavra era {word} |
| `escaped` | The impostor got away. | El impostor se ha escapado. | O impostor escapou. |
| `named` | Caught, but named the word. | Descubierto, pero acertó la palabra. | Descoberto, mas acertou a palavra. |
| `missed` | Caught, and missed the word. | Descubierto, y no acertó la palabra. | Descoberto, e errou a palavra. |
| `void` | Too few votes. No points this round. | Pocos votos. Ronda sin puntos. | Poucos votos. Rodada sem pontos. |
| `gain` | This round | Esta ronda | Esta rodada |
| `watching` | You are watching. You will play in the next match. | Estás mirando. Jugarás en la próxima partida. | Você está assistindo. Vai jogar na próxima partida. |

Catalog text:

| Where | English | Spanish | Portuguese |
|---|---|---|---|
| Blurb | 3–5 players · One phone each | 3 a 5 personas · Un teléfono cada una | 3 a 5 pessoas · Um celular para cada uma |
| Instructions | Everyone gets the same secret word except one person, the impostor. Hold your card to see it. Say one clue aloud when it is your turn, twice around. Then vote for the impostor. A caught impostor can still score by picking the right word. Most points after the last round wins. | Todos reciben la misma palabra secreta menos una persona: el impostor. Mantén pulsada tu carta para verla. Di una pista en voz alta cuando te toque, en dos vueltas. Después, voten quién es el impostor. Si lo descubren, aún puede sumar puntos si elige la palabra correcta. Gana quien tenga más puntos tras la última ronda. | Todos recebem a mesma palavra secreta, menos uma pessoa: o impostor. Segure sua carta para vê-la. Diga uma pista em voz alta na sua vez, em duas voltas. Depois, votem em quem é o impostor. Se for descoberto, ele ainda pode pontuar escolhendo a palavra certa. Vence quem tiver mais pontos após a última rodada. |

Use neutral Latin American Spanish, never "vosotros" forms. `RULES` in `SHARED/catalog/rules.ts` uses the first three sentences of the English instructions; its length rule is over 40 characters.

## 4. Charades

### 4.1 The idea

One player acts out a secret word without speaking. The others call out guesses. The actor taps when someone gets it and picks who it was. The app hears nothing and types nothing.

### 4.2 Setup

| Players | Turns | Each person acts |
|---|---|---|
| 3 | 9 | 3 times |
| 4 | 8 | 2 times |
| 5 | 10 | 2 times |

- Turn `n` is acted by row position `(n − 1) % players`. The opening seat moves on each match.
- Every turn is dealt three words: the first and two spares for skips. The three come from three different categories, and the first word's category differs from the previous turn's first.
- The words are drawn from a crypto shuffle of all unused rows, so a larger category comes up more often.
- All of them are marked used at the start: 27, 24 or 30 words.

### 4.3 Phases

| Phase | What happens | Ends when | Time | Fast |
|---|---|---|---|---|
| `waiting` | "Waiting for players" | 2 or more players are online | none | none |
| `ready` | The actor holds the card to see the word, then taps **Start** | Start, or time runs out | 30 s | 3 s |
| `act` | The actor acts, the others guess aloud | Someone got it, or time runs out | 60 s | 5 s |
| `credit` | The clock is stopped. The actor picks who got it | A pick, **Keep going**, or time runs out | 20 s | 2 s |
| `reveal` | The word is shown to everyone | Time runs out | 8 s | 1.5 s |
| `result` | Final standings | | | |

Order: `waiting` → `ready` → `act` → `credit` → `reveal` → next turn or `result`.

Details:

- **Actor offline in `ready`.** If the actor is offline when `ready` starts or drops during it, the deadline becomes at most 15 seconds from now, once (fast: 1 s; the 4 second `absent` reveal is also 1 s). If they return before it ends, `ready` restarts with its full time. This restart happens once per turn. If they are offline when time runs out, the turn is skipped: `outcome` is `absent`, no points, no word shown, and `reveal` lasts 4 seconds.
- **Actor online but did not tap Start:** acting starts by itself. They can still hold the card.
- **Actor offline in `act`:** the clock keeps running. If they return they continue. Otherwise time runs out.
- **Skip.** In `ready` or `act` the actor can change the word, at most twice per turn. It costs no points and the clock keeps running. Everyone sees "New word" and the new category. The skipped word is never shown to anyone else and never returns in this match.
- **Someone got it!** stops the clock and stores the time left. Only the actor can tap it.
- **Who got it?** The actor picks one of the other players, including one whose phone is offline. If two people said it together, the actor decides; there are no split points.
- **Keep going** returns to `act` with the stored time. It is for a wrong tap.
- If `credit` runs out, nobody gets points and `outcome` is `missed`.
- **Disputes.** During `reveal` the word is visible to everybody, so the table can object. The actor sees the names again and can change the pick, or choose **Nobody**. This also covers a correct guess at the last second. A change does not extend the time. There is no vote and no host override: the actor decides.
- Points are added when `reveal` **ends**, so a change never leaves wrong points behind. During `reveal` the points are shown as pending.
- The next actor is announced during `reveal`.

### 4.4 Points

| What | Points |
|---|---|
| The player who guessed it | 2 |
| The actor | 1 |
| Time ran out, nobody, or a skipped turn | 0 |

Speed gives nothing, so nobody argues about seconds. The most in one match is 20. The highest total wins, and equal leaders share a draw, as in Impostor.

### 4.5 State and functions

New `CORE/room/charades.ts`, exported and added to `Contest` like Impostor.

```ts
type Card = { id: string; category: string; word: string };
type State = {
  game: "charades"; seats: number[]; turn: null; winner: number | null; attempt: 0; order: number[];
  deck: [Card, Card, Card][]; number: number; skips: 0 | 1 | 2;
  phase: "waiting" | "ready" | "act" | "credit" | "reveal" | "result";
  duration: number; deadline?: number; left: number; // act time left while the clock is stopped
  resumed: boolean; // Keep going was tapped; the next tick returns to `act`
  away: "no" | "waiting" | "returned";
  guesser: number | null; outcome: "guessed" | "missed" | "absent" | null;
  rows: { seat: number; points: number }[];
};
newCharades(seats, rng, bank, used, content)
actCharades(state, seat, action, now): boolean
tickCharades(state, online, now, fast): boolean
charadesView(state, seat?, now = Date.now())
validCharades(state, terminal): boolean
```

`turn` is always null in every contest without turns, so the turn counter is called `number`. `guesser` is a row position.

`validCharades` checks: deck length equals the number of turns; all ids are unique; three categories per turn; the guesser is not the actor; `left` is from 0 to 60,000 and only above 0 in `credit`; `deadline` is missing exactly in `waiting` and `result`; points are whole numbers from 0 to 20; `winner` and `order` match at the end.

Actions, added to `contestAction`. `number` is `n.min(1).max(10)`.

```ts
z.strictObject({ type: z.literal("begin"), number }),
z.strictObject({ type: z.literal("skip"), number, skips: n.max(1) }),
z.strictObject({ type: z.literal("got"), number }),
z.strictObject({ type: z.literal("resume"), number }),
z.strictObject({ type: z.literal("credit"), number, seat: seat.nullable() }),
```

- All are accepted only from the actor, in the right phase and turn. As in Impostor, an action is recorded and the tick that follows changes the phase. Picking the name already marked is refused.
- `skip` carries the number of skips so far. A double tap is refused instead of skipping twice.
- `credit` with a seat works in `credit` and `reveal`. `null` means Nobody and works only in `reveal`.
- `credit` is refused for the actor's own seat, and after an `absent` turn.

### 4.6 What each screen receives

Public: `game, seats, turn, winner, attempt, order, phase, number, turns, actor, next, category, skips, duration, remaining, outcome, guesser, word, rows`. Private: `card`.

`rows` are `{ seat, points, gain }`. `gain` is the pending 2 or 1 during `reveal` and 0 otherwise; it joins `points` when `reveal` ends.

| Field | ready | act | credit | reveal | result |
|---|---|---|---|---|---|
| `card` for the actor | `{ word }` | `{ word }` | `{ word }` | null | null |
| `card` for everyone else, watchers, TV | null | null | null | null | null |
| `word` | null | null | null | the word, or null when `absent` | null |
| `guesser`, `outcome` | null | null | null | set | null |
| `category`, `skips`, `actor` | set | set | set | set | set |
| `next` (seat) | null | null | null | the next actor, null on the last turn | null |

- In `credit`, `remaining` is the 20-second clock, not the stopped one.
- The schema refine requires `word === null` outside `reveal`, and `word === null` when `absent`.
- The TV refine requires `card === null` in every phase.
- Skipped words appear in no message to anyone but the actor, before or after.
- The actor is public from the start, so the actor's screen may look different.

### 4.7 Words

300 words or short phrases, at most 24 characters in every language.

| Code | Count | English | Spanish | Portuguese |
|---|---|---|---|---|
| `actions` | 60 | Actions | Acciones | Ações |
| `animals` | 40 | Animals | Animales | Animais |
| `jobs` | 40 | Jobs | Trabajos | Profissões |
| `sports` | 40 | Sports and games | Deportes y juegos | Esportes e jogos |
| `things` | 50 | Things | Cosas | Coisas |
| `moments` | 40 | Everyday moments | Momentos cotidianos | Momentos do dia a dia |
| `feelings` | 30 | Feelings | Sentimientos | Sentimentos |

Each row must pass these checks by reading, in addition to 2.3:

- It can be shown with the body alone in under a minute, without sound, pointing at an object in the room or spelling.
- It needs no props, lying on the floor, lifting a person, or running.
- It does not imitate a disability, an accent, an ethnicity or a gender stereotype.
- There is one clear answer. Drop a row if a near synonym is just as likely, such as "glad" beside "happy".

| Category | en | es | pt-BR |
|---|---|---|---|
| actions | Brushing your teeth | Cepillarse los dientes | Escovar os dentes |
| animals | Kangaroo | Canguro | Canguru |
| jobs | Firefighter | Bombero | Bombeiro |
| sports | Bowling | Boliche | Boliche |
| things | Umbrella | Paraguas | Guarda-chuva |
| moments | Missing the bus | Perder el autobús | Perder o ônibus |
| feelings | Surprised | Sorprendido | Surpreso |

Impostor and Charades may share an idea, such as Umbrella. Each game has its own used list.

A Charades word or phrase has at most five words in each language.

### 4.8 Phone screen, 360 x 740

Same frame as Impostor: standings, one line ("Turn 3 of 9 · Animals", seconds), main area, main button.

- **Actor, ready:** the hold card about 300 x 210 px, "Act it out. No talking, no sounds, no pointing at things.", a secondary **Change word (2 left)**, and the main button **Start**.
- **Actor, act:** a very large countdown, a smaller hold card 140 px high, **Change word**, and the main button **Someone got it!**, 72 px high so it can be hit without looking. The word is never shown unless held, because the actor's phone may face the others.
- **Actor, credit:** "Who got it?" and one button per other player, at least 56 px high, then **Keep going** below a gap of at least 24 px.
- **Actor, reveal:** the word, the same name buttons with the current pick marked, and **Nobody**.
- **Others, ready:** "Ben is getting ready."
- **Others, act:** the actor's name, a very large countdown and "Say your guesses aloud". No buttons.
- **Others, credit:** "Ben is choosing who got it."
- **Others, reveal:** the word, "Mia got it" or "Nobody got it", pending points labelled "This turn", and "Next: Ana".

Accessibility: the same status-line rules as Impostor. Names are "Mia got it", with `aria-pressed`. The Skip button says how many changes are left. At the end of the time, both the actor's and guessers' phones give one vibration and the shared end sound; everyone's is the same.

Per-theme values go in `SHARED/themes/games.css` under `.charades`.

### 4.9 TV screen, 1920 x 1080

New `WEB/tv/Charades.tsx` and `.css`, same base as Impostor.

- **Left two thirds:** the actor's avatar and name, the category in large letters and a countdown ring filling about half the height, readable from across the room.
  - `ready`: "Ben is getting ready."
  - `act`: the ring and "Say your guesses aloud". Background shapes drift faster in the last 10 seconds and the ring changes shape as well as colour.
  - After a skip: "New word" for two seconds.
  - `credit`: the ring is paused, with "Who got it?"
  - `reveal`: the word very large, the guesser's avatar jumping once, and points.
- **Right third:** standings, with the current actor marked and the next actor labelled during `reveal`.
- **Result:** the existing winner view and confetti.
- Reduced motion: steady background, no jump, and a ring that changes once per second.

The TV never shows the word, its length or a hint before `reveal`.

### 4.10 Artwork

`WEB/scripts/themes/charades.ts`: **two simple open hands framing an empty speech bubble, with three short motion lines.** No faces, film reels or clapper boards, because films are not part of the game. Shapes per theme follow the table in 3.11. Files: `SHARED/games/126-charades/artwork/<theme>/cover.svg` and `SHARED/assets/thumbs/charades.svg`.

### 4.11 Text

`SHARED/games/126-charades/messages.ts`, `.es.ts`, `.pt.ts`.

| Key | English | Spanish | Portuguese |
|---|---|---|---|
| `rules` | Act it out. No talking, no sounds, no pointing at things. | Represéntalo. Sin hablar, sin sonidos y sin señalar objetos. | Faça a mímica. Sem falar, sem sons e sem apontar para objetos. |
| `start` | Start | Empezar | Começar |
| `change` (plural by `{n}`) | Change word ({n} left) | Cambiar palabra (quedan {n}) | Trocar palavra (restam {n}) |
| `changed` | New word | Palabra nueva | Palavra nova |
| `turn` | Turn {n} of {total} | Turno {n} de {total} | Vez {n} de {total} |
| `gettingReady` | {name} is getting ready | {name} se está preparando | {name} está se preparando |
| `acting` | {name} is acting | Actúa {name} | {name} está fazendo a mímica |
| `aloud` | Say your guesses aloud | Di tus respuestas en voz alta | Diga seus palpites em voz alta |
| `got` | Someone got it! | ¡Alguien acertó! | Alguém acertou! |
| `who` | Who got it? | ¿Quién acertó? | Quem acertou? |
| `choosing` | {name} is choosing who got it | {name} elige quién acertó | {name} escolhe quem acertou |
| `resume` | Keep going | Seguir | Continuar |
| `nobody` | Nobody | Nadie | Ninguém |
| `gotIt` | {name} got it | Acertó {name} | {name} acertou |
| `noneGot` | Nobody got it | Nadie acertó | Ninguém acertou |
| `absent` | {name} is away. Turn skipped. | {name} no está. Se salta el turno. | {name} está fora. A vez foi pulada. |
| `word` | The word was {word} | La palabra era {word} | A palavra era {word} |
| `gain` | This turn | Este turno | Esta vez |
| `next` | Next: {name} | Siguiente: {name} | Próxima vez: {name} |

Reuse `hold`, `secret`, `waiting` and `watching`. Put those four in `SHARED/online/party/messages/party*.ts` when building Impostor, not in the game's own file.

| Where | English | Spanish | Portuguese |
|---|---|---|---|
| Blurb | 3–5 players · One phone each | 3 a 5 personas · Un teléfono cada una | 3 a 5 pessoas · Um celular para cada uma |
| Instructions | One player holds the card to see a secret word, then acts it out without talking. Everyone else says guesses aloud. When someone gets it, the actor stops the clock and picks who it was. The guesser scores 2 points and the actor 1. You can change the word twice per turn. Most points wins. | Una persona mantiene pulsada la carta para ver una palabra secreta y la representa sin hablar. Los demás dicen sus respuestas en voz alta. Cuando alguien acierta, quien actúa para el reloj y elige quién fue. Quien acierta suma 2 puntos y quien actúa, 1. Puedes cambiar la palabra dos veces por turno. Gana quien tenga más puntos. | Uma pessoa segura a carta para ver uma palavra secreta e faz a mímica sem falar. Os outros dizem seus palpites em voz alta. Quando alguém acerta, quem faz a mímica para o relógio e escolhe quem foi. Quem acerta ganha 2 pontos e quem faz a mímica, 1. Você pode trocar a palavra duas vezes por vez. Vence quem tiver mais pontos. |

## 5. Files to create

| File | Impostor | Charades |
|---|---|---|
| `CORE/room/<slug>.ts`, `.test.ts` | yes | yes |
| `WORKER/src/<slug>-words.json` | yes | yes |
| `WORKER/test/<slug>.test.ts` | yes | yes |
| `WORKER/test/party-words.test.ts` | create | extend |
| `SHARED/games/<id>-<slug>/Phone.tsx`, `<slug>.css`, `messages.ts`, `.es.ts`, `.pt.ts`, `theme-manifest.ts`, `Phone.test.tsx` | yes | yes |
| `SHARED/games/<id>-<slug>/artwork/{pop,rush,club,puff,byte}/cover.svg` (generated) | yes | yes |
| `SHARED/assets/thumbs/<slug>.svg` (generated) | yes | yes |
| `SHARED/online/party/HoldCard.tsx`, `holdCard.css`, `HoldCard.test.tsx` | yes | |
| `SHARED/online/party/useAwake.ts` | yes | |
| `SHARED/online/party/lobby/WordLanguage.tsx` | yes | |
| `WEB/tv/<Name>.tsx`, `.css` | yes | yes |
| `WEB/scripts/themes/<slug>.ts` | yes | yes |
| `WEB/online-e2e/tv-<slug>.ts` | yes | yes |
| Pictures listed in section 9 | yes | yes |

Use `SHARED/games/120-quiz-night` as the model for the folder.

## 6. Existing files to edit

### Protocol

| File | Change |
|---|---|
| `games.ts` | Section 2.1 |
| `contest.ts` | Actions, strict view and refine |
| `tv.ts` | `publicContest.refine` |
| `party-v2.ts` | Slug in `choice`, and in the exclude list of `command` beside Quiz Night |
| `metrics.ts` | Slug in the game enum. No other field |
| `room-settings.ts`, `saved-party.ts` | `content` (Impostor only) |
| `index.test.ts`, `saved-party.test.ts`, `room-settings.test.ts`, `tv.test.ts`, `stream.test.ts` | Counts and the new cases |

### Worker

`src/table.ts` (`start`, `advance`, `contestView`, `promoteSeat`), `src/saved-alarm.ts`, `src/saved-game.ts` (`begin`, `gameCommand`, `select`), `src/saved-round.ts`, `src/saved-state.ts`, `src/saved-validation.ts`, `src/saved-members.ts`.

`promoteSeat` needs no new case: roles are row positions, and the shared lines already renumber `seats`, `order`, `winner` and `rows[].seat`. Prove it with a test.

In `validRound`, `!!t.autoAt` must equal `!!t.state.deadline`, as for Sketch.

`tv-view.ts`, `results.ts`, `saved-summary.ts` and `game-scores.ts` should need no change. The summary carries only the game and turn.

### Shared

| File | Change |
|---|---|
| `catalog/index.ts` | Entry in `ROOM_GAMES` with `maxPlayers: 5` |
| `catalog/names.es.ts`, `names.pt.ts` | Names |
| `catalog/blurbs*.ts`, `instructions*.ts`, `rules.ts` | Section 3.12 or 4.11 |
| `catalog/popular.ts` | Section 7 |
| `shell/aliases.ts` | Section 7 |
| `shell/GameTiles.tsx` | Section 2.1 |
| `online/stage.ts`, `online/shape.ts` (`"G"`), `online/paint.ts` if the default is wrong | Beside Quiz Night |
| `online/capabilities.ts` | Slug in `hidden`; `minPlayers` |
| `online/party/group.ts`, `session.ts`, `Requests.tsx`, `Stage.tsx` | Section 2.1, and the word-language line on the ready panel |
| `online/party/lobby/RoomLobby.tsx`, `RoomSettings.tsx`, `messages/lobby*.ts` | Sections 2.1 and 2.2 |
| `online/party/contest/Screen.tsx` | `lazy` Phone, key `generation-round` or `generation-number`, and `send` as Quiz Night does |
| `online/party/contest/display.ts` | Slug in the list `TurnView` leaves out |
| `themes/games.css` | Theme values |

`send` in `Phone.tsx` must not block the button forever. Keep a local "sending" flag and clear it when the view changes, when `send` becomes unavailable, or after 3 seconds.

### Web and mobile

| File | Change |
|---|---|
| `WEB/tv/Contest.tsx` | `lazy` screen |
| `WEB/scripts/themes/export.ts` | Cover list and the thumb copy |
| `WEB/vite.config.ts`, `MOBILE/vite.config.ts` | Word-file guard (Impostor only) |
| `MOBILE/vite.config.ts` | Slug in both room-game exclude lists and the `group` list; counts |
| `MOBILE/scripts/verify.mjs` | Room-game assertions and counts |
| `MOBILE/scripts/crossplay.mjs` | Count only if section 8 says so |
| `WEB/test/theme-inventory.test.ts` | Slug in the room-only list |
| `tasks/epics/41-five-themes/wave-04.csv` | Five rows, batch `04-05`, copied from Quiz Night |
| `tasks/epics/41-five-themes/inventory.csv` | Run `bun run themes:inventory` |
| `tasks/epics/34-two-player-webrtc/coverage.md` | Update with `vitest -u` after reading the difference |
| `WEB/online-e2e/saved-tv.spec.ts` | Import `tv-<slug>.ts` |

### Documents

- `docs-internal/architecture/two-player-languages.md`: the aligned word file, `content` in room settings, and where the host changes it (Impostor). Add Charades to the list.
- `apps-games/two-player-docs/room-tv/README.md`: one section per game with rules, secrecy, artwork and pictures.
- `WEB/README.md` and `docs-internal/gaming/app-source-registry.md`: no change; their 107 counts games playable on one phone.

## 7. Countries and search words

Positions are judgement. No store chart was checked for these two games. Append to the **end** of each list, so no tested first place changes.

| List in `popular.ts` | Impostor | Charades |
|---|---|---|
| `US`, `CA AU NZ GB IE` | append | append |
| `ES`, `MX`, `AR UY`, `CO VE EC PE BO CL` | append | append |
| `BR PY` | append | append |
| `FR`, `DE AT CH`, `IT` | append | |
| `IN`, `PH` | | append |
| `WORLD` | after `sketch-guess` | after `impostor` |

Aliases are search-only and never shown:

```ts
impostor: ["imposter", "undercover", "spyfall", "chameleon", "among us", "infiltrado", "espía", "espião", "who is the spy"],
charades: ["mímica", "heads up", "dumb charades", "guess up", "mime", "pantomime", "imagem e ação", "adivina"],
```

Search tests to add: `undercover`, `infiltrado` → `impostor` first; `heads up`, `mime`, `mimica` → `charades` first. If a word already finds another game first, drop that alias.

## 8. Fixed counts

| What | Now | Impostor | Charades |
|---|---|---|---|
| All games: `PROTO/index.test.ts`, `WEB/test/online.test.ts`, coverage text | 112 | 113 | 114 |
| Room-only games in `WEB/test/online.test.ts` | 5 | 6 | 7 |
| Mobile, connected: `MOBILE/vite.config.ts`, `verify.mjs` | 111 | 112 | 113 |
| Mobile, offline | 106 | 106 | 106 |
| One-phone games | 107 | 107 | 107 |
| `tables`, `pairGames`, `pilots` | 17, 89, 9 | same | same |

Two counts need care:

- `crossplay.mjs` and room tests look for text such as "112 games for 2". A 3-player game is not offered to two people, so these probably stay. Run them and change a number only if the real screen shows a new one.
- `scripts/games/registry-games-two-player.ts` says "112 games to play…". The city-racer thread is editing `scripts/games/*`. Do not edit it; report the new number to the orchestrator.

## 9. Tests

### 9.1 Core

For both games with 3, 4 and 5 players: full match, draw, number of rounds or turns, opener rotation, refused actions (wrong phase, round, person, repeated), offline cases, no repeats, and reset when the words run out.

- **Impostor:** every row of the worked-cases table; every score; no self-vote; `hurried` happens once; options come only from unused words; over many deals each person is impostor about equally often and can be impostor twice in a row.
- **Charades:** both skips and a refused third; double skip; stop, resume and the remaining time; credit to an offline player; credit timeout; correction and Nobody in `reveal`; points added once; actor absent, and returned once.

### 9.2 Secrecy

Copy the harness in `WORKER/test/sketch.test.ts`, which captures every message. In one test per game and per player count, connect all phones, a TV and a person who joins late. Play a full match through every phase.

Read **every** raw message sent to every socket, plus `frame()`, standings, `/summary`, match history, `gameScores`, metrics, captured `console` output and refused-move replies. Then check:

1. **Impostor:** the word is in no message to the impostor before `reveal`, except as one of the six options in `guess`. It is in no message to a watcher or the TV before `reveal`.
2. **Impostor:** nothing tells a player, watcher or TV who the impostor is before `guess`. `card.word` is null only in the impostor's own messages.
3. **Impostor:** options go only to the impostor.
4. **Swap test:** build two states that differ only in the impostor and the word (same category and points). In `waiting`, `look`, `clues` and `vote`, `JSON.stringify(impostorView(state))` must be identical. A player who is not the impostor in either state must get identical views when only the impostor differs.
5. **Charades:** the word is only in the actor's messages before `reveal`. Skipped words are only ever in the actor's messages. After an `absent` turn the word is in none.
6. Use words that occur nowhere else, such as `ZZWORD1`, so a search of the raw text is reliable. Search for ids too; ids are never sent.
7. `tvFrame` refuses a frame with `card`, `options`, `mine`, or an early `word`, `impostor` or `vote`, one test for each.
8. Tests 1–5 still pass after a Worker restart, a phone reload, and `promoteSeat` in the middle of a round.

Also test: an overdue alarm after restart; late join does not reset the match; a player leaving ends it with no result and a watcher leaving does not; the room language is taken from the first host selection, changed by the host only, and fixed at the start; changing language does not repeat an idea; the word-file guard throws for both bundles.

### 9.3 Phone

- `HoldCard`: the word is not in `document.documentElement.outerHTML` at rest. It appears while held, and is gone after every release event in 2.6. Keyboard shows and hides it. Its size does not change.
- **Impostor:** render `look`, `clues` and `vote` for a player and for the impostor, held and not held. After replacing the one large line, the HTML must be identical.
- A watcher sees no card and no buttons.
- Text exists in all three languages, and the longest category and names fit.

### 9.4 Browser

`WEB/online-e2e/tv-impostor.ts` and `tv-charades.ts`, modelled on `tv-quiz.ts`:

- 3 phones and a TV, then 5 phones and a TV, full match with fast times, result and rematch.
- Use Playwright's `websocket` events to read every frame on every page, and repeat secrecy checks 1–3 or 5. Take the real word from the page that may see it.
- Three phones in English, Spanish and Portuguese in one room: one word language, three interface languages.
- Reload the impostor's or actor's phone in the middle and check the card returns.
- Layout at 320 x 568, 360 x 740 and 390 x 844 with five 20-character names, two-digit scores and the longest words. Nothing is cut and every button is at least 44 px high.
- TV at 1280, 1920 and 3840 px wide, in all five themes, with `inspectLooks`.

Pictures, taken on `bun run build:themes` with `TV_SHOTS=<dir>`:

- `apps-games/two-player-docs/room-tv/tv/`: `impostor-clues.png`, `impostor-vote.png`, `impostor-reveal.png`, `impostor-result.png`, `charades-acting.png`, `charades-reveal.png`, `charades-result.png`.
- `apps-games/two-player-docs/room-tv/phone/`: `impostor-card.png` (held), `impostor-vote.png`, `impostor-guess.png`, `charades-actor.png`, `charades-credit.png`, `charades-guesser.png`.

## 10. Commands

Run per game. Independent checks can run in parallel; browser tests use fixed ports, so run one at a time.

```bash
# Unit tests and types
(cd packages/duo-protocol && bun run typecheck && bun run test)
(cd apps-games/two-player-core && bunx tsc --noEmit && bunx vitest run src/room)
(cd apps/duo-worker && bunx tsc --noEmit && bun run test)
(cd apps-games/two-player && bunx tsc --noEmit && bunx vitest run)
(cd apps-games/two-player-mobile && bunx tsc --noEmit && bunx vitest run --environment happy-dom)
bunx turbo run build typecheck --filter='@web-games/two-player*' --filter='@repo/duo-*'
bun run knip:ci
bun run check:staged-types
bunx biome check --write <your files>

# Browser, in apps-games/two-player
bun run build:pilot && bun run themes:isolation
DUO_PARTY_TEST=1 bun run e2e:pilot saved-tv.spec.ts
DUO_PARTY_TEST=1 bun run e2e:pilot saved-language.spec.ts
bun run e2e:pilot navigation.spec.ts
bun run e2e boot.spec.ts shell.spec.ts helpers/helpers.spec.ts stage.spec.ts stage-polish.spec.ts

# As the release runs it
bun run build:production
DUO_TEST_ENV=production DUO_PARTY_TEST=1 DUO_ALL_PAIRS=1 bun run e2e:pilot metrics.spec.ts group.spec.ts navigation.spec.ts identity.spec.ts
```

Notes:

- `apps/duo-worker/tsconfig.json` covers only `src`. Keep test types exact; do not cast to something that becomes `never`.
- The core package has no Node types. Do not use `process.env` there.
- `build:pilot` shows the old dark look. Judge and photograph on `bun run build:themes`, then glance at the other four themes.
- A cold Chess page was **91,667** compressed bytes on 1 January 2027 with `build:production`. The limit is 102,400 and must not be raised. Measure before and after each game.
- A `knip` failure that names only city-racer belongs to another thread.
- Follow the connection helpers already in `online-e2e`; do not write new ones.

## 11. Acceptance

A game is done when:

1. Three, four and five phones finish a match, with and without a TV, and play again.
2. Every test in section 9 exists and passes, and no existing test was weakened, skipped or removed.
3. The secrecy tests read every message, and fail when `card` is added to the public view on purpose. Try this once and undo it.
4. With two phones side by side, nobody can tell the impostor's screen from another until the card is held.
5. One room with phones in three languages shows one word language and three interface languages.
6. Names, buttons and scores fit at 320, 360 and 390 px in all three languages and five themes, and "Vermelho" with a two-digit score is not cut.
7. The TV is readable at 1280 px and keeps its safe margins with five long names.
8. Cold Chess is under 102,400 bytes.
9. The counts in section 8 are right, and the word files are in neither client bundle.
10. The documents and pictures are updated.

## 12. Open points for the owner

1. Is the wake lock available in the Android and iOS apps? If not, decide whether the apps need a native one.
2. Should a native Spanish and a native Brazilian Portuguese speaker read the two lists before promotion? Recommended.
3. Are 20 seconds per clue, 60 seconds to vote and 60 seconds to act right? Play one evening and adjust the time tables.
4. A player who leaves ends the match for everybody, as in every table game today. Is that still right with five people?
5. Does a trademark search allow both names in the stores?
