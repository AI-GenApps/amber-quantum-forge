import { afterEach, expect, it, vi } from "vitest";
import { Session } from "../../two-player-shared/src/online/party/session";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});
for (const opens of [false, true]) {
  it(
    opens ? "retries when authentication goes unanswered" : "retries when the socket never opens",
    async () => {
      vi.useFakeTimers();
      const requests: Socket[] = [];
      class Socket {
        onopen?: () => void;
        onclose?: (e: { code: number }) => void;
        onmessage?: (e: { data: string }) => void;
        closed = false;
        send = vi.fn();
        constructor() {
          requests.push(this);
        }
        close() {
          this.closed = true;
        }
      }
      vi.stubGlobal("WebSocket", Socket);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 409 })));
      const session = new Session(false, () => {});
      await session.begin("a".repeat(64) + "." + "b".repeat(64));
      const first = requests[0];
      if (opens) first?.onopen?.();
      await vi.advanceTimersByTimeAsync(11000);
      expect(first?.closed).toBe(true);
      expect(requests).toHaveLength(2);
      const second = requests[1];
      second?.onopen?.();
      expect(second?.send).toHaveBeenCalledOnce();
      const id = "c".repeat(64);
      second?.onmessage?.({
        data: JSON.stringify({
          type: "roster",
          you: id,
          phase: "lobby",
          revision: 1,
          generation: 0,
          members: [{ id, seat: 1, online: true, ready: false, epoch: 1, until: 0 }],
          pending: [],
          limit: 5,
          expires: Date.now() + 600000,
          inviteUntil: 0,
          selected: null,
          suggestion: null,
        }),
      });
      expect(session.roster?.you).toBe(id);
      expect(session.retrying).toBe(false);
      second?.onclose?.({ code: 1006 });
      await vi.advanceTimersByTimeAsync(700);
      if (opens) requests[2]?.onopen?.();
      await vi.advanceTimersByTimeAsync(11500);
      expect(requests[2]?.closed).toBe(true);
      expect(requests).toHaveLength(4);
      expect(session.retrying).toBe(true);
      requests[3]?.onmessage?.({ data: "{}" });
      expect(session.error).toBeTruthy();
    },
  );
}
