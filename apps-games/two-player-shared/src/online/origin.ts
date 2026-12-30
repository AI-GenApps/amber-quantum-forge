export const serviceOrigin = import.meta.env.VITE_DUO_ORIGIN ?? "";
export const publicOrigin = () => serviceOrigin || location.origin;
export const inviteLink = (type: "party" | "join", room: string, secret: string) =>
  publicOrigin() + "/join#" + type + "=" + room + "." + secret;

export const mobileRooms: {
  cast?: () => Promise<import("./cast/sender").Sender>;
  check?: (type: "join" | "party", invite?: string) => Promise<(res: Response) => Promise<void>>;
} = {};
