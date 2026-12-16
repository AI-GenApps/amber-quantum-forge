import { core } from "@web-games/two-player-core/games/2-mystery-faces";
import { defineGame } from "../../catalog";
import { FacesSeat } from "./FacesSeat";

/** Mystery Faces: pick a secret face, ask yes or no questions about the rival's and guess it first. */
export const game = defineGame({ core, Seat: FacesSeat });
export { FacesSeat } from "./FacesSeat";
export default game;
