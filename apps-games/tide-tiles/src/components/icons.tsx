export type IconName =
  | "back"
  | "menu"
  | "undo"
  | "chevron"
  | "settings"
  | "help"
  | "stats"
  | "play"
  | "calendar"
  | "info";

const PATHS: Readonly<Record<IconName, string>> = {
  back: "M15 5 L8 12 L15 19",
  menu: "M4 7 H20 M4 12 H20 M4 17 H20",
  undo: "M9 7 L4 12 L9 17 M4 12 H14 A6 6 0 0 1 14 22 H10",
  chevron: "M9 5 L16 12 L9 19",
  settings:
    "M12 8.5 A3.5 3.5 0 1 0 12 15.5 A3.5 3.5 0 1 0 12 8.5 M12 2.5 V5 M12 19 V21.5 M2.5 12 H5 M19 12 H21.5 M5.3 5.3 L7.1 7.1 M16.9 16.9 L18.7 18.7 M18.7 5.3 L16.9 7.1 M7.1 16.9 L5.3 18.7",
  help: "M9 9 A3 3 0 1 1 13 12 C12 13 12 14 12 15 M12 19 V19.5 M12 2.5 A9.5 9.5 0 1 0 12 21.5 A9.5 9.5 0 1 0 12 2.5",
  stats: "M5 20 V11 M12 20 V4 M19 20 V14",
  play: "M8 5 L19 12 L8 19 Z",
  calendar: "M4 6 H20 V20 H4 Z M4 10 H20 M8 3 V7 M16 3 V7",
  info: "M12 2.5 A9.5 9.5 0 1 0 12 21.5 A9.5 9.5 0 1 0 12 2.5 M12 11 V17 M12 7.5 V7.6",
};

/** Small stroke icons, decorative: the button around one carries the accessible name. */
export function Icon({ name, size = 24 }: { readonly name: IconName; readonly size?: number }) {
  return (
    <svg
      class="tt-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
