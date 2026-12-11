import { type FontFaceSpec, fontFaceCss } from "@web-games/kit";

export interface FontLoadDocument {
  readonly head: Pick<HTMLElement, "appendChild">;
  createElement(tag: "style"): HTMLStyleElement;
  getElementById?(id: string): HTMLElement | null;
  fonts?: { load(font: string, text?: string): Promise<unknown> } | undefined;
}

export interface FontLoadResult {
  readonly families: string[];
  /** Families whose load failed; empty where the Font Loading API is missing. */
  readonly failed: string[];
}

const faceKey = (face: FontFaceSpec): string =>
  `${face.src.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "")}`;

/**
 * Loads exactly the given faces. Each face gets its own `@font-face` rule the first time it is
 * asked for (rules are never removed, so a face shared by two themes is not fetched twice) and
 * `document.fonts.load` waits for it. Never rejects: a missing font is reported in `failed`.
 */
export async function loadFaces(
  faces: readonly FontFaceSpec[],
  doc: FontLoadDocument = document,
): Promise<FontLoadResult> {
  const families = [...new Set(faces.map((face) => face.family))];
  for (const face of faces) {
    const id = `ch-font-${faceKey(face)}`;
    if (doc.getElementById?.(id)) continue;
    const style = doc.createElement("style");
    style.id = id;
    style.textContent = fontFaceCss([face]);
    doc.head.appendChild(style);
  }
  const failed: string[] = [];
  const loader = doc.fonts;
  if (loader) {
    await Promise.all(
      faces.map(async (face) => {
        try {
          // A shorthand takes one weight, so a variable range loads at its low end.
          const weight = String(face.weight ?? 400).split(" ")[0];
          await loader.load(`${face.style ?? "normal"} ${weight} 1em "${face.family}"`);
        } catch {
          if (!failed.includes(face.family)) failed.push(face.family);
        }
      }),
    );
  }
  return { families, failed };
}
