import { t } from "../strings";

export function PostageCounter({ postage }: { postage: number }) {
  return (
    <span class="lp-counter" role="img" aria-label={t("postageLabel", { postage })}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" class="lp-counter__icon">
        <path d="M3 2h3q2 3 4 0h4q2 3 4 0h3v4q-3 2 0 4v4q-3 2 0 4v4h-3q-2-3-4 0h-4q-2-3-4 0H3v-4q3-2 0-4v-4q3-2 0-4z" />
        <circle cx="12" cy="12" r="4" />
      </svg>
      {t("postage")}
      <span data-testid="postage" class="lp-counter__value">
        {postage}
      </span>
    </span>
  );
}
