import { useApp } from "../app/AppContext";

export type PlainRoute =
  | "map"
  | "shop"
  | "champions"
  | "base"
  | "daily"
  | "stats"
  | "settings"
  | "howto"
  | "credits";

/** Navigation helpers that also play the button sound. */
export const useGo = (): { to: (route: PlainRoute) => void; click: () => void } => {
  const { router, feedback } = useApp();
  return {
    to: (route) => {
      feedback.emit("button");
      router.push(route);
    },
    click: () => feedback.emit("button"),
  };
};
