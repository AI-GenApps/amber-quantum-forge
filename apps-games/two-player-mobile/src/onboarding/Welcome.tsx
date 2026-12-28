import "@fontsource/lilita-one/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import { profile } from "@repo/duo-protocol";
import { useEffect, useState } from "preact/hooks";
import { newMatchSeed } from "../../../two-player-shared/src/loop/rng";
import { loadProfile, saveProfile } from "../../../two-player-shared/src/online/room";
import {
  type AppServices,
  effectiveReducedMotion,
} from "../../../two-player-shared/src/shell/services";
import { thumbnailFor } from "../../../two-player-shared/src/shell/thumbnails";
import "./welcome.css";

export const welcomeKey = "thumb.welcome.1";
const online = !!import.meta.env.VITE_DUO_GAMES;
const choices = [
  ["friend", "⇄", "One phone", "Play with a friend · Offline"],
  ["bot", "✦", "Just me", "Play against a bot · Offline"],
  ["host", "◎", "Multiple phones", "2–5 players · Internet required"],
] as const;
function Demo() {
  return (
    <div class="demo" aria-label="X wins with three marks across the top row" role="img">
      {[1, 3, 5, 0, 2, 0, 4, 0, 0].map((n, i) => (
        <div key={i}>
          {n > 0 && <b style={{ animationDelay: n * 320 + "ms" }}>{n % 2 ? "×" : "○"}</b>}
        </div>
      ))}
    </div>
  );
}
export function Welcome({ services: s, finish }: { services: AppServices; finish: () => void }) {
  const [step, go] = useState(() =>
    Number(localStorage.getItem(welcomeKey)) === 2
      ? 2
      : Number(localStorage.getItem(welcomeKey)) === 1
        ? 1
        : 0,
  );
  const [mode, choose] = useState(
    () =>
      choices
        .slice(0, online ? 3 : 2)
        .find((c) => c[0] === localStorage.getItem("thumb.choice"))?.[0] ?? "friend",
  );
  const [player, set] = useState(loadProfile);
  const [error, say] = useState("");
  const [paused, pause] = useState(document.hidden);
  const [still, stop] = useState(() => effectiveReducedMotion(s, s.settings.get()));
  useEffect(() => {
    const change = () => pause(document.hidden);
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);
  useEffect(() => {
    localStorage.setItem(welcomeKey, String(step));
    localStorage.setItem("thumb.choice", mode);
    document.querySelector<HTMLElement>(".walk h1")?.focus();
    return s.lifecycle.onBack(() => {
      if (step) go(step - 1);
      else finish();
      return true;
    });
  }, [step, mode, s, finish]);
  const start = () => {
    if (mode === "host" && !saveProfile({ ...player, name: player.name.trim() || "Player" })) {
      say("Try a shorter name using letters and numbers.");
      return;
    }
    finish();
    if (mode === "host") s.router.push("party", {});
    else
      s.router.push("play", {
        mode,
        slug: "tic-tac-toe",
        seed: newMatchSeed(),
        level: mode === "bot" ? 2 : null,
      });
  };
  return (
    <main class="walk" data-still={still} data-paused={paused}>
      <header>
        {step ? (
          <button type="button" onClick={() => go(step - 1)}>
            ‹ Back
          </button>
        ) : (
          <strong>
            Thumb<span>foolery</span>
          </strong>
        )}
        <button type="button" onClick={finish}>
          Skip
        </button>
      </header>
      <section key={step}>
        {step === 0 ? (
          <>
            <div class="fan">
              {["air-hockey", "four-in-a-row", "snakes-ladders"].map((slug) => (
                <img key={slug} alt="" src={thumbnailFor(slug) ?? undefined} />
              ))}
              <Demo />
            </div>
            <strong class="tag">{s.games.length} games · No account</strong>
            <h1 tabIndex={-1}>
              Who’s up for
              <br />
              <span>a game?</span>
            </h1>
            <p>
              Share one phone, challenge a bot
              {online ? " or invite friends on their own phones" : ""}.
            </p>
            <button type="button" onClick={() => stop(!still)}>
              {still ? "Show animation" : "Reduce motion"}
            </button>
          </>
        ) : step === 1 ? (
          <>
            <h1 tabIndex={-1}>
              How do you
              <br /> want to <span>play?</span>
            </h1>
            <p>You can switch anytime.</p>
            {choices.slice(0, online ? 3 : 2).map(([id, icon, label, detail]) => (
              <button
                type="button"
                class="pick"
                key={id}
                aria-pressed={mode === id}
                onClick={() => choose(id)}
              >
                <b>{icon}</b>
                <strong>
                  {label}
                  <small>{detail}</small>
                </strong>
              </button>
            ))}
          </>
        ) : mode === "host" ? (
          <>
            <h1 tabIndex={-1}>
              Say <span>hello.</span>
            </h1>
            <p>Choose how friends see you in the room.</p>
            {profile.shape.avatar.options.map((avatar) => (
              <button
                type="button"
                key={avatar}
                aria-pressed={player.avatar === avatar}
                onClick={() => set({ ...player, avatar })}
              >
                {avatar}
              </button>
            ))}
            <input
              aria-label="Nickname"
              maxLength={20}
              placeholder="Nickname (optional)"
              value={player.name === "Player" ? "" : player.name}
              onInput={(e) => set({ ...player, name: e.currentTarget.value })}
            />
            {error && <p role="alert">{error}</p>}
          </>
        ) : (
          <>
            <Demo />
            <h1 tabIndex={-1}>
              Three in a <span>row.</span>
            </h1>
            <p>
              Tap an empty square. Line up three marks across, down or diagonally to win a round.
              First to three rounds wins.
            </p>
          </>
        )}
      </section>
      <footer>
        <div role="img" aria-label={"Step " + (step + 1) + " of 3"}>
          {[0, 1, 2].map((n) => (
            <i key={n} class={n === step ? "current" : ""} />
          ))}
        </div>
        <button class="next" type="button" onClick={() => (step === 2 ? start() : go(step + 1))}>
          {
            [
              "Let’s play →",
              "Continue →",
              mode === "host" ? "Set up a room →" : "Start Tic Tac Toe →",
            ][step]
          }
        </button>
        {!step && online ? (
          <button
            type="button"
            onClick={() => {
              finish();
              s.router.push("multiplayer", { join: true });
            }}
          >
            I have an invitation
          </button>
        ) : (
          <button type="button" onClick={finish}>
            Browse games instead
          </button>
        )}
      </footer>
    </main>
  );
}
