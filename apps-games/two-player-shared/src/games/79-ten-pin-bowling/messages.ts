import { messages } from "../../i18n";

export const text = messages("games/79-ten-pin-bowling/messages", {
  rollOff: "Roll-off {n} of 3",
  frameShort: "F{frame}/{frames} · Roll {roll}",
  frame: "Frame {frame} of {frames}  Roll {roll}",
  strike: "Strike!",
  spare: "Spare!",
  gutter: "Gutter ball",
  noPins: "No pins",
  pins: { one: "{count} pin", other: "{count} pins" },
  theirResult: "{name}: {result}",
  rolling: "Rolling",
  swipeFaster: "Swipe up, a bit faster",
  press: "Press, then swipe up",
  lane: "Bowling lane: {pins}",
  theirLane: "{name}'s lane",
  yourLane: "Your lane",
});
