import type { ComponentChildren } from "preact";

const Svg = ({ children }: { children: ComponentChildren }) => (
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {children}
  </svg>
);

export const BackIcon = () => (
  <Svg>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
);
export const MenuIcon = () => (
  <Svg>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Svg>
);
export const UndoIcon = () => (
  <Svg>
    <path d="M9 7L4 12l5 5" />
    <path d="M4 12h10a6 6 0 010 8" />
  </Svg>
);

/** Arrow pointing along a hexagon direction (0 NE .. 5 N). */
export const DirectionArrow = ({ direction }: { direction: number }) => {
  const angle = [-30, 30, 90, 150, 210, 270][direction] ?? 0;
  return (
    <svg viewBox="-12 -12 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      <g
        transform={`rotate(${angle})`}
        fill="none"
        stroke="currentColor"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M-8 0H8M2 -6l6 6l-6 6" />
      </g>
    </svg>
  );
};
