import { type ContentLanguage, contentLanguage } from "@repo/duo-protocol/party";
import { LANGUAGES } from "../../../shell/settings";
import { random } from "../access";
import type { Session } from "../session";
import { lobbySeats } from "./data";
import { wordsText } from "./messages/words";

/** The language of the room's secret words. Everyone sees it; the host can change it. */
export function WordLanguage({ session: s }: { session: Session }) {
  const room = s.savedRoom;
  const data = room?.current && lobbySeats(room.current);
  const r = room?.roster;
  if (!room || !r || !data) return null;
  const content: ContentLanguage = data.settings.content ?? "en";
  return (
    <label class="word-language">
      {wordsText.words}{" "}
      {s.host ? (
        <select
          value={content}
          onChange={(e) =>
            room.update({
              type: "editRoom",
              patch: { content: contentLanguage.parse(e.currentTarget.value) },
              requestId: random(),
              authorityEpoch: r.authorityEpoch,
            })
          }
        >
          {LANGUAGES.map(([code, label]) => (
            <option key={code} value={code} lang={code}>
              {label}
            </option>
          ))}
        </select>
      ) : (
        <strong lang={content}>{LANGUAGES.find(([code]) => code === content)![1]}</strong>
      )}
    </label>
  );
}
