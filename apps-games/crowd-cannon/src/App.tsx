import { Screen } from "@web-games/kit";
import { ArenaView, type ArenaViewProps } from "./arena/ArenaView";
import { GAME_TAGLINE, GAME_TITLE } from "./brand";

export type AppProps = Pick<ArenaViewProps, "mount">;

/** Boot screen of the scaffold: the brand name over an empty arena. */
export function App({ mount }: AppProps) {
  return (
    <Screen name="boot" class="cc-boot">
      <header class="cc-title">
        <h1>{GAME_TITLE}</h1>
        <p>{GAME_TAGLINE}</p>
      </header>
      <ArenaView {...(mount ? { mount } : {})} />
    </Screen>
  );
}
