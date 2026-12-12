const ICON_PATHS = {
  home: "M3 10.5L12 3l9 7.5M5 9v11h14V9M9 20v-6h6v6",
  back: "M15 5l-7 7 7 7",
  menu: "M4 7h16M4 12h16M4 17h16",
  undo: "M9 6L4 11l5 5M4 11h9a6 6 0 010 12h-2",
  hint: "M12 3a6 6 0 00-3.5 10.9V17h7v-3.1A6 6 0 0012 3zM9.5 20.5h5",
  flip: "M7 4v13M7 17l-3-3M7 17l3-3M17 20V7M17 7l-3 3M17 7l3 3",
  flag: "M6 21V4M6 5h11l-2 4 2 4H6",
  draw: "M5 9h14M5 15h14",
  lock: "M7 11V8a5 5 0 0110 0v3M5 11h14v10H5z",
  flame: "M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z",
  check: "M5 12l5 5 9-10",
  close: "M6 6l12 12M18 6L6 18",
  share: "M12 3v12M8 7l4-4 4 4M5 12v8h14v-8",
  chevron: "M9 6l6 6-6 6",
  play: "M8 5v14l11-7z",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4",
  stats: "M5 20V10M12 20V4M19 20v-7",
  history: "M12 7v5l3 3M4 12a8 8 0 108-8",
  book: "M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13",
  info: "M12 10v7M12 6.5v.5M3 12a9 9 0 1018 0 9 9 0 10-18 0",
  people:
    "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a2.5 2.5 0 100-5M18 15c2 .5 3 2 3 4",
  puzzle: "M5 5h6a2 2 0 114 0h4v6a2 2 0 100 4v4h-6a2 2 0 10-4 0H5z",
  next: "M5 5l8 7-8 7M15 5v14",
  restart: "M5 12a7 7 0 112 5M5 12V6M5 12h6",
  pause: "M8 5v14M16 5v14",
  globe: "M3 12a9 9 0 1018 0 9 9 0 10-18 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  chat: "M4 5h16v11H9l-5 4z",
  copy: "M8 8h11v12H8zM5 16V4h11",
  palette:
    "M12 3a9 9 0 100 18c1.4 0 2-1 1.5-2s-.4-2 1-2H17a4 4 0 004-4c0-5-4-10-9-10zM7.5 11h.01M10 7.5h.01M14.5 7.5h.01",
  board: "M4 4h16v16H4zM4 12h16M12 4v16",
  sound: "M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11",
} as const;

export type IconName = keyof typeof ICON_PATHS;

export function Icon({ name, size = 24 }: { readonly name: IconName; readonly size?: number }) {
  return (
    <svg
      class="ch-icon"
      data-icon={name}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={2}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
