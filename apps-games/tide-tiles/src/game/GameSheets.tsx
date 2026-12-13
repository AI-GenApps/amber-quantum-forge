import { Button } from "@web-games/kit";
import { useState } from "preact/hooks";
import { tileName } from "../a11y/labels";
import { useApp } from "../app/AppContext";
import { Glyph } from "../art/glyphs";
import { AppSheet } from "../components/AppSheet";
import { t } from "../strings";
import { shareText } from "./share";
import type { RunResult } from "./types";

export function MenuSheet({
  open,
  daily,
  onClose,
}: {
  readonly open: boolean;
  readonly daily: boolean;
  readonly onClose: () => void;
}) {
  const { router, session } = useApp();
  const [confirming, setConfirming] = useState(false);
  const close = (): void => {
    setConfirming(false);
    onClose();
  };
  return (
    <AppSheet open={open} onClose={close} title={t("game.menuTitle")} variant="modal">
      {confirming ? (
        <>
          <p class="tt-body">{t("game.restartConfirm")}</p>
          <div class="tt-actions">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirming(false);
                onClose();
                session.restart();
              }}
            >
              {t("game.restartYes")}
            </Button>
          </div>
        </>
      ) : (
        <div class="tt-stack">
          <Button fullWidth onClick={close}>
            {t("game.resume")}
          </Button>
          {daily ? null : (
            <Button fullWidth variant="secondary" onClick={() => setConfirming(true)}>
              {t("game.restart")}
            </Button>
          )}
          <Button fullWidth variant="secondary" onClick={() => router.push("howto")}>
            {t("game.howTo")}
          </Button>
          <Button fullWidth variant="secondary" onClick={() => router.push("settings")}>
            {t("game.settings")}
          </Button>
          <Button fullWidth variant="ghost" onClick={() => router.reset("home")}>
            {t("game.home")}
          </Button>
        </div>
      )}
    </AppSheet>
  );
}

export function ResultSheet({ result }: { readonly result: RunResult }) {
  const { router, session, share, announcer } = useApp();
  const [note, setNote] = useState("");
  const onShare = async (): Promise<void> => {
    const outcome = await share({ title: "Tide Tiles", text: shareText(result) });
    const message = outcome.ok ? t("game.shared") : outcome.cancelled ? "" : t("game.shareFailed");
    setNote(message);
    if (message) announcer.say(message);
  };
  const daily = result.mode === "daily";
  return (
    <AppSheet
      open
      onClose={() => router.reset("home")}
      dismissOnBackdrop={false}
      title={daily ? t("game.overTitleDaily") : t("game.overTitle")}
      variant="modal"
    >
      <div class="tt-result" data-result>
        <div
          class="tt-result-glyph"
          style={{
            "--tt-bg": `var(--tt-tile-${result.tier})`,
            color: `var(--tt-ink-${result.tier})`,
          }}
        >
          <Glyph tier={result.tier} />
        </div>
        <p class="tt-big" data-result-score>
          {result.score.toLocaleString("en-US")}
        </p>
        <p class="tt-body">{t("game.overBody", { score: result.score.toLocaleString("en-US") })}</p>
        {result.newBest ? <p class="tt-badge">{t("game.overBest")}</p> : null}
        <p class="tt-muted">
          {t("game.overTier", { name: tileName(result.tier) })} ·{" "}
          {t("game.overSwipes", { count: result.swipes })}
        </p>
        <p class="tt-note" role="status">
          {note}
        </p>
      </div>
      <div class="tt-stack">
        {daily ? (
          <Button fullWidth onClick={() => router.replace("daily")}>
            {t("screen.daily.title")}
          </Button>
        ) : (
          <Button fullWidth onClick={() => session.restart()}>
            {t("game.playAgain")}
          </Button>
        )}
        <Button fullWidth variant="secondary" onClick={() => void onShare()}>
          {t("game.share")}
        </Button>
        <Button fullWidth variant="ghost" onClick={() => router.reset("home")}>
          {t("game.home")}
        </Button>
      </div>
    </AppSheet>
  );
}

export function WinSheet({ onKeep }: { readonly onKeep: () => void }) {
  const { router } = useApp();
  return (
    <AppSheet open onClose={onKeep} title={t("game.winTitle")} variant="modal">
      <div class="tt-result">
        <div
          class="tt-result-glyph"
          style={{ "--tt-bg": "var(--tt-tile-10)", color: "var(--tt-ink-10)" }}
        >
          <Glyph tier={10} />
        </div>
        <p class="tt-body">{t("game.winBody")}</p>
      </div>
      <div class="tt-stack">
        <Button fullWidth onClick={onKeep}>
          {t("game.winKeep")}
        </Button>
        <Button fullWidth variant="ghost" onClick={() => router.reset("home")}>
          {t("game.winFinish")}
        </Button>
      </div>
    </AppSheet>
  );
}
