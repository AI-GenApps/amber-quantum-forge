import { type Drawing, Eyes, INK, WHITE } from "./drawKit";

export const fox: Drawing = () => (
  <g>
    <polygon points="8,18 11,3 22,12" fill="#E8762B" />
    <polygon points="40,18 37,3 26,12" fill="#E8762B" />
    <polygon points="11,7 12,13 17,11" fill="#3A2A25" />
    <polygon points="37,7 36,13 31,11" fill="#3A2A25" />
    <path d="M6 18 Q24 6 42 18 L24 37 Z" fill="#E8762B" />
    <path d="M6 18 L24 37 L11 28 Z M42 18 L24 37 L37 28 Z" fill="#FFF3E3" />
    <Eyes y={20} gap={7} />
    <ellipse cx={24} cy={34.5} rx={2.6} ry={2} fill={INK} />
  </g>
);

export const wolf: Drawing = () => (
  <g>
    <polygon points="9,20 10,2 22,11" fill="#6F7788" />
    <polygon points="39,20 38,2 26,11" fill="#6F7788" />
    <path d="M8 19 Q24 7 40 19 L34 30 L24 37 L14 30 Z" fill="#8D95A6" />
    <path d="M16 27 Q24 22 32 27 L24 37 Z" fill="#DCE0EA" />
    <circle cx={17} cy={20} r={2.2} fill="#F2C94C" />
    <circle cx={31} cy={20} r={2.2} fill="#F2C94C" />
    <circle cx={17} cy={20} r={1} fill={INK} />
    <circle cx={31} cy={20} r={1} fill={INK} />
    <ellipse cx={24} cy={34} rx={2.8} ry={2} fill={INK} />
  </g>
);

export const bear: Drawing = () => (
  <g>
    <circle cx={11} cy={10} r={6} fill="#7A4C2A" />
    <circle cx={37} cy={10} r={6} fill="#7A4C2A" />
    <circle cx={11} cy={10} r={3} fill="#C99A6B" />
    <circle cx={37} cy={10} r={3} fill="#C99A6B" />
    <circle cx={24} cy={23} r={15} fill="#8A5A33" />
    <ellipse cx={24} cy={28.5} rx={7.5} ry={5.5} fill="#D9B48A" />
    <ellipse cx={24} cy={26} rx={3} ry={2.2} fill={INK} />
    <Eyes y={19} gap={8} />
  </g>
);

export const rabbit: Drawing = () => (
  <g>
    <ellipse cx={17} cy={11} rx={4.5} ry={10} fill="#E9E6EE" />
    <ellipse cx={31} cy={11} rx={4.5} ry={10} fill="#E9E6EE" />
    <ellipse cx={17} cy={11} rx={2} ry={7} fill="#F4A9B8" />
    <ellipse cx={31} cy={11} rx={2} ry={7} fill="#F4A9B8" />
    <circle cx={24} cy={27} r={11.5} fill="#F1EFF6" />
    <Eyes y={25} gap={6} />
    <path d="M22 30 L26 30 L24 32.5 Z" fill="#E96E8A" />
    <path d="M24 32.5 L24 35 M20 35 Q24 37 28 35" stroke="#8D86A3" stroke-width={1} fill="none" />
  </g>
);

export const mouse: Drawing = () => (
  <g>
    <circle cx={11} cy={13} r={7.5} fill="#9AA0B3" />
    <circle cx={37} cy={13} r={7.5} fill="#9AA0B3" />
    <circle cx={11} cy={13} r={4.5} fill="#F4A9B8" />
    <circle cx={37} cy={13} r={4.5} fill="#F4A9B8" />
    <ellipse cx={24} cy={24} rx={12.5} ry={12} fill="#AEB3C4" />
    <Eyes y={21} gap={6} />
    <circle cx={24} cy={29} r={2.2} fill="#E96E8A" />
    <path
      d="M6 28 L16 29 M6 33 L16 31 M42 28 L32 29 M42 33 L32 31"
      stroke="#6C7084"
      stroke-width={0.9}
    />
  </g>
);

export const cow: Drawing = () => (
  <g>
    <ellipse cx={8} cy={15} rx={6} ry={3.2} fill="#F2F2F2" transform="rotate(-20 8 15)" />
    <ellipse cx={40} cy={15} rx={6} ry={3.2} fill="#F2F2F2" transform="rotate(20 40 15)" />
    <path d="M14 10 Q12 3 17 4 M34 10 Q36 3 31 4" stroke="#E7DDBE" stroke-width={3} fill="none" />
    <rect x={13} y={9} width={22} height={28} rx={10} fill="#F6F6F8" />
    <ellipse cx={18.5} cy={17} rx={5} ry={6.2} fill="#2B2B33" />
    <ellipse cx={24} cy={31.5} rx={9.5} ry={5.5} fill="#F2A9B0" />
    <circle cx={21} cy={31.5} r={1.2} fill="#B5606B" />
    <circle cx={27} cy={31.5} r={1.2} fill="#B5606B" />
    <circle cx={18.5} cy={18.5} r={2} fill={WHITE} />
    <circle cx={18.5} cy={18.5} r={1} fill={INK} />
    <circle cx={29.5} cy={18.5} r={2} fill={INK} />
  </g>
);

export const horse: Drawing = () => (
  <g>
    <polygon points="15,10 17,2 22,9" fill="#8B5A2B" />
    <polygon points="33,10 31,2 26,9" fill="#8B5A2B" />
    <path d="M14 8 L34 8 L36 27 Q36 38 24 38 Q12 38 12 27 Z" fill="#A9693A" />
    <path d="M13 6 Q10 20 12 30" stroke="#3A2518" stroke-width={4} fill="none" />
    <rect x={22} y={8} width={4} height={21} rx={2} fill="#F6EEE2" />
    <ellipse cx={24} cy={33} rx={7.5} ry={5} fill="#C79566" />
    <circle cx={21.5} cy={33} r={1} fill={INK} />
    <circle cx={26.5} cy={33} r={1} fill={INK} />
    <Eyes y={19} gap={8} r={1.9} />
  </g>
);

export const sheep: Drawing = () => (
  <g>
    {[
      [12, 16],
      [20, 9],
      [30, 9],
      [37, 16],
      [37, 26],
      [11, 26],
      [24, 12],
    ].map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r={8} fill="#F3EFE3" />
    ))}
    <ellipse cx={13} cy={23} rx={4} ry={2.2} fill="#3B3340" transform="rotate(25 13 23)" />
    <ellipse cx={35} cy={23} rx={4} ry={2.2} fill="#3B3340" transform="rotate(-25 35 23)" />
    <ellipse cx={24} cy={25} rx={9} ry={11.5} fill="#3B3340" />
    <circle cx={20} cy={22} r={2} fill={WHITE} />
    <circle cx={28} cy={22} r={2} fill={WHITE} />
    <circle cx={20} cy={22} r={1} fill={INK} />
    <circle cx={28} cy={22} r={1} fill={INK} />
    <ellipse cx={24} cy={31} rx={2.2} ry={1.5} fill="#E7B7BE" />
  </g>
);
