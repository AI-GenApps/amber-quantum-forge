import { type Drawing, Eyes, INK, WHITE } from "./drawKit";

export const elephant: Drawing = () => (
  <g>
    <circle cx={9} cy={19} r={9} fill="#8E96A8" />
    <circle cx={39} cy={19} r={9} fill="#8E96A8" />
    <circle cx={9} cy={19} r={5} fill="#D3B2BC" />
    <circle cx={39} cy={19} r={5} fill="#D3B2BC" />
    <circle cx={24} cy={17} r={12.5} fill="#A5ADBD" />
    <path
      d="M19 22 L29 22 Q30 36 25 38 Q21 38 22 33 L23 33 Q23 35 24 35 Q26 33 25 22 Z"
      fill="#8E96A8"
    />
    <path
      d="M17 27 Q15 33 19 34 M31 27 Q33 33 29 34"
      stroke={WHITE}
      stroke-width={2.4}
      fill="none"
      stroke-linecap="round"
    />
    <Eyes y={15} gap={7} r={1.8} />
  </g>
);

export const giraffe: Drawing = () => (
  <g>
    <line x1={19} y1={4} x2={20} y2={11} stroke="#B9873A" stroke-width={2} />
    <line x1={29} y1={4} x2={28} y2={11} stroke="#B9873A" stroke-width={2} />
    <circle cx={19} cy={4} r={2.2} fill="#7A4C2A" />
    <circle cx={29} cy={4} r={2.2} fill="#7A4C2A" />
    <ellipse cx={12} cy={15} rx={5} ry={2.6} fill="#E6B24A" transform="rotate(-20 12 15)" />
    <ellipse cx={36} cy={15} rx={5} ry={2.6} fill="#E6B24A" transform="rotate(20 36 15)" />
    <ellipse cx={24} cy={21} rx={9.5} ry={13} fill="#F2C14E" />
    <circle cx={19} cy={14} r={2} fill="#9A5E2A" />
    <circle cx={29.5} cy={12.5} r={1.8} fill="#9A5E2A" />
    <circle cx={27} cy={19} r={1.5} fill="#9A5E2A" />
    <ellipse cx={24} cy={31.5} rx={6.5} ry={5} fill="#F7DDA0" />
    <circle cx={22} cy={31} r={0.9} fill={INK} />
    <circle cx={26} cy={31} r={0.9} fill={INK} />
    <Eyes y={20} gap={6} r={1.8} />
  </g>
);

export const zebra: Drawing = () => (
  <g>
    <polygon points="14,12 14,3 21,9" fill={INK} />
    <polygon points="34,12 34,3 27,9" fill={INK} />
    <ellipse cx={24} cy={22} rx={11} ry={15} fill="#F4F1FA" />
    <path
      d="M15 12 Q18 14 15 17 M33 12 Q30 14 33 17 M14.5 21 Q18 23 14.5 26 M33.5 21 Q30 23 33.5 26 M19 8 L24 14 L29 8"
      stroke={INK}
      stroke-width={2.2}
      fill="none"
      stroke-linecap="round"
    />
    <rect x={22.5} y={4} width={3} height={12} rx={1.5} fill={INK} />
    <ellipse cx={24} cy={32} rx={7.5} ry={5.2} fill="#3A3A44" />
    <circle cx={21.5} cy={32} r={0.9} fill="#8D8FA3" />
    <circle cx={26.5} cy={32} r={0.9} fill="#8D8FA3" />
    <Eyes y={21} gap={7} r={1.9} />
  </g>
);

export const monkey: Drawing = () => (
  <g>
    <path
      d="M40 38 Q47 31 43 24"
      stroke="#7A4C2A"
      stroke-width={3.2}
      fill="none"
      stroke-linecap="round"
    />
    <circle cx={8} cy={22} r={5.5} fill="#7A4C2A" />
    <circle cx={40} cy={22} r={5.5} fill="#7A4C2A" />
    <circle cx={8} cy={22} r={3} fill="#E8C9A0" />
    <circle cx={40} cy={22} r={3} fill="#E8C9A0" />
    <circle cx={24} cy={20} r={13} fill="#8A5A33" />
    <circle cx={18.5} cy={19} r={5.5} fill="#E8C9A0" />
    <circle cx={29.5} cy={19} r={5.5} fill="#E8C9A0" />
    <ellipse cx={24} cy={27} rx={8.5} ry={7.5} fill="#E8C9A0" />
    <Eyes y={19} gap={5.5} r={1.9} />
    <circle cx={22} cy={25} r={0.9} fill="#7A4C2A" />
    <circle cx={26} cy={25} r={0.9} fill="#7A4C2A" />
    <path d="M20 30 Q24 33 28 30" stroke="#7A4C2A" stroke-width={1.2} fill="none" />
  </g>
);

export const bat: Drawing = () => (
  <g>
    <path
      d="M24 16 Q14 6 2 12 Q6 17 5 24 Q10 22 13 28 Q17 24 20 30 L24 26 L28 30 Q31 24 35 28 Q38 22 43 24 Q42 17 46 12 Q34 6 24 16 Z"
      fill="#4B3F72"
    />
    <polygon points="19,12 19,3 24,10" fill="#2E2748" />
    <polygon points="29,12 29,3 24,10" fill="#2E2748" />
    <circle cx={24} cy={21} r={8} fill="#2E2748" />
    <circle cx={20.5} cy={20} r={2.2} fill="#F2E27A" />
    <circle cx={27.5} cy={20} r={2.2} fill="#F2E27A" />
    <circle cx={20.5} cy={20} r={1} fill={INK} />
    <circle cx={27.5} cy={20} r={1} fill={INK} />
    <polygon points="21.5,25 23,28 24,25" fill={WHITE} />
    <polygon points="24,25 25,28 26.5,25" fill={WHITE} />
  </g>
);

export const owl: Drawing = () => (
  <g>
    <polygon points="9,14 8,2 19,8" fill="#6F5233" />
    <polygon points="39,14 40,2 29,8" fill="#6F5233" />
    <ellipse cx={24} cy={23} rx={16} ry={15} fill="#8B6B47" />
    <path
      d="M14 33 Q24 38 34 33 M17 30 Q24 34 31 30"
      stroke="#C9A878"
      stroke-width={2}
      fill="none"
      stroke-linecap="round"
    />
    <circle cx={16.5} cy={20} r={7.5} fill="#E8B04B" />
    <circle cx={31.5} cy={20} r={7.5} fill="#E8B04B" />
    <circle cx={16.5} cy={20} r={5.5} fill="#F4EFE0" />
    <circle cx={31.5} cy={20} r={5.5} fill="#F4EFE0" />
    <circle cx={16.5} cy={20} r={2.8} fill={INK} />
    <circle cx={31.5} cy={20} r={2.8} fill={INK} />
    <polygon points="21,25 27,25 24,31" fill="#F08A24" />
  </g>
);

export const eagle: Drawing = () => (
  <g>
    <path d="M6 38 Q8 26 24 26 Q40 26 42 38 Z" fill="#6A4A2B" />
    <path d="M12 38 Q14 31 24 31 Q34 31 36 38" stroke="#8A6740" stroke-width={2} fill="none" />
    <circle cx={24} cy={18} r={12.5} fill="#F7F5F2" />
    <path
      d="M12 14 Q24 6 36 14"
      stroke="#6A4A2B"
      stroke-width={2.5}
      fill="none"
      stroke-linecap="round"
    />
    <path d="M24 20 Q35 19 33 29 Q30 24 24 24 Q18 24 15 29 Q13 19 24 20 Z" fill="#F2B632" />
    <path d="M13 15 L20 18 M35 15 L28 18" stroke={INK} stroke-width={2} stroke-linecap="round" />
    <circle cx={17.5} cy={19} r={1.8} fill={INK} />
    <circle cx={30.5} cy={19} r={1.8} fill={INK} />
  </g>
);

export const penguin: Drawing = () => (
  <g>
    <ellipse cx={8} cy={26} rx={3.5} ry={9} fill="#23264A" transform="rotate(12 8 26)" />
    <ellipse cx={40} cy={26} rx={3.5} ry={9} fill="#23264A" transform="rotate(-12 40 26)" />
    <ellipse cx={24} cy={22} rx={14} ry={17} fill="#23264A" />
    <ellipse cx={24} cy={26} rx={9} ry={12.5} fill={WHITE} />
    <ellipse cx={19} cy={17} rx={4} ry={4.6} fill={WHITE} />
    <ellipse cx={29} cy={17} rx={4} ry={4.6} fill={WHITE} />
    <circle cx={19.5} cy={17.5} r={1.6} fill={INK} />
    <circle cx={28.5} cy={17.5} r={1.6} fill={INK} />
    <polygon points="20.5,21 27.5,21 24,26.5" fill="#F08A24" />
    <ellipse cx={18} cy={38} rx={4.5} ry={1.8} fill="#F08A24" />
    <ellipse cx={30} cy={38} rx={4.5} ry={1.8} fill="#F08A24" />
  </g>
);
