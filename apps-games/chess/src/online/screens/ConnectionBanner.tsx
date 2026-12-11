import type { LinkNotice } from "./status";

export interface ConnectionBannerProps {
  readonly notice: LinkNotice;
  readonly text: string;
}

/** A thin strip above the board: connecting, reconnecting, polling, or the opponent is away. */
export function ConnectionBanner({ notice, text }: ConnectionBannerProps) {
  if (notice === null) return null;
  return (
    <div class="ch-conn" role="status" data-conn={notice}>
      <span class="ch-conn-dot" aria-hidden="true" />
      <span class="ch-conn-text">{text}</span>
    </div>
  );
}
