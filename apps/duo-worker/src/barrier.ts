import { isTable } from "@repo/duo-protocol/games";
import { manifest } from "@repo/duo-protocol/party";
import type { State } from "./party-state";
import { start } from "./table";

function begin(s: State) {
  if (s.phase !== "paused") {
    delete s.table;
    s.generation++;
  }
  for (const p of s.pending) {
    p.waiting = true;
    p.until = s.expires;
  }
  delete s.pausedBy;
  if (isTable(s.selected))
    s.table ??= start(
      s.selected,
      s.members.map((p) => p.seat),
      s.generation,
    );
  s.phase = "starting";
  s.deadline = Date.now() + 10000;
}
export function barrier(s: State, m: State["members"][number], c: { type: string }) {
  if (s.ended) return;
  if (
    s.phase === "paused" &&
    c.type === "ready" &&
    s.members.every((t) => !t.until) &&
    (s.selected === manifest.game || s.table)
  ) {
    begin(s);
    return;
  }
  const host = m.seat === 1;
  const open = ["lobby", "paused", "result"].includes(s.phase);
  const allReady = s.members.length >= 2 && s.members.every((t) => t.ready && !t.until);
  if ((s.selected === manifest.game || isTable(s.selected)) && c.type === "ready" && open) {
    m.ready = true;
    if (
      isTable(s.selected) &&
      s.selected !== "poker" &&
      s.members.length === 2 &&
      s.members.every((t) => t.ready && !t.until)
    )
      begin(s);
  }
  if (
    c.type === "start" &&
    (s.selected === manifest.game || isTable(s.selected)) &&
    host &&
    open &&
    allReady
  )
    begin(s);
  if (c.type === "ack" && s.phase === "starting") {
    m.ack = true;
    if (s.members.every((t) => t.ack && !t.until)) {
      s.phase = "playing";
      s.deadline = 0;
    }
  }
}
