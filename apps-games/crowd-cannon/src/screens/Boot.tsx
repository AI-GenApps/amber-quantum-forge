import { Screen } from "@web-games/kit";
import { GAME_TITLE } from "../brand";

/** Shown while the save loads. */
export function BootScreen() {
  return (
    <Screen name="boot" class="cc-boot">
      <p class="cc-boot__title">{GAME_TITLE}</p>
      <p class="cc-muted">Lighting the lanterns…</p>
    </Screen>
  );
}
