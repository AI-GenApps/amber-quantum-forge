import type { RelayPublishFrame } from "@repo/match-core";
import { describe } from "vitest";
import { MemoryGenericMatchStore } from "./memory-generic-store";
import { MemoryMatchScheduler } from "./memory-scheduler";
import { MemoryMatchTelemetry } from "./memory-telemetry";
import { ReferenceGame } from "./reference-game";
import { type ReferenceEnv, registerReferenceScenarios } from "./reference-game-scenarios";

let runs = 0;

function memoryEnv(): ReferenceEnv {
  runs += 1;
  const gameId = `reference-${runs}`;
  let now = Date.parse("2026-12-16T12:00:00.000Z");
  let ids = 0;
  const scheduler = new MemoryMatchScheduler();
  const telemetry = new MemoryMatchTelemetry();
  const frames: RelayPublishFrame[] = [];
  const game = new ReferenceGame({
    gameId,
    store: new MemoryGenericMatchStore(),
    scheduler,
    telemetry,
    transport: { publish: async (frame) => void frames.push(frame) },
    nowMs: () => now,
    newId: () => {
      ids += 1;
      return `id-${runs}-${ids}`;
    },
  });
  return {
    game,
    gameId,
    deadlines: scheduler,
    telemetry,
    async telemetryFor(filter) {
      return telemetry.events
        .filter(
          (event) =>
            (filter.matchId === undefined || event.matchId === filter.matchId) &&
            (filter.ticketId === undefined || event.ticketId === filter.ticketId),
        )
        .map((event) => ({
          event: event.event,
          subjectKind: event.subjectKind,
          reason: event.event === "match_ended" ? event.reason : null,
        }));
    },
    frames,
    now: () => now,
    setNow(ms) {
      now = ms;
    },
    subject: (label) => `uid-${label}-${runs}`,
    concurrent: false,
  };
}

describe("reference game on the generic match path (in memory)", () => {
  registerReferenceScenarios(memoryEnv);
});
