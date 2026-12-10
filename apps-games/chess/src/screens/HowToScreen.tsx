import { Button, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { HOWTO_PAGES, type HowToPage } from "../app/routes";
import { Backdrop } from "../components/Backdrop";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";

export function HowToScreen({ page }: { readonly page: HowToPage }) {
  const { router } = useApp();
  const index = HOWTO_PAGES.indexOf(page);
  const previous = HOWTO_PAGES[index - 1];
  const next = HOWTO_PAGES[index + 1];
  return (
    <Screen name="howto" class="ch-screen">
      <Backdrop slot="backdrop-library" />
      <ScreenHeader title={t("howto.title")} />
      <article class="ch-article" data-howto-page={page}>
        <h2 class="ch-subtitle">{t(`howto.${page}.title`)}</h2>
        <p class="ch-body">{t(`howto.${page}.body`)}</p>
      </article>
      <p class="ch-muted" data-howto-position={index + 1}>
        {t("howto.position", { page: index + 1, total: HOWTO_PAGES.length })}
      </p>
      <div class="ch-actions">
        <Button
          variant="secondary"
          disabled={previous === undefined}
          onClick={() => previous && router.replace("howto", { page: previous })}
        >
          {t("howto.previous")}
        </Button>
        <Button
          variant="primary"
          disabled={next === undefined}
          onClick={() => next && router.replace("howto", { page: next })}
        >
          {t("howto.next")}
        </Button>
      </div>
    </Screen>
  );
}
