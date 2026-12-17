import type { MatchTelemetry, MatchTelemetryEvent } from "@repo/match-core";

/** Collects telemetry in memory for tests. */
export class MemoryMatchTelemetry implements MatchTelemetry<unknown> {
  readonly events: MatchTelemetryEvent[] = [];

  async record(_tx: unknown, event: MatchTelemetryEvent): Promise<void> {
    this.events.push({ ...event });
  }

  named(name: MatchTelemetryEvent["event"]): MatchTelemetryEvent[] {
    return this.events.filter((event) => event.event === name);
  }
}
