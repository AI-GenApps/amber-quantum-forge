import { Button, Modal, Screen } from "@web-games/kit";
import { type DealSpec, isWon } from "@web-games/solitaire-core";
import { useEffect, useMemo, useState } from "preact/hooks";
import { useEnv } from "../app/AppContext";
import type { GameParams } from "../app/routes";
import { BRAND, gameTitle, VARIANT_NAMES } from "../copy";
import { useProfile } from "../state/profile";
import { Table } from "../table/Table";
import { Controls } from "./Controls";
import { dealSourceFor, pickDeal } from "./deals";
import { shareText } from "./engine";
import { Hud } from "./Hud";
import { MenuSheet } from "./MenuSheet";
import { StuckBanner } from "./StuckBanner";
import { Unfolding } from "./Unfolding";
import { useGame } from "./useGame";
import { WinSheet } from "./WinSheet";

type Confirm = "restart" | "new" | null;

export function GameScreen({ params }: { params: GameParams }) {
  const env = useEnv();
  const profile = useProfile(env.profile);
  const settings = profile.settings;
  const game = useGame(params);
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [shared, setShared] = useState<string | null>(null);
  const state = game.session.state;
  const options = state.options;
  const overlay = menu || confirm !== null || (game.won !== null && !game.celebrating);
  const reduced = settings.reducedMotion || env.systemReducedMotion();

  useEffect(() => {
    game.pause(overlay);
  }, [overlay, game.pause]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (overlay || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      const key = event.key.toLowerCase();
      if (key === "u" || key === "z") game.undo();
      else if (key === "r" || key === "y") game.redo();
      else if (key === "h") game.showHint();
      else if (key === "m") setMenu(true);
      else if (key === "f" && game.canAuto) game.autoComplete();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlay, game]);

  const newDeal = (): void => {
    const deal: DealSpec = pickDeal(
      options,
      dealSourceFor(options, settings.dealSource),
      env.random,
    );
    env.router.replace("game", { deal, dailyDate: null, resume: false });
  };

  const leave = (): void => {
    if (!env.router.pop()) env.router.reset("home");
  };

  const home = (): void => env.router.reset("home");

  const share = async (): Promise<void> => {
    if (!game.won) return;
    const text = shareText(BRAND, game.session.deal, game.won, VARIANT_NAMES[options.variant]);
    const result = await env.share({ title: BRAND, text });
    if (result.ok) setShared(result.path === "clipboard" ? "Copied to clipboard" : "Shared");
  };

  const hintLevel = settings.hintLevel;
  const tableSettings = useMemo(
    () => ({
      leftHanded: settings.leftHanded,
      largeIndex: settings.largeIndex,
      cardBack: settings.cardBack,
    }),
    [settings.leftHanded, settings.largeIndex, settings.cardBack],
  );
  const hintMove = hintLevel === "off" ? null : game.shownHint;
  const message =
    game.notice ??
    (game.hint && hintLevel === "full" ? game.hint.text : null) ??
    (game.stuck && game.help === null ? "No moves are left. Undo, or start a new deal." : null);
  // Overlaid on room that is already set aside, so showing or hiding it moves nothing: it takes
  // the place of the message line above the controls on a phone, and the bottom of the side panel
  // (over the key list) when wide. It never sits over the table and never pushes a control.
  const banner = game.help ? (
    <StuckBanner
      help={game.help}
      canUndo={game.canUndo && !game.autoRunning}
      onAction={game.runHelpAction}
      onUndo={game.undo}
      onNewDeal={() => setConfirm("new")}
      onDismiss={game.dismissHelp}
    />
  ) : null;
  const controls = (vertical: boolean) => (
    <Controls
      vertical={vertical}
      canUndo={game.canUndo && !game.autoRunning}
      canRedo={game.canRedo && !game.autoRunning}
      canAuto={game.canAuto}
      hintEnabled={hintLevel !== "off" && !isWon(state) && !game.autoRunning}
      autoRunning={game.autoRunning}
      onUndo={game.undo}
      onRedo={game.redo}
      onHint={game.showHint}
      onAuto={game.autoComplete}
      onMenu={() => setMenu(true)}
    />
  );

  return (
    <Screen name="game" class={`game${settings.leftHanded ? " game--left" : ""}`}>
      <Hud
        title={gameTitle(options)}
        seed={game.session.deal.seed}
        dailyDate={game.dailyDate}
        state={state}
        seconds={game.seconds}
        showTimer={settings.showTimer}
        showScore={settings.showScore}
        onBack={leave}
      />
      <div class="game-main">
        <div class="table-wrap" data-testid="table-wrap">
          <Table
            state={state}
            settings={tableSettings}
            hint={hintMove}
            hintTarget={hintLevel === "full"}
            nudgeStock={game.help !== null && game.help.action !== null}
            locked={game.celebrating || game.won !== null || game.autoRunning}
            onMove={game.move}
            onTap={game.tap}
            onReject={game.reject}
            onPick={game.pick}
            onCursor={game.say}
          />
          {game.celebrating && game.won ? (
            <Unfolding reduced={reduced} stars={game.won.stars} />
          ) : null}
        </div>
        <aside class="side-panel" aria-label="Game panel">
          {controls(true)}
          <p class="hint-text" role="status" data-testid="hint-text">
            {message}
          </p>
          <ul class="keys" aria-label="Keyboard shortcuts">
            <li>Arrows: move the cursor</li>
            <li>Enter: pick up and place</li>
            <li>Space: move for me</li>
            <li>U undo, R redo, H hint</li>
          </ul>
          <div class="stuck-slot stuck-slot--panel">{banner}</div>
        </aside>
      </div>
      <div class="bottom-bar">
        <div class="stuck-slot stuck-slot--bar">
          <p class="hint-text hint-text--bar" role="status">
            {message}
          </p>
          {banner}
        </div>
        {controls(false)}
      </div>
      <MenuSheet
        open={menu}
        onClose={() => setMenu(false)}
        onRestart={() => {
          setMenu(false);
          setConfirm("restart");
        }}
        onNewDeal={() => {
          setMenu(false);
          setConfirm("new");
        }}
        onChange={() => env.router.replace("picker", { variant: options.variant })}
        onHowTo={() => env.router.push("howto", { variant: options.variant })}
        onSettings={() => env.router.push("settings")}
        onHome={home}
      />
      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === "restart" ? "Restart this deal?" : "Start a new deal?"}
      >
        <p>
          {confirm === "restart"
            ? "The cards go back to how they were dealt. Your hints used so far still count."
            : "Your current game counts as played, not won."}
        </p>
        <div class="menu-actions">
          <Button
            variant="primary"
            fullWidth
            onClick={() => {
              const action = confirm;
              setConfirm(null);
              if (action === "restart") game.restart();
              else newDeal();
            }}
          >
            {confirm === "restart" ? "Restart" : "New deal"}
          </Button>
          <Button variant="ghost" fullWidth onClick={() => setConfirm(null)}>
            Keep playing
          </Button>
        </div>
      </Modal>
      {game.won ? (
        <WinSheet
          open={!game.celebrating}
          summary={game.won}
          shareLabel={shared}
          onShare={share}
          onNewDeal={newDeal}
          onHome={home}
          onDaily={game.won.dailyDate ? () => env.router.replace("daily") : null}
        />
      ) : null}
    </Screen>
  );
}
