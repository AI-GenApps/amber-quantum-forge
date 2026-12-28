import { isTable } from "@repo/duo-protocol/games";
import { manifest } from "@repo/duo-protocol/party";
import type { State } from "./party-state";
import { start } from "./table";
export function barrier(s: State, m: State["members"][number], c: { type: string }) {
  const host = m.seat === 1;
  if (
    (s.selected === manifest.game || isTable(s.selected)) &&
    c.type === "ready" &&
    ["lobby", "paused", "result"].includes(s.phase)
  )
    m.ready = true;
  if (
    c.type === "start" &&
    (s.selected === manifest.game || isTable(s.selected)) &&
    host &&
    ["lobby", "paused", "result"].includes(s.phase) &&
    s.members.length >= 2 &&
    s.members.every((t) => t.ready && !t.until)
  ) {
    if (s.phase !== "paused") {
      delete s.table;
      s.generation++;
    }
    for (const p of s.pending) {
      p.waiting = true;
      p.until = s.expires;
    }
    s.phase = "starting";
    s.deadline = Date.now() + 10000;
  }
  if (c.type === "ack" && s.phase === "starting") {
    m.ack = true;
    if (s.members.every((t) => t.ack && !t.until)) {
      if (isTable(s.selected))
        s.table ??= start(
          s.selected,
          s.members.map((p) => p.seat),
          s.generation,
        );
      s.phase = "playing";
      s.deadline = 0;
    }
  }
}
