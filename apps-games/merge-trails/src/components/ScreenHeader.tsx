import { IconButton } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { BackIcon } from "./icons";

export interface ScreenHeaderProps {
  readonly title: string;
  readonly onBack?: () => void;
}

/** Back button and a level-one heading; every plain screen starts with this. */
export function ScreenHeader({ title, onBack }: ScreenHeaderProps) {
  const { router, feedback } = useApp();
  return (
    <header class="mt-header">
      <IconButton
        label="Back"
        onClick={() => {
          feedback.emit({ type: "button" });
          if (onBack) onBack();
          else router.handleBack();
        }}
      >
        <BackIcon />
      </IconButton>
      <h1 class="mt-header__title">{title}</h1>
    </header>
  );
}
