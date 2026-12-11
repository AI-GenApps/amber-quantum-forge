import { coordinate, formatClock, LOW_TIME_MS, pgnShareText } from "@web-games/chess-core";
import { Button, IconButton, Screen } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import { colorTitle } from "../../a11y/labels";
import { useApp } from "../../app/AppContext";
import { useSettingsView } from "../../app/hooks";
import { PlayBoard } from "../../board/PlayBoard";
import { resolveBoardStyle } from "../../board/themes";
import { Backdrop } from "../../components/Backdrop";
import { Icon } from "../../components/icons";
import { ConfirmSheet } from "../../game/GameSheets";
import { MoveList } from "../../game/MoveList";
import { PlayerPanel } from "../../game/PlayerPanel";
import { t } from "../../strings";
import { colorNumber } from "../board-view";
import { remainingOf } from "../clock";
import { otherColor } from "../match-state";
import type { WireColor } from "../wire";
import { ChatSheet } from "./ChatSheet";
import { ConnectionBanner } from "./ConnectionBanner";
import { OnlineResultSheet } from "./OnlineResultSheet";
import { OnlineTools } from "./OnlineTools";
import { bannerLine, linkNotice, linkText, nameOf, resultTitle } from "./status";
import { useGameSignals } from "./useGameSignals";
import { useOnlineGame } from "./useOnlineGame";

type Pending = "resign" | "abort" | "draw" | "leave" | "chat" | null;

export function OnlineGameScreen({ matchId }: { readonly matchId: string }) {
  const env = useApp();
  const { router, feedback } = env;
  const settings = useSettingsView();
  const { session, state, board, slide, now } = useOnlineGame(matchId);
  const { match, pending: moveInFlight } = state;
  const [pending, setPending] = useState<Pending>(null);
  const [resultOpen, setResultOpen] = useState(false);
  const [manualFlip, setManualFlip] = useState(false);
  const style = resolveBoardStyle(settings.boardTheme, settings.pieceSet, settings.highContrast);
  const active = match !== null && match.status === "active";
  const finished = match !== null && match.status !== "active";
  useGameSignals(match, feedback, env.announcer);

  useEffect(() => {
    if (finished) setResultOpen(true);
  }, [finished]);
  useEffect(() => {
    if (state.nextMatchId !== null && state.nextMatchId !== matchId) {
      router.replace("onlineGame", { matchId: state.nextMatchId });
    }
  }, [state.nextMatchId, matchId, router]);
  useEffect(() => {
    if (!active) return undefined;
    return router.pushBackInterceptor(() => {
      setPending("leave");
      return true;
    });
  }, [active, router]);

  const me: WireColor = match?.yourColor ?? "white";
  const bottom: WireColor = (me === "black") !== manualFlip ? "black" : "white";
  const top = otherColor(bottom);
  const link = linkNotice(state);

  const panel = (position: "top" | "bottom", color: WireColor) => {
    if (match === null || board === null) return <div class={`ch-panel ch-panel-${position}`} />;
    const left = remainingOf(match.clock, color, now);
    const player = match[color];
    return (
      <PlayerPanel
        position={position}
        color={colorNumber(color)}
        name={player.nickname}
        sub={t("og.sub", { side: colorTitle(colorNumber(color)), rating: player.rating })}
        active={active && match.turn === color}
        captured={{ position: board.position, style }}
        clock={left === null ? null : formatClock(left)}
        clockLabel={undefined}
        low={left !== null && left < LOW_TIME_MS}
      />
    );
  };

  const fatal = state.fatal !== null && match === null;
  const offered = match !== null && me !== null && match.drawOfferBy === otherColor(me);
  const sentOffer = match !== null && match.drawOfferBy === me;
  const lastChat = match?.chat.at(-1);
  const heard = lastChat !== undefined && lastChat.by !== me ? lastChat : null;
  const closeSheet = (): void => setPending(null);
  const share = async (): Promise<void> => {
    // The finished game's PGN is built by the server when it ends.
    const wire = await env.online.api.match(matchId).catch(() => null);
    if (wire !== null)
      await env.share({ title: t("share.pgnTitle"), text: pgnShareText(wire.pgn) });
  };

  return (
    <Screen name="online-game" class="ch-screen ch-game ch-online-game">
      <Backdrop slot="backdrop-parlor" />
      <div class="ch-game-grid">
        <header class="ch-game-bar">
          <IconButton
            label={t("common.back")}
            onClick={() => (active ? setPending("leave") : router.pop())}
          >
            <Icon name="back" />
          </IconButton>
          <h1 class="ch-game-title">{t("og.title")}</h1>
          <span class="ch-chip" data-rated={match?.rated ? "true" : "false"}>
            {match?.rated ? t("game.rated") : t("game.casual")}
          </span>
        </header>
        {panel("top", top)}
        {board === null ? (
          <div class="ch-board-frame ch-board-loading" aria-busy="true" />
        ) : (
          <PlayBoard
            position={board.position}
            legal={board.legal}
            selectableColor={board.legal.length > 0 ? colorNumber(me) : null}
            flipped={bottom === "black"}
            lastMove={board.lastMove}
            checkSquare={board.checkSquare}
            hintFrom={null}
            hintArrow={null}
            slide={slide}
            resetKey={`${match?.moves.length ?? 0}:${moveInFlight === null ? 0 : 1}`}
            onMove={(move) => {
              session.play(coordinate(move));
            }}
          />
        )}
        {panel("bottom", bottom)}
        <div class="ch-game-status">
          <ConnectionBanner notice={link} text={linkText(state, now)} />
          <div
            class="ch-banner ch-game-banner"
            data-banner={active ? "playing" : "over"}
            data-turn={active && me !== null ? (match?.turn === me ? "mine" : "theirs") : "none"}
            data-online-banner="true"
          >
            <span class="ch-banner-text">
              {bannerLine(state, now, match === null ? "" : resultTitle(match))}
            </span>
            {finished && !resultOpen ? (
              <Button size="small" variant="secondary" onClick={() => setResultOpen(true)}>
                {t("game.showResult")}
              </Button>
            ) : null}
          </div>
          {offered && match !== null ? (
            <div class="ch-confirm-bar" data-draw-offer="true">
              <span class="ch-note">
                {t("og.drawOffered", { name: nameOf(match, otherColor(me)) })}
              </span>
              <Button variant="secondary" onClick={() => void session.answerDraw(false)}>
                {t("og.drawDecline")}
              </Button>
              <Button variant="primary" onClick={() => void session.answerDraw(true)}>
                {t("og.drawAccept")}
              </Button>
            </div>
          ) : sentOffer ? (
            <p class="ch-note" data-draw-sent="true">
              {t("og.drawSent")}
            </p>
          ) : null}
          {state.notice === null ? null : (
            <p class="ch-note" role="status" data-notice={state.notice.kind}>
              {t(`og.notice.${state.notice.kind}`)}
            </p>
          )}
          {heard !== null && match !== null ? (
            <p class="ch-note" data-chat-line="true">
              {t("og.chatLine", {
                name: nameOf(match, heard.by),
                phrase: t(`phrase.${heard.phrase}`),
              })}
            </p>
          ) : null}
          {state.fatal !== null && fatal ? (
            <p class="ch-error" role="alert" data-online-fatal={state.fatal}>
              {t(`og.fatal.${state.fatal}`)}
            </p>
          ) : null}
        </div>
        <MoveList sans={match?.sans ?? []} />
        <OnlineTools
          finished={!active}
          canAbort={match !== null && match.moves.length < 2}
          canOfferDraw={match !== null && match.moves.length >= 2 && !sentOffer}
          onFlip={() => setManualFlip((value) => !value)}
          onDraw={() => setPending("draw")}
          onChat={() => setPending("chat")}
          onAbort={() => setPending("abort")}
          onResign={() => setPending("resign")}
        />
      </div>
      <ChatSheet
        open={pending === "chat"}
        onClose={closeSheet}
        onSend={(phrase) => void session.chat(phrase)}
      />
      <ConfirmSheet
        open={pending === "resign"}
        title={t("resign.title")}
        body={t("og.resignBody")}
        confirmLabel={t("game.resign")}
        danger
        onConfirm={() => {
          closeSheet();
          void session.resign();
        }}
        onCancel={closeSheet}
      />
      <ConfirmSheet
        open={pending === "abort"}
        title={t("og.abortTitle")}
        body={t("og.abortBody")}
        confirmLabel={t("og.abortConfirm")}
        danger
        onConfirm={() => {
          closeSheet();
          void session.abort();
        }}
        onCancel={closeSheet}
      />
      <ConfirmSheet
        open={pending === "draw"}
        title={t("draw.title")}
        body={t("draw.body")}
        confirmLabel={t("draw.agree")}
        onConfirm={() => {
          closeSheet();
          void session.offerDraw();
        }}
        onCancel={closeSheet}
      />
      <ConfirmSheet
        open={pending === "leave"}
        title={t("og.leaveTitle")}
        body={t("og.leaveBody")}
        confirmLabel={t("og.leaveConfirm")}
        onConfirm={() => {
          closeSheet();
          router.pop();
        }}
        onCancel={closeSheet}
      />
      {match !== null && finished ? (
        <OnlineResultSheet
          open={resultOpen}
          match={match}
          onRematch={() => void session.rematch()}
          onLobby={() => router.replace("online")}
          onShare={() => void share()}
          onHome={() => router.reset("home")}
          onClose={() => setResultOpen(false)}
        />
      ) : null}
    </Screen>
  );
}
