import type { FontFaceSpec } from "@web-games/kit";

export const FONT_FACES: readonly FontFaceSpec[] = [
  {
    family: "Fraunces",
    src: "/fonts/fraunces/Fraunces-Variable.woff2",
    weight: "100 900",
    display: "swap",
  },
  {
    family: "Inter",
    src: "/fonts/inter/Inter-Variable.woff2",
    weight: "100 900",
    display: "swap",
  },
];

export const FONT_FAMILIES: readonly string[] = ["Fraunces", "Inter"];

export const FONT_DISPLAY = '"Fraunces", serif';
export const FONT_BODY = '"Inter", sans-serif';

export interface FontCredit {
  readonly family: string;
  readonly role: "display" | "body";
  readonly licence: string;
  readonly url: string;
  readonly licenceFile: string;
}

export const FONT_CREDITS: readonly FontCredit[] = [
  {
    family: "Fraunces",
    role: "display",
    licence: "SIL Open Font License 1.1",
    url: "https://github.com/google/fonts/tree/main/ofl/fraunces",
    licenceFile: "/fonts/fraunces/OFL.txt",
  },
  {
    family: "Inter",
    role: "body",
    licence: "SIL Open Font License 1.1",
    url: "https://github.com/google/fonts/tree/main/ofl/inter",
    licenceFile: "/fonts/inter/OFL.txt",
  },
];

export const FONT_PRELOADS: readonly string[] = FONT_FACES.map((face) => face.src);
