import type { ComponentChildren } from "preact";

const PATHS = {
  undo: "M9 7H4v5M4.5 12A8 8 0 1 1 7 18.3",
  redo: "M15 7h5v5M19.5 12A8 8 0 1 0 17 18.3",
  hint: "M12 3a6 6 0 0 0-3.6 10.8c.4.4.6.9.6 1.4V16h6v-.8c0-.5.2-1 .6-1.4A6 6 0 0 0 12 3ZM9.5 19h5M10.5 21.5h3",
  menu: "M4 7h16M4 12h16M4 17h16",
  back: "M15 5l-7 7 7 7",
  home: "M4 11l8-7 8 7M6 10v10h12V10",
  settings:
    "M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM4 12h2.2M17.8 12H20M12 4v2.2M12 17.8V20M6.3 6.3l1.6 1.6M16.1 16.1l1.6 1.6M17.7 6.3l-1.6 1.6M7.9 16.1l-1.6 1.6",
  stats: "M5 20V11M12 20V4M19 20v-6",
  help: "M12 17v.2M9.3 9.5a2.8 2.8 0 1 1 4.2 2.4c-.9.6-1.5 1.1-1.5 2.1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z",
  cards:
    "M7 4h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM9 2h8a2 2 0 0 1 2 2v12",
  calendar: "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4",
  flame: "M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-9Z",
  play: "M8 5l11 7-11 7z",
  restart: "M4 12a8 8 0 1 0 3-6.2M4 4v5h5",
  share: "M12 3v12M8 7l4-4 4 4M5 13v7h14v-7",
  wand: "M5 19L16 8M14 4l1.5 2.5L18 8l-2.5 1.5L14 12l-1.5-2.5L10 8l2.5-1.5zM18 14l.8 1.2L20 16l-1.2.8L18 18l-.8-1.2L16 16l1.2-.8z",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6L6 18",
  user: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4.5 20a7.5 7.5 0 0 1 15 0",
  trophy:
    "M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4v1a3 3 0 0 0 4 2.8M16 6h4v1a3 3 0 0 1-4 2.8M12 13v4M8 20h8M9.5 17h5",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      class="icon"
      width={size}
      height={size}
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

export function IconLabel({ name, children }: { name: IconName; children: ComponentChildren }) {
  return (
    <span class="icon-label">
      <Icon name={name} />
      <span>{children}</span>
    </span>
  );
}
