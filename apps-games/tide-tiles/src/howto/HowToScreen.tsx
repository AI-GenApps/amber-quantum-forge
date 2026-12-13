import { MAX_TIER, tileValue } from "@web-games/tide-tiles-core";
import { tileName } from "../a11y/labels";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";
import { Ladder, MergeDiagram, TideDiagram } from "./Diagrams";

const TIERS = Array.from({ length: MAX_TIER }, (_, i) => i + 1);

export function HowToScreen() {
  return (
    <main class="tt-screen tt-howto" data-screen="howto">
      <ScreenHeader title={t("screen.howto.title")} />
      <article class="tt-article">
        <h2 class="tt-subtitle">{t("howto.goal.title")}</h2>
        <p class="tt-body">{t("howto.goal.body")}</p>
        <h2 class="tt-subtitle">{t("howto.move.title")}</h2>
        <p class="tt-body">{t("howto.move.body")}</p>
        <h2 class="tt-subtitle">{t("howto.merge.title")}</h2>
        <p class="tt-body">{t("howto.merge.body")}</p>
        <MergeDiagram />
        <h2 class="tt-subtitle">{t("howto.tide.title")}</h2>
        <p class="tt-body">{t("howto.tide.body")}</p>
        <TideDiagram />
        <h2 class="tt-subtitle">{t("howto.recede.title")}</h2>
        <p class="tt-body">{t("howto.recede.body")}</p>
        <h2 class="tt-subtitle">{t("howto.undo.title")}</h2>
        <p class="tt-body">{t("howto.undo.body")}</p>
        <h2 class="tt-subtitle">{t("howto.daily.title")}</h2>
        <p class="tt-body">{t("howto.daily.body")}</p>
        <h2 class="tt-subtitle">{t("howto.ladder.title")}</h2>
        <p class="tt-body">{t("howto.ladder.body")}</p>
        <Ladder names={TIERS.map(tileName)} values={TIERS.map(tileValue)} />
      </article>
    </main>
  );
}
