import type { FontFaceSpec } from "@web-games/kit";

const face = (
  family: string,
  folder: string,
  file: string,
  weight: string,
  style: "normal" | "italic" = "normal",
): FontFaceSpec => ({
  family,
  src: `/fonts/${folder}/${file}`,
  weight,
  style,
  display: "swap",
});

/** Every shipped face, grouped by family. A theme loads only the families its stacks name. */
export const FACES_BY_FAMILY: Readonly<Record<string, readonly FontFaceSpec[]>> = {
  Cinzel: [face("Cinzel", "cinzel", "Cinzel-Variable.woff2", "400 900")],
  Inter: [face("Inter", "inter", "Inter-Variable.woff2", "100 900")],
  "JetBrains Mono": [
    face("JetBrains Mono", "jetbrains-mono", "JetBrainsMono-Variable.woff2", "100 800"),
  ],
  Fraunces: [face("Fraunces", "fraunces", "Fraunces-Variable.woff2", "100 900")],
  "Space Grotesk": [
    face("Space Grotesk", "space-grotesk", "SpaceGrotesk-Variable.woff2", "300 700"),
  ],
  Newsreader: [
    face("Newsreader", "newsreader", "Newsreader-Variable.woff2", "200 800"),
    face("Newsreader", "newsreader", "Newsreader-Italic-Variable.woff2", "200 800", "italic"),
  ],
  "IBM Plex Mono": [
    face("IBM Plex Mono", "ibm-plex-mono", "IBMPlexMono-Regular.woff2", "400"),
    face("IBM Plex Mono", "ibm-plex-mono", "IBMPlexMono-SemiBold.woff2", "600"),
  ],
};

export const FONT_FAMILIES: readonly string[] = Object.keys(FACES_BY_FAMILY);

export const FONT_FACES: readonly FontFaceSpec[] = FONT_FAMILIES.flatMap(
  (family) => FACES_BY_FAMILY[family] ?? [],
);

export const FONT_STACKS = {
  Cinzel: '"Cinzel", serif',
  Inter: '"Inter", sans-serif',
  "JetBrains Mono": '"JetBrains Mono", monospace',
  Fraunces: '"Fraunces", serif',
  "Space Grotesk": '"Space Grotesk", sans-serif',
  Newsreader: '"Newsreader", serif',
  "IBM Plex Mono": '"IBM Plex Mono", monospace',
} as const satisfies Record<string, string>;

/** The Shatranj Royale stacks, which are also the defaults in the CSS. */
export const FONT_DISPLAY = FONT_STACKS.Cinzel;
export const FONT_BODY = FONT_STACKS.Inter;
export const FONT_MONO = FONT_STACKS["JetBrains Mono"];

export interface ThemeFonts {
  readonly display: string;
  readonly body: string;
  readonly mono: string;
}

/** First family of a CSS font stack, unquoted. */
export const familyOf = (stack: string): string =>
  (stack.split(",")[0] ?? "").trim().replace(/^["']|["']$/g, "");

/** The faces a set of stacks needs, each family once, in order. */
export const facesFor = (fonts: ThemeFonts): readonly FontFaceSpec[] =>
  [...new Set([fonts.display, fonts.body, fonts.mono].map(familyOf))].flatMap(
    (family) => FACES_BY_FAMILY[family] ?? [],
  );

export interface FontCredit {
  readonly family: string;
  readonly role: "display" | "displayBody" | "body" | "clock";
  readonly licence: string;
  readonly url: string;
  readonly licenceFile: string;
}

const credit = (
  family: string,
  role: FontCredit["role"],
  folder: string,
  repoFolder: string,
): FontCredit => ({
  family,
  role,
  licence: "SIL Open Font License 1.1",
  url: `https://github.com/google/fonts/tree/main/ofl/${repoFolder}`,
  licenceFile: `/fonts/${folder}/OFL.txt`,
});

export const FONT_CREDITS: readonly FontCredit[] = [
  credit("Cinzel", "display", "cinzel", "cinzel"),
  credit("Inter", "body", "inter", "inter"),
  credit("JetBrains Mono", "clock", "jetbrains-mono", "jetbrainsmono"),
  credit("Fraunces", "display", "fraunces", "fraunces"),
  credit("Space Grotesk", "displayBody", "space-grotesk", "spacegrotesk"),
  credit("Newsreader", "display", "newsreader", "newsreader"),
  credit("IBM Plex Mono", "clock", "ibm-plex-mono", "ibmplexmono"),
];
