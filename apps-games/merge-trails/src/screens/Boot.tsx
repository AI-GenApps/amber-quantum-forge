import { Screen } from "@web-games/kit";
import { GAME_TITLE } from "../brand";

export function BootScreen() {
  return (
    <Screen name="boot" class="mt-screen mt-center">
      <h1 class="mt-title">{GAME_TITLE}</h1>
      <p class="mt-muted" role="status">
        Loading
      </p>
    </Screen>
  );
}
