import { recordGameEvent } from "@web-games/kit";
import { useEffect, useRef } from "preact/hooks";
import { Ember } from "../art/Ember";
import { t } from "../strings";
import type { Chain } from "./chain";
import type { Mode } from "./run";

interface Props {
  readonly mode: Mode;
  readonly best: number;
  readonly active: Chain | null;
}

export function ChainBadge({ mode, best, active }: Props) {
  const lastSeen = useRef<Chain | null>(null);
  const record = active?.record === true;
  const count = active?.links ?? best;
  const label = record ? t("game.chainRecord") : active ? t("game.chain") : t("game.chainBest");
  useEffect(() => {
    if (active?.record && active !== lastSeen.current) {
      lastSeen.current = active;
      recordGameEvent("chain_record_shown", {
        mode,
        previous_length: active.previous,
        current_length: active.links,
      });
    }
  }, [active, mode]);
  return (
    <div class="df-chain" data-active={active !== null} data-record={record}>
      <Ember medal={record} />
      <div>
        <span>{label}</span>
        <strong>{count > 1 ? `×${count}` : "—"}</strong>
      </div>
    </div>
  );
}
