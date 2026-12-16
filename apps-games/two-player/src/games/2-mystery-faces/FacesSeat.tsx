import type {
  DeductionAction,
  DeductionView,
} from "@web-games/two-player-core/games/2-mystery-faces";
import type { SeatProps } from "../../catalog";
import { sideName } from "../../shell/SeatOverlay";
import { useOneFinger } from "./oneFinger";
import { BotPanel, Cover, Reveal } from "./Panels";
import { Play } from "./Play";
import "./mysteryFaces.css";

type Props = SeatProps<DeductionView, DeductionAction>;
type Face = "over" | "bot" | "cover" | "play";

/** What this half may show: both faces once decided, else the bot's status, a cover, or the game. */
export const faceOf = ({ view, seat, mode, isBot }: Props): Face => {
  if (view.phase === "over") return "over";
  if (isBot) return "bot";
  if (mode === "friend" && view.turn !== seat) return "cover";
  return "play";
};

const overText = (props: Props): string => {
  const { view, seat } = props;
  if (view.winner === null || view.guess === null) return "Round over";
  const guessedRight = view.guess.seat === view.winner;
  if (view.winner === seat) return guessedRight ? "You found their face!" : "They guessed wrong";
  return view.guess.seat === seat ? "Wrong guess" : "They found your face";
};

/** The card sizes for a seat's region: the 5 by 6 grid leaves room for the header and the buttons. */
export const cardSize = (width: number, height: number): { w: number; h: number } => ({
  w: Math.max(40, Math.min(70, Math.floor((width - 24 - 16) / 5))),
  h: Math.max(30, Math.min(54, Math.floor((height - 40 - 64 - 16 - 20) / 6))),
});

/** One seat of Mystery Faces. In a friend match only the seat to move shows anything private. */
export function FacesSeat(props: Props) {
  const { seat, view, phase, isBot, submit, size, feel, reducedMotion, mode } = props;
  const finger = useOneFinger();
  const face = faceOf(props);
  const rival = seat === "p1" ? "p2" : "p1";
  const { w, h } = cardSize(size.width, size.height);
  const mine = phase === "playing" && view.turn === seat && !isBot && face === "play";
  return (
    <div
      class={`mf${reducedMotion ? " mf--still" : ""}`}
      data-testid={`mf-${seat}`}
      data-face={face}
      data-phase={view.phase}
      onPointerDown={finger.onPointerDown}
    >
      {face === "play" ? (
        <Play
          key={`${view.turn}|${view.phase}|${view.asked.length}`}
          seat={seat}
          view={view}
          mine={mine}
          submit={submit}
          feel={feel}
          cardW={w}
          cardH={h}
          ignore={finger.ignore}
          rivalName={sideName(mode, rival)}
        />
      ) : null}
      {face === "cover" ? <Cover seat={seat} name={sideName(mode, view.turn)} /> : null}
      {face === "bot" ? <BotPanel seat={seat} view={view} /> : null}
      {face === "over" ? (
        <div class="mf-over" data-testid={`mf-over-${seat}`}>
          <p class="mf-status mf-status--big" data-testid={`mf-status-${seat}`}>
            {overText(props)}
          </p>
          <Reveal
            seat={seat}
            view={view}
            names={{ you: sideName(mode, seat), rival: sideName(mode, rival) }}
          />
        </div>
      ) : null}
    </div>
  );
}
