# Two-player languages

Thumbfoolery speaks English, Spanish and Brazilian Portuguese. English is written in the code. Spanish and Portuguese are small files beside it, downloaded only on phones that use them. The runtime is our own, in `apps-games/two-player-shared/src/i18n`.

## How the language is chosen

1. The choice saved in Settings, Language.
2. With Automatic (nothing saved), the first language in `navigator.languages` that we have. Any Spanish gives `es`, any Portuguese gives `pt-BR`.
3. English.

A change applies at once, without a reload, so a room stays open. `<html lang>` follows it. The TV page has no settings and uses the language of its own device. The phone app holds all languages in its bundle and works offline.

If a translation cannot be downloaded, that part of the screen stays in English.

## Where messages live

All paths are below `apps-games/two-player-shared/src`.

| Text | File | Export |
| --- | --- | --- |
| A game | `games/<id>-<slug>/messages.ts` | `text` |
| A group of screens | `<folder>/messages/<screen>.ts` | `<screen>Text` |
| TV, account and mobile code outside this package | `messages/tv.ts`, `messages/account.ts`, `messages/mobile.ts`, `messages/recover.ts` | `tvText` and so on |
| Turn and result lines every game shares | `shell/messages/seats.ts` | `seatText` |
| Game names | `catalog/entries/*.ts` (English), `catalog/names.es.ts`, `catalog/names.pt.ts` | `entry.name` |
| One line about each game | `catalog/blurbs.ts` | `blurbText` |
| How to play | `catalog/instructions.ts` | `stepText` |
| Types of game | `catalog/types.ts` | `kindText` |

Translations sit beside the English file: `messages.ts`, `messages.es.ts`, `messages.pt.ts`. Only files below this `src` are found, which is why the TV and account text lives here too.

Keep a file to what one screen needs. Code that is loaded later should have its own messages file, so its text is loaded later too.

## Add a message

```ts
// games/12-example/messages.ts
import { messages } from "../../i18n";

/** The name is this file's path below src, without the extension. A test checks it. */
export const text = messages("games/12-example/messages", {
  aim: "Pull back to aim",
  left: { one: "{count} ball left", other: "{count} balls left" },
  round: "Round {n} of {total}",
  colors: ["Red", "Green"],
  tap: "Tap {button} to start",
});
```

```ts
// games/12-example/messages.es.ts
import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  aim: "Desliza hacia atrás para apuntar",
  left: { one: "Queda {count} bola", other: "Quedan {count} bolas" },
  round: "Ronda {n} de {total}",
  colors: ["Rojo", "Verde"],
  tap: "Toca {button} para empezar",
} satisfies Translation<typeof text>;
```

Use it in components and in plain functions:

```tsx
import { fill } from "../../i18n";
import { date, list, number, plural } from "../../i18n/format";
import { rich } from "../../i18n/rich";

<p>{text.aim}</p>
<p>{fill(text.round, { n: 2, total: 5 })}</p>   // values are checked by TypeScript
<p>{plural(text.left, balls)}</p>               // fills in {count}
<p>{rich(text.tap, { button: <b>OK</b> })}</p>  // elements inside a sentence
<p>{number(12500)} · {date(Date.now(), { dateStyle: "medium" })} · {list(names)}</p>
```

Rules:

- Read messages while rendering or inside a function, never in a constant at the top of a module. A constant keeps the first language. A test fails on this.
- Write whole sentences with named values. Do not join pieces, and do not add `'s` or `s` to a word.
- Load screens with `lazy` from `i18n/lazy`, not from `preact/compat`. It waits for the translations of the code it loads.
- Never format a number or date with a fixed locale such as `en-GB`.
- Names typed by players are values. They are never translated.
- Do not change English wording while moving it. Tests look for it.

### Sides and turns

Use `turnText`, `winText`, `sideName` and `sideText` from `shell/seats`:

```ts
sideText(mode, seat, text.youScored, text.scored); // "You scored" or "{name} scored"
```

`sideSays` and `sidePossessive` build English only. Replace them when you move a game.

In a room, the bar above the board already says whose turn it is, so `layout/Hud.tsx` hides the same line on the board. It recognises the lines in `seatText`. Use those (`yourTurn`, `yourMove`, `yourShot`, `turnOf`, `shotOf`, `throwing`, `aiming`, `rolling`, `youWin`, `wins`, `draw`, `aDraw`) instead of your own copies.

## Text from the room server

Phones in one room may use different languages, so the Worker never sends a sentence. It sends a code or plain values, and each phone and TV puts it in words. Sketch & Guess is the example: the protocol has `feedback: z.enum(["close", "wrong", "slow"])` and the phone shows `text.feedback[code]`. For a missing player send `null`, not "Former player".

Error codes for logs may stay English if no player sees them.

## Game names

`entry.name` is the name shown and `entry.english` is always the English name. Both name files list every game, also when the name stays the same, so a new game cannot be forgotten.

- Use the traditional local name for a traditional game: Ajedrez, Xadrez.
- Translate names that describe the game: Dibuja y adivina.
- Keep a name that is used as it is in the region, such as Ludo.

Search finds the shown name, the English name and the other names in `shell/aliases.ts`, in every language. Add local names people may type there.

`catalog/rules.ts` is the long English text behind the steps. It is only shown if the steps cannot load, and is not translated.

Poker is not in the phone app. Its catalog text is inside a `VITE_DUO_MOBILE` check, in the translations too, and the mobile build leaves out the whole poker folder.

## Add a language

1. Add the code to `Language` and `pickLanguage` in `i18n/index.ts`, and its file to `setLanguage`.
2. Copy `i18n/es.ts` and change the ending it looks for.
3. Add the language's own name to `LANGUAGES` in `shell/settings.ts`.
4. Add the ending in `test/languages.test.ts`, in `scripts/english.ts`, and in the patterns for translation files in `two-player/recover.ts` and `two-player-mobile/vite.config.ts`.
5. Translate every file. `plural` knows the forms `one` and `other`. A language with more forms, such as Polish or Arabic, needs more there. A language written from right to left needs layout work first.

## Checks

- `bunx vitest run test/languages.test.ts` in `apps-games/two-player` fails for a missing or unknown message, different named values, a list of another length, a wrong area name, two games with one name, or a message read too early. While text is being moved, `MOVING` in that file allows an English file without translation files. Set it to `false` when both languages are complete.
- `bun run english` in the same folder counts visible English that was never moved. `bun run english ../two-player-shared/src/shell` lists it line by line. It guesses. Put `// english: why` on or above a line that is right as it is. Add finished folders to `moved` in `languages.test.ts` so they stay finished.
- `online-e2e/language.spec.ts` and `online-e2e/saved-language.spec.ts` cover device language, Settings, downloads, and one room in three languages.
- Chess must stay below 102,400 compressed bytes of JavaScript on a cold start (`online-e2e/navigation.spec.ts` on the production build). Never raise it. Text for a later screen must not be imported by the first one.

## For translators

Both languages:

- Keep labels short. Most buttons have room for about 12 letters and the screen may be 320 pixels wide. Prefer a shorter phrase to an exact one.
- Keep every `{value}`. You may move it. Do not translate the word inside the braces.
- Players can be anyone. Avoid words that give a player a gender: "Gana {name}", not "{name} es el ganador".
- Write "Turno de {name}" or "Vez de {name}". It works for a name and for a colour.
- Say "la otra persona" / "a outra pessoa" or name the side, rather than "amigo" or "oponente" with a gender.
- Do not use names that are trademarks of other games, even when people say them every day. Examples: Adivina quién, Batalla naval, Conecta 4, Banco Imobiliário, Uno, Scrabble. Use our own name or a description.
- Read the English and look at the screen. Do not translate word by word.

Spanish (`es`): neutral Latin American that also reads well in Spain. Use tú, never vos, usted or vosotros. Use words known everywhere: "toca", "desliza", "teléfono", "computadora". Capital letter only at the start and in names. Use ¿ and ¡.

Portuguese (`pt-BR`): Brazilian. Use você, with forms such as "toque" and "arraste". Say "celular", "tela", "placar". Game names have capital letters, as in Desenhe e Adivinhe.

## Game content stays English

Quiz Night questions and Sketch & Guess words are content, not interface. They are English for everyone in the room, whatever language the phones use.

When content exists in more languages, as for Impostor and Charades, one language is chosen for the whole room:

- The room stores `content: "en" | "es" | "pt-BR"` (`contentLanguage` in `packages/duo-protocol/src/room-settings.ts`) in its style settings, and sends it with the other room settings.
- The first time the host selects a word game, the room takes the `content` that the host's phone sends with `select`, otherwise English. The host can change it with `editRoom`; other people cannot. Changing it does not clear anyone's Ready.
- Each word game (Impostor, Charades) has one aligned file in the Worker, such as `apps/duo-worker/src/impostor-words.json` or `charades-words.json`, with one row per idea in all three languages. A room that changes language therefore never gets the same idea twice. The language is read once, when a match starts. A future game that checks typed answers must check them with the `Intl` rules of that language.
- The word files never reach a client bundle; both Vite configs stop the build if one does.
- The interface on each phone keeps its own language.
- A game played on one device uses the language of the app, with its own choice on the start screen.

Keep `Language` (interface) and the content language as separate types, because their lists will differ.

### The Truco rules choice

Truco follows the same path for a choice that is not a language. The room stores `truco: "ar" | "br"` (`trucoRules`) in its style settings. The first time the host selects Truco, the host's phone suggests Brazilian in Portuguese and Argentine otherwise (`defaultRules()` in `games/127-truco/rules.ts`); the host can change it with `editRoom`, and it is read when a match starts. On one phone the same default is chosen on the card before the match. Only saved rooms keep the choice; older rooms play Argentine.

### Card faces in Rummy

Rummy (`games/128-rummy`) draws the 40-card deck with Spanish faces when the app language is Spanish and French faces otherwise. It is only the picture on that phone: no rule, saved state or message between phones holds a face or a card name, so two phones in one room may show the same card differently.
