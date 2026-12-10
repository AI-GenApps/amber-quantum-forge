import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ChessMatchEvent } from "../contracts";

const realtimePublish = vi.fn(async () => {});
const getChessRealtime = vi.fn(() => ({ publisher: { publish: realtimePublish } }));
vi.mock("./index", () => ({ getChessRealtime }));

const event = { seq: 1, type: "started" } as unknown as ChessMatchEvent;

describe("the configured service's default publisher", () => {
  beforeEach(() => {
    realtimePublish.mockClear();
    getChessRealtime.mockClear();
  });

  it("publishes through the realtime without anything having called getChessRealtime first", async () => {
    // This is what the Hono catch-all bundle does: it never serves a WebSocket, so nothing
    // installs the publisher. The default must already be the realtime one.
    const { configuredChessService } = await import("../routes");
    const service = configuredChessService() as unknown as {
      publisher: { publish(matchId: string, events: readonly ChessMatchEvent[]): Promise<void> };
    };
    expect(getChessRealtime).not.toHaveBeenCalled();

    await service.publisher.publish("match-1", [event]);

    expect(getChessRealtime).toHaveBeenCalledTimes(1);
    expect(realtimePublish).toHaveBeenCalledWith("match-1", [event]);
  });

  it("can still be overridden with setChessEventPublisher", async () => {
    const { configuredChessService, setChessEventPublisher } = await import("../routes");
    const override = { publish: vi.fn() };
    setChessEventPublisher(override);
    const service = configuredChessService() as unknown as {
      publisher: { publish(matchId: string, events: readonly ChessMatchEvent[]): Promise<void> };
    };
    await service.publisher.publish("match-2", [event]);
    expect(override.publish).toHaveBeenCalledWith("match-2", [event]);
    expect(realtimePublish).not.toHaveBeenCalled();
    const { chessRealtimePublisher } = await import("../publish");
    setChessEventPublisher(chessRealtimePublisher);
  });
});
