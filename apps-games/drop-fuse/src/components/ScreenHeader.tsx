import { IconButton } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useApp } from "../app/env";
import { t } from "../strings";
import { Icon } from "./icons";

export interface ScreenHeaderProps {
  readonly title: string;
  readonly onBack?: () => void;
  readonly right?: ComponentChildren;
}

/** Back button, title and optional actions: the top of every screen except home. */
export function ScreenHeader({ title, onBack, right }: ScreenHeaderProps) {
  const { router, feedback } = useApp();
  return (
    <header class="df-header">
      <IconButton
        label={t("nav.back")}
        onClick={() => {
          feedback.emit("button");
          if (onBack) onBack();
          else router.pop();
        }}
      >
        <Icon name="back" />
      </IconButton>
      <h1 class="df-title">{title}</h1>
      <div class="df-header-right">{right}</div>
    </header>
  );
}
