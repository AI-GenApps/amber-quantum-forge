import { Button, Modal, Sheet } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import type { Game } from "./useGame";

/** The in-game menu and the confirm step for ending a run. */
export function MenuSheet({ game, onLeave }: { game: Game; onLeave: () => void }) {
  const { router, feedback } = useApp();
  const mode = game.state.mode;
  const close = () => game.setSheet("none");
  const go = (action: () => void) => () => {
    feedback.emit({ type: "button" });
    action();
  };
  return (
    <>
      <Sheet open={game.sheet === "menu"} onClose={close} title="Menu">
        <div class="mt-stack">
          <Button fullWidth onClick={go(close)}>
            Resume
          </Button>
          {mode === "daily" ? null : (
            <Button
              fullWidth
              variant="secondary"
              onClick={go(() => {
                close();
                game.restart();
              })}
            >
              Restart {mode === "level" ? "level" : "run"}
            </Button>
          )}
          {mode === "level" ? null : (
            <Button fullWidth variant="secondary" onClick={go(() => game.setSheet("end"))}>
              End run
            </Button>
          )}
          <Button
            fullWidth
            variant="secondary"
            onClick={go(() => {
              close();
              router.push("howto");
            })}
          >
            How to play
          </Button>
          <Button
            fullWidth
            variant="secondary"
            onClick={go(() => {
              close();
              router.push("settings");
            })}
          >
            Settings
          </Button>
          <Button fullWidth variant="ghost" onClick={go(onLeave)}>
            Leave game
          </Button>
        </div>
      </Sheet>
      <Modal open={game.sheet === "end"} onClose={close} title="End this run?">
        <p>
          {mode === "daily"
            ? "Your score so far counts on this device and you cannot play today's board again. An unfinished board is not ranked on the leaderboard."
            : "Your score so far is saved as a finished run."}
        </p>
        <div class="mt-stack">
          <Button variant="danger" fullWidth onClick={go(game.end)}>
            End run
          </Button>
          <Button variant="secondary" fullWidth onClick={go(close)}>
            Keep playing
          </Button>
        </div>
      </Modal>
    </>
  );
}
