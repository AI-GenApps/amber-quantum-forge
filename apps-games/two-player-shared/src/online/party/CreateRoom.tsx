import { isContest } from "@repo/duo-protocol/games";
import { fill } from "../../i18n";
import type { Routes } from "../../shell/routes";
import { useServices } from "../../shell/services";
import { Editor } from "../Options";
import { partyText } from "./messages/party";
import type { Session } from "./session";

export function CreateRoom({
  session: s,
  invite,
  snakes,
  game,
}: Routes["party"] & { session: Session }) {
  const { games } = useServices();
  const entry = games.find((g) => g.slug === game);
  return (
    <>
      <h1>
        {game
          ? entry?.name
          : snakes
            ? partyText.snakes
            : s.host
              ? partyText.createRoom
              : partyText.joinRoom}
      </h1>
      <Editor room={undefined} />
      <p>
        {fill(partyText.onePhoneEach, {
          players: entry?.roomOnly
            ? "2–" + entry.maxPlayers
            : game && !isContest(game) && game !== "poker" && game !== "snakes-ladders"
              ? "2"
              : "2–5",
        })}
      </p>
      <p>{partyText.trust}</p>
      <button
        type="button"
        class="duo-button duo-button--primary"
        onClick={() => void s.begin(invite)}
      >
        {s.host ? partyText.createInvite : partyText.askToJoin}
      </button>
    </>
  );
}
