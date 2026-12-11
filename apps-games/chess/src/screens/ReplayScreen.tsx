import { importPgn, type Position, parseFen, pgnShareText } from "@web-games/chess-core";
import { Button, IconButton, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { PlayBoard } from "../board/PlayBoard";
import { Backdrop } from "../components/Backdrop";
import { Icon } from "../components/icons";
import { ScreenHeader } from "../components/ScreenHeader";
import { MoveList } from "../game/MoveList";
import { t } from "../strings";

export function ReplayScreen({ id }: { readonly id: string }) {
  const { router, share } = useApp();
  const record = useSave().history.find((entry) => entry.id === id);
  const imported = record ? importPgn(record.pgn) : null;
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  if (record === undefined || imported === null || !imported.ok) {
    return (
      <Screen name="replay" class="ch-screen">
        <Backdrop slot="backdrop-studio" />
        <ScreenHeader title={t("replay.missing")} />
        <Button onClick={() => router.pop()}>{t("common.back")}</Button>
      </Screen>
    );
  }
  const entries = imported.game.history();
  const total = entries.length;
  const at = Math.min(Math.max(ply, 0), total);
  const fen =
    at === 0 ? imported.game.initialFen : (entries[at - 1]?.fen ?? imported.game.initialFen);
  const parsed = parseFen(fen);
  if (!parsed.ok) return null;
  const position: Position = parsed.position;
  const last = at === 0 ? null : entries[at - 1];
  const step = (delta: number): void => setPly(Math.min(Math.max(at + delta, 0), total));
  return (
    <Screen name="replay" class="ch-screen">
      <Backdrop slot="backdrop-studio" />
      <ScreenHeader
        title={t("replay.title", { date: record.date })}
        right={
          <IconButton
            label={t("replay.share")}
            onClick={() =>
              void share({ title: t("share.pgnTitle"), text: pgnShareText(record.pgn) })
            }
          >
            <Icon name="share" />
          </IconButton>
        }
      />
      <PlayBoard
        position={position}
        legal={[]}
        selectableColor={null}
        flipped={flipped}
        lastMove={last ? { from: last.move.from, to: last.move.to } : null}
        checkSquare={null}
        hintFrom={null}
        hintArrow={null}
        slide={null}
        resetKey={at}
        onMove={() => undefined}
      />
      <div class="ch-tools" role="toolbar" aria-label={t("replay.controls")}>
        <button
          type="button"
          class="ch-tool"
          data-step="first"
          disabled={at === 0}
          onClick={() => setPly(0)}
        >
          <span>{t("replay.first")}</span>
        </button>
        <button
          type="button"
          class="ch-tool"
          data-step="prev"
          disabled={at === 0}
          onClick={() => step(-1)}
        >
          <span>{t("replay.prev")}</span>
        </button>
        <button
          type="button"
          class="ch-tool"
          data-step="next"
          disabled={at === total}
          onClick={() => step(1)}
        >
          <span>{t("replay.next")}</span>
        </button>
        <button
          type="button"
          class="ch-tool"
          data-step="last"
          disabled={at === total}
          onClick={() => setPly(total)}
        >
          <span>{t("replay.last")}</span>
        </button>
        <button
          type="button"
          class="ch-tool"
          data-step="flip"
          onClick={() => setFlipped((value) => !value)}
        >
          <Icon name="flip" />
          <span>{t("game.flip")}</span>
        </button>
      </div>
      <MoveList sans={entries.map((entry) => entry.san)} current={at} onSelect={setPly} />
    </Screen>
  );
}
