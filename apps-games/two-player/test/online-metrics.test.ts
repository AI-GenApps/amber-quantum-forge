import { type Metric, metric } from "@repo/duo-protocol/metrics";
import { expect, it, vi } from "vitest";
import { Metrics } from "../../two-player-shared/src/online/metrics";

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
            "mode_changed",
            "invite_created",
            "room_created",
            "game_selected",
            "room_player_count_changed",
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
            "room_session_ended",
            "mode_changed",
            "multiplayer_session_ended",
          ]
        : [
            "invite_opened",
            "join_attempted",
            "mode_changed",
            "room_joined",
            "connection_established",
            "rematch_requested",
            "mode_changed",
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
  expect(names().slice(7)).toEqual([
    "game_selected",
    "game_switched",
    "room_player_count_changed",
    "connection_interrupted",
    "room_player_count_changed",
    "reconnect_succeeded",
    "room_player_count_changed",
    "connection_interrupted",
    "reconnect_failed",
    "room_session_ended",
    "mode_changed",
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

  const send = vi.fn();
  vi.doMock("../../two-player-shared/src/online/posthog", () => ({ capture: send }));
  try {
    const { choose } = await import("../../two-player-shared/src/online/consent");
    const { observe } = await import("../../two-player-shared/src/online/metrics");
    choose(false);
    expect(observe(true, "reversi")).toBeUndefined();
    expect(send).not.toHaveBeenCalled();
    choose(true);
    const stats = observe(false, "unknown");
    stats?.attempt();
    stats?.end("invalid_invite");
    await vi.dynamicImportSettled();
    expect(send).toHaveBeenCalledTimes(5);
    const another = observe(true, "reversi");
    await vi.dynamicImportSettled();
    choose(false);
    another?.attempt();
    another?.end();
    await vi.dynamicImportSettled();
    expect(send).toHaveBeenCalledTimes(6);
  } finally {
    vi.unstubAllEnvs();
    vi.doUnmock("../../two-player-shared/src/online/posthog");
    vi.resetModules();
  }
});

it("rebuilds SDK events from allowed data and rejects unexpected fields", async () => {
  vi.resetModules();
  vi.stubEnv("MODE", "production");
  vi.stubEnv("VITE_DUO_GAMES", "reversi");
  const { choose } = await import("../../two-player-shared/src/online/consent");
  try {
    const { sanitize } = await import("../../two-player-shared/src/online/posthog");
    choose(true);
    const duo = {
      event: "invite_opened",
      distinct_id: crypto.randomUUID(),
      properties: { role: "guest", game: "unknown", path: "unknown" },
    };
    const input = {
      event: duo.event,
      uuid: crypto.randomUUID(),
      properties: {
        duo,
        $current_url: "private",
        $referrer: "private",
        $device_id: "private",
        $session_id: "private",
        $set_once: { invite: "private" },
        environment: "staging",
      },
    };
    const safe = sanitize(input);
    expect(safe?.properties).toMatchObject({
      environment: "production",
      distinct_id: duo.distinct_id,
    });
    expect(JSON.stringify(safe)).not.toContain("private");
    expect(sanitize({ ...input, event: "$pageview" })).toBeNull();
    expect(sanitize({ ...input, properties: { duo: { ...duo, room: "private" } } })).toBeNull();
    choose(false);
    expect(sanitize(input)).toBeNull();
  } finally {
    choose(false);
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});

it("keeps room events anonymous, counts a shared room once and ignores repeated notifications", () => {
  const host = recorder();
  const guest = recorder(false);
  for (const side of [host, guest]) {
    side.stats.admitted(null);
    side.stats.connected();
    side.stats.suggest("mancala");
    side.stats.switch("mancala");
    side.stats.switch("mancala");
    side.stats.start();
    side.stats.state({ phase: "match-end", round: 1 });
    side.stats.end();
    side.stats.end();
  }
  const log = [...host.log, ...guest.log];
  for (const event of [
    "room_created",
    "room_joined",
    "game_suggested",
    "room_player_count_changed",
    "game_switched",
    "room_session_ended",
  ])
    expect(log.filter((m) => m.event === event)).toHaveLength(1);
  expect(log.find((m) => m.event === "room_session_ended")?.properties).toMatchObject({
    matches_completed: 1,
    matches_started: 1,
    switches: 1,
  });
  for (const key of [
    "name",
    "profile",
    "avatar",
    "color",
    "room",
    "invite",
    "moves",
    "$current_url",
  ]) {
    expect(
      metric.safeParse({ ...log[0], properties: { ...log[0]?.properties, [key]: "private" } })
        .success,
    ).toBe(false);
  }
});
it("counts a five-player game once and keeps the room limit", () => {
  const { log, stats } = recorder();
  stats.connected(5);
  stats.connected(5);
  stats.switch("snakes-ladders");
  stats.start();
  stats.start();
  stats.state({ phase: "match-end", round: 1 });
  stats.end();
  expect(log.filter((e) => e.properties.player_count === 5)).toHaveLength(1);
  expect(
    log.filter((e) => e.event === "game_completed" && e.properties.game === "snakes-ladders"),
  ).toHaveLength(1);
  expect(
    metric.safeParse({ ...log[0], properties: { ...log[0]?.properties, player_count: 6 } }).success,
  ).toBe(false);
});
