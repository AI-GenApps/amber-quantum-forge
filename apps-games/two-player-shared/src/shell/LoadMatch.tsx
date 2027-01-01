import { Component, type ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { findGame, type GameModule, loadGame } from "../catalog";
import { fill } from "../i18n";
import { readSave, type Save } from "./checkpoint";
import { matchText } from "./messages/match";
import { Match } from "./PlayScreen";
import type { PlayParams } from "./routes";
import { StatusView } from "./StatusView";
import { useServices } from "./services";

class SafeMatch extends Component<
  { children: ComponentChildren; back: () => void },
  { failed: boolean }
> {
  override state = { failed: false };
  override componentDidCatch() {
    this.setState({ failed: true });
  }
  render() {
    return this.state.failed ? (
      <button class="duo-button" type="button" onClick={this.props.back}>
        {matchText.cannotRestore}
      </button>
    ) : (
      this.props.children
    );
  }
}
export function PlayScreen(params: PlayParams) {
  const s = useServices();
  const [attempt, retry] = useState(0);
  const [loaded, set] = useState<{ game: GameModule; save?: Save } | string>();
  useEffect(() => {
    const entry = findGame(s.games, params.slug) ?? findGame(s.sandbox, params.slug);
    if (!entry || entry.roomOnly) {
      set(fill(matchText.noGame, { game: params.slug }));
      return;
    }
    let live = true;
    void Promise.all([loadGame(entry), readSave(params), s.prepareArt?.(params.slug)])
      .then(([game, save]) => {
        if (live) set(save ? { game, save } : { game });
      })
      .catch(() => {
        if (live) set(matchText.cannotOpen);
      });
    return () => {
      live = false;
    };
  }, [params.slug, attempt]);
  const back = () => s.router.reset("home");
  if (loaded && typeof loaded !== "string")
    return (
      <SafeMatch back={back}>
        <Match
          game={loaded.game}
          params={loaded.save?.params ?? params}
          {...(loaded.save ? { saved: loaded.save } : {})}
        />
      </SafeMatch>
    );
  return (
    <section class="duo-loading" data-screen="play" data-testid="play-status">
      {loaded ? (
        <p role="alert">{loaded}</p>
      ) : (
        <StatusView label={matchText.preparing} detail={matchText.loading} />
      )}
      {loaded && s.prepareArt && (
        <button
          class="duo-button"
          type="button"
          onClick={() => {
            set(undefined);
            retry(attempt + 1);
          }}
        >
          {matchText.retry}
        </button>
      )}
      {loaded && (
        <button type="button" class="duo-button" onClick={back}>
          {matchText.back}
        </button>
      )}
    </section>
  );
}
