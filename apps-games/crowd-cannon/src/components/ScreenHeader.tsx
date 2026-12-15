import { IconButton } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useProfile } from "../app/hooks";
import { Sprite } from "../art/Sprite";
import { BackIcon } from "./icons";

/** Coins and gems of the player, as two chips. */
export function Wallet() {
  const { progress } = useProfile();
  return (
    <div class="cc-wallet">
      <span class="cc-chip" data-testid="coins">
        <Sprite frame="icon-coin" height={22} color="#FFB84D" />
        <span>
          {progress.coins}
          <span class="cc-sr"> coins</span>
        </span>
      </span>
      <span class="cc-chip" data-testid="gems">
        <Sprite frame="icon-gem" height={22} color="#4DD8D0" />
        <span>
          {progress.gems}
          <span class="cc-sr"> gems</span>
        </span>
      </span>
    </div>
  );
}

export interface ScreenHeaderProps {
  readonly title: string;
  /** Hides the wallet (screens that do not spend). */
  readonly wallet?: boolean;
  /** Where Back goes; defaults to popping the router. */
  readonly onBack?: () => void;
}

/** Back button, screen title and the wallet. */
export function ScreenHeader({ title, wallet = true, onBack }: ScreenHeaderProps) {
  const { router, feedback } = useApp();
  return (
    <header class="cc-header">
      <IconButton
        label="Back"
        onClick={() => {
          feedback.emit("button");
          if (onBack) onBack();
          else if (!router.pop()) router.reset("home");
        }}
      >
        <BackIcon />
      </IconButton>
      <h1 class="cc-header__title">{title}</h1>
      {wallet ? <Wallet /> : <span />}
    </header>
  );
}
