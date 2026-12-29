import type {
  DeductionAction,
  DeductionView,
} from "@web-games/two-player-core/games/2-mystery-faces";
import type { SeatProps } from "../../catalog";
import { sideName } from "../../shell/seats";
import { useOneFinger } from "./oneFinger";
import { BotPanel, Cover, Reveal } from "./Panels";
import { Play } from "./Play";
import "./mysteryFaces.css";

type Props = SeatProps<DeductionView, DeductionAction>;
type Face = "over" | "bot" | "cover" | "play";

/** What this half may show: both faces once decided, else the bot's status, a cover, or the game. */
const faceOf = ({ view, seat, mode, isBot, online }: Props): Face => {
  if (view.phase === "over") return "over";
  if (isBot) return "bot";
  if (online !== true && mode === "friend" && view.turn !== seat) return "cover";
  return "play";
};

const overText = (props: Props): string => {
  const { view, mode } = props;
  const { winner, guess } = view;
  if (winner === null || guess === null) return "Round over";
  if (guess.seat !== winner) return `${sideName(mode, guess.seat)} guessed wrong`;
  const name = sideName(mode, winner);
  if (name === "You") return "You found their face!";
  if (mode === "bot") return "Bot found your face";
  if (props.online) return `${name} found your face!`;
  return `${name} found ${sideName(mode, winner === "p1" ? "p2" : "p1")}'s face!`;
};

const SHORT_HEIGHT = 440;

/**
 * The card sizes for a seat's region. A short half lays the faces out six across and five down,
 * with the buttons up in the header row, so the cards are as large as the half allows.
 */
const cardSize = (width: number, height: number): { w: number; h: number; short: boolean } => {
  const short = height < SHORT_HEIGHT;
  const columns = short ? 6 : 5;
  const room = short ? height - 76 : height - 40 - 64 - 16 - 20;
  const span = short ? width - 28 : width - 24 - 16;
  return {
    w: Math.max(40, Math.min(short ? 64 : 70, Math.floor(span / columns))),
    h: Math.max(30, Math.min(short ? 60 : 54, Math.floor(room / (30 / columns)))),
    short,
  };
};

/** One seat of Mystery Faces. In a friend match only the seat to move shows anything private. */
export function FacesSeat(props: Props) {
  const { seat, view, phase, isBot, submit, size, feel, reducedMotion, mode } = props;
  const finger = useOneFinger();
  const face = faceOf(props);
  const rival = seat === "p1" ? "p2" : "p1";
  const { w, h, short } = cardSize(size.width, size.height);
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
          online={props.online === true}
          mine={mine}
          submit={submit}
          feel={feel}
          cardW={w}
          cardH={h}
          short={short}
          ignore={finger.ignore}
          rivalName={sideName(mode, rival)}
        />
      ) : null}
      {face === "cover" ? <Cover seat={seat} name={sideName(mode, view.turn)} /> : null}
      {face === "bot" ? <BotPanel seat={seat} view={view} /> : null}
      {face === "over" ? (
        <div class="mf-over" data-testid={`mf-over-${seat}`}>
          <p
            class="mf-status mf-status--big duo-hud duo-hud--inline"
            data-testid={`mf-status-${seat}`}
          >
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
