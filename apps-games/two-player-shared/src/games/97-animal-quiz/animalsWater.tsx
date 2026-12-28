import { type Drawing, Eyes, INK, WHITE } from "./drawKit";

export const dolphin: Drawing = () => (
  <g>
    <path
      d="M2 27 Q12 9 33 12 Q38 13 42 8 Q43 15 39 19 Q44 21 46 27 Q40 24 36 25 Q20 37 2 27 Z"
      fill="#5E8FB5"
    />
    <path d="M6 28 Q20 33 34 25 Q20 29 6 28 Z" fill="#DCEBF5" />
    <path d="M20 13 Q23 6 29 12 Z" fill="#4A7AA0" />
    <circle cx={10} cy={24} r={1.5} fill={INK} />
    <path d="M2 27 Q-1 29 3 31" stroke="#5E8FB5" stroke-width={2.5} fill="none" />
  </g>
);

export const shark: Drawing = () => (
  <g>
    <path d="M2 26 Q14 14 36 20 L46 11 L44 28 L36 25 Q14 36 2 26 Z" fill="#6F7F94" />
    <path d="M18 18 L25 4 L30 19 Z" fill="#5D6C80" />
    <path d="M4 28 Q18 35 34 26 Q18 30 4 28 Z" fill="#E4EAF2" />
    <polygon points="6,27 8,30 10,27.5 12,30 14,28" fill={WHITE} />
    <circle cx={10} cy={23} r={1.6} fill={INK} />
    <path d="M17 22 L17 26 M20 22 L20 26" stroke="#4E5B6E" stroke-width={1} />
  </g>
);

export const goldfish: Drawing = () => (
  <g>
    <path d="M32 20 Q42 8 46 12 Q42 20 46 28 Q42 32 32 20 Z" fill="#FF7A3C" />
    <ellipse cx={20} cy={20} rx={15} ry={11} fill="#FF9A3C" />
    <path d="M18 9 Q22 3 27 9" fill="#FF7A3C" />
    <path
      d="M14 22 Q18 26 22 22 M20 18 Q24 22 28 18"
      stroke="#E56F1F"
      stroke-width={1}
      fill="none"
    />
    <circle cx={10} cy={18} r={3} fill={WHITE} />
    <circle cx={9.5} cy={18} r={1.6} fill={INK} />
    <circle cx={5} cy={7} r={1.6} fill="none" stroke={WHITE} stroke-width={0.9} />
    <circle cx={8} cy={3.5} r={1} fill="none" stroke={WHITE} stroke-width={0.9} />
  </g>
);

export const frog: Drawing = () => (
  <g>
    <ellipse cx={24} cy={27} rx={18} ry={11} fill="#5DBB63" />
    <circle cx={14} cy={15} r={8} fill="#5DBB63" />
    <circle cx={34} cy={15} r={8} fill="#5DBB63" />
    <circle cx={14} cy={15} r={5} fill={WHITE} />
    <circle cx={34} cy={15} r={5} fill={WHITE} />
    <circle cx={14.5} cy={15.5} r={2.6} fill={INK} />
    <circle cx={33.5} cy={15.5} r={2.6} fill={INK} />
    <path
      d="M10 29 Q24 38 38 29"
      stroke="#2F7A3B"
      stroke-width={1.8}
      fill="none"
      stroke-linecap="round"
    />
    <circle cx={22} cy={23} r={0.9} fill="#2F7A3B" />
    <circle cx={26} cy={23} r={0.9} fill="#2F7A3B" />
    <circle cx={10} cy={31} r={2.2} fill="#F4A9B8" fill-opacity={0.8} />
    <circle cx={38} cy={31} r={2.2} fill="#F4A9B8" fill-opacity={0.8} />
  </g>
);

export const snake: Drawing = () => (
  <g>
    <path
      d="M5 32 Q10 14 19 26 T33 26 Q38 22 38 15"
      stroke="#3E8E4F"
      stroke-width={7}
      fill="none"
      stroke-linecap="round"
    />
    <path
      d="M5 32 Q10 14 19 26 T33 26 Q38 22 38 15"
      stroke="#8FD18C"
      stroke-width={2}
      fill="none"
      stroke-dasharray="1 5"
      stroke-linecap="round"
    />
    <ellipse cx={38} cy={11} rx={6.5} ry={5.5} fill="#3E8E4F" />
    <circle cx={36} cy={9.5} r={1.6} fill="#F2E27A" />
    <circle cx={36} cy={9.5} r={0.7} fill={INK} />
    <path
      d="M43 12 L47 12 M45 12 L46.5 10.5 M45 12 L46.5 13.5"
      stroke="#E5484D"
      stroke-width={1}
      fill="none"
    />
  </g>
);

export const crocodile: Drawing = () => (
  <g>
    <path d="M2 22 L30 15 Q36 9 42 14 Q46 19 42 25 L2 28 Z" fill="#3E8E5A" />
    <path d="M2 28 L42 25 Q41 30 36 31 L2 31 Z" fill="#9BC98A" />
    <polygon points="6,23 8,26 10,23.5 12,26.5 14,23 16,26.5 18,22.5" fill={WHITE} />
    <circle cx={34} cy={13} r={4} fill="#3E8E5A" />
    <circle cx={34} cy={13} r={2.4} fill="#F2E27A" />
    <circle cx={34} cy={13} r={1} fill={INK} />
    <circle cx={5} cy={20.5} r={0.9} fill={INK} />
    <path
      d="M24 17 L26 12 L28 16 M16 19 L18 14.5 L20 18"
      stroke="#2D6E45"
      stroke-width={1.6}
      fill="none"
    />
  </g>
);

export const tortoise: Drawing = () => (
  <g>
    <rect x={9} y={29} width={7} height={8} rx={3} fill="#7DB36B" />
    <rect x={27} y={29} width={7} height={8} rx={3} fill="#7DB36B" />
    <circle cx={42} cy={26} r={5} fill="#7DB36B" />
    <circle cx={43.5} cy={25} r={1} fill={INK} />
    <path d="M6 31 Q6 10 24 10 Q42 10 42 31 Z" fill="#8A6A3C" />
    <path
      d="M14 30 L17 19 L24 16 L31 19 L34 30 M17 19 L14 30 M24 16 L24 30 M31 19 L34 30 M17 19 L31 19"
      stroke="#5B4524"
      stroke-width={1.6}
      fill="none"
    />
    <polygon points="17,19 24,16 31,19 28,26 20,26" fill="#A98A55" />
  </g>
);

export const duck: Drawing = () => (
  <g>
    <ellipse cx={24} cy={34} rx={16} ry={7} fill="#FFE06A" />
    <path d="M14 33 Q20 38 28 33 Q22 30 14 33 Z" fill="#F2C230" />
    <circle cx={24} cy={17} r={11.5} fill="#FFD34D" />
    <ellipse cx={24} cy={23} rx={8.5} ry={4.2} fill="#F08A24" />
    <path d="M17 23 L31 23" stroke="#C96A12" stroke-width={0.9} />
    <Eyes y={15} gap={6} r={1.9} />
  </g>
);
