import { isContest } from "@repo/duo-protocol/games";
import type { Routes } from "../../shell/routes";
import { useServices } from "../../shell/services";
import { Editor } from "../Options";
import type { Session } from "./session";

export function CreateRoom({
  session: s,
  invite,
  snakes,
  game,
}: Routes["party"] & { session: Session }) {
  const { games } = useServices();
  return (
    <>
      <h1>
        {game
          ? games.find((g) => g.slug === game)?.name
          : snakes
            ? "Snakes & Ladders"
            : s.host
              ? "Create a room"
              : "Join a room"}
      </h1>
      <Editor room={undefined} />
      <p>
        {game && !isContest(game) && game !== "poker" && game !== "snakes-ladders" ? "2" : "2–5"}{" "}
        players · One phone each
      </p>
      <p>
        Play with people you trust. Private games run on our server. Your phones may share network
        addresses.
      </p>
      <button
        type="button"
        class="duo-button duo-button--primary"
        onClick={() => void s.begin(invite)}
      >
        {s.host ? "Create invite" : "Ask to join"}
      </button>
    </>
  );
}
