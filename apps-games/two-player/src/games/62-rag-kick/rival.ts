import { type AvatarView, FIELD_W } from "@web-games/two-player-core/games/62-rag-kick";

/**
 * The core gives the rival avatar in the rival's own frame (it hops toward +x there). This seat
 * draws one field, so the rival is turned into it: x mirrored, its hop direction and leg reversed.
 */
export const inMyFrame = (rival: AvatarView): AvatarView => ({
  ...rival,
  x: FIELD_W - rival.x,
  wdir: 0 - rival.wdir,
});
