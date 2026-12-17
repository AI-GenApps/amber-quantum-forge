import { TIME_PRESETS, timeControlKey } from "@web-games/chess-core";
import { Button, Card, Screen, Toggle } from "@web-games/kit";
import { useEffect, useRef, useState } from "preact/hooks";
import { useApp } from "../../app/AppContext";
import { useSignalValue } from "../../app/hooks";
import { Backdrop } from "../../components/Backdrop";
import { Icon } from "../../components/icons";
import { ScreenHeader } from "../../components/ScreenHeader";
import { t } from "../../strings";
import { AppSheet } from "../../ui/AppSheet";
import { controlLabel, modeLabel, toWireControl } from "../format";
import { parseRoomCode } from "../lobby";
import { AccountPanel, RestoreProfile } from "./AccountPanel";
import { ActiveGames } from "./ActiveGames";
import { CreateRoomSheet } from "./CreateRoomSheet";
import { UsernameSheet } from "./UsernameSheet";

/** How long a sign-in may take before the lobby says so; quicker ones show no message at all. */
const SIGNING_IN_DELAY_MS = 400;

/** True once `active` has held for `ms`; a quick change never shows. */
const useAfterDelay = (active: boolean, ms: number): boolean => {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!active) {
      setLate(false);
      return undefined;
    }
    const timer = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(timer);
  }, [active, ms]);
  return active && late;
};

export function LobbyScreen({ joinCode }: { readonly joinCode?: string | undefined }) {
  const { router, online } = useApp();
  const profile = useSignalValue(online.profile);
  const account = useSignalValue(online.account.state);
  const search = useRef(online.search());
  const searching = useSignalValue(search.current.state);
  const [rated, setRated] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [nicknameOpen, setNicknameOpen] = useState(false);
  const [code, setCode] = useState("");
  const [codeProblem, setCodeProblem] = useState(false);
  const invite = joinCode === undefined ? null : parseRoomCode(joinCode);

  useEffect(() => {
    // Reads the stored account kind (no request), so the wait message knows who is signing in.
    void online.account.hydrate();
    if (online.configured) void online.loadProfile();
  }, [online]);
  useEffect(() => () => search.current.dispose(), []);
  useEffect(() => {
    if (searching.phase === "matched" && searching.matchId !== null) {
      router.replace("onlineGame", { matchId: searching.matchId });
    }
  }, [searching.phase, searching.matchId, router]);

  // A profile that is already known (earlier in this session) stays on screen while the session
  // refreshes; only a missing one waits, and only after a moment.
  const known = profile.profile !== null;
  const ready = known && profile.status !== "error";
  const waiting = !known && profile.status !== "error";
  const showWaiting = useAfterDelay(waiting, SIGNING_IN_DELAY_MS);
  const needsNickname = ready && profile.needsNickname;
  const kind = profile.profile?.account?.kind ?? account.kind;
  const join = (): void => {
    const parsed = parseRoomCode(code);
    setCodeProblem(parsed === null);
    if (parsed !== null) router.push("onlineRoom", { role: "guest", code: parsed });
  };

  return (
    <Screen name="online" class="ch-screen ch-lobby">
      <Backdrop slot="backdrop-parlor" />
      <ScreenHeader title={t("online.title")} />
      {!online.configured ? (
        <Card tone="raised">
          <p class="ch-body" data-online-unconfigured="true">
            {t("online.unconfigured")}
          </p>
        </Card>
      ) : profile.status === "error" ? (
        <Card tone="raised">
          <p class="ch-body" role="alert" data-online-error="true">
            {t("online.signInFailed")}
          </p>
          {profile.errorCode !== null ? (
            <p class="ch-muted" data-online-error-code={profile.errorCode}>
              {profile.errorCode}
            </p>
          ) : null}
          <Button variant="primary" onClick={() => void online.loadProfile()}>
            {t("online.retry")}
          </Button>
        </Card>
      ) : !ready || profile.profile === null ? (
        showWaiting ? (
          <p class="ch-muted" role="status" data-online-loading="true">
            {t(account.kind === "guest" ? "online.signingInGuest" : "online.signingIn")}
          </p>
        ) : null
      ) : (
        <>
          <Card tone="raised">
            <div class="ch-lobby-profile" data-online-profile={profile.profile.nickname}>
              <div>
                <p class="ch-subtitle ch-lobby-name">{profile.profile.nickname}</p>
                <p class="ch-muted" data-online-rating={profile.profile.rating}>
                  {t("online.profile", {
                    rating: profile.profile.rating,
                    games: profile.profile.games,
                  })}
                  {profile.profile.provisional ? ` · ${t("online.provisional")}` : ""}
                </p>
              </div>
              <Button variant="ghost" size="small" onClick={() => setNicknameOpen(true)}>
                {t("online.username.change")}
              </Button>
            </div>
          </Card>
          <ActiveGames key={profile.profile.uid} enabled={ready} />
          <AccountPanel variant="lobby" />
          {invite === null ? null : (
            <Card tone="raised">
              <p class="ch-subtitle">{t("online.room.inviteTitle")}</p>
              <p class="ch-body" data-online-invite={invite}>
                {t("online.room.inviteBody", { code: invite })}
              </p>
              <Button
                variant="primary"
                fullWidth
                onClick={() => router.push("onlineRoom", { role: "guest", code: invite })}
              >
                {t("online.room.joinButton")}
              </Button>
            </Card>
          )}
          <h2 class="ch-eyebrow">{t("online.quick")}</h2>
          <p class="ch-muted">{t("online.quickHelp")}</p>
          <p class="ch-muted" data-opponents-note="true">
            {t("online.opponentsNote")}
          </p>
          <div class="ch-group">
            <Toggle label={t("online.rated")} checked={rated} onChange={setRated} />
          </div>
          <div class="ch-quick-grid" data-quick-grid="true">
            {TIME_PRESETS.map((preset) => {
              const key = timeControlKey(preset);
              return (
                <button
                  key={key}
                  type="button"
                  class="ch-side ch-time-choice ch-quick"
                  data-quick={key}
                  disabled={needsNickname}
                  aria-label={t("time.presetLabel", {
                    minutes: preset.baseMs / 60_000,
                    increment: preset.incMs / 1000,
                  })}
                  onClick={() => void search.current.start(toWireControl(preset), rated)}
                >
                  {key}
                </button>
              );
            })}
          </div>
          {searching.phase === "expired" ? (
            <p class="ch-note" role="status" data-search-note="expired">
              {t("online.noOpponent")}
            </p>
          ) : searching.phase === "error" ? (
            <p class="ch-error" role="alert" data-search-note="error">
              {t("online.searchFailed")}
            </p>
          ) : null}
          <h2 class="ch-eyebrow">{t("online.friends")}</h2>
          <Button
            variant="secondary"
            size="large"
            fullWidth
            disabled={needsNickname}
            onClick={() => setCreateOpen(true)}
          >
            <Icon name="people" /> {t("online.room.create")}
          </Button>
          <label class="ch-field">
            <span class="ch-field-label">{t("online.room.codeLabel")}</span>
            <span class="ch-join-row">
              <input
                class="ch-field-input ch-text-input"
                type="text"
                data-room-code-input="true"
                autoCapitalize="characters"
                autoComplete="off"
                spellcheck={false}
                value={code}
                onInput={(event) => {
                  setCode(event.currentTarget.value);
                  setCodeProblem(false);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") join();
                }}
              />
              <Button variant="secondary" disabled={needsNickname} onClick={join}>
                {t("online.room.joinButton")}
              </Button>
            </span>
          </label>
          {codeProblem ? (
            <p class="ch-error" role="alert" data-room-code-error="true">
              {t("online.room.invalidCode")}
            </p>
          ) : null}
          <CreateRoomSheet
            open={createOpen}
            onClose={() => setCreateOpen(false)}
            onCreate={(control, roomRated) => {
              setCreateOpen(false);
              router.push("onlineRoom", { role: "host", control, rated: roomRated });
            }}
          />
          <UsernameSheet
            open={needsNickname || nicknameOpen}
            initial={needsNickname ? "" : profile.profile.nickname}
            kind={kind}
            onSave={async (nickname) => {
              await online.setNickname(nickname);
              setNicknameOpen(false);
            }}
            onClose={() => (needsNickname ? router.pop() : setNicknameOpen(false))}
            extra={needsNickname ? <RestoreProfile /> : undefined}
          />
        </>
      )}
      <AppSheet
        open={searching.phase === "searching"}
        onClose={() => void search.current.cancel()}
        title={t("online.searching")}
        variant="modal"
        dismissOnBackdrop={false}
      >
        <p class="ch-body" role="status" data-searching="true">
          {searching.ticket === null
            ? t("online.searching")
            : t("online.searchingBody", {
                control: controlLabel(searching.ticket.timeControl),
                mode: modeLabel(searching.ticket.rated),
              })}
        </p>
        <div class="ch-actions">
          <Button variant="secondary" onClick={() => void search.current.cancel()}>
            {t("online.searchCancel")}
          </Button>
        </div>
      </AppSheet>
    </Screen>
  );
}
