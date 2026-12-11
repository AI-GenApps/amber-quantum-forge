import type { FontFaceSpec } from "@web-games/kit";

export const FONT_FACES: readonly FontFaceSpec[] = [
  {
    family: "Cinzel",
    src: "/fonts/cinzel/Cinzel-Variable.woff2",
    weight: "400 900",
    display: "swap",
  },
  {
    family: "Inter",
    src: "/fonts/inter/Inter-Variable.woff2",
    weight: "100 900",
    display: "swap",
  },
  {
    family: "JetBrains Mono",
    src: "/fonts/jetbrains-mono/JetBrainsMono-Variable.woff2",
    weight: "100 800",
    display: "swap",
  },
];

export const FONT_FAMILIES: readonly string[] = ["Cinzel", "Inter", "JetBrains Mono"];

export const FONT_DISPLAY = '"Cinzel", serif';
export const FONT_BODY = '"Inter", sans-serif';
export const FONT_MONO = '"JetBrains Mono", monospace';

export interface FontCredit {
  readonly family: string;
  readonly role: "display" | "body" | "clock";
  readonly licence: string;
  readonly url: string;
  readonly licenceFile: string;
}

export const FONT_CREDITS: readonly FontCredit[] = [
  {
    family: "Cinzel",
    role: "display",
    licence: "SIL Open Font License 1.1",
    url: "https://github.com/google/fonts/tree/main/ofl/cinzel",
    licenceFile: "/fonts/cinzel/OFL.txt",
  },
  {
    family: "Inter",
    role: "body",
    licence: "SIL Open Font License 1.1",
    url: "https://github.com/google/fonts/tree/main/ofl/inter",
    licenceFile: "/fonts/inter/OFL.txt",
  },
  {
    family: "JetBrains Mono",
    role: "clock",
    licence: "SIL Open Font License 1.1",
    url: "https://github.com/google/fonts/tree/main/ofl/jetbrainsmono",
    licenceFile: "/fonts/jetbrains-mono/OFL.txt",
  },
];

export const FONT_PRELOADS: readonly string[] = FONT_FACES.map((face) => face.src);
