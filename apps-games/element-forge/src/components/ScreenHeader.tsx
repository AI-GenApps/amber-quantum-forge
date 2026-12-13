import { IconButton } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useApp } from "../app/AppContext";
import { t } from "../strings";
import { BackIcon } from "./icons";

export interface ScreenHeaderProps {
  readonly title: string;
  /** Replaces the empty spacer on the right (for a menu button). */
  readonly end?: ComponentChildren;
  /** Overrides the default "go back" action. */
  readonly onBack?: () => void;
}

/** Back button, the one h1 of the screen, and an optional action on the right. */
export function ScreenHeader({ title, end, onBack }: ScreenHeaderProps) {
  const { router } = useApp();
  return (
    <header class="ef-bar">
      <IconButton label={t("common.back")} onClick={onBack ?? (() => void router.pop())}>
        <BackIcon />
      </IconButton>
      <h1>{title}</h1>
      {end ?? <span class="ef-bar__spacer" aria-hidden="true" />}
    </header>
  );
}
