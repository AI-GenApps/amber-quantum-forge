import { TileFace } from "../board/Tile";
import { tierName } from "../board/tiers";
import { t } from "../strings";

/** The tile that drops next, large, and the two that follow it. */
export function QueuePreview({ queue }: { readonly queue: readonly number[] }) {
  const [next, ...later] = queue;
  return (
    <section class="df-queue" aria-label={t("game.queue")}>
      <div class="df-queue-next">
        <span class="df-eyebrow">{t("game.queueNext")}</span>
        <div
          class="df-chip df-chip--next"
          style={{ "--bg": `var(--df-t${next})`, "--fg": `var(--df-l${next})` }}
          role="img"
          aria-label={t("tier.next", { name: tierName(next as number) })}
          data-testid="next-tile"
        >
          <TileFace tier={next as number} />
        </div>
      </div>
      <div class="df-queue-later">
        <span class="df-eyebrow">{t("game.queueThen")}</span>
        <div class="df-queue-row">
          {later.map((tier, index) => (
            <div
              key={index}
              class="df-chip"
              style={{ "--bg": `var(--df-t${tier})`, "--fg": `var(--df-l${tier})` }}
              role="img"
              aria-label={tierName(tier)}
            >
              <TileFace tier={tier} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
