import { decode, type PictureFrame } from "@repo/duo-protocol/stream";

let latest: PictureFrame | undefined;
let draw: ((frame: PictureFrame) => void) | undefined;
export function watchPicture(match: string, set: (frame: PictureFrame) => void) {
  draw = (frame) => {
    if (frame.matchId === match) set(frame);
  };
  if (latest) draw(latest);
  return () => {
    draw = undefined;
  };
}
export function picture(socket: WebSocket, msg: Record<string, unknown>) {
  const frame = decode(msg.frame);
  if (!frame || typeof msg.serial !== "number") return;
  latest = frame;
  requestAnimationFrame(() => {
    if (frame === latest) draw?.(frame);
    if (socket.readyState === 1) socket.send("seen:" + msg.serial);
  });
  return true;
}
