import { type Metric, metric } from "@repo/duo-protocol/metrics";
import { expect, it, vi } from "vitest";
import { Metrics } from "../src/online/metrics";

function recorder(host = true) {
  const log: Metric[] = [];
  const stats = new Metrics(host, host ? "tic-tac-toe" : "unknown", crypto.randomUUID(), (e) =>
    log.push(metric.parse(e)),
  );
  stats.attempt();
  stats.admitted("tic-tac-toe");
  stats.pairing();
  stats.connected();
  return { log, stats, names: () => log.map((e) => e.event) };
}
it("counts each round and shared result once across both phones and repeated snapshots", () => {
  for (const host of [true, false]) {
    const { stats, names } = recorder(host);
    stats.bothReady();
    stats.bothReady();
    stats.start();
    stats.start();
    for (const round of [1, 1, 2, 2]) stats.state({ phase: "round-end", round });
    for (let i = 0; i < 2; i++) stats.state({ phase: "match-end", round: 2 });
    stats.rematch();
    stats.bothReady();
    stats.start();
    stats.end();
    stats.end();
    expect(names()).toEqual(
      host
        ? [
            "multiplayer_selected",
            "invite_created",
            "connection_established",
            "both_players_ready",
            "game_started",
            "round_completed",
            "round_completed",
            "game_completed",
            "rematch_requested",
            "both_players_ready",
            "game_started",
            "game_abandoned",
            "multiplayer_session_ended",
          ]
        : [
            "invite_opened",
            "join_attempted",
            "connection_established",
            "rematch_requested",
            "multiplayer_session_ended",
          ],
    );
  }
});
it("summarizes quality and deduplicates interruptions, recovery and failures", async () => {
  const { log, stats, names } = recorder();
  const report = new Map([
    ["transport", { type: "transport", selectedCandidatePairId: "pair" }],
    ["pair", { localCandidateId: "local" }],
    ["local", { candidateType: "relay", address: "secret" }],
  ]);
  await stats.opened({ getStats: async () => report } as unknown as RTCPeerConnection);
  stats.switch("reversi");
  stats.switch("reversi");
  stats.pairing();
  stats.pairing();
  stats.connected();
  stats.connected();
  for (const value of [20, 40, -1, Infinity]) stats.latency(value);
  stats.sent = 500;
  stats.received = 400;
  stats.pairing();
  stats.end("timeout");
  stats.end();
  expect(names().slice(3)).toEqual([
    "game_switched",
    "connection_interrupted",
    "reconnect_succeeded",
    "connection_interrupted",
    "reconnect_failed",
    "multiplayer_session_ended",
  ]);
  expect(log.at(-1)?.properties).toMatchObject({
    path: "turn",
    mean_rtt_ms: 30,
    sent_bytes: 500,
    received_bytes: 400,
    reconnects: 1,
    failure: "timeout",
  });
  expect(JSON.stringify(log)).not.toContain("secret");
});
it("never sends without consent and stops immediately on revocation", async () => {
  vi.resetModules();
  vi.stubEnv("MODE", "staging");
  vi.stubEnv("VITE_DUO_GAMES", "reversi");
  vi.stubEnv("VITE_DUO_ANALYTICS", "staging");
  const send = vi.fn().mockResolvedValue(new Response());
  vi.stubGlobal("fetch", send);
  try {
    const { choose } = await import("../src/online/consent");
    const { observe } = await import("../src/online/metrics");
    choose(false);
    expect(observe(true, "reversi")).toBeUndefined();
    expect(send).not.toHaveBeenCalled();
    choose(true);
    const stats = observe(false, "unknown");
    stats?.attempt();
    stats?.end("invalid_invite");
    expect(send).toHaveBeenCalledTimes(4);
    expect(send.mock.calls[0]?.[1]).toMatchObject({
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
    });
    const another = observe(true, "reversi");
    choose(false);
    another?.attempt();
    another?.end();
    expect(send).toHaveBeenCalledTimes(5);
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  }
});
