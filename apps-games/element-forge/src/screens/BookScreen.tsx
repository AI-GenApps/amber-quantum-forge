import { ELEMENT_COUNT, ELEMENTS } from "@web-games/element-forge-core";
import { Screen } from "@web-games/kit";
import { useAppSave } from "../app/hooks";
import { ScreenHeader } from "../components/ScreenHeader";
import { Swatch } from "../components/Swatch";
import { t } from "../strings";

/** Every material and the catalyst, with a silhouette until it is found. */
export function BookScreen() {
  const { profile } = useAppSave();
  const found = ELEMENTS.filter((_, tier) => (profile.book & (1 << tier)) !== 0).length;
  return (
    <Screen name="book">
      <div class="ef-col">
        <ScreenHeader title={t("book.title")} />
        <p class="ef-body">{t("book.intro")}</p>
        <p class="ef-muted" data-book-progress="true">
          {t("book.progress", { found, total: ELEMENT_COUNT })}
        </p>
        <ul class="ef-grid">
          {ELEMENTS.map((element, tier) => {
            const known = (profile.book & (1 << tier)) !== 0;
            return (
              <li key={element.id} class="ef-card-entry" data-found={known ? "true" : "false"}>
                <Swatch tier={tier} locked={!known} />
                <h3>{known ? element.name : "???"}</h3>
                <p>{known ? element.blurb : t("book.unknownHint")}</p>
              </li>
            );
          })}
          <li class="ef-card-entry" data-found={profile.catalysts > 0 ? "true" : "false"}>
            <Swatch tier={-1} locked={profile.catalysts === 0} />
            <h3>{profile.catalysts > 0 ? t("book.catalyst") : "???"}</h3>
            <p>{profile.catalysts > 0 ? t("book.catalystBlurb") : t("book.unknownHint")}</p>
          </li>
        </ul>
      </div>
    </Screen>
  );
}
