# Three new games: Dominoes, Tint Twist, Gomoku

Build order: **Dominoes, then Tint Twist, then Gomoku.** One agent builds one game and finishes its checklist before the next starts. Dominoes also builds the shared pieces in section 2. Every rule here is settled; if the code makes one impossible, stop and report instead of inventing another.

Paths are from the repository root. Short forms:

- `CORE` = `apps-games/two-player-core/src`
- `SHARED` = `apps-games/two-player-shared/src`
- `WEB` = `apps-games/two-player`
- `MOBILE` = `apps-games/two-player-mobile`
- `WORKER` = `apps/duo-worker`
- `PROTO` = `packages/duo-protocol/src`

Lines marked **(measured)** come from throwaway simulations written for this document with simple bots, not from the real code. Treat them as good estimates.

## 1. Decisions at a glance

| | Dominoes | Tint Twist | Gomoku |
|---|---|---|---|
| Id, slug | 122 `dominoes` | 123 `tint-twist` | 124 `gomoku` |
| English | Dominoes | Tint Twist | Gomoku |
| Spanish | Dominó | Giro de color | Cinco en línea |
| Portuguese | Dominó | Vira Cor | Cinco em Linha |
| Tab (`archetype`) | `CD` | `CD` | `GT` |
| `minTouchPoints`, `hasBot`, `batch` | 1, true, 13 | 1, true, 13 | 1, true, 13 |
| Hidden information | Hands and stock | Hands and draw pile | None |
| One phone | Pass the phone | Pass the phone | Shared board |
| Online | Worker table | Worker table | Worker table |
| Match | First to 30 points, 9 deals at most | First to 50 points, 7 deals at most | One game |
| Expected length | 5–8 minutes | 5–8 minutes | 3–6 minutes |

"Tint Twist" is original wording. One web search found no card game of that name. That is not a trademark check; the owner should make one before store promotion.

All three use `kind: "turn"` and `match: { pointsToWin: 1, maxRounds: 1 }`. The Worker plays exactly one core round per match, so the several deals of Dominoes and Tint Twist live **inside** the core state. This gives the same match on one phone, against the bot and online.

Out of scope: rooms of 3–5 playing these games together, and a live board on the TV. In a larger room two people play and the rest watch, as with every two-player table game.

**What the TV and watchers show:** the thumbnail, title, both names, whose turn it is and room wins. Dominoes and Tint Twist also show match points, through `publicScore`. They never show a hand, a chain or a board. This needs no TV code.

## 2. Shared pieces (built with Dominoes)

### 2.1 How a hidden hand stays hidden

| Who might look | Protection |
|---|---|
| The other phone | The Worker shuffles and holds both hands. Each phone receives only its own view. |
| Someone reading network traffic or browser tools on their own phone | They find only their own hand, counts and public moves. The other hand, the stock order and the seed are never sent. |
| A modified client | The Worker checks the seat, the sequence number and `legalActions`, and refuses anything else. |
| The bot | `bot.pick` receives only `core.view(state, "p2")`. It never gets the state. |
| The other person on one phone | The pass-the-phone cover. While it is up, no hand is in the page. |
| TV and watchers | They get the public score and turn only. |

Rules for the builder:

1. Both hidden games go in `tables` in `PROTO/games.ts`. Never in `pairGames`: those games run over WebRTC, where a phone simulates the whole state.
2. `view(state, seat)` names every field it returns. Never spread the state.
3. The view schema is a `z.strictObject`, so an extra field throws in the Worker instead of leaking.
4. A draw is public as an event, never as a tile or card. `last.tile` / `last.card` is `null` for a draw.
5. Both hands become public only when the deal is over (`phase` is `summary` or `over`).

Limits to accept and not disguise:

- On one phone the full state is in that phone's memory. On the web it is also saved in the browser database so a reload can continue. A person with developer tools could read it. Encrypting it would not help, because the key would be on the same phone. The mobile app does not save games listed in `hidden`.
- People sharing a phone can still look over a shoulder.
- Online, hand sizes, draws, passes and thinking time are public, as at a real table.
- The Worker operator can read stored matches. This is the same trust as Poker and Fleet Hunt.

### 2.2 Full screen on one phone

Half of a 360 x 740 screen is about 360 x 342, too small for a hand plus a chain. Use the existing `FullTable`, which today only Poker uses.

Change `FullTableProps` in `SHARED/catalog/module.ts` by adding:

```ts
mode: MatchMode;
holdFor: Seat | null;
/** Changes with every new match, including a rematch. */
matchKey: number;
reducedMotion: boolean;
/** Countdown, pause and result panel for one seat. */
overlay(seat: Seat): ComponentChildren;
onReady(): void;
```

In the `FullTable` branch of `SHARED/shell/PlayScreen.tsx`:

- Move the `SeatOverlay` element out of `region` into `const overlay = (seat: Seat) => ...`, and use it in both places.
- Pass the new props. `matchKey` is `match.matches`, `holdFor` is `snap.holdFor`, and `onReady` calls `runner.release()` then `refresh()`.
- Add `data-round` and `data-mode` to that branch's `<section>`; `e2e/helpers/result.ts` reads them. Add the `duo-reduced` class when motion is reduced.

Poker ignores the new props and must look the same.

New file `SHARED/layout/PrivateTable.tsx`, with `privateTable.css`. It is used by Dominoes and Tint Twist as `privateTable(Seat)`, which returns the `FullTable` component. Behaviour:

1. `shown` is `p1` in bot mode. In friend mode it is `holdFor`, else the view's `turn`, else the last shown seat.
2. In friend mode, keep `opened` in component state. The cover shows when `holdFor` is set, **or** when the phase is `playing` and `opened !== matchKey`. The second case covers the first hand of a match, which the runner does not hold for. Ready sets `opened` to `matchKey` and calls `onReady()`.
3. While the cover shows, render **only** `PassDeviceOverlay`. Do not render the Seat behind it. Do the same while the phase is `setup`, `countdown` or paused: render the overlay and no hand.
4. Otherwise render a 56 px top bar (exit tab, both match scores), then one `Seat` for `shown`.
5. In friend mode, when `shown` is `p2`, turn the whole Seat half a turn. This matches the cover, where Blue's Ready button is already turned, so the phone can stay flat between two people.
6. Render one result panel, `overlay("p1")`, upright. It already names the winner and has Rematch and Home.

Do not pass the other seat's view to the Seat or write it into any attribute.

The runner raises the cover whenever the actor changes in friend mode. Several moves by one player in a row (drawing, or a skip) therefore show no cover.

### 2.3 The pause between deals

After a deal that does not end the match, `phase` is `summary`. Both hands are face up, and the only legal action is `{ type: "next" }`.

- Bot mode: the actor is always `p1`, so the bot never dismisses the summary. The state stores `mode` for this.
- Friend mode and online: the actor is the seat that will **not** start the next deal. Pressing Next then changes the actor, so the cover rises before the starter's new hand appears.
- The other phone shows the same summary with "Waiting for {name}".

If the deal ends the match, skip the summary: set `phase` to `over`, `turn` to `null`, and return the outcome at once. The last hands stay visible under the result.

### 2.4 Field names

Several shared helpers guess the game from field names. Do not use these names at the top level of a view: `walls, game, sheetId, points, squares, dots, position, open, shots, asked, discard, pairs, bet, board, pot, counts, count, totals, stores, remaining, stars, goals, hits`.

Use `you`, `turn`, `winner`, `phase`, `scores: { p1, p2 }` for match points, and `sizes` for hand sizes. `scores` is meant to be found: it feeds the online bar and the final text.

Build action objects with keys in the same order as the schema, and leave optional keys out. The Worker compares JSON text with `legalActions`.

### 2.5 Protocol actions

Add to the `action` union in `PROTO/table.ts`:

```ts
z.strictObject({ type: z.literal("next") }),
// Dominoes
z.strictObject({ type: z.literal("lay"), tile: n.max(27), end: z.enum(["left", "right"]) }),
// Tint Twist
z.strictObject({ type: z.literal("lay"), card: n.max(87), color: n.max(3).optional() }),
```

`{ type: "draw" }` and `{ type: "pass" }` already exist. Use `lay`, not `play`: `play` already means a card in Crazy Eights, with a different range.

## 3. Dominoes

### 3.1 Rules

**Tiles.** Double-six set, 28 tiles. Ids follow `for a 0..6, for b a..6`: 0 is 0-0, 1 is 0-1, 27 is 6-6. All are shuffled; each player gets 7 and 14 form the stock.

**Opening.** In deal 1 the match's first seat opens. After that the opening alternates, whoever won. The opener may lay **any** tile. There is no "highest double" rule: it would decide the opener from hidden hands, and alternating is fairer over short matches.

**A turn.**

1. If you hold a tile that matches an open end, you must lay one. You choose which tile and, when it fits both, which end. `left` and `right` are both legal even when the ends show the same number. For the opening tile only `right` is legal.
2. If nothing fits and the stock is not empty, you must draw one tile. If it fits, you must lay it (on either end it fits). If not, draw again. Every draw is its own action.
3. If nothing fits and the stock is empty, you must pass.
4. You cannot draw or pass while you can lay. The whole stock may be drawn; no tiles are kept back.

Doubles count once, are drawn across the chain, and never open extra branches.

**End of a deal.**

- *Out:* a player lays the last tile. They score the pips left in the other hand. The deal ends at once.
- *Blocked:* both players pass in a row. The stock is empty by then. The lower hand scores the **difference** between the hands. Equal hands score nothing.

**Match.** The first to 30 points wins. After deal 9 the higher score wins, and equal scores are a draw. Only one player can score in a deal, so both can never reach 30 together.

**Why 30.** (measured) To 30 points takes 3.9 deals on average, and 95% of matches end within 7. To 50 takes 6.3 deals, and to 100 takes 12.6. A deal has about 18 lays and 7 draws. On one phone each lay usually means a handover, so 30 is the longest target that stays near 8 minutes. About 9% of deals block. The opener wins 55% of deals but only 51% of matches, because the opening alternates.

### 3.2 State and view

```ts
type Action =
  | { type: "lay"; tile: number; end: "left" | "right" }
  | { type: "draw" } | { type: "pass" } | { type: "next" };

interface Link { tile: number; flip: boolean }        // flip: the larger number is on the left

interface Result {
  winner: Seat | null;                                // null: equal blocked hands
  points: number;
  reason: "out" | "blocked";
  pips: PerSeat<number>;
}

interface State {
  mode: MatchMode;
  phase: "play" | "summary" | "over";
  turn: Seat | null;
  deal: number;                                       // 1 to 9
  starter: Seat;
  hands: PerSeat<number[]>;
  stock: number[];
  chain: Link[];
  opening: number;                                    // index of the opening tile in the chain
  passes: number;
  missing: PerSeat<number[]>;
  scores: PerSeat<number>;
  last: { seat: Seat; kind: "lay" | "draw" | "pass"; tile: number | null } | null;
  result: Result | null;
  winner: Seat | "draw" | null;
}
```

The view has `you, turn, phase, deal, starter, hand, rival, sizes, stock, chain, opening, missing, scores, last, result, winner`. Here `hand` is your tiles, `stock` is the number left, and `rival` is `null` during play and the other hand in `summary` and `over`.

`missing[seat]` is public knowledge: numbers that seat does not hold. On every draw, replace it with the two open ends at that moment, because the new tile may hold a number listed earlier. On a pass, add the two open ends, without repeats. Nothing else changes it, except that a new deal clears it. It stays true whenever the other seat is to move: a drawn tile that fits is laid at once, and one that does not fit contains neither number.

The first `chain` entry is the left end. Laying on the left adds one to `opening`.

`legalActions` order: lays by tile id, `left` before `right`; then draw; then pass; or only next.

### 3.3 Bot

File `bot.ts`. Think ticks `{ 1: 54, 2: 42, 3: 30 }`. When there is one legal action, return it.

- **Easy:** a random legal lay, 75% of the time. Otherwise the heaviest tile.
- **Medium:** the best immediate score: pips of the tile, plus 4 for a double, plus 3 for each tile left in hand that matches the new ends, plus 6 for each new end in `missing.p1`. Ties use `rng`.
- **Hard:** sampling. Make 20 guesses of the hidden tiles. In each, give the rival `sizes.p1` of the unseen tiles, leaving out tiles with a number in `missing.p1` where enough others exist, and use the rest as the stock. For each legal lay, play the deal out with the medium rule for both seats, at most 60 steps. Choose the best average of (points won minus points lost). Use the same 20 guesses for every lay.

The limit is a count, because core code may not read a clock: 20 guesses x at most 14 lays x 60 steps = 16,800 steps. In the test, one hard decision must average under 50 ms over 50 mid-game positions.

### 3.4 Chain layout

File `SHARED/games/122-dominoes/layout.ts`, pure and tested. One unit `u` is half a tile. The field is 14 units wide.

1. Place the opening tile at the centre: 2 x 1 units, or 1 x 2 for a double.
2. The right arm runs right from it. A normal tile takes 2 units along the row; a double stands across the row and takes 1.
3. Before placing a tile, if fewer than (its length + 1) units remain to the edge, place it as a **corner**: upright, 1 wide and 2 tall, starting half a unit above the row's centre line. Move the centre line down 2 units and reverse direction, starting from the corner's outer edge.
4. The tile after a corner always lies along the row, even if it is a double, and never turns into a corner.
5. The left arm is the same algorithm, turned half a turn around the centre. It climbs instead of descending.
6. `u = min(24, boxWidth / 14, boxHeight / usedRows)` pixels. Centre the result in the box.

(measured) In 60,000 random chains of 1 to 28 tiles there were no overlaps and no gaps. Maximum size was 14 x 10 units, and 95% were at most 8.5 units tall. At 360 px wide, `u` is 24 until the chain is very tall.

Draw each tile with a 1 px inset. The two numbers must face the right way: the touching halves of neighbours are equal. Test that too, including corners and both arms.

### 3.5 Screen at 360 x 740

From top to bottom:

| Area | Height | Content |
|---|---|---|
| Top bar | 56 | Exit, both match scores |
| Rival row | 40 | Small tile backs with the count, and "Deal 2" |
| Chain | fills, at least 240 | The chain; the two open ends have a ring |
| Status | 28 | One line: your turn, draw, pass, or what the rival did |
| Actions | 52 | See below |
| Hand | 92 to 236 | 7 tiles a row |

Tiles in the hand are 44 px wide and stand upright. With up to 14 tiles they are 84 px tall, in two rows. With 15 to 21 they are 72 px tall, in three rows. With more than 21 the hand scrolls. Gaps are 5 px. Tiles that do not fit are dimmed but keep readable pips.

Interaction: tap a tile to select it. It rises and both target ends light up. The action row then shows one **Play** button, or two buttons, **Left · 3** and **Right · 5**, when both ends fit. Tapping a lit end on the table also lays the tile there; the nearest lit end within 32 px takes the tap. Tapping the selected tile again plays it when only one end fits. With nothing to play, the row shows **Draw (14)** or **Pass**. Drawing is never automatic. All buttons are at least 44 px tall.

The summary replaces the chain and hand with both hands face up, the pip totals, one line such as "Red scores 17", and **Next deal**.

Pips are drawn as SVG circles in standard patterns, with the same dark ink for every number. Number is never shown by colour alone.

Labels: the hand is a `group` named "Your tiles". Each tile is a `button`: "3 and 5", with `aria-pressed` for selected and `aria-disabled` when it does not fit. The chain is one `img` labelled "Tiles in the chain: 6. Left end 3, right end 5." The status line is `aria-live="polite"`. Rival backs are one label: "Tiles held by Blue: 5."

Test ids: `dom-tile-<id>`, `dom-play`, `dom-left`, `dom-right`, `dom-draw`, `dom-pass`, `dom-next`, `dom-chain`, `dom-rival`.

Online, the same `Seat` fills the "F" stage without the top bar; the room bar shows scores and turn.

### 3.6 Words

| Key | English | Spanish | Portuguese |
|---|---|---|---|
| play | Play | Jugar | Jogar |
| left | Left · {n} | Izq. · {n} | Esq. · {n} |
| right | Right · {n} | Der. · {n} | Dir. · {n} |
| draw | Draw ({n}) | Robar ({n}) | Comprar ({n}) |
| pass | Pass | Pasar | Passar |
| next | Next deal | Otra mano | Outra mão |
| deal | Deal {n} | Mano {n} | Mão {n} |
| mustDraw | Nothing fits. Draw a tile. | Nada encaja. Roba una ficha. | Nada encaixa. Compre uma peça. |
| mustPass | Nothing fits. Pass. | Nada encaja. Pasa. | Nada encaixa. Passe. |
| drew | {name} drew a tile. | {name} robó una ficha. | {name} comprou uma peça. |
| passed | {name} passed. | {name} pasó. | {name} passou. |
| blocked | Blocked | Cierre | Jogo fechado |
| scored | {name}: +{n} | {name}: +{n} | {name}: +{n} |
| equal | Equal hands. No points. | Manos iguales. Sin puntos. | Mãos iguais. Sem pontos. |
| waiting | Waiting for {name} | Esperando a {name} | Esperando {name} |
| hand | Your tiles | Tus fichas | Suas peças |
| tile | {a} and {b} | {a} y {b} | {a} e {b} |
| rival | Tiles held by {name}: {n}. | Fichas de {name}: {n}. | Peças de {name}: {n}. |
| chain | Tiles in the chain: {n}. Left end {a}, right end {b}. | Fichas en la cadena: {n}. Izquierda {a}, derecha {b}. | Peças na corrente: {n}. Esquerda {a}, direita {b}. |

Reuse existing messages from `SHARED/shell/messages` where the same words exist.

Blurb: "Match the ends and empty your hand." / "Une los extremos y vacía tu mano." / "Combine as pontas e esvazie a mão."

Instructions:

- English: "Be first to 30 points." / "Lay a tile that matches an open end. If nothing fits, draw until one does." / "Empty your hand to score the tiles left in the other hand."
- Spanish: "Llega primero a 30 puntos." / "Pon una ficha que coincida con un extremo. Si nada encaja, roba hasta poder jugar." / "Vacía tu mano para sumar los puntos de la otra."
- Portuguese: "Chegue primeiro a 30 pontos." / "Coloque uma peça que combine com uma ponta. Se nada encaixar, compre até conseguir." / "Esvazie a mão para somar os pontos da outra."

`rules.ts` (English): "Match a tile to either end of the chain. If nothing fits, draw until a tile does; when the stock is empty, pass. Empty your hand to score the pips in the other hand. If nobody can play, the lower hand scores the difference. First to 30 points wins, or the leader after nine deals."

### 3.7 Artwork

An ivory domino on a slant, showing 5 and 3, over a second tile showing only its back. Each theme changes material and setting, as the existing covers do: `byte` pixel tiles, `club` ivory on felt, `pop` flat with thick outline, `puff` soft rounded tiles, `rush` tiles tipping in a row with speed lines. Sprites: `back.svg` (tile back, 50 wide and centred in the 100 x 100 viewBox that every sprite uses) per theme. Tile faces are drawn in code so that pips stay exact.

### 3.8 As built (Dominoes)

- `FullTableProps` has no `size`; `PrivateTable` reads the window size.
- One extra message key, `empty`, labels the empty table.
- Hard breaks near-equal samples with a very small share of the medium score.
- The full 400-match run takes about 14 s and stays in the normal suite.
- Pictures are in `apps-games/two-player-docs/dominoes/`.
- In friend mode the result panel sits at the foot of the screen, below the last hands.

## 4. Tint Twist

### 4.1 The deck: 88 cards

Four colours, each with its own shape. Shape and name always appear with the colour.

| Index | Name (en / es / pt) | Shape | Fill | Ink |
|---|---|---|---|---|
| 0 | Sun / Sol / Sol | Disc with eight rays | `#F2B705` | `#1D1730` |
| 1 | Wave / Ola / Onda | Two wave lines | `#006D77` | white |
| 2 | Bloom / Flor / Flor | Five petals | `#B5175A` | white |
| 3 | Night / Noche / Noite | Crescent | `#2B2D6E` | white |

Per colour, 20 cards: numbers 1 to 8 twice each, one **Skip**, one **Return**, two **Add 2**. Plus four **Any** and four **Any +3**.

Ids: `color * 20 + i`. For `i` 0–15 the number is `(i >> 1) + 1`; 16 is Skip, 17 is Return, 18–19 are Add 2. Ids 80–83 are Any; 84–87 are Any +3.

**Original look.** Square-cornered panels with a cut top-right corner. The shape fills the lower half, and the number sits alone in the upper left. No tilted oval, no centred giant number, no black cards with a four-colour wheel, and no red-yellow-green-blue set. Any cards are cream with the four shapes in a two-by-two block. Never use the words or symbols of a branded game outside `shell/aliases.ts`.

### 4.2 Rules

**Deal.** Seven cards each. The first **number** card from the top of the pile starts the discard; earlier cards stay in the pile in their order. Starters alternate each deal, beginning with the match's first seat.

**A turn.** Do one of these:

- **Lay** a card that matches the current colour, or the number or symbol of the top card, or any Any card.
- **Draw** one card, even if you could lay. If the drawn card can be laid, you may lay **that card only**, or pass. If it cannot, your turn ends by itself.
- **Pass** only after drawing a card that fits, or when no card can be drawn.

**Effects with two players.**

| Card | Effect |
|---|---|
| Skip | The other player misses a turn, so you move again. |
| Return | The turn comes back to you, so you move again. With two players it works like Skip. |
| Add 2 | The other player takes two cards and misses a turn. You move again. |
| Any | Choose the colour. The turn passes. |
| Any +3 | Choose the colour. The other player takes three cards and misses a turn. You move again. |

- **No stacking.** Nobody can answer an Add card with another one.
- **Any +3 limit:** legal only when you hold no card of the current colour. The game enforces it, so there is no challenge. Any is always legal.
- The chosen colour may be the current one. After an Any card only colour or another Any card matches.
- **No last-card call.** A badge, "Last card", appears by itself. A call would reward fast tapping, which is unfair with a passed phone, a bot or a slow network.

**Empty draw pile.** When a card must be taken and the pile is empty, keep the top discard, shuffle the rest into a new pile and continue. An Any card loses its chosen colour when shuffled. If there is still nothing, take as many as exist.

**End of a deal.**

- *Out:* a player lays the last card. Its effect still happens, so Add cards raise the other hand first. The winner scores that hand: numbers at face value, Skip, Return and Add 2 at 10, Any and Any +3 at 20.
- *Stuck:* both players pass in a row without drawing, or the deal reaches 240 actions. The lower hand scores the difference; equal hands score nothing.

**Match.** First to 50 points. After deal 7 the higher score wins, and equal scores are a draw.

(measured) To 50 points takes 2.5 deals and about 84 turns; 95% of matches end within 5 deals. To 100 takes 4.8 deals. The pile is reshuffled in 1 deal in 100. The largest hand seen was 23. The starter wins 52% of deals and of matches. These runs always laid a card when possible; free drawing will make deals slightly longer.

### 4.3 State and view

```ts
type Action =
  | { type: "lay"; card: number; color?: number }   // color only for ids 80 to 87
  | { type: "draw" } | { type: "pass" } | { type: "next" };

interface State {
  mode: MatchMode;
  phase: "play" | "summary" | "over";
  turn: Seat | null;
  deal: number;                                     // 1 to 7
  starter: Seat;
  hands: PerSeat<number[]>;
  pile: number[];
  played: number[];                                 // discards, top last
  color: number;
  drawn: number | null;                             // the card that may be laid after drawing
  passes: number;
  actions: number;
  scores: PerSeat<number>;
  last: {
    seat: Seat; kind: "lay" | "draw" | "pass";
    card: number | null; color: number | null; added: number;
  } | null;
  result: { winner: Seat | null; points: number; reason: "out" | "stuck"; left: PerSeat<number> } | null;
  winner: Seat | "draw" | null;
}
```

The view has `you, turn, phase, deal, starter, hand, rival, sizes, pile, played, color, drawn, scores, last, result, winner`. `pile` is a number. `rival` is `null` during play. `drawn` is `null` unless `you` is the seat to move. `played` is public in full: both players saw every discard.

`last.added` is the number of cards an Add card really gave.

`legalActions` order: lays by card id, with colours 0 to 3 for an Any card; then draw; then pass; or only next.

### 4.4 Bot

Think ticks `{ 1: 60, 2: 48, 3: 36 }`.

- **Easy:** random among legal lays 70% of the time, otherwise the highest-value card. Draws only when nothing fits. Lays a drawn card when it fits. Picks a random colour it holds.
- **Medium:** prefers high value and the colour it holds most of. Saves Any cards until nothing else fits, or the rival has 2 cards or fewer. Uses Skip, Return and Add cards when the rival has 3 or fewer. Picks its most common colour.
- **Hard:** sampling. Make 64 guesses: unseen cards are all 88 minus its hand and `played`; shuffle, give the rival `sizes.p1`, and use the rest as the pile. Identical faces count as one candidate, and at most 12 candidates are kept, by the medium score, always including draw when no lay scores above zero. Play each out with the medium rule for at most 60 actions. An unfinished playout counts the difference in hand values.

Budget: 64 x 12 x 60 = 46,080 steps (16 guesses were too noisy: hard barely beat easy). Every candidate in one guess gets the same random seed. Same time check as Dominoes.

The bot makes no guess from what the rival drew, because drawing is allowed at any time.

### 4.5 Screen at 360 x 740

| Area | Height | Content |
|---|---|---|
| Top bar | 56 | Exit, both match scores |
| Rival row | 52 | Overlapping backs, the count, "Last card" badge |
| Table | fills, at least 190 | Draw pile with count, top card (96 x 140), and a large current-colour tag with shape and name |
| Status | 28 | One line |
| Actions | 52 | Draw, Pass or Play; or the colour choice |
| Hand | 74 to 226 | 7 cards a row |

Hand cards are 46 x 66 with 3 px gaps, sorted by colour, then number, then action, with Any cards last. Up to 21 cards fit in three rows. With more, the hand scrolls and shows the count. Cards never overlap in the hand.

Interaction: tap a card to select it, then **Play** or tap it again. Selecting an Any card turns the action row into four colour buttons, each with shape and name, and choosing one plays the card. Tapping another card cancels. Cards that do not fit are dimmed; tapping one says why, for example "Any +3 needs a hand without Wave."

The summary works as in Dominoes, with both hands, totals and **Next deal**.

Colour blindness: every card has its shape, and every tag and button has shape and name. Shape is what carries the meaning: in greyscale, Wave and Bloom look almost equally dark. Ink on fill has a contrast of 9.5, 6.1, 6.5 and 12.3 to 1 (measured); keep a unit test that requires at least 4.5. Check the screen in greyscale.

Labels: cards are buttons: "Sun 7", "Wave Skip", "Any colour, add 3". The top card is an `img` labelled "Top card: Bloom 4. Colour: Bloom." The rival row reads "Blue has 3 cards." Status is `aria-live="polite"`.

Test ids: `tt-card-<id>`, `tt-play`, `tt-color-<0..3>`, `tt-draw`, `tt-pass`, `tt-next`, `tt-top`, `tt-rival`.

### 4.6 Words

| Key | English | Spanish | Portuguese |
|---|---|---|---|
| play, pass, next, deal, waiting, scored, equal | as Dominoes | as Dominoes | as Dominoes |
| draw | Draw | Robar | Comprar |
| skip | Skip | Salta | Pula |
| back | Return | Vuelve | Volta |
| add2 | Add 2 | Suma 2 | Soma 2 |
| any | Any colour | Cualquier color | Qualquer cor |
| any3 | Any colour, add 3 | Cualquier color, suma 3 | Qualquer cor, soma 3 |
| choose | Choose a colour | Elige un color | Escolha uma cor |
| last | Last card | Última carta | Última carta |
| color | Colour: {name} | Color: {name} | Cor: {name} |
| again | You move again. | Juegas otra vez. | Você joga de novo. |
| took | {name} took {n} cards. | {name} tomó {n} cartas. | {name} pegou {n} cartas. |
| needs | Any +3 needs a hand without {name}. | Suma 3 exige no tener {name}. | Soma 3 exige não ter {name}. |
| stuck | No moves left | Sin jugadas | Sem jogadas |
| hand | Your cards | Tus cartas | Suas cartas |
| rival | {name} has {n} cards. | Cartas de {name}: {n}. | Cartas de {name}: {n}. |
| top | Top card: {card}. | Carta superior: {card}. | Carta do topo: {card}. |

English uses the spelling "colour", as the existing instructions do.

Blurb: "Match colour or number. Twist the turn." / "Une color o número. Cambia el turno." / "Combine cor ou número. Vire a vez."

Instructions:

- English: "Be first to 50 points." / "Match the colour, number or symbol, or draw one card. Any cards let you choose the colour." / "Empty your hand to score the cards left in the other hand."
- Spanish: "Llega primero a 50 puntos." / "Coincide en color, número o símbolo, o roba una carta. Las cartas Cualquier color te dejan elegir." / "Vacía tu mano para sumar las cartas de la otra."
- Portuguese: "Chegue primeiro a 50 pontos." / "Combine cor, número ou símbolo, ou compre uma carta. As cartas Qualquer cor deixam você escolher." / "Esvazie a mão para somar as cartas da outra."

`rules.ts`: "Match the colour, number or symbol of the top card, or draw one card and play it if it fits. Skip, Return and Add cards give you another turn. Any cards choose the colour; Any +3 needs a hand without the current colour. Empty your hand to score the other hand: numbers at face value, actions 10, Any cards 20. First to 50 points wins, or the leader after seven deals."

### 4.7 Artwork

Cover: three cut-corner cards in a fan (Sun, Wave, Bloom) with a curling arrow made of the Night crescent. The five themes vary material and setting. Sprite: `back.svg` (card back, 60 x 86) per theme, with a spiral of the four shapes. Card faces are drawn in code and have the same colours in every theme.

### 4.8 As built (Tint Twist)

- Hard makes 64 guesses, not 16.
- The card just drawn starts selected, unless it is an Any card, which still needs a colour.
- Four extra message keys: `noFit`, `onlyDrawn`, `drewFits` and `youTook`, plus the draw and pass lines and a label for the pile.
- The normal suite plays 120 matches for each pair with a hard bot. A one-off run with 400 each: hard beats easy 67%, medium beats easy 62%, hard beats medium 58%; the first seat wins 49%, 47% and 51% at equal levels.
- The Any cards show their shapes in a two-by-two block: in a row they were unreadable at hand size.
- Pictures are in `apps-games/two-player-docs/tint-twist/`.

## 5. Gomoku

### 5.1 Rules

- A 15 x 15 board, empty at the start. Seats take turns placing one stone on an empty point. Stones never move and are never captured.
- **Five or more** in an unbroken line, in a row, column or diagonal, wins. A line of six or more also wins. There are no forbidden moves.
- If the board fills with no line, the game is a draw.
- There is no undo, resigning or clock. Leaving works as in other games.

**First-player balance.** The first seat may place anywhere. The first move alternates: a rematch swaps it on one phone, and the Worker alternates it by match number online.

Perfect play favours the first player, so restricted openings were considered. (measured) In 400 games per setting between equal simple bots, free openings gave the first and second player 37% and 38% wins, with 25% draws. Keeping the first player's second stone away from the centre did not help the second player. The restriction would be one more rule to explain with no shown benefit at casual level, so it is left out.

One game usually takes 30 to 70 moves between people, about 3 to 6 minutes.

### 5.2 State and view

```ts
type Action = { cell: number };                 // y * 15 + x

interface State {
  cells: number[];                              // 225 values: 0 empty, 1 p1, 2 p2
  turn: Seat | null;
  moves: number;
  last: number | null;
  line: number[] | null;                        // every cell of the winning lines
  winner: Seat | "draw" | null;
}
```

The view is the state plus `you`. Nothing is hidden. If a stone completes two lines, `line` holds all their cells, in ascending order.

### 5.3 Bot

Think ticks `{ 1: 54, 2: 42, 3: 30 }`. Precompute the 572 windows of five cells, and the windows through each cell. Score a point by its windows: own-only windows score 1, 10, 90, 900 or a win for 0 to 4 stones already there; rival-only windows score 0, 8, 70, 700, 100000. Mixed windows score nothing. Only empty points within 2 of a stone are considered; the first move is the centre.

- **Easy:** wins if it can. Blocks an immediate five 60% of the time. Otherwise picks at random among its 8 best points.
- **Medium:** wins if it can, always blocks an immediate five, else plays the best point with up to 20% random variation.
- **Hard:** the same two checks, then alpha-beta over the 10 best points, depth 4, deepening from 2, with at most 4,000 positions. When the budget runs out, use the last finished depth. Break ties with `rng`.

Update window counts step by step while searching; do not rescan the board. Average hard move under 50 ms in the test.

### 5.4 Placing a stone accurately

At 360 px the board is 344 px and a point is about 23 px, smaller than a fingertip. So a tap never places a stone:

1. A tap selects the nearest point. A see-through stone appears with a full-width crosshair.
2. Another tap moves the selection. Four arrow buttons move it by one point.
3. **Place** puts the stone down. It is off when the point is taken. Tapping the selected point again also places it.

No zoom is needed. The selection is local to the phone and is not sent.

### 5.5 Screen at 360 x 740

One phone uses `FullTable` with one shared board, `GomokuTable.tsx`:

| Area | Height |
|---|---|
| Blue's controls, turned half a turn | 112 |
| Exit and status strip | 40 |
| Board | 344 |
| Spare space, shared above and below | fills |
| Red's controls | 112 |

Each control area shows the name, stone and turn, then a row of four 44 px arrows and a 120 px **Place** button. Arrow directions follow that player's side, so Blue's left is the board's right. Only the player to move has active controls. Against the bot, the top area shows only its name and status. Show `overlay("p2")`, turned, and `overlay("p1")`.

Online, `GomokuSeat.tsx` uses the same board and one control area under it. Add `gomoku: "calc(100cqw + 112px)"` to `bounds` in `SHARED/online/shape.ts`; at 360 px this is under the 530 px limit for shape `G`.

Stones: Red's are solid with a dot; Blue's have a ring. They differ in shape and lightness as well as colour. The last stone has a mark, and a winning line gets a stroke. Use `GridBoard` with `checker={false}` and draw lines through cell centres, so each cell is a point. Add star points at 3, 7 and 11.

Labels: the board is a group, "Board, 15 by 15". Each point says "Row 8, column 8, empty", or whose stone it is. `GridBoard` gives every target `tabIndex={0}`, which would be 225 tab stops. Add an opt-in `roving` prop: one tab stop, moved with the arrow keys. Other games keep today's behaviour. Status is `aria-live="polite"`.

Test ids: `gomoku-tap-<x>-<y>`, `gomoku-place-p1`, `gomoku-place-p2`, `gomoku-<left|right|up|down>-p1` and `-p2`.

### 5.6 Words

| Key | English | Spanish | Portuguese |
|---|---|---|---|
| place | Place | Colocar | Colocar |
| pick | Tap a point | Toca un punto | Toque um ponto |
| taken | That point is taken. | Ese punto está ocupado. | Esse ponto está ocupado. |
| left, right, up, down | Move left / right / up / down | Mover a la izquierda / a la derecha / arriba / abajo | Mover para a esquerda / direita / cima / baixo |
| board | Board, 15 by 15 | Tablero de 15 por 15 | Tabuleiro de 15 por 15 |
| empty | Row {row}, column {column}, empty | Fila {row}, columna {column}, vacío | Linha {row}, coluna {column}, vazio |
| stone | Row {row}, column {column}, {name} | Fila {row}, columna {column}, {name} | Linha {row}, coluna {column}, {name} |

Blurb: "Five stones in a row wins." / "Gana quien alinee cinco piedras." / "Vence quem alinhar cinco pedras."

Instructions:

- English: "Make a line of five stones." / "Tap a point, adjust it with the arrows, then press Place." / "Rows, columns and diagonals count. A full board is a draw."
- Spanish: "Forma una línea de cinco piedras." / "Toca un punto, ajústalo con las flechas y pulsa Colocar." / "Valen filas, columnas y diagonales. Tablero lleno es empate."
- Portuguese: "Forme uma linha de cinco pedras." / "Toque um ponto, ajuste com as setas e aperte Colocar." / "Valem linhas, colunas e diagonais. Tabuleiro cheio é empate."

`rules.ts`: "Take turns placing one stone on the 15 by 15 board. Five or more in an unbroken row, column or diagonal wins. A full board is a draw. The first move alternates between matches."

### 5.7 Artwork

Cover: a corner of a lined board with five stones in a diagonal, the fifth glowing, and two rival stones. Sprites: `p1.svg` (solid with a dot) and `p2.svg` (with a ring), 100 x 100, per theme. Use `piece()` in `WEB/scripts/themes/grid.ts` as the model.

### 5.8 As built (Gomoku)

- Hard scores a position by the stones in every five: 0, 2, 30, 100 for the side to move and 0, 2, 40, 400, 2000 for the side that has just moved. The first weights gave the first seat about 68% at hard against hard. With these it is balanced, so no opening rule was added.
- A full run with 60 matches for each pair, about 90 s: hard beats easy 60 of 60, medium beats easy 59 of 60, hard beats medium 32 to 7 with 21 draws. At equal levels the first and second seat win 34 and 26 (easy), 30 and 17 (medium), 28 and 21 (hard).
- The normal suite takes about 40 s, mostly hard against itself: 10 matches for each pair with a hard bot and 40 for hard against itself.
- Against the bot, its side shows no countdown or result, and it is not turned.
- The countdown, pause and result cover each player's controls, not the board.
- In a room the controls say "Your stone" when the bar below already says whose turn it is. This is one extra message key, `yours`.
- With nothing picked, an arrow starts from the last stone, or from the centre.
- `GridBoard` with `roving` writes `tabindex` in lower case, because SVG attributes are case-sensitive. Other grid games write `tabIndex`, which browsers ignore on SVG.
- Also added: `Stone.tsx`, `lines.ts`, `select.ts` and `status.ts`.
- Pictures are in `apps-games/two-player-docs/gomoku/`. The online browser test is `online-e2e/gomoku.spec.ts`.

## 6. Files to create, per game

`<dir>` is `122-dominoes`, `123-tint-twist` or `124-gomoku`.

- `CORE/games/<dir>/`: `index.ts` (exports `core` and `meta`), `types.ts`, `rules.ts`, `bot.ts`, `helpers.testkit.ts`, `rules.test.ts`, `bot.test.ts`, `sim.test.ts`. Tint Twist also has `deck.ts`; Gomoku also has `search.ts`.
- `SHARED/games/<dir>/`: `index.tsx`, `<Name>Seat.tsx`, one css file, `messages.ts`, `messages.es.ts`, `messages.pt.ts`, `theme-manifest.ts`, `view.test.tsx`. Dominoes adds `Tile.tsx`, `Chain.tsx`, `layout.ts`, `layout.test.ts`. Tint Twist adds `Card.tsx`, `ColorPicker.tsx`. Gomoku adds `GomokuBoard.tsx`, `Controls.tsx`, `GomokuTable.tsx`.
- `SHARED/games/<dir>/artwork/{byte,club,pop,puff,rush}/cover.svg` plus the sprites above.
- `SHARED/assets/thumbs/<slug>.webp`: the pop cover at 192 x 192, at most 8,000 bytes. It must be **webp**: the offline mobile build leaves out svg thumbnails.
- `WEB/scripts/themes/<dominoes|tint|gomoku>.ts`: the drawings, registered in `export.ts`.
- `WEB/e2e/batch-13.spec.ts`, with its drivers in the same file.
- `apps-games/two-player-docs/<slug>/`: pictures and `README.md`.

Put text shared by Dominoes and Tint Twist (Next deal, Deal, waiting, scores) in `SHARED/kits/messages/deal.ts`, `deal.es.ts` and `deal.pt.ts`, beside the existing `grid.ts` messages.

## 7. Existing files to edit, per game

### Catalog and search

| File | Change |
|---|---|
| `SHARED/catalog/entries/batch-13.ts` (new), `entries/index.ts` | Add the entry. Dominoes adds the file and the spread line. |
| `SHARED/catalog/names.es.ts`, `names.pt.ts` | Names |
| `SHARED/catalog/blurbs.ts`, `.es.ts`, `.pt.ts` | Blurb |
| `SHARED/catalog/instructions.ts`, `.es.ts`, `.pt.ts` | Three steps |
| `SHARED/catalog/rules.ts` | English fallback |
| `SHARED/catalog/popular.ts` | Section 7.1 |
| `SHARED/shell/aliases.ts` | Section 7.2 |
| `tasks/epics/41-five-themes/wave-04.csv` (Dominoes, Tint Twist), `wave-03.csv` (Gomoku) | Five rows, one per theme, in the style of the last batch in that file |
| `tasks/epics/41-five-themes/inventory.csv` | Regenerate with `bun run themes:inventory` |

### Online

| File | Change |
|---|---|
| `PROTO/games.ts` | Dominoes and Tint Twist in the `tables` list; Gomoku in `boards` |
| `PROTO/table.ts` | View schema and actions for the two hand games. Add each view to `tableView.view`. |
| `PROTO/boards.ts` | Gomoku view, added to `boards`; raise `{ cell: n.max(24) }` to `n.max(224)`. Dot Bloom stays guarded by its `legalActions`; add a Worker test that it refuses cell 25. |
| `WORKER/src/table.ts` | Import the core and add it to `cores` |
| `WORKER/src/saved-round.ts` | State checks, below |
| `WORKER/src/lineup.ts` | `publicScore` cases for `dominoes` and `tint-twist` |
| `SHARED/online/capabilities.ts` | All three in `turns`; the two hand games in `hidden` |
| `SHARED/online/shape.ts` | `F`, `F`, and `G` with the Gomoku bound |
| `SHARED/online/stage.ts` | `barScore`: `"scores"` for the two hand games |
| `SHARED/online/paint.ts` | Gomoku in `illustrated`. The hand games in `fixed` if their faces do not follow the theme. |

Saved-state checks, which reject damaged data:

- Dominoes: hands, stock and chain hold all 28 ids once; neighbouring tiles match; `opening` is inside the chain when it is not empty; at most 9 deals.
- Tint Twist: hands, pile and played hold all 88 ids once; `color` is 0 to 3; `drawn` is in the hand of the seat to move; at most 7 deals.
- Gomoku: 225 cells of 0 to 2; the number of stones equals `moves`; the two sides differ by at most one.

### 7.1 Countries in `popular.ts`

Insert the slug at this position in each list (1 is first). Keep everything else in order.

| Game | Countries and position |
|---|---|
| dominoes | US 5; MX 3; CO VE EC PE BO CL 3; ES 3; BR PY 3; AR UY 6; CA AU NZ GB IE 7; IT FR 5; NG GH 5; SA AE EG 5; RU UA 4; ID MY SG 4; TH 3; `WORLD` 5 |
| tint-twist | Directly before `crazy-eights` in every list that has it, including `WORLD`. Add at the end for US, CA AU NZ GB IE. In ID MY SG, PH, BR PY and DE AT CH move it to 3. |
| gomoku | KR 2; VN 2; CN TW HK 2; JP 3; `WORLD` at the end |

These positions are judgement, not chart data. Positions are counted at the moment each game is added. The test needs at least 13 popular games for every country, which still holds.

### 7.2 Aliases

```ts
dominoes: ["domino", "dominos", "dominó", "domino's", "домино", "доміно", "ドミノ", "도미노", "骨牌", "多米诺", "دومينو", "डोमिनो", "double six", "block dominoes", "draw dominoes"],
"tint-twist": ["uno", "ono", "one card", "color match", "colour match", "wild cards", "mau mau", "ウノ", "우노", "优诺", "أونو", "уно", "skip", "reverse"],
gomoku: ["five in a row", "5 in a row", "renju", "omok", "오목", "五目並べ", "五目", "連珠", "五子棋", "cờ caro", "caro", "cinco en raya", "cinco em linha", "пять в ряд", "рэндзю", "piskvorky", "gobang"],
```

Two games with the same alias rank equally and keep catalog order, so Crazy Eights (119) would stay first. In `crazy-eights`, replace `"uno"` with `"uno with friends"`. "uno" then finds Tint Twist first and Crazy Eights second, which still helps rooms of 3 to 5. Keep `"mau mau"` in both.

In `WEB/test/popular.test.ts`, change the row `["uno", "crazy-eights"]` to `["uno", "tint-twist"]` because the better match now exists. Add rows for `domino`, `домино`, `five in a row`, `五子棋` and `오목`, and one test that "uno" also returns `crazy-eights`.

### 7.3 Fixed counts

Raise a count only in the change that adds the game.

| File | Today | Dominoes | Tint Twist | Gomoku |
|---|---|---|---|---|
| `WEB/test/catalog.test.ts` `CATALOG` length | 104 | 105 | 106 | 107 |
| `WEB/test/home.test.tsx` length | 104 | 105 | 106 | 107 |
| `WEB/test/stage.test.tsx` slugs | 104 | 105 | 106 | 107 |
| `WEB/test/stage.test.tsx` scored | `35 * 2` | `36 * 2` | `37 * 2` | `37 * 2` |
| `WEB/test/online.test.ts` all / local / tables | 109 / 104 / 14 | 110 / 105 / 15 | 111 / 106 / 16 | 112 / 107 / 17 |
| `PROTO/index.test.ts` all / tables | 109 / 14 | 110 / 15 | 111 / 16 | 112 / 17 |
| `MOBILE/src/catalog.test.ts` | 103 | 104 | 105 | 106 |
| `MOBILE/vite.config.ts` origin / offline | 108 / 103 | 109 / 104 | 110 / 105 | 111 / 106 |
| `MOBILE/scripts/verify.mjs` three places, and `files.length >` | 108 / 103 | 109 / 104 | 110 / 105 | 111 / 106 |
| `MOBILE/scripts/crossplay.mjs` web / mobile (twice) | 109 / 108 | 110 / 109 | 111 / 110 | 112 / 111 |
| `WEB/online-e2e/` "104 games for 2" | 104 | 105 | 106 | 107 |
| `scripts/games/registry-games-two-player.ts` | 109 | 110 | 111 | 112 |
| `WEB/README.md`, `docs-internal/gaming/app-source-registry.md` | 104 | 105 | 106 | 107 |

"104 games for 2" appears in `room.spec.ts` (two), `room-continuity.spec.ts`, `search.spec.ts`, `recovery.spec.ts` and `group.spec.ts` (three).

Not changed: 89 pair games, 9 pilots, 89 quick games on mobile.

Also:

- `catalog.test.ts`: import the new `meta`, add it to `metas`, the id list and the tab lists; add `batchOf(13)`; change "batches 1 to 11" to "1 to 13".
- `home.test.tsx`: add the slug to its tab list. Order there follows the catalog.
- `online.test.ts`: `privateGames` gets `["dominoes", "Private tiles and handoff"]` and `["tint-twist", "Private cards and handoff"]`. Update the snapshot `tasks/epics/34-two-player-webrtc/coverage.md` with `vitest -u` for that file only, and read the change.
- `group.spec.ts`: add the hand games to the private-table loop and Gomoku to the public-board loop.
- `PROTO/stream.test.ts`: add the two hand games to both lists of games that must never stream.

Before finishing each game, search for the old numbers once more; another change may have added a new one.

## 8. Tests

### Core, all games

- Every rule in sections 3.1, 4.2 and 5.1 has a test, including each edge case named there.
- `legalActions` and `isLegal` agree, and key order matches the schema.
- 200 random games end; every intermediate state keeps all tiles or cards exactly once.
- `apply` does not change its input, and the same seed gives the same game.

### Hidden information, Dominoes and Tint Twist

1. For 200 mid-deal states, swap the rival's hidden hand with other hidden tiles of the same number, and shuffle the stock. The view must be identical.
2. In those pairs the bot, with the same rng seed, must choose the same action at every level.
3. During `play`, `rival` is null and no draw event names a tile or card.
4. The view has exactly the listed keys.
5. Worker: play full matches through `start`, `advance` and `project`. In each frame, during play, no field except `hand`, `chain` or `played`, and `last` may carry a tile or card id, and the rival's hand is absent for both seats and both starting orders.
6. Worker: an out-of-turn move, a tile not held, a stale sequence and an illegal draw are refused and change nothing.
7. Worker: a damaged state is refused (duplicate id, missing id, wrong turn). A state saved and loaded continues.
8. View test: while the cover, countdown or pause shows in friend mode, no `dom-tile-` or `tt-card-` element is in the page.
9. View test: a rematch started by Blue shows the cover before Blue's hand.

### Bot strength and fairness

Use `runBotMatches` with fixed seeds, both seat orders, and `assertBotReport`.

| | Dominoes | Tint Twist | Gomoku |
|---|---|---|---|
| Matches per pair | 400 | 400 | 60 |
| Hard beats Easy, of decided matches | at least 60% | at least 56% | at least 85% |
| Medium beats Easy | at least 55% | at least 53% | at least 70% |
| Hard against Medium | at least 50% | at least 48% | at least 60% |
| Equal levels: the first seat wins | 44% to 56% | 44% to 56% | 35% to 65% |

Luck keeps the first two columns close. (measured) One simple careful player beat a random one in 63% of domino deals and 57% of card deals. If a limit fails, improve the bot; do not lower the number. Report the measured values. If Gomoku's first seat leaves its range at hard against hard, report it to the orchestrator as a rules question; do not add an opening rule on your own.

If the full run takes more than 20 seconds, keep a smaller fixed set in the normal suite, large enough to hold its limits, and report the full run once.

### Browser

- `e2e/batch-13.spec.ts`: each game against the bot and with a friend at 360 x 740, to a result; the cover appears and no hand is readable under it.
- Online, two browsers: each game is played from a room, and both phones show the same result. In the hand games, collect every WebSocket frame on phone B and check that none holds phone A's hand during play.
- The stage specs cover new tables by themselves; add a tap target for a game if they ask for one.
- Check by eye at 360 x 740 and 390 x 844, in en, es and pt: 21 tiles, 23 cards, a 27-tile chain, a full Gomoku board and all five themes.

## 9. Acceptance, for each game

1. Three modes work: friend on one phone, bot at three levels, and two phones in a room.
2. In `apps-games/two-player-core`: `bunx vitest run src/games/<dir> test` and `bunx tsc --noEmit`.
3. In `packages/duo-protocol`: its test command from `package.json`, and `bunx tsc --noEmit`.
4. In `apps/duo-worker`: `bun run test` and `bunx tsc --noEmit`.
5. In `apps-games/two-player`: `bunx vitest run`, `bun run themes:check`, `bun run english` and `bunx tsc --noEmit`.
6. In `apps-games/two-player-shared`: `bunx tsc --noEmit`, and its tests, which run with the two-player suite where they are configured to.
7. In `apps-games/two-player-mobile`: `bunx vitest run --environment happy-dom`, `bunx tsc --noEmit`, then the build and `scripts/verify.mjs` for both the offline and the online build.
8. `bun run build:pilot`, then one at a time: `bun run e2e:pilot group.spec.ts`, `room.spec.ts`, `search.spec.ts`, `navigation.spec.ts`.
9. `navigation.spec.ts` passes: cold Chess stays under 102,400 compressed bytes. Recent builds were about 101,200, so there is roughly 1,200 to spare for all three games. Game code loads only on demand. `PrivateTable` must be imported by the two games, never by the shell. If the limit is close, shorten aliases and schemas first. Never raise it.
10. `bun run knip:ci` and `bunx biome check --write <files>` on your own files.
11. Pictures in `apps-games/two-player-docs/<slug>/`: start, play, result, one in Spanish and one online, and for the hand games the cover and the end of a deal. Link the folder from `apps-games/two-player-docs/README.md`.
12. The report lists measured bot results, match length, the Chess size before and after, and everything not checked.

## 10. Points to confirm while building

These were not fully read for this document:

- How `WEB/scripts/themes/capture.mjs` chooses the games it pictures, and whether it knows `FullTable`.
- Whether any shell browser test assumes two seat zones on every play screen. Poker already has none.
- The exact Worker tests that loop over `tables`. They will run for the new games without edits and may need a driver for `next`.
