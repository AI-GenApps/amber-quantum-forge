import type { TranslationFiles } from ".";

const found = import.meta.glob<object>("../**/*.pt.ts", { import: "default" });
export const files: TranslationFiles = (area) => found[`../${area}.pt.ts`]?.();
