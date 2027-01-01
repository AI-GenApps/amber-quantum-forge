import { fill } from "../../../two-player-shared/src/i18n";
import { plural } from "../../../two-player-shared/src/i18n/format";
import { rich } from "../../../two-player-shared/src/i18n/rich";
import { mobileText } from "../../../two-player-shared/src/messages/mobile";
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
  ["friend", "⇄", "friendDetail"],
  ["bot", "✦", "botDetail"],
  ["host", "◎", "hostDetail"],
] as const;
function Demo() {
  return (
    <div class="demo" aria-label={mobileText.welcome.demo} role="img">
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
  const text = mobileText.welcome;
  const start = () => {
    // english: "Player" is the stored default name, not shown here.
    if (mode === "host" && !saveProfile({ ...player, name: player.name.trim() || "Player" })) {
      say(text.nameError);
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
            {text.back}
          </button>
        ) : (
          <strong>
            {/* english: the product name. */}
            Thumb<span>foolery</span>
          </strong>
        )}
        <button type="button" onClick={finish}>
          {text.skip}
        </button>
      </header>
      <section key={step}>
        {step === 0 ? (
          <>
            <div class="fan">
              {["air-hockey", "four-in-a-row", "snakes-ladders"].map((slug) => (
                <img key={slug} alt="" src={s.cover?.(slug) ?? thumbnailFor(slug) ?? undefined} />
              ))}
              <Demo />
            </div>
            <strong class="tag">{plural(text.games, s.games.length)}</strong>
            <h1 tabIndex={-1}>
              {rich(text.who, { break: <br />, game: <span>{text.whoGame}</span> })}
            </h1>
            <p>{online ? text.shareOnline : text.share}</p>
            <button type="button" onClick={() => stop(!still)}>
              {still ? text.showAnimation : text.reduceMotion}
            </button>
          </>
        ) : step === 1 ? (
          <>
            <h1 tabIndex={-1}>
              {rich(text.how, { break: <br />, play: <span>{text.howPlay}</span> })}
            </h1>
            <p>{text.switch}</p>
            {choices.slice(0, online ? 3 : 2).map(([id, icon, detail]) => (
              <button
                type="button"
                class="pick"
                key={id}
                aria-pressed={mode === id}
                onClick={() => choose(id)}
              >
                <b>{icon}</b>
                <strong>
                  {text[id]}
                  <small>{text[detail]}</small>
                </strong>
              </button>
            ))}
          </>
        ) : mode === "host" ? (
          <>
            <h1 tabIndex={-1}>{rich(text.say, { hello: <span>{text.hello}</span> })}</h1>
            <p>{text.choose}</p>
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
              aria-label={text.nickname}
              maxLength={20}
              placeholder={text.nicknameHint}
              value={player.name === "Player" ? "" : player.name}
              onInput={(e) => set({ ...player, name: e.currentTarget.value })}
            />
            {error && <p role="alert">{error}</p>}
          </>
        ) : (
          <>
            <Demo />
            <h1 tabIndex={-1}>{rich(text.three, { row: <span>{text.row}</span> })}</h1>
            <p>{text.rules}</p>
          </>
        )}
      </section>
      <footer>
        <div role="img" aria-label={fill(text.step, { n: step + 1, total: 3 })}>
          {[0, 1, 2].map((n) => (
            <i key={n} class={n === step ? "current" : ""} />
          ))}
        </div>
        <button
          class="next duo-button duo-button--primary"
          type="button"
          onClick={() => (step === 2 ? start() : go(step + 1))}
        >
          {
            [
              text.play,
              text.continue,
              mode === "host"
                ? text.room
                : fill(text.start, {
                    // english: used only if the game is missing from the list.
                    game: s.games.find((g) => g.slug === "tic-tac-toe")?.name ?? "Tic Tac Toe",
                  }),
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
            {text.invited}
          </button>
        ) : (
          <button type="button" onClick={finish}>
            {text.browse}
          </button>
        )}
      </footer>
    </main>
  );
}
