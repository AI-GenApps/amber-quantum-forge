import { IconButton } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useApp } from "../app/AppContext";
import { t } from "../strings";
import { Icon } from "./icons";

export interface ScreenHeaderProps {
  readonly title: string;
  readonly onBack?: () => void;
  readonly right?: ComponentChildren;
}

export function ScreenHeader({ title, onBack, right }: ScreenHeaderProps) {
  const { router } = useApp();
  return (
    <header class="ch-header">
      <IconButton label={t("common.back")} onClick={onBack ?? (() => router.pop())}>
        <Icon name="back" />
      </IconButton>
      <h1 class="ch-title">{title}</h1>
      {right ? <div class="ch-header-right">{right}</div> : null}
    </header>
  );
}
