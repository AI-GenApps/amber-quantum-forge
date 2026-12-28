import type { FleetLayout } from "./layout";

export interface BannerProps {
  layout: FleetLayout;
  seat: string;
  /** Who is playing this seat: Red, Blue, You or Bot. */
  name: string;
  /** The line that tells what to do now. */
  say: string;
  /** A second line: the shot that just landed on your grid, or a hint. */
  detail?: string;
  notice?: boolean;
}

/** The two lines above the sea: whose turn it is, and what the last shot did. */
export function Banner({ layout, seat, name, say, detail, notice = false }: BannerProps) {
  return (
    <div
      class={`fh__banner${notice ? " fh__banner--notice" : ""}`}
      data-testid={`fh-banner-${seat}`}
      style={{
        top: `${layout.bannerTop}px`,
        left: `${layout.gridLeft}px`,
        right: `${layout.gridLeft}px`,
      }}
    >
      <p class="duo-hud duo-hud--inline fh__say" data-testid={`fh-status-${seat}`} role="status">
        <span class="fh__chip" aria-hidden="true" />
        <span class="fh__name">{name}</span>
        <span class="fh__text">{say}</span>
      </p>
      <p class="fh__detail" data-testid={`fh-detail-${seat}`}>
        {detail ?? " "}
      </p>
    </div>
  );
}
