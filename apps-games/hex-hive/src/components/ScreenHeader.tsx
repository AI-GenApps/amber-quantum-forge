import { IconButton } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { t } from "../strings";
import { BackIcon } from "./icons";

export interface ScreenHeaderProps {
  readonly title: string;
  readonly onBack: () => void;
  readonly actions?: ComponentChildren;
}

/** Back button, an h1 title and optional trailing actions; every target is at least 48px. */
export function ScreenHeader({ title, onBack, actions }: ScreenHeaderProps) {
  return (
    <header class="hh-header">
      <IconButton label={t("common.back")} onClick={onBack}>
        <BackIcon />
      </IconButton>
      <h1 class="hh-title">{title}</h1>
      <div class="hh-header-actions">{actions}</div>
    </header>
  );
}
