import type { ComponentChildren } from "preact";

const PATHS = {
  back: "M15 5l-7 7 7 7",
  undo: "M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 8",
  menu: "M4 7h16M4 12h16M4 17h16",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12l2-1-2-4-2 1-2-1V5H9v2L7 8 5 7l-2 4 2 1v2l-2 1 2 4 2-1 2 1v2h6v-2l2-1 2 1 2-4-2-1z",
  chart: "M5 20V10M12 20V4M19 20v-7",
  help: "M9 9a3 3 0 1 1 4 2.8c-.7.4-1 .9-1 1.7M12 17.5v.5",
  calendar: "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4",
  play: "M8 5l11 7-11 7z",
  spark: "M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z",
  share: "M12 15V4M8 8l4-4 4 4M5 13v7h14v-7",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { readonly name: IconName }): ComponentChildren {
  return (
    <svg
      class="df-icon"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
