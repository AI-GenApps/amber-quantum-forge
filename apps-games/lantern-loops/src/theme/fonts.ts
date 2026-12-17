import type { FontFaceSpec } from "@web-games/kit";

const FONT_BASE = `${import.meta.env.BASE_URL}fonts/`;

export const FONT_FACES: readonly FontFaceSpec[] = [
  {
    family: "Fraunces",
    src: `${FONT_BASE}fraunces/Fraunces-Variable.woff2`,
    weight: "100 900",
    display: "swap",
  },
  {
    family: "Nunito",
    src: `${FONT_BASE}nunito/Nunito-Variable.woff2`,
    weight: "200 1000",
    display: "swap",
  },
];

export const FONT_FAMILIES: readonly string[] = ["Fraunces", "Nunito"];

export interface FontCredit {
  family: string;
  role: "display" | "body";
  licence: string;
  url: string;
  licenceFile: string;
}

/** Where each bundled font comes from, for the About screen. */
export const FONT_CREDITS: readonly FontCredit[] = [
  {
    family: "Fraunces",
    role: "display",
    licence: "SIL Open Font License 1.1",
    url: "https://github.com/google/fonts/tree/main/ofl/fraunces",
    licenceFile: `${FONT_BASE}fraunces/OFL.txt`,
  },
  {
    family: "Nunito",
    role: "body",
    licence: "SIL Open Font License 1.1",
    url: "https://github.com/google/fonts/tree/main/ofl/nunito",
    licenceFile: `${FONT_BASE}nunito/OFL.txt`,
  },
];
