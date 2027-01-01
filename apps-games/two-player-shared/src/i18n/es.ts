import type { TranslationFiles } from ".";

const found = import.meta.glob<object>("../**/*.es.ts", { import: "default" });
export const files: TranslationFiles = (area) => found[`../${area}.es.ts`]?.();
