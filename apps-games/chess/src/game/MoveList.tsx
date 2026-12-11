import { useEffect, useRef } from "preact/hooks";
import { t } from "../strings";

export interface MoveListProps {
  readonly sans: readonly string[];
  readonly current?: number;
  readonly onSelect?: (ply: number) => void;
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

export function MoveList({ sans, current, onSelect }: MoveListProps) {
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
    const active = current === ply + 1;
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
  if (sans.length === 0) return <p class="ch-muted ch-moves-empty">{t("moves.empty")}</p>;
  return (
    <ol class="ch-moves" ref={list} aria-label={t("moves.label")}>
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
