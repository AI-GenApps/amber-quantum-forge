import { type FontFaceSpec, registerFonts } from "@web-games/kit";

export const FONT_FACES: readonly FontFaceSpec[] = [
  {
    family: "Young Serif",
    src: "/fonts/young-serif/YoungSerif-Regular.woff2",
    weight: 400,
    display: "swap",
  },
  {
    family: "Figtree",
    src: "/fonts/figtree/Figtree-Variable.woff2",
    weight: "300 900",
    display: "swap",
  },
];

export const loadFonts = (): Promise<unknown> => registerFonts(FONT_FACES);
