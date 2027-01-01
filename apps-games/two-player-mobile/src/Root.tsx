import { Suspense } from "preact/compat";
import { useCallback, useEffect, useState } from "preact/hooks";
import { App } from "../../two-player-shared/src/app";
import { lazy } from "../../two-player-shared/src/i18n/lazy";
import { mobileText } from "../../two-player-shared/src/messages/mobile";
import { TabTransition } from "../../two-player-shared/src/motion/TabTransition";
import type { AppServices } from "../../two-player-shared/src/shell/services";
import { installChecks } from "./compatibility";
import { listen, type Target } from "./launch";
import { Notice } from "./Notice";
import { Reminder } from "./notifications/Reminder";
import { Welcome, welcomeKey } from "./onboarding/Welcome";

const ChooseRoom = lazy(() =>
  import("../../two-player-shared/src/online/party/ShowTv").then((m) => ({
    default: m.ChooseRoom,
  })),
);
export function Root({ services: s }: { services: AppServices }) {
  const [tv, screen] = useState<string>();
  const [notice, notify] = useState<{ message: string; url?: string }>();
  const [welcome, show] = useState(
    () => s.router.current.name === "home" && localStorage.getItem(welcomeKey) !== "done",
  );
  const finish = useCallback(() => {
    localStorage.setItem(welcomeKey, "done");
    show(false);
  }, []);
  useEffect(() => {
    const invalidate = installChecks((url) => {
      if (!["party", "online"].includes(s.router.current.name)) return;
      s.router.reset("home");
      notify({ message: mobileText.updateToJoin, url });
    });
    let pending: Target | undefined;
    const open = (target: Target) => {
      if ("tv" in target) return screen(target.tv);
      if (["play", "party", "online"].includes(s.router.current.name)) {
        pending = target;
        return;
      }
      if ("error" in target) return notify({ message: target.error });
      finish();
      s.router.reset("home");
      if ("invite" in target) {
        if (target.invite.startsWith("party="))
          s.router.push("party", { invite: target.invite.slice(6) });
        else s.router.push("online", { invite: target.invite });
      } else if (s.games.some((g) => g.slug === target.slug))
        s.router.push("card", { slug: target.slug });
    };
    listen(open);
    const unsubscribe = s.router.subscribe((screen) => {
      invalidate();
      if (pending && screen.name === "home") {
        const next = pending;
        pending = undefined;
        queueMicrotask(() => open(next));
      }
    });
    return () => {
      invalidate();
      unsubscribe();
    };
  }, [s, finish]);
  s.Motion = TabTransition;
  s.ResultAction = Reminder;
  s.SettingsExtras = () => (
    <>
      <button
        type="button"
        class="duo-button"
        onClick={() => {
          s.router.reset("home");
          localStorage.removeItem(welcomeKey);
          show(true);
        }}
      >
        {mobileText.replay}
      </button>
      <Reminder />
    </>
  );
  return (
    <>
      {welcome ? <Welcome services={s} finish={finish} /> : <App services={s} />}
      {tv && (
        <Suspense fallback={null}>
          <ChooseRoom key={tv} code={tv} close={() => screen(undefined)} />
        </Suspense>
      )}
      {notice && <Notice {...notice} close={() => notify(undefined)} />}
    </>
  );
}
