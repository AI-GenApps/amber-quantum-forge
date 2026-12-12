import { useEffect, useRef } from "preact/hooks";
import { t } from "../strings";

export interface MoveListProps {
  readonly sans: readonly string[];
  readonly current?: number;
  readonly onSelect?: (ply: number) => void;
  readonly variant?: "offline";
}

interface Row {
  readonly number: number;
  readonly white: number;
  readonly black: number | null;
}

const rowsOf = (count: number): Row[] => {
  const rows: Row[] = [];
  for (let ply = 0; ply < count; ply += 2) {
    rows.push({ number: ply / 2 + 1, white: ply, black: ply + 1 < count ? ply + 1 : null });
  }
  return rows;
};

export function MoveList({ sans, current, onSelect, variant }: MoveListProps) {
  const list = useRef<HTMLOListElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll when a move is added
  useEffect(() => {
    const element = list.current;
    if (element === null) return;
    element.scrollTop = element.scrollHeight;
  }, [sans.length]);
  const cell = (ply: number | null) => {
    if (ply === null) return <span class="ch-move" />;
    const san = sans[ply] ?? "";
    const active =
      current === ply + 1 ||
      (variant === "offline" && current === undefined && ply === sans.length - 1);
    if (onSelect === undefined) {
      return (
        <span class="ch-move" data-ply={ply} aria-current={active ? "true" : undefined}>
          {san}
        </span>
      );
    }
    return (
      <button
        type="button"
        class="ch-move ch-move--button"
        data-ply={ply}
        aria-current={active ? "true" : undefined}
        aria-label={t("moves.goTo", { ply: ply + 1, san })}
        onClick={() => onSelect(ply + 1)}
      >
        {san}
      </button>
    );
  };
  if (sans.length === 0) {
    if (variant !== "offline") return <p class="ch-muted ch-moves-empty">{t("moves.empty")}</p>;
    return (
      <section
        class="ch-moves-empty ch-moves-empty--offline"
        aria-label={t("moves.label")}
        data-move-count="0"
      >
        <span class="ch-moves-empty-mark" aria-hidden="true">
          01
        </span>
        <span class="ch-moves-empty-copy">
          <span class="ch-moves-empty-title">{t("moves.empty")}</span>
          <span class="ch-moves-empty-hint">{t("moves.emptyHint")}</span>
        </span>
      </section>
    );
  }
  return (
    <ol
      class={`ch-moves${variant === "offline" ? " ch-moves--offline" : ""}`}
      ref={list}
      aria-label={t("moves.label")}
      data-move-count={variant === "offline" ? Math.ceil(sans.length / 2) : undefined}
      data-ply-count={variant === "offline" ? sans.length : undefined}
    >
      {rowsOf(sans.length).map((row) => (
        <li key={row.number} class="ch-move-row">
          <span class="ch-move-number">{row.number}.</span>
          {cell(row.white)}
          {cell(row.black)}
        </li>
      ))}
    </ol>
  );
}
