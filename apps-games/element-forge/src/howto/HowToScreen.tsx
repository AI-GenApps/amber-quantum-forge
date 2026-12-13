import { ELEMENTS } from "@web-games/element-forge-core";
import { Screen } from "@web-games/kit";
import { ScreenHeader } from "../components/ScreenHeader";
import { Swatch } from "../components/Swatch";
import { t } from "../strings";

export function HowToScreen() {
  return (
    <Screen name="howto">
      <div class="ef-col">
        <ScreenHeader title={t("howto.title")} />
        <section class="ef-section">
          <h2>{t("howto.swipeTitle")}</h2>
          <p>{t("howto.swipeBody")}</p>
        </section>
        <section class="ef-section">
          <h2>{t("howto.mergeTitle")}</h2>
          <p>{t("howto.mergeBody")}</p>
        </section>
        <section class="ef-section">
          <h2>{t("howto.chainTitle")}</h2>
          <p>{t("howto.chainBody")}</p>
          <ol class="ef-chain">
            {ELEMENTS.map((element, tier) => (
              <li key={element.id}>
                <Swatch tier={tier} />
                <span>{element.name}</span>
              </li>
            ))}
          </ol>
        </section>
        <section class="ef-section">
          <h2>{t("howto.catalystTitle")}</h2>
          <div class="ef-hero" aria-hidden="true">
            <Swatch tier={-1} />
          </div>
          <p>{t("howto.catalystBody")}</p>
        </section>
        <section class="ef-section">
          <h2>{t("howto.endTitle")}</h2>
          <p>{t("howto.endBody")}</p>
        </section>
        <section class="ef-section">
          <h2>{t("howto.dailyTitle")}</h2>
          <p>{t("howto.dailyBody")}</p>
        </section>
      </div>
    </Screen>
  );
}
