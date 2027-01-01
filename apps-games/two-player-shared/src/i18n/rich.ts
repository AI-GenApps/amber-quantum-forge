import type { ComponentChildren } from "preact";

/** Puts elements into a message: `rich("Tap {button}", { button: <b>{text.show}</b> })`. */
export const rich = (
  text: string,
  values: Readonly<Record<string, ComponentChildren>>,
): ComponentChildren[] => text.split(/\{(\w+)\}/).map((part, i) => (i % 2 ? values[part] : part));
