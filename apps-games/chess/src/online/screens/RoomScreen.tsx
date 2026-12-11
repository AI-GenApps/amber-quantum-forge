import { Button, Card, Screen, Toast, useToast } from "@web-games/kit";
import { useEffect, useRef, useState } from "preact/hooks";
import { useApp } from "../../app/AppContext";
import { useSignalValue } from "../../app/hooks";
import type { OnlineRoomRoute } from "../../app/routes";
import { Backdrop } from "../../components/Backdrop";
import { Icon } from "../../components/icons";
import { ScreenHeader } from "../../components/ScreenHeader";
import { t } from "../../strings";
import { controlLabel, modeLabel, toWireControl } from "../format";
import { inviteContent } from "../lobby";
import { ApiError } from "../net/http";

type JoinProblem = "not-found" | "unavailable" | "own" | "failed";

const problemOf = (error: unknown): JoinProblem => {
  if (!(error instanceof ApiError)) return "failed";
  if (error.code === "chess_room_not_found") return "not-found";
  if (error.code === "chess_room_unavailable") return "unavailable";
  if (error.code === "chess_own_room") return "own";
  return "failed";
};

const PROBLEM_COPY = {
  "not-found": "online.room.notFound",
  unavailable: "online.room.unavailable",
  own: "online.room.own",
  failed: "online.room.failed",
} as const;

/** A guest joining a room by code. */
function GuestJoin({ code }: { readonly code: string }) {
  const { router, online } = useApp();
  const [problem, setProblem] = useState<JoinProblem | null>(null);
  useEffect(() => {
    let alive = true;
    online.api
      .joinRoom(code)
      .then(({ match }) => alive && router.replace("onlineGame", { matchId: match.id }))
      .catch((error: unknown) => alive && setProblem(problemOf(error)));
    return () => {
      alive = false;
    };
  }, [online, router, code]);
  return (
    <>
      {problem === null ? (
        <p class="ch-muted" role="status" data-room-joining={code}>
          {t("online.room.joining")}
        </p>
      ) : (
        <Card tone="raised">
          <p class="ch-body" role="alert" data-room-problem={problem}>
            {t(PROBLEM_COPY[problem])}
          </p>
          <Button variant="secondary" onClick={() => router.pop()}>
            {t("common.back")}
          </Button>
        </Card>
      )}
    </>
  );
}

/** The host waiting for a friend: code, share, copy, cancel. */
function HostWaiting({ route }: { readonly route: Extract<OnlineRoomRoute, { role: "host" }> }) {
  const { router, online, share } = useApp();
  const host = useRef(online.roomHost());
  const state = useSignalValue(host.current.state);
  const toast = useToast();

  useEffect(() => {
    void host.current.create(toWireControl(route.control), route.rated);
    return () => {
      // Leaving without a game closes the room so nobody joins an empty table later.
      void host.current.cancel();
      host.current.dispose();
    };
  }, [route]);
  useEffect(() => {
    if (state.matchId !== null) router.replace("onlineGame", { matchId: state.matchId });
  }, [state.matchId, router]);

  const { room } = state;
  const leave = async (): Promise<void> => {
    await host.current.cancel();
    router.pop();
  };
  const copy = async (): Promise<void> => {
    if (room === null) return;
    try {
      await globalThis.navigator.clipboard.writeText(room.code);
      toast.show(t("online.room.copied"), "success");
    } catch {
      toast.show(t("online.room.codeIs", { code: room.code }));
    }
  };
  if (state.errorCode !== null || state.closed !== null) {
    return (
      <Card tone="raised">
        <p class="ch-body" role="alert" data-room-problem={state.closed ?? "create"}>
          {state.closed !== null ? t("online.room.closed") : t("online.room.createFailed")}
        </p>
        <Button variant="secondary" onClick={() => router.pop()}>
          {t("common.back")}
        </Button>
      </Card>
    );
  }
  if (room === null) {
    return (
      <p class="ch-muted" role="status">
        {t("online.room.joining")}
      </p>
    );
  }
  return (
    <>
      <Card tone="raised">
        <p class="ch-subtitle">{t("online.room.waitingTitle")}</p>
        <p class="ch-body">{t("online.room.waitingBody")}</p>
        <p class="ch-room-code" data-room-code={room.code}>
          {room.code}
        </p>
        <p class="ch-muted">
          {t("online.room.timeLine", {
            control: controlLabel(room.timeControl),
            mode: modeLabel(room.rated),
          })}
        </p>
      </Card>
      <div class="ch-stack">
        <Button
          variant="primary"
          size="large"
          fullWidth
          onClick={() =>
            void share(
              inviteContent(
                room,
                online.inviteOrigin,
                t("online.room.shareTitle"),
                t("online.room.shareText", { code: room.code }),
              ),
            )
          }
        >
          <Icon name="share" /> {t("online.room.share")}
        </Button>
        <Button variant="secondary" fullWidth onClick={() => void copy()}>
          <Icon name="copy" /> {t("online.room.copy")}
        </Button>
        <Button variant="ghost" fullWidth onClick={() => void leave()}>
          {t("online.room.cancel")}
        </Button>
      </div>
      {toast.toast === null ? null : (
        <Toast message={toast.toast.message} tone={toast.toast.tone} onDismiss={toast.dismiss} />
      )}
    </>
  );
}

export function RoomScreen({ route }: { readonly route: OnlineRoomRoute }) {
  return (
    <Screen name="online-room" class="ch-screen ch-lobby">
      <Backdrop slot="backdrop-parlor" />
      <ScreenHeader
        title={route.role === "host" ? t("online.room.createTitle") : t("online.room.joining")}
      />
      {route.role === "host" ? <HostWaiting route={route} /> : <GuestJoin code={route.code} />}
    </Screen>
  );
}
