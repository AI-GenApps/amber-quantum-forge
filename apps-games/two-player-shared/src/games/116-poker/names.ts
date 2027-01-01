import { seatText } from "../../shell/messages/seats";
import { text } from "./messages";

/** The name of a player the rules made up: the person, a side or a bot. */
export const playerName = (name: string): string =>
  (
    ({
      You: seatText.you,
      Red: seatText.red,
      Blue: seatText.blue,
      ...text.bots,
    }) as Readonly<Record<string, string>>
  )[name] ?? name;

export const handName = (label = ""): string =>
  (text.hands as Readonly<Record<string, string>>)[label] ?? label;
