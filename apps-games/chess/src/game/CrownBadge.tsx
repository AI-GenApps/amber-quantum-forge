import { t } from "../strings";
import { crownsCss } from "../theme/styles-crowns";
import type { Crowns } from "./crowns";
import { crownLabel, goldSlots } from "./crowns-ui";

const STYLE_ID = "ch-crown-styles";

/** The crown styles load with the first badge, so no shared stylesheet has to know them. */
const ensureStyles = (): void => {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID) !== null) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = crownsCss;
  document.head.appendChild(style);
};

/** A gold crown: three points topped with pearls. Filled when earned, dashed when not. */
function GoldCrown({ filled }: { readonly filled: boolean }) {
  return (
    <svg
      class="ch-crown"
      data-crown="gold"
      data-filled={filled ? "true" : "false"}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <path class="ch-crown-body" d="M4 25 L5.5 11 L12 18 L16 8 L20 18 L26.5 11 L28 25 Z" />
      <path class="ch-crown-body" d="M4 25 H28 V28.5 H4 Z" />
      <circle class="ch-crown-gem" cx="5.5" cy="9" r="2" />
      <circle class="ch-crown-gem" cx="16" cy="6" r="2" />
      <circle class="ch-crown-gem" cx="26.5" cy="9" r="2" />
    </svg>
  );
}

/** The platinum crown: five points, a diamond jewel and sparkles. Wider than a gold crown. */
function PlatinumCrown() {
  return (
    <svg
      class="ch-crown"
      data-crown="platinum"
      data-tier="platinum"
      data-filled="true"
      viewBox="0 0 48 32"
      aria-hidden="true"
      focusable="false"
    >
      <path class="ch-crown-body" d="M3 25 L5 11 L13 18 L17 9 L24 4 L31 9 L35 18 L43 11 L45 25 Z" />
      <path class="ch-crown-body" d="M3 25 H45 V28.5 H3 Z" />
      <path class="ch-crown-gem" d="M24 12 L28 17 L24 22 L20 17 Z" />
      <path class="ch-crown-spark" d="M7 3 V7 M5 5 H9 M41 3 V7 M39 5 H43" />
    </svg>
  );
}

export interface CrownBadgeProps {
  readonly crowns: Crowns;
  readonly size?: "large" | "small";
  /** Replaces the spoken label (the picker says which bot it is for). */
  readonly label?: string;
}

/** The award as art plus a spoken label; gold and platinum differ by shape, not only colour. */
export function CrownBadge({ crowns, size = "large", label }: CrownBadgeProps) {
  ensureStyles();
  if (crowns.tier === "none") return null;
  const platinum = crowns.tier === "platinum";
  return (
    <span
      class="ch-crowns"
      role="img"
      aria-label={label ?? `${t("crown.title")}: ${crownLabel(crowns)}`}
      data-size={size}
      data-tier={crowns.tier}
      data-gold={crowns.gold}
      data-platinum={platinum ? "true" : "false"}
    >
      {platinum ? (
        <PlatinumCrown />
      ) : (
        goldSlots(crowns).map((filled, index) => <GoldCrown key={index} filled={filled} />)
      )}
    </span>
  );
}
