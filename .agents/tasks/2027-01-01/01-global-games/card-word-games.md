# Three new games: Truco, Rummy, Lantern Words

Build order: **Truco, then Rummy, then Lantern Words.** One agent builds one game and finishes its checklist before the next starts. Truco also builds the 40-card deck that Rummy uses. Every rule here is settled. If the code makes one impossible, stop and report instead of inventing another.

Read `new-games.md` first. Its sections 2.1 (hidden hands), 2.2 (`FullTable`), 2.3 (the pause between deals), 2.4 (field names) and 2.5 (key order in actions) apply here unchanged and are not repeated.

Paths are from the repository root. Short forms:

- `CORE` = `apps-games/two-player-core/src`
- `SHARED` = `apps-games/two-player-shared/src`
- `WEB` = `apps-games/two-player`
- `MOBILE` = `apps-games/two-player-mobile`
- `WORKER` = `apps/duo-worker`
- `PROTO` = `packages/duo-protocol/src`

Lines marked **(measured)** come from throwaway simulations written for this document with simple bots, not from the real code. Lines marked **(target)** were not measured.

## 1. Decisions at a glance

| | Truco | Rummy | Lantern Words |
|---|---|---|---|
| Id, slug | 127 `truco` | 128 `rummy` | 129 `lantern-words` |
| English | Truco | Rummy | Lantern Words |
| Spanish | Truco | Chinchón | Faroles y letras |
| Portuguese | Truco | Rummy | Lanternas e Letras |
| Tab (`archetype`) | `CD` | `CD` | `GT` |
| `minTouchPoints`, `hasBot`, `batch` | 1, true, 13 | 1, true, 13 | 1, true, 13 |
| Hidden information | Hands; envido counts never said aloud | Hands and stock | None, except letters not drawn yet |
| `passDevice` | true | true | not set |
| One phone | Pass the phone, with a cover | Pass the phone, with a cover | Screen turns to the next player, no cover |
| Online | Worker table | Worker table | Worker table |
| Choice before playing | Argentine or Brazilian rules | None | None on one phone; word language in a room |
| Match | Argentine to 15, Brazilian to 12 | Start with 50 points; first to run out loses | 6 words each |
| Size of a match | about 12 hands, 85 to 105 taps **(measured)** | about 5 deals, 10 or 12 turns each **(measured)** | 12 turns |
| Expected length | 6–10 minutes; longer when passing one phone | 6–9 minutes | 5–7 minutes |

Truco, rummy and chinchón are traditional names and belong to nobody. "Lantern Words" is original wording. One web search found no app of that name. That is not a trademark check; the owner should make one before store promotion.

All three use `kind: "turn"` and `match: { pointsToWin: 1, maxRounds: 1 }`. Hands, deals and turns live inside one core round, as in Dominoes.

Out of scope: rooms of 3 to 5 playing these games together, teams of four in Truco, and a live TV board. In a larger room two people play and the rest watch. The TV and watchers get the title, names, turn and public score only.

## 2. Shared pieces

### 2.1 The 40-card deck (built with Truco)

`CORE/kits/deck40/index.ts`, so the package path `kits/deck40` works. Cards are ids 0 to 39.

```ts
export const DECK40 = 40;
export const suit40 = (id: number) => Math.floor(id / 10); // 0 to 3
export const rank40 = (id: number) => id % 10;             // 0 to 9
```

| `rank40` | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|---|
| Spanish card | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 10 page | 11 horse | 12 king |
| French card | A | 2 | 3 | 4 | 5 | 6 | 7 | J | Q | K |

| `suit40` | 0 | 1 | 2 | 3 |
|---|---|---|---|---|
| Spanish | swords | clubs (bastos) | coins | cups |
| French | spades | clubs | diamonds | hearts |

There are no 8s, 9s or jokers in either deck. This is the traditional deck for both kinds of truco and for 40-card chinchón.

`SHARED/kits/deck40/`: `DeckCard.tsx` (`{ id?: number; skin: "spanish" | "french"; size; state }`, no id draws the back), `SpanishSuit.tsx`, `deck40.css`, `messages.ts`, `.es.ts`, `.pt.ts`, `names.ts` (`cardName(id, skin)`). French faces reuse `Portrait` from `SHARED/kits/card` and draw their own four suits: `SuitGlyph` there draws the app's own sun, moon, leaf and wave. Do not reuse the `Card` component there: its ids mean 52 cards.

**The Spanish faces are original drawings**, made as inline SVG paths in code:

- Swords: one upright blade with a round guard. Clubs: a knotty stick with two leaves. Coins: a ring with a four-point star inside. Cups: a wide goblet on a foot. Each has its own outline, so nobody needs colour to tell them apart.
- Every card has the number and a small suit sign in the top left corner, both at least 15 px tall on a 56 px card, and the same turned round at the bottom right.
- The frame line has gaps at the top and bottom, a traditional help: none for coins, one for cups, two for swords, three for clubs.
- Middle: cards 1 to 7 show one large suit sign with a small row of dots for the count. The page is a feathered hat, the horse a horse head, the king a crown, each above the suit sign.
- Do not trace or copy any printed deck. In particular, no ship, no lion, no maker's text on the 4 of cups or the ace of coins.
- Paper `#fffdf6`, 2 px dark outline `#2b2438` because the page is cream. Ink: swords blue `#245b9e`, clubs green `#2f6b3a`, coins ochre `#8f5a00`, cups red `#b3282d`. French: spades and clubs dark, hearts and diamonds red.
- The two colours and the shapes do not change with the theme. Only the card back and the table do. Add both slugs to `fixed` in `SHARED/online/paint.ts`.

Accessible names, always in words: "{rank} of {suit}".

| Key | English | Spanish | Portuguese |
|---|---|---|---|
| name | {rank} of {suit} | {rank} de {suit} | {rank} de {suit} |
| swords, clubs, coins, cups | swords, clubs, coins, cups | espadas, bastos, oros, copas | espadas, paus, ouros, copas |
| page, horse, king (10, 11, 12) | page, horse, king | sota, caballo, rey | valete, cavalo, rei |
| spades, fclubs, diamonds, hearts | spades, clubs, diamonds, hearts | picas, tréboles, diamantes, corazones | espadas, paus, ouros, copas |
| ace, jack, queen, fking | ace, jack, queen, king | as, jota, reina, rey | ás, valete, dama, rei |
| one (Spanish card 1) | 1 | as | ás |

### 2.2 Choosing options on one phone

**The existing way:** only Poker has match options. `PreGame.tsx` draws `segmented` fieldsets and passes `options` to the `play` route, which reach `core.init({ options })` and are kept with a saved match. `GameModule.options` is the default. Chess and Ludo have no rule choice. Use the same path.

- In `SHARED/shell/PreGame.tsx`, when `slug === "truco"`, draw one more `<fieldset class="segmented" data-testid="truco-rules">` with two buttons, `rules-ar` and `rules-br`, under the opponent choice, and pass `options: { rules }`.
- Default: `br` when the app language is `pt-BR`, otherwise `ar`. Put this in `SHARED/games/127-truco/rules.ts` as `defaultRules()`. That file must import nothing but `i18n`, because PreGame loads at the start of the app.
- The game module also needs the default, for starts that skip PreGame: `get options() { return { rules: defaultRules() }; }`. A getter, because the language can change after the module has loaded.
- Cores must accept unknown or missing options: `options.rules === "br" ? "br" : "ar"`. Test fixtures pass `{}`.

### 2.3 Choosing options in a room

**The existing way:** Impostor and Charades keep the word language in the room's `style.content`. The host's phone suggests its own language with `select`; the host may change it with `editRoom`; it is read once when a match starts. Use the same path for both new choices.

| File | Change |
|---|---|
| `PROTO/room-settings.ts` | `export const trucoRules = z.enum(["ar", "br"])` and its type; `roomStyle` gets `truco: trucoRules` (already partial) |
| `PROTO/saved-party.ts` | `select` / `suggest` get `truco: trucoRules.optional()`; export `trucoRules` beside `contentLanguage` |
| `SHARED/online/party/session.ts` | `choose()` adds `{ truco: defaultRules() }` for `truco`, and `{ content: language }` also for `lantern-words` |
| `WORKER/src/saved-game.ts` `select` | For truco: `s.style = { ...s.style, truco: s.style?.truco ?? c.truco ?? "ar" }`. Add `lantern-words` to the existing `content` line. |
| `WORKER/src/saved-game.ts` `begin` | The `isTable(game)` branch also passes `s.style?.content ?? "en"` and `s.style?.truco ?? "ar"` |
| `WORKER/src/table.ts` `start` | New last parameter `truco: TrucoRules = "ar"`. In the `init` call, `options` becomes `game === "truco" ? { rules: truco } : game === "lantern-words" ? { language: content } : {}` |
| `SHARED/online/party/lobby/TrucoRules.tsx` (new) | Same shape as `WordLanguage.tsx`: a label and a `select` for the host, plain text for the other person |
| `SHARED/online/party/lobby/messages/words.ts` and translations | `truco`, `ar`, `br` texts from section 3.9 |
| `SHARED/online/party/Stage.tsx`, `lobby/RoomSettings.tsx` | Show `TrucoRules` for `truco`, and `WordLanguage` also for `lantern-words`. Load both lazily, as today. |

Behaviour: the choice is visible to both people before Ready. A change while a match is running counts from the next match. A change does not clear Ready, like the word language today. The older room paths (`party-state.ts`, `barrier.ts`) have no style and get `ar` and `en`.

### 2.4 Deal texts

Reuse `dealText` from `SHARED/kits/messages/deal.ts` for `next`, `deal`, `scored` and `waiting`.

### 2.5 Buttons and double taps

Call, answer, discard and next-hand buttons share one place at the bottom. Use `useSettled(key)` from `SHARED/online/party/useSettled.ts` with a key that changes whenever the set of buttons changes: `${deal}-${step}-${turn}-${moves}`. Buttons use the `duo-button` classes. Nothing is clickable until settled.

---

## 3. Truco

One game, two rule sets. They share the deck, the trick-taking code, the screen and the "raise the stake" code. Envido exists only in the Argentine set; the turned card only in the Brazilian set.

### 3.1 Sources

Argentine, all read on 2027-01-01:

1. Pagat, <https://www.pagat.com/put/truco_ar.html>
2. Spanish Wikipedia, <https://es.wikipedia.org/wiki/Truco_argentino>
3. Province of Buenos Aires games rules (PDF), <https://juegos.gba.gob.ar/wp-content/uploads/2026/reglamentos/especificos/deportes_adultos_mayores/truco.pdf>
4. Ludoteka, two-player version, <https://ludoteka.com/clasika/truco-en.html>

Brazilian (Truco Paulista):

1. Pagat, <https://www.pagat.com/put/truco_br.html>
2. UFFS university rules, which cite the Federação Paulista de Truco, <https://site-antigo-2025.uffs.edu.br/pastas-ocultas/bd/pro-reitoria-de-assuntos-estudantis/arquivos/regulamento-truco-paulista/@@download/file>
3. Portuguese Wikipedia, <https://pt.wikipedia.org/wiki/Truco>
4. UNESP tournament rules (PDF), <https://www.ict.unesp.br/Home/sobreoict/fundacoeseassociacoes/asfo/regulamento-de-truco-2019.pdf>

Where sources or our needs differ:

| Point | Sources | Choice |
|---|---|---|
| Argentine target | 30 is usual; 15 is also played (Wikipedia); the province tournament uses 40 | **15**. A game to 30 took 26 hands and about 215 taps **(measured)**, too long when passing a phone. |
| Halves (malas and buenas) | A 30-point game is split into 15 and 15; it changes falta envido | **None.** A 15-point match is one half. The screen never mentions them. |
| Falta envido | Pagat, Ludoteka: what the leader still needs. Wikipedia, province: the whole match if both are in the first half | **What the leader still needs to reach 15** |
| Flor | Optional; agreed before play | **Out.** It adds three more calls, can cancel envido, and is hard for a beginner. |
| Leaving before any card or call | Province: costs 2. Others: the value of the hand | **The value of the hand**, 1 at the start |
| Brazilian hand where all three tricks tie | Pagat, UFFS: nobody scores. Portuguese Wikipedia: the first player wins | **Nobody scores** |
| Both on 11 (mão de ferro) | Cards are usually played without looking | **Normal hands, no calls.** Playing blind has no decisions. This is our simplification. |
| Covered cards from the second trick | Allowed in many Brazilian rules | **Out.** A second way to play each card confuses beginners. |

### 3.2 Rules both sets share

1. Three cards each. The seat that did not start the match gets the first turn of the next hand, and so on: the **first player** (mano, mão) alternates every hand. `firstSeat` is first player of hand 1.
2. Three tricks at most. The first player leads the first trick. There is no duty to follow suit. The higher card wins the trick; equal strength is a tie.
3. The winner of a trick leads the next. After a tie, the same player leads again.
4. Who wins the hand, checked after every trick:

| Tricks so far | Winner |
|---|---|
| One side has won two | That side |
| First tied, second won | Winner of the second |
| First won, second tied | Winner of the first |
| First and second tied, third won | Winner of the third |
| One each, third tied | Winner of the first |
| All three tied | Argentine: the first player. Brazilian: nobody. |

The hand stops as soon as it is decided. A third card is not played for nothing.

5. The hand is worth 1 unless raised. The winner of the hand gets its value.
6. **Raising.** On your own move, or as your answer to a raise, you may ask for the next value. The other person answers: accept, refuse, or raise again. Raising again accepts the last raise and asks for the next.
7. Nobody may raise twice in a row. After a raise is accepted, only the person who **accepted** it may ask for the next one, now or later in the hand.
8. Refusing ends the hand. The person who asked gets the value before that raise.
9. **Leaving.** On your own move, with nothing waiting for an answer, you may leave the hand. The other person gets its current value. While a question waits, use Refuse instead; there is no Leave button.
10. Calls never change whose card is next. After an answer, play goes back to the person who was about to play a card.
11. Scores stop at the target: show 15, not 17. The match ends the moment someone reaches it, even in the middle of a hand.
12. Bluffing is allowed. Nothing on screen says whether a call matches the cards.

### 3.3 Argentine set (`ar`)

Deck: Spanish cards. Target 15.

Strength, high to low:

| | Cards | Strength |
|---|---|---|
| 1 | 1 of swords | 14 |
| 2 | 1 of clubs | 13 |
| 3 | 7 of swords | 12 |
| 4 | 7 of coins | 11 |
| 5 | all 3s | 10 |
| 6 | all 2s | 9 |
| 7 | 1 of coins, 1 of cups | 8 |
| 8 | all 12s | 7 |
| 9 | all 11s | 6 |
| 10 | all 10s | 5 |
| 11 | 7 of clubs, 7 of cups | 4 |
| 12 | all 6s | 3 |
| 13 | all 5s | 2 |
| 14 | all 4s | 1 |

Raises:

| Call | Hand worth if accepted | Caller gets if refused |
|---|---|---|
| Truco | 2 | 1 |
| Retruco | 3 | 2 |
| Vale cuatro | 4 | 3 |

**Envido** is a side bet on the cards as dealt.

- Count: two cards of one suit give 20 plus their numbers; 10, 11 and 12 count 0. With three of one suit, use the best two. With no pair, the count is the highest single card. The range is 0 to 33.
- Examples: 7 and 6 of cups with any card: 33. 12 and 11 of swords: 20. 12 of coins, 11 of cups, 10 of swords: 0.
- The count uses the three cards dealt, even if some are already on the table.
- The higher count wins. On a tie, the first player wins.

When envido may be opened:

1. Only in the first trick, and only by a person who has not yet played their own first card.
2. On your own move, if nobody has accepted a truco in this hand and there has been no envido in this hand.
3. **Envido goes first:** if the other person has called truco (the first raise), you may answer with an envido call instead. The truco waits. When envido is settled, the same person must answer the truco. A retruco accepts the truco, so after it envido is closed.
4. Once an envido question has been answered, there is no second one in that hand.

Calls and order. A later call accepts the ones before it:

| After | You may still add |
|---|---|
| nothing | Envido, Real envido, Falta envido |
| Envido | Envido (once more), Real envido, Falta envido |
| Envido, Envido | Real envido, Falta envido |
| a chain with Real envido | Falta envido |
| a chain with Falta envido | nothing |

Points. Envido adds 2, real envido adds 3. A chain with falta envido, when accepted, is worth only the falta value, 15 minus the leader's score. Refused, the caller gets the value of the chain without the last call, or 1 if there was only one call.

| Chain | Accepted | Refused |
|---|---|---|
| Envido | 2 | 1 |
| Real envido | 3 | 1 |
| Falta envido | falta | 1 |
| Envido, Envido | 4 | 2 |
| Envido, Real | 5 | 2 |
| Envido, Falta | falta | 2 |
| Real, Falta | falta | 3 |
| Envido, Envido, Real | 7 | 4 |
| Envido, Envido, Falta | falta | 4 |
| Envido, Real, Falta | falta | 5 |
| Envido, Envido, Real, Falta | falta | 7 |

Settling an accepted envido:

1. Points are added at once, before the truco points of that hand. If that reaches 15, the match is over.
2. The first player's count is announced. The other person's count is announced only if it is **higher**. Otherwise the screen says they said "good" (son buenas) and their number stays secret.
3. At the end of the hand the envido winner's counting cards are shown, as at a real table, so nobody can doubt the number. If the count came from a pair, that is two cards; otherwise one. The loser's cards are not shown.
4. After a refused envido nothing is announced or shown.

At the end of a hand, cards nobody played stay secret, except the envido winner's counting cards. So a bluff is never revealed by the app.

### 3.4 Brazilian set (`br`)

Deck: French cards, A 2 3 4 5 6 7 J Q K. Target 12.

1. After dealing, one more card is turned face up: the **turned card** (vira).
2. Strength without manilhas, high to low: 3, 2, A, K, J, Q, 7, 6, 5, 4. Note that J beats Q. Give them 10 down to 1.
3. The four cards of the next number are the **manilhas**, the strongest cards. Next goes 4, 5, 6, 7, Q, J, K, A, 2, 3, then back to 4.
4. Manilhas beat everything and never tie: clubs 14, hearts 13, spades 12, diamonds 11.
5. Two other cards of the same rank tie.

| Call | Hand worth if accepted | Caller gets if refused |
|---|---|---|
| Truco | 3 | 1 |
| Seis (6) | 6 | 3 |
| Nove (9) | 9 | 6 |
| Doze (12) | 12 | 9 |

6. **Hand of eleven** (mão de onze): when exactly one person has 11, that person first looks at their cards and the turned card and decides: play, and the hand is worth 3, or leave, and the other person gets 1. Nobody may call in that hand. This decision comes before the first card, whoever is first player.
7. **Iron hand** (mão de ferro): at 11 to 11 the hand is worth 1, nobody may call, and its winner wins the match.
8. All three tricks tied: no points, next hand. In about 50,000 simulated hands it happened at most twice **(measured)**, but it must be handled.

### 3.5 State, actions, view

`CORE/games/127-truco/types.ts`:

```ts
export type Rules = "ar" | "br";
export type EnvidoCall = "envido" | "real" | "falta";
export type Word = EnvidoCall | "truco"; // "truco" asks for the next value, whatever its name
export type TrucoAction =
  | { type: "throw"; card: number }
  | { type: "say"; word: Word }
  | { type: "reply"; yes: boolean }
  | { type: "leave" }
  | { type: "next" };

export interface TrucoState {
  rules: Rules;
  mode: MatchMode;
  phase: "play" | "summary" | "over";
  step: "eleven" | "play" | "envido" | "truco"; // who must do what
  deal: number;
  starter: Seat;                 // first player of this hand
  turn: Seat | null;             // the actor
  mover: Seat;                   // whose card is next, kept while a question waits
  dealt: PerSeat<number[]>;      // the three cards, never changed in a hand
  hands: PerSeat<number[]>;      // cards still held
  table: PerSeat<number[]>;      // cards played, one for each trick
  tricks: (Seat | "tie")[];
  vira: number | null;
  value: number;                 // what the hand is worth now
  raiser: Seat | null;           // who may raise next; null means either
  raise: { by: Seat; to: number } | null;
  chain: EnvidoCall[];
  asker: Seat | null;            // who made the last envido call
  envido: { kind: "won" | "refused"; winner: Seat; points: number } | null;
  scores: PerSeat<number>;
  last: { seat: Seat; kind: "throw" | "say" | "yes" | "no" | "leave"; word: Word | null; to: number | null } | null;
  result: { winner: Seat | null; points: number } | null;
  winner: Seat | null;
}
```

`legalActions` order: `throw` cards in hand order, then `say` in the order envido, real, falta, truco, then `reply` true, `reply` false, then `leave`. In `summary` only `next`. At most nine actions, so the Worker needs no special branch.

Who acts next, in `rules.ts`:

1. New hand: `mover = starter`. If the eleven decision applies, `step = "eleven"` and `turn` is the seat with 11; `reply` true sets `value = 3`, false gives the other seat 1 point.
2. `step = "play"`: `turn = mover`.
3. `say "truco"`: `raise = { by, to }`, `step = "truco"`, `turn` = the other seat. If a raise was waiting, first accept it: `value = raise.to`.
4. `say` an envido word: add it to `chain`, `asker` = the speaker, `step = "envido"`, `turn` = the other seat. `raise` stays as it is.
5. `reply` in `envido`: settle the points. If that ends the match, stop. Otherwise, if `raise` is set, `step = "truco"` and `turn` is the seat that did not ask for it; if not, back to rule 2.
6. `reply` true in `truco`: `value = raise.to`, `raiser` = the accepting seat, `raise = null`, back to rule 2. False: the asker wins the hand for `value`.
7. `throw`: after the second card of a trick, work out the trick, set `mover` to its winner or, after a tie, to its leader, and check the hand.

In `summary` the actor is `p1` in bot mode, otherwise the seat that will not be first player in the next hand.

View, and so the **exact content the other phone receives**:

```ts
{ rules, you, turn, winner, phase, step, deal, starter, target,
  hand: number[],                    // your own unplayed cards
  sizes: PerSeat<number>,            // cards left in each hand
  table: PerSeat<number[]>, tricks, vira, value,
  raise, chain, asker,
  can: Word[],                       // calls you may make now; [] when it is not your turn
  mine: number | null,               // your own envido count; null in the Brazilian set
  envido: null | { kind, winner, points, said: PerSeat<number | null>, cards: number[] },
  scores, last, result }
```

- `said` holds the first player's count; the other person's only when higher; both null when refused.
- `envido.cards` is `[]` until `phase` is `summary` or `over`, then the winner's counting cards.
- Nothing else about the other hand is ever sent: no `dealt`, no count of a beaten hand, no "may they call" field. `can` for the waiting person is `[]`. `turn` does not leak anything because the order of questions is public.
- Every field is named one by one. Never spread the state.

`score` returns `scores`. `outcome` returns the winner in `over`.

### 3.6 Bot

`bot.pick(view, rng, level)` sees only the view. All budgets are step counts; no clock.

**What it estimates**

- `tricksChance(view, samples)`: chance to win the hand. Draw rival hands from the cards not seen (40 minus own, played and turned card). If a rival count was announced, keep only hands that fit it, trying at most 400 draws; if none fits, use the unfiltered ones. Play out each sample with one fixed simple policy for both sides: lead the middle card first, otherwise play the cheapest winning card, otherwise the lowest card.
- `envidoChance(mine, isFirst)`: from this table of how often a random hand has at most that count **(measured, exact over all 9,880 hands)**:

| Count | 4 | 5 | 6 | 7 to 19 | 20 | 22 | 24 | 25 | 26 | 27 | 28 | 29 | 30 | 31 | 32 | 33 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| At most | .139 | .207 | .295 | .405 | .442 | .517 | .619 | .684 | .749 | .828 | .869 | .911 | .940 | .970 | .985 | 1 |

  Compute the full table once in `strength.ts` from the deck, not from this rounded list. A tie counts as a win only for the first player.
- Accepting a raise from value `v` to `w` pays when the chance to win is above `(w - v) / (2 * w)`: truco .25, retruco .17, vale cuatro .13; Brazilian truco .33, six .25, nine .17, twelve .13. People raise with good hands, so each level adds a margin.

| Level | Cards | Calls |
|---|---|---|
| Easy (1) | Cheapest winning card, otherwise the lowest. 25% of the time any card. | 12 samples. Accepts above the limit plus .05. Calls truco above .75. Opens envido at 28 or more. Never raises a raise. Bluffs 2%. |
| Medium (2) | 24 samples for each card | 24 samples. Margin .12. Calls truco above .65, raises above .75. Opens envido at 27, real at 30. Bluffs 6%. |
| Hard (3) | 60 samples for each card | 60 samples. After a rival raise, keeps the stronger half of the samples. Calls above .60, raises above .72. Envido from the table: opens above .68, adds real above .85, falta when a loss would lose the match anyway. Bluffs 13%. |

Other rules for every level:

- If refusing would lose the match at once, accept.
- Near the end, never offer a raise that gives the rival more than they need when the plain hand already wins the match.
- A bluff is a truco call with a chance under .35 (hard bluffs 13%, see As built), only as the person about to play, never the last raise. Draw the bluff number from `rng` **before** looking at the cards, so the number of random draws does not depend on them.
- Hand of eleven: play above .42 (easy .50, medium .45).
- Leave only when the chance is below .08 and the hand is worth 1, for medium and hard. Easy never leaves.
- Hard must average under 50 ms on a test machine; at most 3 cards × 60 samples × 6 plays.

`botThinkTicks` as in Tint Twist.

### 3.7 Screen at 360 x 740

`FullTable: privateTable(TrucoSeat)`, as in Dominoes and Tint Twist.

| Part | Height | Content |
|---|---|---|
| Top bar | 56 | Existing: both scores and exit |
| Rival row | 44 | Name, backs of the cards left (28 x 42), "First" mark if they lead the hand |
| Table | fills, at least 230 | Three trick columns. Rival card above, yours below, 68 x 102. Trick result under each: a check, a cross or an equals sign, with a word for screen readers. |
| Hand value | 28 | "This hand: 2 points" and "Play to 15". Brazilian: the turned card, 44 x 66, at the left of the table with the label "Turned card". |
| Status | 44, two lines | What happened and what you may do |
| Help line | 32 | Explains the picked button or the question waiting for you |
| Calls | 52, or two rows of 48 | The buttons |
| Hand | 126 | Your cards, 76 x 114, centred. Your envido count as a small label at the right (Argentine, only until the first trick ends). |

At height 640 the table cards shrink to 52 x 78 and the help line keeps its place. Nothing scrolls.

**Playing a card:** tap once to lift it, tap it again or press "Play card" to play it. A lone last card still needs the tap. Cards you cannot play now are not dimmed when a question waits; the status says "Answer first".

**Buttons in a normal move:** at most three: `Play card` (primary), `Call…`, `Leave`. `Call…` opens a small panel in the same area with the allowed calls, each with one line of help and what it pays; it closes on a tap outside or on Back. This keeps beginners from five unknown buttons. While a card is not picked, `Play card` is disabled.

**Buttons for a question:** `Accept` (primary), `Refuse`, `Raise…`. `Raise…` opens the same panel with the next truco value or the envido calls that are allowed. Both buttons show the stake: "Accept · 2", "Refuse · 1".

**Order of strength:** a `?` button, 44 x 44, at the right of the value line, opens a local sheet with the 14 groups high to low, or the 10 ranks with the four manilhas of this hand marked. It sends no action. Cards that are manilhas have a small star in the corner on the table and in the hand.

**End of a hand (`summary`):** the three tricks stay. Lines: who won the hand and "+2 points"; envido result if there was one, with the counting cards; then the two match scores under the label "Match score". Then `Next deal`.

Bot mode shows its calls as a bubble on the rival row for at least 1.2 seconds, and always in the status line, so reduced motion loses nothing.

Accessibility: the hand is a `role="group"` labelled "Your cards"; each card a button with its name, "strongest" mark and "picked". The status is `aria-live="polite"`. Column labels read "Trick 1: you won with 7 of coins against 12 of cups".

Test ids: root `tr-p1` / `tr-p2` with `data-enabled`; `tr-card-{id}` with class `tr-card`; `tr-play`, `tr-call`, `tr-leave`, `tr-accept`, `tr-refuse`, `tr-raise`, `tr-say-{word}`, `tr-next`, `tr-order`.

### 3.8 Files only Truco has

`CORE/games/127-truco/`: `strength.ts` (both tables, `beats`, `manilha`, the envido counts), `calls.ts` (which calls are allowed, chain values), `tricks.ts` (who won the hand), plus the usual files in section 6. `SHARED/games/127-truco/`: `TrucoSeat.tsx`, `Calls.tsx`, `Order.tsx`, `Summary.tsx`, `truco.css`, `rules.ts`.

### 3.9 Words

"Envido", "Retruco" and the like stay in Spanish in every language for the Argentine set; they are the names of the calls. The help line explains them. The Brazilian names are translated only where they are plain numbers.

| Key | English | Spanish | Portuguese |
|---|---|---|---|
| rules | Rules | Reglas | Regras |
| ar | Argentine | Argentino | Argentino |
| br | Brazilian | Brasileño | Paulista |
| truco, retruco, vale | Truco, Retruco, Vale cuatro | Truco, Retruco, Vale cuatro | Truco, Retruco, Vale cuatro |
| six, nine, twelve | Six, Nine, Twelve | Seis, Nueve, Doce | Seis, Nove, Doze |
| envido, real, falta | Envido, Real envido, Falta envido | same | same |
| playCard | Play card | Jugar carta | Jogar carta |
| call | Call… | Cantar… | Pedir… |
| accept | Accept · {n} | Quiero · {n} | Aceitar · {n} |
| refuse | Refuse · {n} | No quiero · {n} | Correr · {n} |
| raise | Raise… | Subir… | Aumentar… |
| leave | Leave hand | Ir al mazo | Sair da mão |
| value | {one: "This hand: {count} point", other: "This hand: {count} points"} | Esta mano: {count} punto(s), as two plural forms | Esta mão: {count} ponto(s), as two plural forms |
| target | Play to {n} | A {n} puntos | Até {n} pontos |
| vira | Turned card | Carta vuelta | Vira |
| manilha | Top card | Manilla | Manilha |
| first | First | Mano | Mão |
| count | Your envido: {n} | Tu envido: {n} | Seu envido: {n} |
| asks | {name}: {call} | {name}: {call} | {name}: {call} |
| accepted | {name} accepts. | {name} quiere. | {name} aceita. |
| refused | {name} refuses. | {name} no quiere. | {name} corre. |
| left | {name} leaves the hand. | {name} se va al mazo. | {name} sai da mão. |
| said | {name} has {n}. | {name} tiene {n}. | {name} tem {n}. |
| good | {name}: that is good. | {name}: son buenas. | {name}: são boas. |
| wonEnvido | Envido: {name} +{n} | Envido: {name} +{n} | Envido: {name} +{n} |
| wonHand | {name} wins the hand: +{n} | Mano para {name}: +{n} | Mão de {name}: +{n} |
| nobody | All tied. No points. | Todo empatado. Sin puntos. | Tudo empatado. Sem pontos. |
| eleven | You have 11. Play for 3 points, or leave and give 1. | Tienes 11. Juega por 3 puntos o vete y da 1. | Você tem 11. Jogue por 3 pontos ou saia e dê 1. |
| iron | 11 to 11. This hand wins the match. No calls. | 11 a 11. Esta mano decide. Sin cantos. | 11 a 11. Esta mão decide. Sem pedidos. |
| order | Card order | Orden de las cartas | Ordem das cartas |
| score | Match score | Puntos de la partida | Placar da partida |
| trick | Trick {n} | Baza {n} | Vaza {n} |

Help lines. One always shows for the picked call or the waiting question:

| Call | English | Spanish | Portuguese |
|---|---|---|---|
| truco (any raise) | Makes this hand worth {n}. You can bluff. | La mano pasa a valer {n}. Puedes mentir. | A mão passa a valer {n}. Você pode blefar. |
| answer a raise | Accept to play for {n}. Refuse and give {m}. | Quiero: juegas por {n}. No quiero: das {m}. | Aceite e jogue por {n}. Corra e dê {m}. |
| envido | Bet 2 that your two best cards of one suit add up higher. | Apuesta 2 a que tus dos mejores cartas de un palo suman más. | Aposte 2 que suas duas melhores cartas do mesmo naipe somam mais. |
| real | The same bet for 3. | La misma apuesta por 3. | A mesma aposta por 3. |
| falta | The same bet for the points the leader still needs: {n}. | La misma apuesta por lo que le falta a quien va primero: {n}. | A mesma aposta pelos pontos que faltam ao líder: {n}. |
| envido first | Envido goes first. Truco waits. | El envido va primero. El truco espera. | O envido vem primeiro. O truco espera. |
| count | 20 plus two cards of one suit. 10, 11 and 12 add 0. | 20 más dos cartas de un palo. 10, 11 y 12 suman 0. | 20 mais duas cartas do mesmo naipe. 10, 11 e 12 somam 0. |
| leave | End this hand. {name} gets {n}. | Termina la mano. {name} suma {n}. | Encerra a mão. {name} ganha {n}. |

"Le falta a quien va primero" here means the leader in points; keep it clear of "mano".

Blurb: "Win two of three tricks. Bluff for more." / "Gana dos de tres bazas. Miente por más." / "Vença duas de três vazas. Blefe por mais."

Instructions:

- English (with both sets; see As built for what is there now): "Win two of three tricks to score the hand." / "Call truco to raise the stake. The other player accepts, refuses or raises. Bluffing is part of the game." / "Argentine rules go to 15 and add envido, a bet on two cards of one suit. Brazilian rules go to 12 and a turned card sets the top cards."
- Spanish: "Gana dos de tres bazas para llevarte la mano." / "Canta truco para subir la apuesta. El rival quiere, no quiere o sube. Mentir es parte del juego." / "El argentino va a 15 y tiene envido, una apuesta con dos cartas de un palo. El brasileño va a 12 y una carta vuelta marca las más altas."
- Portuguese: "Vença duas de três vazas para ganhar a mão." / "Peça truco para aumentar a aposta. O rival aceita, corre ou aumenta. Blefar faz parte do jogo." / "O paulista vai até 12 e o vira define as manilhas. O argentino vai até 15 e tem envido, uma aposta com duas cartas do mesmo naipe."

`rules.ts` (English fallback): "Win two of three tricks. Call truco to raise the value of the hand; the other player accepts, refuses or raises. Argentine rules: first to 15, with envido, a bet on the best two cards of one suit before the first card. Brazilian rules: first to 12; the rank after the turned card is strongest."

### 3.10 Artwork

Cover: three cards fanned over a table edge, a sword, a cup and a coin, with a speech bubble holding one exclamation mark. Themes change table and light, not the card signs. Sprite `back.svg`, 60 x 86: a woven diamond pattern. Rummy uses the same back, so place it in `SHARED/games/127-truco/artwork/<theme>/back.svg` and let Rummy draw its own copy; do not import across games.

### 3.11 As built (2027-01-02): both rule sets

Measured with fixed seeds (`runBotMatches`; Argentine 1,200 and 1,500 matches, Brazilian 1,200 and 1,500):

| | Argentine | Brazilian |
|---|---|---|
| Hard beats easy, of decided matches | 79% | 71% |
| Medium beats easy | 72% | 66% |
| Hard beats medium | 59% | 56% |
| First seat wins, easy / medium / hard | 50.0 / 48.4 / 49.6% | 49.9 / 47.9 / 49.6% |
| Actions and hands between equal bots, easy | about 94 and 13 | about 66 and 11 |
| medium | 75 and 11 | 32 and 6 |
| hard | 75 and 12 | 48 and 11 |

Medium Brazilian bots raise each other often, so their matches are short.

Changes from this document:

- Hard bluffs 13%, not 10%: at 10% only 9.2% of its first truco calls were weak, under the 10% limit.
- Envido answers use the margin `needed = (yes - no) / (2 * yes)` plus .35, .45 or .5 for easy, medium and hard, capped at .93, because the caller usually holds a good count. The table's margins apply to truco only.
- Easy picks cards without samples: any card 25% of the time, else the cheapest winner, else the lowest.
- The kept bot test plays 200 or 300 matches for strength pairs and 800, 800 and 300 for equal levels (400 gave a seat share off by more than .06 from seed noise alone). The full Truco core suite takes about a minute.
- The deck is all in `kits/deck40/index.ts`.
- Only saved rooms keep the rules choice. The older room paths refuse unknown fields, so a phone sends `truco` with a selection only in a saved room, and those older rooms play Argentine. The browser tests of the choice and of a Brazilian match are therefore in `online-e2e/saved-truco.spec.ts`; `truco.spec.ts` plays the older path.
- `packages/duo-protocol/src/table.ts` writes the rules enum itself: importing `room-settings.ts` there makes an import cycle.
- The pre-game card and the room words hold their own "Argentine" and "Brazilian" texts.
- During the hand of eleven the help line says "No calls in this hand.", and the status line asks the question.
- The card order sheet shows the Brazilian top cards across the first row, apart, then nine ranks in two columns. In the Argentine set the cards of one group overlap.
- The Back button does not close the call panel; Escape, Cancel and a tap outside do.
- The status line says "You play first this hand." against the bot (`youFirstMark`).
- On one phone the hand value row shows only the value and the target.

---

## 4. Rummy

Chinchón with 40 cards. English players see familiar rummy: sets, runs, draw one, discard one.

### 4.1 Sources

1. Naipes Heraclio Fournier, <https://www.nhfournier.es/en/como-jugar/chinchon/>
2. Ludoteka, <https://ludoteka.com/chinchon-en.html>
3. Wikipedia, <https://en.wikipedia.org/wiki/Chinch%C3%B3n_(card_game)>

| Point | Sources | Choice |
|---|---|---|
| Deck | 40 or 48 cards, jokers optional | **40, no jokers.** One deck drawing serves both games and every card has one clear meaning. |
| Closing | Loose cards worth 5 or less (Fournier); one loose card (Ludoteka) | **5 or less**, any number of cards |
| First turn | No closing (Ludoteka) | **Each person finishes one turn before anyone may close** |
| End | Out at 70 or 100 points, lowest wins | **Count down from 50.** The same game, but the higher number is the better one, which fits our score bar and TV. |
| All seven cards used | minus 10 | **plus 10 points**, never above 50 |
| Seven-card run (chinchón) | Wins the match | **Wins the match** |
| Coming back after going out | Not with two players | **No** |

### 4.2 Rules

1. Shuffle 40 cards. Seven each. One card starts the discard pile, face up. The rest, 25, is the stock. The starter alternates each deal.
2. A **set** is three or four cards of one rank. A **run** is three or more cards of one suit in order: 1 2 3 4 5 6 7 10 11 12, shown as A 2 3 4 5 6 7 J Q K in the French pictures. So J follows 7. The ace is low only, and a run does not go round from K to A.
3. Your turn: **take** the top of the stock or the top of the discard pile, then **discard** one card. You hold eight cards in between.
4. A card taken from the discard pile may not be discarded in the same turn. A card taken from the stock may.
5. A card belongs to one group only.
6. **Closing:** instead of a normal discard, put the eighth card down to close, if the seven cards you keep have loose cards worth 5 or less in the best grouping. Aces count 1, 2 to 7 their number, J Q K (10, 11, 12) count 10. Closing is allowed once both people have finished one turn in the deal.
7. The app always finds the best grouping. Nobody has to lay cards out.
8. After closing:
   - The closer loses the value of their loose cards, 0 to 5.
   - If the closer has no loose cards, they gain 10 instead, up to 50, and the other person may not lay cards off.
   - Otherwise the other person's loose cards that fit the closer's groups are laid off: the fourth card of a set, or cards at either end of a run, also one after another. The app chooses the grouping and laying off that leaves the fewest points.
   - The other person loses the value of what is still loose. This may be less than the closer loses; there is no extra penalty.
9. **Chinchón:** closing with seven cards in one run wins the match at once.
10. **Empty stock:** when somebody must take a card and the stock is empty, all discards except the top one are shuffled into a new stock, once in a deal. The second time the stock is empty and someone would take from it, the deal ends without a closer: both lose their own loose cards, with no laying off. The test for the end comes at the **start** of a turn. In that last case the discard pile is not offered either.
11. When somebody is at 0 or below, the match ends and the higher score wins. Scores can go below 0 for this comparison; show 0. If both are below 0 and equal, it is a draw.
12. After 10 deals the higher score wins; equal is a draw.

**(measured)**, 800 matches per row with simple bots and these rules: 5.3 to 5.8 deals, 95% of matches within 9 deals, 10 to 12 turns in a deal, the starter of the match won 50% to 52%, a reshuffle in about 1 deal in 100, chinchón about once in 240 matches. These bots close as soon as they can; people will take a little longer.

### 4.3 Grouping

`CORE/games/128-rummy/groups.ts`, used by rules, bot and screen.

- `groupsIn(cards)`: every set of 3 or 4 (a set of four also gives its four sets of 3) and every run of 3 or more.
- `bestGroups(cards)`: search all combinations that share no card. Choose in this order: fewest loose points; most cards used; longest single group; then the smallest card ids. The last rule makes the answer the same on every phone.
- Order for showing: groups by smallest card id; cards in a run by rank, in a set by suit; then loose cards by rank, then suit.
- Keep a small cache by sorted card list, at most 2,000 entries, inside one call chain. No growing module state.
- `layOff(closerGroups, cards)`: for every grouping of the rival's cards, place loose cards on the closer's groups, trying runs first and sets first, repeat until nothing fits, and keep the lowest total.

### 4.4 State, actions, view

```ts
export type RummyAction =
  | { type: "take"; from: "stock" | "pile" }
  | { type: "drop"; card: number }
  | { type: "close"; card: number }
  | { type: "next" };

export interface RummyState {
  mode: MatchMode;
  phase: "play" | "summary" | "over";
  step: "take" | "drop";
  deal: number; starter: Seat; turn: Seat | null;
  hands: PerSeat<number[]>;
  stock: number[];            // top is the last item
  pile: number[];             // top is the last item
  taken: number | null;       // card taken from the pile this turn
  known: PerSeat<number[]>;   // cards each seat took from the pile and still holds
  turns: number;              // finished turns in this deal
  renewed: boolean;           // the stock was shuffled once
  scores: PerSeat<number>;    // starts at 50, may go below 0
  last: { seat: Seat; kind: "stock" | "pile" | "drop" | "close"; card: number | null } | null;
  result: RummyResult | null;
  winner: Seat | "draw" | null;
}
export interface RummyResult {
  closer: Seat | null;
  kind: "close" | "seven" | "run" | "stock";
  groups: PerSeat<number[][]>;
  laid: number[];             // the other person's cards laid off
  loose: PerSeat<number[]>;
  change: PerSeat<number>;    // points added, usually negative
}
```

`legalActions`: in `take`, stock then pile; in `drop`, a `drop` for each allowed card in hand order, then a `close` for each card that allows it. At most 18 actions; no special branch in the Worker.

When a new stock is needed, do it inside `apply` of `take` with `ctx.rng`. The closing card goes on the pile, so all 40 cards are always in hands, stock and pile.

View, and so what the other phone receives:

```ts
{ you, turn, winner, phase, step, deal, starter,
  hand, sizes, stock: number /* count */, pile: number[], taken /* only yours, else null */,
  known: number[] /* cards the rival took from the pile and still holds */,
  canClose: number[] /* your cards that would close; [] when not your step */,
  renewed, scores /* never below 0 */, last, result }
```

- The stock order and the rival's hand are never sent. A card from the stock is `{ kind: "stock", card: null }` in `last`, for both people.
- `pile` holds the full discard pile. Every card in it was seen by both. On screen only the top card shows; the bot and an attentive player may use the rest.
- `taken` is null for the other person. That is not a secret, since `known` has it, but it keeps the field simple.
- `result` carries both hands only in `summary` and `over`.

### 4.5 Bot

Sees only the view. Unseen cards are 40 minus own hand, pile and `known`.

| Level | Taking | Discarding | Closing |
|---|---|---|---|
| Easy (1) | Takes the pile card only if it cuts loose points by more than 4 | The card that leaves the fewest loose points, plus a random 0 to 6 | As soon as allowed |
| Medium (2) | If it cuts loose points by more than 1 | Fewest loose points minus 1.5 for each near pair: same rank 2, next in suit 2, one gap 1 | As soon as allowed |
| Hard (3) | Compares the pile card with the average result of each unseen card | For each possible discard, averages the best next hand over all unseen cards (at most 8 × 26 groupings). Adds 3 if the discard fits a known rival card, or the pile shows the rival keeps that rank or suit. | At 5 or less, unless a better close is likely: with 3 or more unseen cards that would leave no loose card, and fewer than 9 finished turns, it waits one turn with chance .5 |

Every level takes a chinchón when it can, and takes a card that allows it. Hard averages under 50 ms.

**(measured)** Medium beat easy in 57% of matches; luck is large in a 7-card game. Hard was not simulated.

### 4.6 Screen at 360 x 740

`FullTable: privateTable(RummySeat)`.

| Part | Height | Content |
|---|---|---|
| Top bar | 56 | Scores, which count down from 50 |
| Rival row | 48 | Name, 7 small backs overlapping, and the cards known from the pile face up, 28 x 42 |
| Table | fills, at least 150 | Stock and discard pile, 76 x 114 each, side by side, with labels "Stock · 18" and "Discards". Both are buttons. |
| Status | 32 | What to do now |
| Loose value | 28 | "Loose cards: 12 points. Close at 5 or less." |
| Hand, row 1 | 96 | Groups, each on a light strip with a word: "Set" or "Run" |
| Hand, row 2 | 96 | Loose cards |
| Buttons | 56 | `Discard` and `Close` |

- Cards are 56 x 84. A row with more than five cards makes them narrower, down to 44 px visible, never overlapping the corner number. A row has at most eight cards: 8 × 42 px still fits 360; only in that one case is the touch width 42.
- After taking a card the hand sorts again at once, with the new card marked by a dot. The app shows the best grouping of all eight cards: for each possible discard, `bestGroups` of the other seven; the best one wins.
- A small toggle "By group / By suit" changes only the order on this phone. Default: by group. It is not an action and is not sent.
- **Take:** tap the stock or the pile. One tap is enough; the two are far apart and a wrong tap costs little. They are disabled when it is not your step.
- **Discard:** tap a card to lift it, then `Discard`. No card is picked in advance.
- **Close:** when closing is possible, `Close` lights up and the cards in `canClose` get a ring. If none is picked, pressing `Close` picks the one that leaves the fewest loose points and asks once more: "Close with 7 of coins?" on the same button, guarded by `useSettled`.
- The card taken from the pile is dimmed with the reason "You just took this card."
- `summary`: both hands in groups, laid-off cards marked with a plus, a line for each person: "Loose cards: 14 · Points: 36". Every number has a label. Then `Next deal`.

The pictures follow the app language: Spanish cards for `es`, French for `en` and `pt-BR`. It is only a picture. Two phones in one room may show the same card differently, just as they show words differently. No rule or message sent between phones contains a picture or a name.

Accessibility: each card has its name, "in a run", "in a set" or "loose", and "picked". The stock reads "Take from the stock, 18 cards left"; the pile "Take 7 of coins". Groups are `role="group"` with a label.

Test ids: root `rm-p1` / `rm-p2`; `rm-card-{id}` with class `rm-card`; `rm-stock`, `rm-pile`, `rm-drop`, `rm-close`, `rm-next`, `rm-sort`.

### 4.7 Words

| Key | English | Spanish | Portuguese |
|---|---|---|---|
| stock | Stock · {n} | Mazo · {n} | Monte · {n} |
| pile | Discards | Descartes | Descarte |
| take | Take a card from the stock or the discards. | Roba del mazo o de los descartes. | Compre do monte ou do descarte. |
| choose | Pick a card to discard. | Elige una carta para descartar. | Escolha uma carta para descartar. |
| drop | Discard | Descartar | Descartar |
| close | Close | Cerrar | Bater |
| closeWith | Close with {card}? | ¿Cerrar con {card}? | Bater com {card}? |
| set, run | Set, Run | Grupo, Escalera | Trinca, Sequência |
| loose | Loose cards: {n} points | Cartas sueltas: {n} puntos | Cartas soltas: {n} pontos |
| limit | Close at 5 or less. | Cierra con 5 o menos. | Bata com 5 ou menos. |
| early | You can close from your second turn. | Puedes cerrar desde tu segundo turno. | Você pode bater a partir da segunda vez. |
| just | You just took this card. | Acabas de robar esta carta. | Você acabou de pegar esta carta. |
| took | {name} took {card}. | {name} robó {card}. | {name} pegou {card}. |
| tookStock | {name} took from the stock. | {name} robó del mazo. | {name} comprou do monte. |
| dropped | {name} discarded {card}. | {name} descartó {card}. | {name} descartou {card}. |
| closed | {name} closed. | {name} cerró. | {name} bateu. |
| seven | All seven cards used: +10 | Las siete cartas ligadas: +10 | As sete cartas usadas: +10 |
| big | Seven in a row! {name} wins the match. | ¡Chinchón! {name} gana la partida. | Sete em sequência! {name} vence a partida. |
| empty | The stock ran out. | Se acabó el mazo. | O monte acabou. |
| renewed | Discards shuffled into a new stock. | Los descartes forman un mazo nuevo. | Os descartes formaram um novo monte. |
| laid | Added to the closed cards | Añadidas a las cartas cerradas | Encaixadas nas cartas batidas |
| points | Points: {n} | Puntos: {n} | Pontos: {n} |
| sort | By group, By suit | Por grupo, Por palo | Por jogo, Por naipe |

Blurb: "Make sets and runs. Keep your points." / "Liga grupos y escaleras. Cuida tus puntos." / "Forme trincas e sequências. Guarde seus pontos."

Instructions:

- English: "Each player starts with 50 points. Loose cards cost points, and the first to run out loses." / "Take a card, then discard one. Collect three of a rank, or three in a row of one suit. There is no 8, 9 or 10, so J follows 7." / "Close when your loose cards are worth 5 or less. Seven in a row wins the match."
- Spanish: "Cada uno empieza con 50 puntos. Las cartas sueltas restan y quien se queda sin puntos pierde." / "Roba una carta y descarta otra. Junta tres del mismo número o una escalera del mismo palo. No hay 8 ni 9: la sota va después del 7." / "Cierra cuando tus cartas sueltas valgan 5 o menos. Una escalera de siete, el chinchón, gana la partida."
- Portuguese: "Cada um começa com 50 pontos. Cartas soltas tiram pontos, e quem ficar sem pontos perde." / "Compre uma carta e descarte outra. Junte três do mesmo número ou uma sequência do mesmo naipe. Não há 8, 9 nem 10: o valete vem depois do 7." / "Bata quando suas cartas soltas valerem 5 ou menos. Sete em sequência vence a partida."

`rules.ts`: "Take a card and discard one. Make sets of one rank and runs of one suit; J follows 7. Close when your loose cards are worth 5 points or less. Both players then lose the value of their loose cards. Each starts with 50 points; the first to run out loses. Seven cards in one run win the match."

### 4.8 Artwork

Cover: four cards in a neat rising row with a fifth sliding in, and a small counter shaped like a round token. It must not look like Poker's fan or Truco's three cards. Sprite `back.svg`: small repeated leaves.

### 4.9 Files only Rummy has

`CORE/games/128-rummy/groups.ts`, `groups.test.ts`. `SHARED/games/128-rummy/`: `RummySeat.tsx`, `Hand.tsx`, `Summary.tsx`, `rummy.css`, `sort.ts`, `sort.test.ts`.

### 4.10 As built (2027-01-02)

Measured with fixed seeds (`runBotMatches`, both seat orders):

| | Result |
|---|---|
| Hard beats easy, of decided matches (400) | 66% |
| Medium beats easy (400) | 60% |
| Hard beats medium (400; 800 on other seeds gave 55%) | 52% |
| First seat wins, easy / medium / hard | 49 / 52 / 50% |
| Actions and deals between equal bots | about 130 and 5.5 to 6 |

A hard move takes well under the 50 ms limit.

Changes from this document:

- `groups.ts` searches every choice of groups afresh; a hand of eight is small enough that the cache was not needed.
- The view also sends `turns`, the finished turns of the deal, for the "close from your second turn" line and the hard bot.
- Hard adds its penalty only for cards near one the rival took from the discards (`known`); it keeps no other record of the discards. It also weighs the points loose now at half beside the average after the next card.
- Medium counts a pair with a gap of one as half a near pair and takes 1.5 points off for each near pair.
- A result with seven in one run changes no points.
- With nothing grouped, the top row says "No sets or runs yet". Sorting by suit shows one row.
- In a summary the laid-off cards are marked "+" and explained below the hand.
- Added texts beyond 4.7: "you" forms of the news lines, waiting, and the accessible names.

---

## 5. Lantern Words

### 5.1 The choice

**Chosen: shared letters that grow brighter.** Ten lanterns hang on a line, each with a letter and one to four lights. On your turn you spell a word with them and score the lights you use. Lanterns you leave gain a light for the other person. So every turn is a real choice between a long word now and bright letters you hand over.

Why this one:

- Both people use the same letters. There is no lucky rack, nothing to hide and no cover on one phone.
- A letter's worth comes from waiting, not from a fixed value printed on it. Rare letters become valuable by themselves, in every language, without a values table.
- A turn always ends. The match has exactly 12 turns.
- It is not a copy: no board, no premium squares, no crossing words, no claimed tiles, no coloured guesses, no hexagons, no letter values.

| Rejected | Why |
|---|---|
| A letter grid where used tiles become yours | The best-known game of this kind is a commercial app with exactly this idea. |
| Each word starts with the last letter of the one before | The bot always has an answer, so it is either unbeatable or plainly pretending. It also turns on obscure words and is weak in Portuguese and Spanish, where most words end in the same few letters. |
| Guess a hidden word from hints | Too close to daily word games, and only one person plays at a time. |

Names, layout and wording must stay away from word-game brands. No green, yellow and grey letter states, no "tiles", "rack", "double word" or "triple letter", no wood-coloured squares.

### 5.2 Rules

1. Ten lanterns in two rows of five. The opening has four with one light, four with two and two with three, in random places.
2. On your turn, tap 3 to 7 different lanterns to spell a word. The same letter on two lanterns is two letters.
3. Score: the lights on the lanterns used, plus a bonus for length: 5 letters +1, 6 letters +3, 7 letters +5.
4. Used lanterns get new letters with one light. Every other lantern gains a light, up to four.
5. A word can be used once in a match, by either person. Two spellings that differ only in accents count as the same word.
6. **New letters:** if you find nothing, you may replace all ten letters. You score 0 and your turn ends. The new lanterns have one light each. There is no other pass.
7. Each person has six turns. The higher total wins. Equal totals are a draw.
8. There is no timer. Two people on sofas do not need one, and a slow reader is not punished.

Drawing letters:

- Each language has a weight for every letter (section 5.5). Never more than two of the same letter on the line.
- At least four and at most five vowels (a, e, i, o, u). When the lanterns left exactly cover the missing vowels, draw only vowels; at five vowels, draw only consonants.
- There are no lanterns for K and W in Spanish and Portuguese, nor for Y in Portuguese. No language has a Q lantern. Words needing them cannot be spelled; no rule text is needed.
- After each refill, at least five common words of up to four letters must be possible that have not been used. If not, draw only the new letters again, up to 20 times. If that fails, replace all ten, one light each, with up to 20 tries. If even that fails, keep the last draw; the player can still ask for new letters.

**(measured)** with lists made from the sources below, 400 matches per row: a fresh line holds 70 to 80 common words on average; letters are redrawn 0.1 to 0.6 times in a match; the full replacement never happened; nobody was ever without a word. The Portuguese runs used the list before the `icf` filter, 9% more common words.

Who starts: with this opening the first seat won 44% to 46% of decided matches between weak players, 48% to 50% between medium ones and 54% to 58% between strong ones **(measured, 800 matches per row)**. All ones helps the second seat, more threes help the first; this mix was the most even of those tried. Rooms also alternate the starter.

### 5.3 Words, accents and language

- **Fold:** lower case, remove accents and cedilla: á à â ã → a, ç → c, ü → u. **Ñ stays its own letter** in Spanish and has its own lantern. So "ano" and "año" are different words.
- The line shows capital letters without accents. Once played, the word appears in its proper spelling: "AÇÃO" is played with A C A O and listed as "ação".
- If several words fold to the same letters, show the most common one: "está" rather than "esta" if it is.
- Only words written in lower case in the dictionary are accepted: no names, no abbreviations, no apostrophes or hyphens.
- **One phone:** the app's language when the match starts. It is in the state, so a language change in the middle does not change the words.
- **Room:** the room's word language, the one Impostor and Charades already use. Each phone keeps its own language for buttons. The language name stands beside the played words.

### 5.4 Word lists, sources and licences

| | English | Spanish | Portuguese (Brazil) |
|---|---|---|---|
| Words accepted from | SCOWL, size 70 and below, English, American, British and Canadian lists | RLA-ES Hunspell dictionaries for Spain, Mexico and Argentina, joined | VERO Hunspell dictionary, kept only if the word is also in the `icf` list of `fserb/pt-br` |
| Version | 2020.12.07, <https://downloads.sourceforge.net/wordlist/scowl-2020.12.07.tar.gz> | `es/es_ES`, `es_MX`, `es_AR` in <https://github.com/LibreOffice/dictionaries> | `pt_BR/pt_BR` 3.2 in the same place; <https://github.com/fserb/pt-br> |
| Licence | SCOWL's own permissive licence (Kevin Atkinson): use, copy, modify, distribute and **sell**, with the notice kept | Choice of GPL 3+, LGPL 3+ or MPL 1.1+. **We choose MPL 2.0.** | Choice of LGPL 3 or Mozilla Public License. **We choose the MPL.** The `icf` list is MIT. |
| Which words are common | Tatoeba sentences, **CC BY 2.0 FR**, <https://tatoeba.org> | the same | the same |
| Words of 3 to 7 letters | 36,918 | 75,614 | 67,044 |
| Of these common (20 or more times in Tatoeba) | 8,064 | 4,890 | 4,438 |
| File, and gzip | 259 kB, 95 kB | 578 kB, 186 kB | 499 kB, 175 kB |

All numbers are **(measured)** by running appendix A, before blocked words are removed. All licences allow commercial use. The dictionaries give the accepted words; Tatoeba gives only counts.

What the licences ask:

1. **SCOWL:** its copyright and permission notice must be in the documentation that comes with the app.
2. **MPL:** the Spanish and Portuguese lists made from these dictionaries stay under the MPL, and people who get the app must be able to get them in editable form. Only these files are affected, not the rest of the code. Publish both as plain text (below).
3. **MIT:** keep the notice, © 2021 Fernando Serboncini.
4. **Tatoeba:** name it and the licence, and say the words were counted.

Before building, copy the licence text that lies beside each dictionary. The VERO header names the MPL without a version number. Keep that header as it is, and do not claim a version it does not state. If the owner prefers no doubt, LGPL 3 is the other offer. This is a reading of licence texts by an engineer, not legal advice.

Not used, and why: the Leipzig corpora (site unreachable, terms unclear), `wordfreq` and the subtitle frequency lists (share-alike), and a public-domain list published by a competing word game.

**Files**

| File | Content |
|---|---|
| `apps-games/two-player-core/scripts/word-lists.py` | The build script: appendix A, plus the format and blocked words below. Run by hand with downloaded files; not part of any build. It is Python, so add nothing to `package.json`. |
| `CORE/games/129-lantern-words/lists/{en,es,pt-BR}.generated.json` | `{ "common": "abajo abeja …", "more": "abaca …" }`: proper spellings, sorted by folded form, joined by spaces |
| `CORE/games/129-lantern-words/lists/NOTICE.md` | All notices, versions, SHA-256 of each downloaded file, and how to rebuild |
| `apps-games/two-player-core/scripts/blocked-words.json` | Words taken out by hand |
| `WEB/public/word-lists/es.txt`, `pt-BR.txt`, `NOTICE.txt` | The MPL lists in plain text, one word a line, and the notices |

They must be JSON, not TypeScript: `core-purity` scans every `.ts` file for words like "window", "document" and "navigator", which are English words. `*.generated.*` is already outside Biome. Add to `exports` in the core `package.json`: `"./word-lists/*": "./src/games/129-lantern-words/lists/*.generated.json"`.

**Credits people can see:** in `SHARED/shell/SettingsScreen.tsx`, help page, add a row "Word list credits" that loads `SHARED/shell/WordCredits.tsx` on demand. It shows the SCOWL notice in full, one line for each other source, and the address of the text files (`serviceOrigin + "/word-lists/"`). It must work offline in the phone app, so the text is in the app, not a link only.

**Offensive words.** Three levels:

1. Slurs against a group of people are not accepted at all, in any list. Playing one gives the same "not in the word list" as any unknown word.
2. Other swear and sexual words are accepted if a person spells them, but are never in `common`. So the bot never plays them and they never count as "a word is possible".
3. Nothing is suggested to players, so no such word can be offered.

For the blocked file, start from `listas/negativas` in `fserb/pt-br` (338 words) for Portuguese and write the Spanish and English lists by hand, with plurals and forms. They were not written for this document. Count the entries and name the gap in the report. English SCOWL contains several clear slurs among the common words, so an empty file is a failed build: the script must stop if a language has no blocked words.

### 5.5 Letter weights

Share per 1,000 letters in words seen at least five times in Tatoeba **(measured)**. Draw with these numbers, at least 4 for any letter that has a lantern.

- **en:** e123 s85 a77 r73 i64 t61 o58 n56 l54 d50 c36 u34 p30 g30 m26 h25 b22 y19 f17 k15 w14 v10 x3 z2 j2
- **es:** a155 e103 o97 r83 s73 i66 n51 t45 c45 l44 d39 u34 m29 p27 b21 g18 v15 h10 f9 j9 z5 ñ3 q2 y2
- **pt-BR:** a153 o103 e99 r80 s74 i72 t48 c45 n40 u40 m39 d39 l34 p25 v21 g19 b16 f14 h10 j4 z4 x4 q3

Spanish and Portuguese Q need a U; the line rarely has both, and the lantern can be replaced, so Q gets no lantern in any language; skip it in the tables above. That removes one source of dead letters. The simulations ran without Q.

### 5.6 How the list reaches each place

Core stays synchronous and never loads files. `CORE/games/129-lantern-words/words.ts`:

```ts
export type WordLanguage = "en" | "es" | "pt-BR";
export function setWords(language: WordLanguage, lists: { common: string; more: string }): void;
/** Throws "Word list not loaded: es" when missing. */
export function wordsOf(language: WordLanguage): WordList; // { spelling: Map<string, string>; common: string[] }
```

This is the one module-level store in the core. It holds constant data, is filled once for each language, and building the map is put off until first use.

| Place | How |
|---|---|
| One phone | The entry is `load: async () => { const m = await import("../../games/129-lantern-words"); await m.game.prepare?.(); return m; }`, where `prepare` is the field in the next row. With no saved state it takes the app's language. It loads that language's JSON with a dynamic import and calls `setWords`. |
| A later language change, or a restored match | `GameModule` gets an optional `prepare?: (game?: unknown) => Promise<void>`. `LoadMatch.tsx` awaits `game.prepare?.(save?.state.game)` after `loadGame` and `readSave`, before showing the match. For a saved match it reads `language` from the saved state. A failure shows the existing "cannot open" text with Try again. |
| Start without PreGame | `get options() { return { language }; }` on the module, as in Truco |
| Room, phones | The phone needs the list only to say "not in the word list" before sending. `LanternSeat` loads `view.language` in an effect. Until then Play shows "Loading words" and is disabled. If loading fails, a Retry button takes its place. |
| Room, server | `WORKER/src/word-lists.ts` imports the three JSON files and calls `setWords` for each. `table.ts` imports it for its effect. |
| Core tests | `helpers.testkit.ts` sets all three |
| Stage fixture and other callers of `core.init` | Change `options: {}` in `WEB/e2e/stage-fixture.tsx` to `options: game.options ?? {}` |

Size:

- First page load: nothing. Each list is its own chunk, fetched with this game only, one language at a time. Cold Chess is not affected by the lists, only by catalog lines and schemas.
- Phone app: about 1.35 MB more in the package, all three languages, usable offline.
- Worker: the bundle is 2,254 KiB, 441 KiB gzipped today **(measured with a dry run)**. It grows to about 3.6 MB, 890 KiB gzipped. Run `wrangler deploy --dry-run --env staging` and report the number. Check it against the account's limit. In memory, expect 10 to 15 MB for each language in use, out of 128 MB; the map is built only when a room plays that language. Measure it once.

The two Vite guards look for `/duo-worker/src/…-words`; the new JSON lives in the core package, so they stay as they are.

### 5.7 State, actions, view

```ts
export type LanternAction =
  | { type: "word"; picks: number[] }  // places 0 to 9 in spelling order
  | { type: "fresh" };
export interface Lantern { letter: string; lights: number }
export interface Played {
  seat: Seat; word: string | null;     // proper spelling; null for new letters
  lights: number; bonus: number; picks: number[];
}
export interface LanternState {
  mode: MatchMode; language: WordLanguage;
  line: Lantern[]; turn: Seat | null; starter: Seat;
  played: Played[];                     // at most 12
  scores: PerSeat<number>; phase: "play" | "over"; winner: Seat | "draw" | null;
}
```

- The phone sends places, never text. The server reads the letters itself, so no free text can travel through the game.
- `isLegal`: 3 to 7 different places, whose letters fold to an accepted word not yet used. `apply` draws new letters with `ctx.rng`. Nothing about future letters is stored, so nothing can leak.
- `legalActions` returns `fresh` and up to 20 common words, each with its brightest lanterns. It is a sample, not the full list. So the Worker needs its own line in `advance`, beside Fleet Hunt: for `lantern-words`, accept only `type` `word` or `fresh`, and let `core.isLegal` decide.
- The view is the state plus `you`, without `mode`. Both phones get the same content. There is no secret in it. Name the fields all the same.
- `score` returns `scores`.

### 5.8 Bot

The bot gets the view and may use the word list, as a person uses their memory. It never sees letters to come.

| Level | Words it knows | How it chooses |
|---|---|---|
| Easy (1) | Common, up to 4 letters | One at random |
| Medium (2) | Common, up to 5 letters | The best of 3 random ones |
| Hard (3) | Common, up to 6 letters | The best of 12 random ones, with half a point off for each bright light (3 or 4) it leaves |

If it knows no word, it takes new letters. It never plays a word outside `common`.

**(measured)**, without the last rule for hard, mean total for six turns: easy 48 to 49, medium 58 to 59, hard 69 to 71. That is 8, 10 and 12 points a turn. A person who finds ordinary four-letter words with some bright letters scores about 8 to 10, so easy and medium can be beaten by most people and hard by good players. A bot that always takes the best word reaches about 19 a turn and would win every time; that is why no level does.

One scan over the common list for one line is enough: at most 8,064 words. Budget 30 ms.

### 5.9 Screen at 360 x 740

`FullTable: privateTable(LanternSeat, { cover: false })`. Add this second argument to `SHARED/layout/PrivateTable.tsx`: with `cover: false` it never shows the cover, and the rest stays. In friend mode the whole screen turns to Blue on Blue's turn. Measure Chess again after this change; `PrivateTable` must stay outside the shell.

| Part | Height | Content |
|---|---|---|
| Top bar | 56 | Scores |
| Turns | 28 | "Turn 3 of 6" and the word language |
| Last words | fills, at least 110 | The last four words with name, points and how they came: "farol · 9 lights + 1". Older ones scroll. |
| Word line | 64 | The letters picked so far, 44 px each, and at the right "= 11" with the label "Points" |
| Status | 28 | "Pick 3 to 7 letters", "Not in the word list", "Already used" |
| Lanterns | 2 × 112 | Five in a row, 62 x 104 with 6 px gaps. Letter at least 30 px. One to four dots under it, and the lamp grows brighter. |
| Buttons | 56 | `New letters`, `Clear`, `Play` |

- Tap a lantern to add its letter. Tap a picked lantern, or its letter in the word line, to take it out again. Picked lanterns show their place number.
- `Play` is enabled only for a word in the list. This gives the answer before sending, so the other person never waits for a mistake. A wrong word costs nothing.
- `New letters` asks once: the button changes to "Lose this turn?" and is guarded by `useSettled`.
- After a word, used lanterns go out and light again with new letters, 400 ms; with reduced motion they just change. The buttons settle first, because in friend mode another person's turn starts under the same finger.
- The bot's word is shown for at least 1.5 seconds before the person can tap.
- Lights are dots, so brightness and colour are never the only sign. Pale lanterns have a dark outline.
- Scores can reach three digits: 103 was the highest in simulations. Check "Vermelho 103" at 360 px.
- Online, the same screen without turning. When it is not your turn, lanterns are visible but disabled, so you can think ahead. Picks made by the other person are not shown until they play.

Accessibility: each lantern is a button: "L, 3 lights", "picked, letter 2". The word line is a live region that reads the word, not each letter. After a move: "Red played farol, 10 points". Words carry a `lang` attribute with the word language.

Test ids: root `lw-p1` / `lw-p2` with `data-enabled`; `lw-lantern-{i}` with class `lw-lantern` and `data-letter`; `lw-play`, `lw-clear`, `lw-fresh`, `lw-word`.

### 5.10 Words of the game

| Key | English | Spanish | Portuguese |
|---|---|---|---|
| turn | Turn {n} of {max} | Turno {n} de {max} | Vez {n} de {max} |
| pick | Pick 3 to 7 letters. | Elige de 3 a 7 letras. | Escolha de 3 a 7 letras. |
| unknown | Not in the word list. | No está en la lista. | Não está na lista. |
| used | Already played. | Ya se jugó. | Já foi jogada. |
| play | Play | Jugar | Jogar |
| clear | Clear | Borrar | Limpar |
| fresh | New letters | Otras letras | Novas letras |
| sure | Lose this turn? | ¿Perder el turno? | Perder a vez? |
| points | Points | Puntos | Pontos |
| made | {lights} lights + {bonus} | {lights} luces + {bonus} | {lights} luzes + {bonus} |
| lantern | {letter}, {count} light(s), as plural forms | {letter}, {count} luz / luces | {letter}, {count} luz / luzes |
| picked | picked, letter {n} | elegida, letra {n} | escolhida, letra {n} |
| said | {name} played {word}: {n} points. | {name} jugó {word}: {n} puntos. | {name} jogou {word}: {n} pontos. |
| changed | {name} took new letters. | {name} cambió las letras. | {name} trocou as letras. |
| loading | Loading words… | Cargando palabras… | Carregando palavras… |
| credits | Word list credits | Créditos de las palabras | Créditos das palavras |

Blurb: "Spell with the brightest letters." / "Forma palabras con las letras más brillantes." / "Forme palavras com as letras mais brilhantes."

Instructions:

- English: "Each player makes six words from the same ten lanterns. The higher score wins." / "Tap 3 to 7 letters to spell a word. You score the lights on them, and longer words add a bonus." / "Lanterns you leave grow brighter for the other player. Accents are not needed."
- Spanish: "Cada uno forma seis palabras con los mismos diez faroles. Gana quien suma más." / "Toca de 3 a 7 letras para formar una palabra. Sumas sus luces, y las palabras largas dan puntos extra." / "Los faroles que dejas brillan más para el rival. No hacen falta tildes, pero la Ñ es otra letra."
- Portuguese: "Cada um forma seis palavras com as mesmas dez lanternas. Ganha quem somar mais." / "Toque de 3 a 7 letras para formar uma palavra. Você soma as luzes delas, e palavras longas dão pontos extras." / "As lanternas que você deixa brilham mais para o rival. Não precisa de acentos nem de cedilha."

`rules.ts`: "Spell a word of 3 to 7 letters from ten shared lanterns. Score the lights on the lanterns you use, plus a bonus for five letters or more. Unused lanterns gain a light, up to four. Six turns each; the higher score wins."

### 5.11 Artwork

Cover: a curved line with four paper lanterns in different sizes, the nearest one lit, letters L, Z, A on them. Round paper lamps with a cap and a tassel, not fruit, not square tiles. Sprite `lantern.svg`, one for each theme: off and on states can be one file with the glow drawn in CSS.

### 5.12 Files only Lantern Words has

`CORE/games/129-lantern-words/`: `words.ts`, `words.test.ts`, `letters.ts` (weights, drawing), `letters.test.ts`, `find.ts` (words possible on a line, the brightest lanterns for a word), `lists/`. `SHARED/games/129-lantern-words/`: `LanternSeat.tsx`, `Line.tsx`, `Played.tsx`, `load.ts`, `lantern.css`. `SHARED/shell/WordCredits.tsx` with its messages. `WORKER/src/word-lists.ts`.

---

## 6. Files to create, per game

`<dir>` is `127-truco`, `128-rummy` or `129-lantern-words`.

- `CORE/games/<dir>/`: `index.ts` (exports `core` and `meta`), `types.ts`, `rules.ts`, `bot.ts`, `helpers.testkit.ts`, `rules.test.ts`, `bot.test.ts`, `sim.test.ts`, and the files named in 3.8, 4.9 or 5.12.
- `SHARED/games/<dir>/`: `index.tsx`, the files named there, `messages.ts`, `messages.es.ts`, `messages.pt.ts`, `theme-manifest.ts`, `view.test.tsx`.
- `SHARED/games/<dir>/artwork/{byte,club,pop,puff,rush}/`: `cover.svg` and the sprite.
- `SHARED/assets/thumbs/<slug>.webp`: the Pop cover, 192 x 192, at most 8,000 bytes. It must be webp.
- `WEB/scripts/themes/<truco|rummy|lantern>.ts`, registered in `WEB/scripts/themes/export.ts`. Afterwards restore the Quiz Night covers and thumbnail, which that script also rewrites.
- `WEB/online-e2e/<slug>.spec.ts`
- `WORKER/test/<slug>.test.ts`
- `apps-games/two-player-docs/<slug>/`: pictures and `README.md`, linked from `apps-games/two-player-docs/README.md`.

With Truco also: `CORE/kits/deck40/index.ts` and its test, `SHARED/kits/deck40/`, `SHARED/online/party/lobby/TrucoRules.tsx`.

## 7. Existing files to edit, per game

### 7.1 Catalog and search

| File | Change |
|---|---|
| `SHARED/catalog/entries/batch-13.ts` | The entry |
| `SHARED/catalog/names.es.ts`, `names.pt.ts` | Names, also when they equal the English one |
| `SHARED/catalog/blurbs.ts`, `.es.ts`, `.pt.ts` | Blurb |
| `SHARED/catalog/instructions.ts`, `.es.ts`, `.pt.ts` | Three steps |
| `SHARED/catalog/rules.ts` | English fallback |
| `SHARED/catalog/popular.ts` | Section 7.4 |
| `SHARED/shell/aliases.ts` | Section 7.5 |
| `SHARED/themes/games.css` | Rules that depend on the theme. Never in the game's own css. |
| `tasks/epics/41-five-themes/wave-04.csv` | Five rows for Truco and Rummy, in the style of Tint Twist. Lantern Words: `wave-03.csv`, in the style of Gomoku. |
| `tasks/epics/41-five-themes/inventory.csv` | `bun run themes:inventory` |
| `WEB/README.md`, `docs-internal/gaming/app-source-registry.md` | Count |

### 7.2 Online

| File | Change |
|---|---|
| `PROTO/games.ts` | The slug in `tables`. Never in `pairGames` or `boards`. |
| `PROTO/table.ts` | The view as a `z.strictObject`, added to `tableView.view`; the actions below added to `move.action` |
| `WORKER/src/table.ts` | Import the core, add it to `cores`, options as in 2.3; the `lantern-words` branch in `advance` |
| `WORKER/src/saved-round.ts` | State checks, 7.3 |
| `WORKER/src/lineup.ts` | A `publicScore` case for each |
| `SHARED/online/capabilities.ts` | All three in `turns`. Truco and Rummy in `hidden`; Lantern Words not. |
| `SHARED/online/shape.ts` | `F` for all three |
| `SHARED/online/stage.ts` | `barScore` `"scores"` for all three |
| `SHARED/online/paint.ts` | Truco and Rummy in `fixed`; Lantern Words in `illustrated` if its lamps use theme art |
| `docs-internal/architecture/two-player-languages.md` | Word lists, the room word language for Lantern Words, and the Truco rules choice |

Actions. Key order is part of the contract:

```ts
// Truco
z.strictObject({ type: z.literal("throw"), card: n.max(39) }),
z.strictObject({ type: z.literal("say"), word: z.enum(["envido", "real", "falta", "truco"]) }),
z.strictObject({ type: z.literal("reply"), yes: bool }),
z.strictObject({ type: z.literal("leave") }),
// Rummy
z.strictObject({ type: z.literal("take"), from: z.enum(["stock", "pile"]) }),
z.strictObject({ type: z.literal("drop"), card: n.max(39) }),
z.strictObject({ type: z.literal("close"), card: n.max(39) }),
// Lantern Words
z.strictObject({ type: z.literal("word"), picks: z.array(n.max(9)).min(3).max(7) }),
z.strictObject({ type: z.literal("fresh") }),
```

`next` exists already. None of these names is in the move union today.

Limits in the views: Truco `deal` at most 60, cards at most 39, `table` at most 3 each. Rummy `deal` at most 10, `hand` at most 8, `pile` at most 40. Lantern Words: `line` exactly 10, `lights` 1 to 4, `letter` `z.string().length(1)`, `word` `z.string().max(12).nullable()`, `played` at most 12.

### 7.3 Saved-state checks

- **Truco:** both `dealt` hands and the turned card are different cards from 0 to 39; `hands` plus `table` of a seat equal its `dealt`; the turned card is present exactly for `br`; `value` is one of the set's values; scores from 0 to the target; `tricks` at most 3; `step` is `truco` only with a `raise`, `envido` only with a chain; `eleven` only for `br`.
- **Rummy:** hands, stock and pile hold all 40 cards once; sizes are 7 and 7, or 8 and 7 in step `drop`; in `summary` and `over` 7 and 7; `taken` is in the hand of the seat to move; deal 1 to 10.
- **Lantern Words:** ten lanterns with one letter and 1 to 4 lights; a known language; at most 12 played; `turn` fits the number played and the starter; each score equals the sum of that seat's lights and bonuses.

### 7.4 Countries in `popular.ts`

Insert at this place in the list (1 is first). Keep the order of the rest. Counted at the moment each game is added.

| Game | Countries and position |
|---|---|
| truco | AR UY 1; BR PY 2; CO VE EC PE BO CL 5; ES at the end; `WORLD` at the end |
| rummy | ES 2; AR UY 4; MX 4; CO VE EC PE BO CL 4; BR PY 5; US 7; CA AU NZ GB IE 7; IN 5; PK BD LK NP 4; DE AT CH 3; PL 3; TR 3; ID MY SG 5; `WORLD` directly after `crazy-eights` |
| lantern-words | US 5; CA AU NZ GB IE 5; ZA 4; ES 4; MX 5; AR UY 5; CO VE EC PE BO CL 6; BR PY 6; PH 4; NG GH 4; KE 4; `WORLD` directly after `carrom` |

These are judgement, not chart data. `popular.test.ts` pins the first four in India, the first two in the United States and the first two in Colombia; none of these moves them.

### 7.5 Aliases

Brand names are search-only, as in the file today.

```ts
truco: ["truco argentino", "truco paulista", "truco mineiro", "truco gaucho", "envido", "truque", "truc", "retruco", "vale cuatro"],
rummy: ["chinchón", "chinchon", "gin rummy", "gin", "rummikub", "conga", "remigio", "pife", "cacheta", "pontinho", "remik", "rommé", "remi", "rami", "ramino", "indian rummy", "रमी", "রামি", "รัมมี่"],
"lantern-words": ["word game", "words", "scrabble", "words with friends", "wordle", "boggle", "letterpress", "apalabrados", "aworded", "juego de palabras", "palabras", "palabras cruzadas", "jogo de palavras", "palavras", "palavras cruzadas", "letras"],
```

`word game` also suits Impostor. If Impostor has it too, catalog order decides; check that "word game" shows both. Add test rows to `WEB/test/popular.test.ts`: `envido`, `truco paulista`, `chinchon`, `gin rummy`, `रमी`, `scrabble`, `palavras cruzadas`.

### 7.6 Fixed counts

Raise a count only in the change that adds the game.

| File | Today | Truco | Rummy | Lantern Words |
|---|---|---|---|---|
| `WEB/test/catalog.test.ts` `CATALOG` length (also the id list and `batchOf(13)`, `metas`, tab lists) | 107 | 108 | 109 | 110 |
| `WEB/test/home.test.tsx` length, and its tab list | 107 | 108 | 109 | 110 |
| `WEB/test/stage.test.tsx` slugs | 107 | 108 | 109 | 110 |
| `WEB/test/stage.test.tsx` scored | `37 * 2` | `38 * 2` | `39 * 2` | `40 * 2` |
| `WEB/test/online.test.ts` all (two places) | 114 | 115 | 116 | 117 |
| `WEB/test/online.test.ts` local (title) | 107 | 108 | 109 | 110 |
| `WEB/test/online.test.ts` tables (check and text) | 17 | 18 | 19 | 20 |
| `PROTO/index.test.ts` all (title and check) / tables | 114 / 17 | 115 / 18 | 116 / 19 | 117 / 20 |
| `MOBILE/src/catalog.test.ts` offline | 106 | 107 | 108 | 109 |
| `MOBILE/vite.config.ts` connected / offline | 113 / 106 | 114 / 107 | 115 / 108 | 116 / 109 |
| `MOBILE/scripts/verify.mjs` games (two lines), `group`, `files.length >` | 113 / 106 | 114 / 107 | 115 / 108 | 116 / 109 |
| `MOBILE/scripts/crossplay.mjs` web / mobile (twice) | 112 / 111 | 113 / 112 | 114 / 113 | 115 / 114 |
| `MOBILE/release.json` `reviewedCatalog` | 107 | 108 | 109 | 110 |
| `WEB/online-e2e/` "107 games for 2" | 107 | 108 | 109 | 110 |
| `WEB/README.md`, `app-source-registry.md` | 107 | 108 | 109 | 110 |

"107 games for 2" is in `room.spec.ts` (two, and a `toHaveCount(107)`), `room-continuity.spec.ts`, `search.spec.ts`, `recovery.spec.ts` and `group.spec.ts` (three).

Not changed: 89 pair games, 9 pilots, 89 quick games on mobile, 7 room-only games. `scripts/games/registry-games-two-player.ts` belongs to the orchestrator: 114 becomes 115, 116, 117.

Before finishing a game, search once more for the old numbers.

Other lists in tests:

- `online.test.ts` `privateGames`: `["truco", "Private cards and handoff"]`, `["rummy", "Private cards and handoff"]`. Lantern Words is not private. Update `tasks/epics/34-two-player-webrtc/coverage.md` with `vitest -u` for that file only and read the change.
- `group.spec.ts`: Truco and Rummy in the private-table loop, Lantern Words in the public-board loop.
- `PROTO/stream.test.ts`: Truco and Rummy in both lists of games that must never stream.
- `WEB/e2e/stage-fixture.tsx` `targets`: `.tr-card`, `.rm-card`, `.lw-lantern`.
- `WEB/e2e/batch-13.spec.ts` `GAMES`: a driver for each. Lantern Words expects no cover with a friend; put it in its own test.
- `PROTO/room-settings.test.ts`, `saved-party.test.ts`: the `truco` setting, and that `truco: "uy"` is refused.
- `WEB/test/pregame.test.tsx`: the rules choice appears only for Truco, its default follows the language, and it reaches the route.
- `WORKER/test/saved-frames.test.ts`, `tv.test.ts`, `saved-lineup.test.ts` loop over `tables` and will run the new games by themselves. Give them what they need; do not skip a game.

## 8. Tests

### Core, every game

- Every rule in 3.2 to 3.4, 4.2 and 5.2 has a test, with each edge case and each row of the tables.
- `legalActions` and `isLegal` agree, and key order matches the schema. For Lantern Words every listed action is legal, and the list is never empty before the end.
- 200 random games end. In between, every card exists exactly once.
- `apply` does not change its input. The same seed gives the same game.
- Options `{}`, `{ rules: "xx" }` and `{ language: "xx" }` fall back to `ar` and `en`.

### Truco in particular

- Both strength tables in full, all ten turned cards, and that manilhas never tie.
- All 27 results of three tricks, by loop, against a plain second implementation in the test.
- All eleven envido chains, accepted and refused, at scores 0–0, 14–3 and 14–14.
- Envido first: truco, envido, answer, then the same person answers the truco. Not possible after your own first card, after retruco, or a second time.
- Envido points that reach 15 end the match before the hand does.
- Only the person who accepted may raise; also in a later trick.
- Hand of eleven for either seat, as first player and not; iron hand; no calls in both.

### Rummy in particular

- `bestGroups` against a slow, plain search for 2,000 random hands of 7 and 8.
- J follows 7; K does not meet A; a card in both a set and a run counts once; a run of seven.
- `layOff`: a fourth card, both ends, a chain of two, a card that fits both a set and a run.
- The card taken from the pile cannot be discarded. No closing in the first two turns.
- The reshuffle keeps the top discard; the second empty stock ends the deal.
- Both below 0 in one deal; equal; the tenth deal.

### Lantern Words in particular

- Every entry: 3 to 7 letters after folding, only allowed letters, sorted, no double folded form, no blocked word, no capital letter.
- "año" and "ano" differ; "acao" gives "ação"; a word cannot be played twice under another spelling.
- The vowel limits, at most two of a letter, and the common-word guarantee, over 2,000 refills per language.
- The bot never plays a word outside `common`.
- `setWords` missing gives the clear error, not an empty game.

### Hidden information, Truco and Rummy

1. For 200 states in the middle of a hand, swap the rival's hidden cards with other unseen cards, shuffle the stock, and compare the view: identical. For Truco, keep announced facts true: use only replacements with the same announced count, or not above it when they said "good".
2. In these pairs the bot chooses the same action with the same seed, at every level.
3. The view has exactly the listed keys.
4. Truco: the count of a beaten hand, and cards not played, appear in no view at any time, also not in `over`. Test on the JSON text of every frame of 100 matches, both seats.
5. Rummy: a card from the stock is never named to the other person; before `summary` no rival card outside `known` and `pile` appears.
6. Worker: play whole matches through `start`, `advance` and `project` for both rule sets and both starting seats, and make the same checks on real frames. Out of turn, old sequence numbers, cards not held and calls not allowed change nothing. Damaged states are refused. A saved match continues.
7. View test: under the cover, countdown or pause no `tr-card` or `rm-card` is in the page.
8. Lantern Words: two states that differ only in the random generator give the same view.

### Bot strength and fairness

`runBotMatches` with fixed seeds, both seat orders, `gameOptions` for the rule set or language.

| | Truco, each rule set | Rummy | Lantern Words, each language |
|---|---|---|---|
| Matches per pair | 400 | 400 | 200 |
| Hard beats easy, of decided matches | at least 60% | at least 58% | at least 90% |
| Medium beats easy | at least 55% | at least 53% | at least 80% |
| Hard against medium | at least 50% | at least 50% | at least 80% |
| Equal levels: first seat wins | 44% to 56% | 44% to 56% | 40% to 60% |
| Mean total at each level | – | – | easy 42–54, medium 52–65, hard 62–78 |

All limits for Truco, and hard in Rummy, are **(target)**. If one fails, improve the bot; do not lower the number. If a fair try fails three times, stop and report the measured numbers.

Also for Truco hard: over 2,000 seeds it bluffs, and it calls with good hands, so a call does not reveal the hand. At least 10% and at most 45% of its first truco calls have a chance under .45.

Timing: best of five rounds, average hard move under 50 ms (Lantern Words 30 ms). If the full run takes more than 20 seconds, keep a smaller fixed set in the normal suite and report the full run once.

### Browser

- `e2e/batch-13.spec.ts`: each game against the bot and with a friend at 360 x 740, to a result. Truco with both rule sets.
- `online-e2e/<slug>.spec.ts`: two browsers, a full match in a room, the same result on both. In the hand games collect every WebSocket frame on phone B and check for phone A's cards.
- `truco.spec.ts` online: host in Portuguese gets Brazilian rules, changes to Argentine, the guest sees it before Ready, and the match is to 15.
- `lantern-words.spec.ts` online: host in Spanish, guest in English. The word language is Spanish on both, buttons stay in each language, and a word with Ñ or an accent is shown right.
- Offline in the phone build: Lantern Words opens and accepts a word in each language with the network off.
- By eye on `build:themes` at 360 x 740 and 390 x 844, in en, es and pt: every call button and help line, hands of 8 cards with 7 in one run, "Vermelho" with 15, 50 and 103, and the other four themes at a glance.

## 9. Acceptance, for each game

1. Three modes work: friend on one phone, bot at three levels, two phones in a room.
2. `apps-games/two-player-core`: `bunx vitest run src/games/<dir> src/kits/deck40 test` and `bunx tsc --noEmit`.
3. `packages/duo-protocol`: its test command and `bunx tsc --noEmit`.
4. `apps/duo-worker`: `bun run test` and `bun run typecheck`, which also covers the tests.
5. `apps-games/two-player`: `bunx vitest run`, `bun run themes:check`, `bun run english`, `bunx tsc --noEmit`.
6. `apps-games/two-player-shared`: `bunx tsc --noEmit`.
7. `apps-games/two-player-mobile`: `bunx vitest run --environment happy-dom`, `bunx tsc --noEmit`, then the offline and the production build, each with `scripts/verify.mjs`.
8. At the root: `bunx turbo run build typecheck --filter='@web-games/two-player*' --filter='@repo/duo-*'`, `bun run knip:ci`, and `bunx biome check --write <your files>`.
9. `apps-games/two-player`: `bun run e2e boot.spec.ts shell.spec.ts helpers/helpers.spec.ts stage.spec.ts batch-13.spec.ts`.
10. `bun run build:pilot`, `bun run themes:isolation`, then one at a time `bun run e2e:pilot` with `<slug>.spec.ts`, `group.spec.ts`, `room.spec.ts`, `search.spec.ts`, `navigation.spec.ts`. Truco also runs `saved-settings.spec.ts`, which needs `bun run build:themes`; Lantern Words `saved-language.spec.ts`.
11. `bun run build:production`, then `DUO_TEST_ENV=production DUO_PARTY_TEST=1 DUO_ALL_PAIRS=1 bun run e2e:pilot metrics.spec.ts group.spec.ts navigation.spec.ts identity.spec.ts`.
12. Cold Chess stays under 102,400 compressed bytes. Report it before and after. If it is close, shorten aliases and schemas first. Never raise the limit.
13. Pictures from `build:themes` in `apps-games/two-player-docs/<slug>/`, named `<slug>-<state>.png`:
    - Truco: start, a call waiting for an answer, the call panel, the Brazilian turned card, the card order, the cover, the end of a hand, the result, one in Spanish, one in Portuguese, a room with the rules choice.
    - Rummy: start, taking, a hand with a set and a run, ready to close, the cover, the end of a deal, the result, one in Spanish with Spanish cards, a room.
    - Lantern Words: start, a word picked, a word not in the list, the result, one in each other language, a room with the word language.
14. An "As built" note at the end of that game's section: measured bot results and match length, and every change from this document.

## 10. Open points

For the owner:

- No native speaker has checked the Spanish and Portuguese, above all the truco terms and "Bater" for closing in Rummy.
- "Lantern Words", "Faroles y letras" and "Lanternas e Letras" need a trademark check before promotion.
- The word list licences should be read once by someone who decides for the company, above all the MPL files and the VERO header without a version.
- Argentine truco to 30 and flor are common wishes. Both can be added later as further options.

For the builder:

- Not read for this document: how `WEB/scripts/themes/capture.mjs` chooses what to picture, and whether `online-metrics.test.ts` or other tests contain a list of games.
- Not simulated: the hard bot in Rummy, the real Truco bots, and people.
- Only English words up to size 70 were judged by count. Look through a random 200 common words in each language before shipping, and take out what is odd.

## Appendix A. Starting code for the word lists

This is the throwaway script that produced the numbers in 5.4 and 5.5, without its statistics. Tidy it for the repository; the results must match the counts there, less the blocked words. Run it with `python3 -I`, with the folder of downloads as the argument. Keep downloads outside the repository, in a folder of their own.

Downloads: `es_ES`, `es_MX`, `es_AR` and `pt_BR`, each `.aff` and `.dic`, from the LibreOffice repository; `icf` from `fserb/pt-br` saved as `pt_icf`; the SCOWL archive as `scowl.tgz`; `https://downloads.tatoeba.org/exports/per_language/<eng|spa|por>/<same>_sentences.tsv.bz2` saved as `eng.bz2`, `spa.bz2`, `por.bz2`. Tatoeba grows every day, so its counts shift slightly.

```python
import re,sys,bz2,gzip,collections,unicodedata,tarfile,json
D=sys.argv[1]
def unmunch(name):
    aff=open(f'{D}/{name}.aff',encoding='utf8',errors='replace').read().split('\n')
    rules=collections.defaultdict(list);cross={}
    extra=set()
    for l in aff:
        p=l.split()
        if len(p)>=4 and p[0] in('SFX','PFX'):
            if len(p)==4 and p[3].isdigit() and p[2] in'YN' and p[1] not in cross: cross[p[1]]=p[2]=='Y';continue
            add,_,fl=p[3].partition('/')
            cond=p[4] if len(p)>4 else '.'
            strip='' if p[2]=='0' else p[2]; add='' if add=='0' else add
            rx=re.compile((cond+'$') if p[0]=='SFX' else ('^'+cond))
            rules[p[1]].append((p[0],strip,add,rx,fl))
        elif len(p)==2 and p[0] in('NOSUGGEST','ONLYINCOMPOUND','FORBIDDENWORD','NEEDAFFIX'): extra.add((p[0],p[1]))
    out=set()
    bad={f for k,f in extra if k!='NEEDAFFIX'}
    def app(w,r):
        k,s,a,rx,fl=r
        if not rx.search(w): return None
        if k=='SFX':
            if s and not w.endswith(s): return None
            return (w[:len(w)-len(s)] if s else w)+a
        if s and not w.startswith(s): return None
        return a+w[len(s):]
    for l in open(f'{D}/{name}.dic',encoding='utf8',errors='replace').read().split('\n')[1:]:
        l=l.split('\t')[0].strip()
        if not l: continue
        w,_,fl=l.partition('/')
        fl=fl.split(' ')[0]
        if any(f in fl for f in bad): continue
        if not w or not w.islower() or len(w)>16: continue
        out.add(w); suf=[]
        for f in fl:
            for r in rules.get(f,()):
                x=app(w,r)
                if x:
                    out.add(x)
                    if r[0]=='SFX':
                        if cross[f]:suf.append(x)
                        for g in r[4]:
                            for r2 in rules.get(g,()):
                                y=app(x,r2)
                                if y: out.add(y)
        for f in fl:
            if cross.get(f):
                for r in rules[f]:
                    if r[0]=='PFX':
                        for x in suf:
                            y=app(x,r)
                            if y: out.add(y)
    return out
def fold(w,l):
    if l=='es': w=w.replace('ñ','\1')
    w=''.join(c for c in unicodedata.normalize('NFD',w) if not unicodedata.combining(c))
    return w.replace('\1','ñ')
def counts(l):
    c=collections.Counter()
    for line in bz2.open(f'{D}/{l}.bz2','rt',encoding='utf8'):
        t=line.rstrip('\n').split('\t')[-1]
        for m in re.findall(r"[^\W\d_]+(?:['’-][^\W\d_]+)*",t):
            c[m]+=1
    return c
def build(lang,words,cnt,lo=3,hi=7):
    ok=re.compile('^[a-zñ]+$' if lang=='es' else '^[a-z]+$')
    best={}
    for w in words:
        f=fold(w,lang)
        if not ok.match(f) or not lo<=len(f)<=hi: continue
        n=cnt.get(w,0)
        if f not in best or n>best[f][1]: best[f]=(w,n)
    return best
if __name__=='__main__':
    es=set()
    for n in('es_ES','es_MX','es_AR'): es|=unmunch(n)
    cs=counts('spa'); B={'es':build('es',es,cs)}
    pt=unmunch('pt_BR')
    cp=counts('por'); B['pt-BR']=build('pt',pt,cp)
    icf={}
    for l in open(f'{D}/pt_icf',encoding='utf8'):
        a=l.rstrip().rsplit(',',1)
        if len(a)==2: icf[a[0]]=float(a[1])
    bi={k:v for k,v in B['pt-BR'].items() if v[0] in icf}
    B['pt-BR']=bi
    en=set()
    tier={}
    t=tarfile.open(f'{D}/scowl.tgz')
    for m in t:
        r=re.search(r'/final/(english|american|british|canadian)-words\.(\d+)$',m.name)
        if r and int(r[2])<=70:
            for w in t.extractfile(m).read().decode('latin1').split():
                if re.match('^[a-z]+$',w): en.add(w);tier[w]=min(tier.get(w,99),int(r[2]))
    ce=counts('eng');B['en']=build('en',en,ce)
    # B[lang] = { folded: (spelling, count) }. Common means count >= 20.
    # Now remove blocked words and write the JSON files of section 5.4.
```
