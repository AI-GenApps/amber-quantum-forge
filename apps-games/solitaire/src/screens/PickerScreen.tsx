import { Button, Screen } from "@web-games/kit";
import {
  certifiedCount,
  type DealSource,
  type GameOptions,
  hasWinnableDeals,
  klondikeOptions,
  parseOptionsKey,
  spiderOptions,
  VARIANT_IDS,
  type VariantId,
} from "@web-games/solitaire-core";
import { useState } from "preact/hooks";
import { useEnv } from "../app/AppContext";
import { ScreenHeader } from "../components/ScreenHeader";
import { Segmented } from "../components/Segmented";
import { VARIANT_BLURBS, VARIANT_NAMES } from "../copy";
import { dealSourceFor, parseDealNumber, pickDeal } from "../game/deals";
import { useProfile } from "../state/profile";

export function PickerScreen({ variant: initial }: { variant: VariantId | undefined }) {
  const env = useEnv();
  const profile = useProfile(env.profile);
  const s = profile.settings;
  const [variant, setVariant] = useState<VariantId>(initial ?? s.lastVariant);
  const [draw, setDraw] = useState<1 | 3>(s.klondikeDraw);
  const [suits, setSuits] = useState<1 | 2 | 4>(s.spiderSuits);
  const [source, setSource] = useState<DealSource>(s.dealSource);
  const [number, setNumber] = useState("");
  const options: GameOptions =
    variant === "klondike"
      ? klondikeOptions(draw)
      : variant === "spider"
        ? spiderOptions(suits)
        : { variant: "freecell" };
  const winnable = hasWinnableDeals(options);
  const effectiveSource = dealSourceFor(options, source);
  const typed = number.trim() === "" ? null : parseDealNumber(number);
  const badNumber = number.trim() !== "" && typed === null;
  const saved = profile.games[variant];
  const savedOptions = saved ? parseOptionsKey(saved.key) : null;

  const play = (): void => {
    if (badNumber) return;
    env.profile.update((save) => ({
      ...save,
      settings: {
        ...save.settings,
        lastVariant: variant,
        klondikeDraw: draw,
        spiderSuits: suits,
        dealSource: source,
      },
    }));
    const deal =
      typed === null ? pickDeal(options, effectiveSource, env.random) : { options, seed: typed };
    env.router.replace("game", { deal, dailyDate: null, resume: false });
  };

  const resume = (): void => {
    if (!saved || !savedOptions) return;
    env.router.replace("game", {
      deal: { options: savedOptions, seed: saved.seed },
      dailyDate: saved.dailyDate,
      resume: true,
    });
  };

  return (
    <Screen name="picker" class="page">
      <ScreenHeader title="New game" />
      <div class="page-body">
        <Segmented
          label="Game"
          name="variant"
          value={variant}
          onChange={setVariant}
          options={VARIANT_IDS.map((id) => ({ id, label: VARIANT_NAMES[id] }))}
        />
        <p class="muted">{VARIANT_BLURBS[variant]}</p>
        {variant === "klondike" ? (
          <section class="panel">
            <h2>Cards turned from the stock</h2>
            <Segmented
              label="Draw"
              name="draw"
              value={draw}
              onChange={setDraw}
              options={[
                { id: 1, label: "Draw 1", hint: "Easier" },
                { id: 3, label: "Draw 3", hint: "Classic" },
              ]}
            />
          </section>
        ) : null}
        {variant === "spider" ? (
          <section class="panel">
            <h2>Suits</h2>
            <Segmented
              label="Suits"
              name="suits"
              value={suits}
              onChange={setSuits}
              options={[
                { id: 1, label: "1 suit", hint: "Easy" },
                { id: 2, label: "2 suits", hint: "Medium" },
                { id: 4, label: "4 suits", hint: "Hard" },
              ]}
            />
          </section>
        ) : null}
        <section class="panel">
          <h2>Deal</h2>
          {variant === "freecell" ? (
            <p class="muted">
              Every FreeCell deal is checked by the solver, so each hand can be won.
            </p>
          ) : (
            <Segmented
              label="Deal type"
              name="source"
              value={effectiveSource}
              onChange={setSource}
              options={[
                { id: "random", label: "Random", hint: "Any deal" },
                {
                  id: "winnable",
                  label: "Winnable",
                  hint: winnable ? `${certifiedCount(options)} proven` : "Not available",
                  disabled: !winnable,
                },
              ]}
            />
          )}
          <label class="field">
            <span>Deal number (optional)</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="Leave empty for a new deal"
              value={number}
              aria-invalid={badNumber}
              data-testid="deal-number"
              onInput={(event) => setNumber((event.target as HTMLInputElement).value)}
            />
          </label>
          {badNumber ? <p class="error">Use a whole number from 0 to 4294967295.</p> : null}
        </section>
        {saved && savedOptions ? (
          <p class="muted" data-testid="saved-note">
            A saved {VARIANT_NAMES[variant]} game exists. Starting a new deal counts it as played.
          </p>
        ) : null}
        <div class="stack">
          <Button variant="primary" size="large" fullWidth onClick={play} disabled={badNumber}>
            Play
          </Button>
          {saved && savedOptions ? (
            <Button variant="secondary" fullWidth onClick={resume}>
              Continue saved game
            </Button>
          ) : null}
          <Button variant="ghost" fullWidth onClick={() => env.router.push("howto", { variant })}>
            How to play {VARIANT_NAMES[variant]}
          </Button>
        </div>
      </div>
    </Screen>
  );
}
