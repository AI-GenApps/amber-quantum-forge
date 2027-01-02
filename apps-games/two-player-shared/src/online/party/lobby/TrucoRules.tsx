import { type TrucoRules as Rules, trucoRules } from "@repo/duo-protocol/party";
import { random } from "../access";
import type { Session } from "../session";
import { lobbySeats } from "./data";
import { wordsText } from "./messages/words";

/** Which Truco the room plays. Everyone sees it; the host can change it. */
export function TrucoRules({ session: s }: { session: Session }) {
  const room = s.savedRoom;
  const data = room?.current && lobbySeats(room.current);
  const r = room?.roster;
  if (!room || !r || !data) return null;
  const rules: Rules = data.settings.truco ?? "ar";
  return (
    <label class="word-language">
      {wordsText.rules}{" "}
      {s.host ? (
        <select
          value={rules}
          data-testid="room-truco-rules"
          onChange={(e) =>
            room.update({
              type: "editRoom",
              patch: { truco: trucoRules.parse(e.currentTarget.value) },
              requestId: random(),
              authorityEpoch: r.authorityEpoch,
            })
          }
        >
          {trucoRules.options.map((code) => (
            <option key={code} value={code}>
              {wordsText[code]}
            </option>
          ))}
        </select>
      ) : (
        <strong data-testid="room-truco-rules">{wordsText[rules]}</strong>
      )}
    </label>
  );
}
