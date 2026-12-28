export const serviceOrigin = import.meta.env.VITE_DUO_ORIGIN ?? "";
export const publicOrigin = () => serviceOrigin || location.origin;
export const inviteLink = (type: "party" | "join", room: string, secret: string) =>
  publicOrigin() + "/join#" + type + "=" + room + "." + secret;
