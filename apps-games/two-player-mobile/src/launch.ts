import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Share } from "@capacitor/share";
import { environmentError, invitation } from "../../two-player-shared/src/online/Scanner";
import { tvLink } from "../../two-player-shared/src/online/tvLink";
import { id } from "./notifications/time";
export type Target = { tv: string } | { invite: string } | { slug: string } | { error: string };
let waiting: Target | undefined;
let receive: ((t: Target) => void) | undefined;
let previous = "";
let when = 0;
export function offer(t: Target) {
  const key = JSON.stringify(t);
  if (previous === key && Date.now() - when < 5000) return;
  previous = key;
  when = Date.now();
  if (receive) receive(t);
  else waiting = t;
}
export function listen(handler: (t: Target) => void) {
  receive = handler;
  if (waiting) handler(waiting);
  waiting = undefined;
}
export async function register() {
  if (!Capacitor.isNativePlatform()) return;
  if (!navigator.share)
    Object.defineProperty(navigator, "share", {
      value: async ({ url }: ShareData) => {
        if (url) await Share.share({ url });
      },
    });
  await LocalNotifications.addListener(
    "localNotificationActionPerformed",
    ({ notification: n }) => {
      if (n.id === id) offer({ slug: typeof n.extra?.slug === "string" ? n.extra.slug : "" });
    },
  );
  if (!import.meta.env.VITE_DUO_GAMES) return;
  const open = ({ url }: { url: string }) => {
    const tv = tvLink(url);
    if (tv) return offer({ tv });
    const invite = invitation(url);
    if (invite) offer({ invite });
    else {
      const error = environmentError(url);
      if (error) offer({ error });
    }
  };
  await App.addListener("appUrlOpen", open);
  const launch = await App.getLaunchUrl();
  if (launch) open(launch);
}
