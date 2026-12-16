import { Button, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useProfile } from "../app/hooks";
import { imageUrl } from "../art/files";
import { GAME_TAGLINE, GAME_TITLE } from "../brand";
import { Wallet } from "../components/ScreenHeader";
import { type DailyState, dailyState, nextLevelOf } from "../save/actions";
import { useGo } from "./nav";

const DAILY_LABEL: Readonly<Record<DailyState, string>> = {
  locked: "Daily (clear level 5)",
  ready: "Daily challenge",
  playing: "Daily challenge",
  done: "Daily (played)",
};

export function HomeScreen() {
  const { services } = useApp();
  const profile = useProfile();
  const go = useGo();
  const art = imageUrl("key-art.webp");
  const next = nextLevelOf(profile.progress);
  const daily = dailyState(profile, services.today());
  return (
    <Screen name="home" class="cc-home">
      <div
        class="cc-home__art"
        role="img"
        aria-label="A brass horn on a lantern hill facing a Murk spire"
        style={art ? { backgroundImage: `url(${art})` } : {}}
      />
      <div class="cc-home__menu">
        <header class="cc-home__head">
          <h1 class="cc-home__title">{GAME_TITLE}</h1>
          <p class="cc-home__tagline">{GAME_TAGLINE}</p>
          <Wallet />
        </header>
        <nav class="cc-home__nav" aria-label="Main menu">
          <Button size="large" fullWidth onClick={() => go.to("map")}>
            {profile.progress.stars[0] === 0 ? "Play" : `Play · level ${next}`}
          </Button>
          <Button variant="secondary" fullWidth onClick={() => go.to("daily")}>
            {DAILY_LABEL[daily]}
          </Button>
          <Button variant="secondary" fullWidth onClick={() => go.to("base")}>
            Lantern Isle
          </Button>
          <div class="cc-home__grid">
            <Button variant="secondary" onClick={() => go.to("shop")}>
              Upgrades
            </Button>
            <Button variant="secondary" onClick={() => go.to("champions")}>
              Champions
            </Button>
            <Button variant="ghost" onClick={() => go.to("stats")}>
              Stats
            </Button>
            <Button variant="ghost" onClick={() => go.to("howto")}>
              How to play
            </Button>
            <Button variant="ghost" onClick={() => go.to("settings")}>
              Settings
            </Button>
            <Button variant="ghost" onClick={() => go.to("credits")}>
              Credits
            </Button>
          </div>
        </nav>
      </div>
    </Screen>
  );
}
