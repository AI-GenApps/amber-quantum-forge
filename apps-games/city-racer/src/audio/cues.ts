import type { HudView, Screen } from "../game/session";
import type { OneShot } from "./synth";

type Heard = Pick<HudView, "countdown" | "go" | "lap" | "banner"> & {
  race: { lap: number; laps: number } | undefined;
};

/** Beeps, chimes and the finish, from what changed on screen since it last looked. */
export class Cues {
  private countdown = 0;
  private go = false;
  private lap = 1;
  private banner = false;
  private home = false;

  next(screen: Screen, hud: Heard, place: number | undefined): OneShot[] {
    const cues: OneShot[] = [];
    if (screen === "race") {
      if (hud.countdown > 0 && hud.countdown !== this.countdown) cues.push("count");
      if (hud.go && !this.go) cues.push("go");
      const lap = hud.race?.lap ?? hud.lap;
      if (hud.banner && !this.banner) cues.push(hud.banner.best ? "win" : "lap");
      else if (hud.race && lap > this.lap && place === undefined)
        cues.push(lap === hud.race.laps ? "finalLap" : "lap");
      if (place !== undefined && !this.home)
        cues.push(place === 1 ? "win" : place === 4 ? "lose" : "finish");
    }
    this.countdown = screen === "race" ? hud.countdown : 0;
    this.go = hud.go;
    this.lap = hud.race?.lap ?? hud.lap;
    this.banner = hud.banner !== undefined;
    this.home = place !== undefined;
    return cues;
  }
}
