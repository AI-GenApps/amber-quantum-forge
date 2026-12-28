import type { Seat } from "@web-games/two-player-core";
import { PALETTE } from "../../theme";

/** Seat 1 is coral and seat 2 blue, the same as the score badges in the centre strip. */
export const SEAT_COLOUR: Readonly<Record<Seat, string>> = {
  p1: PALETTE.coral,
  p2: "#4F9DFF",
};

/** Cash Grab's own table colours: warm wood, a darker rim, gold coins, green notes. */
export const CASH = {
  felt: "#6A4531",
  feltDark: "#573624",
  rim: "#3A2417",
  grain: "#7A5340",
  gold: "#F2B93B",
  goldDark: "#B8801F",
  goldLight: "#FFE08A",
  note: "#4FA66B",
  noteDark: "#2F7048",
  noteLight: "#8FD3A2",
  steel: "#2A2D4E",
  steelLight: "#454A7A",
} as const;
