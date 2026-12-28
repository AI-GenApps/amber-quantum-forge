import { expect, it } from "bun:test";
import { endpoint, metric } from "@repo/duo-protocol/metrics";
import { collect, consume, forward } from "../src/metrics";

const config = {
  METRICS_ENV: "staging",
  POSTHOG_REGION: "eu",
  POSTHOG_PROJECT_TOKEN: "test-only",
} as const;
const event = {
  event: "game_started",
  distinct_id: crypto.randomUUID(),
  properties: { role: "host", game: "reversi", path: "direct" },
};
function request(data: unknown, headers: Record<string, string> = {}) {
  const body = JSON.stringify(data);
  return new Request("https://game.example" + endpoint, {
    method: "POST",
    body,
    headers: {
      "Content-Length": String(body.length),
      "Content-Type": "application/json",
      Origin: "https://game.example",
      "X-Duo-Consent": "allow",
      "X-Duo-Environment": "staging",
      Referer: "https://private.example/",
      "CF-Connecting-IP": "192.0.2.1",
      ...headers,
    },
  });
}
it("rejects extra fields, free text, unapproved games and guest outcomes", () => {
  for (const bad of [
    { room: "secret" },
    { url: "private" },
    { move: 3 },
    { sdp: "private" },
    { candidate: "private" },
    { game: "poker" },
    { role: "guest" },
    { path: "192.0.2.1" },
    { failure: "raw error" },
    { $current_url: "private" },
    { mean_rtt_ms: Infinity },
  ]) {
    expect(
      metric.safeParse({ ...event, properties: { ...event.properties, ...bad } }).success,
    ).toBe(false);
  }
  expect(metric.safeParse({ ...event, distinct_id: "a".repeat(64) }).success).toBe(false);
  expect(metric.safeParse({ ...event, token: "secret" }).success).toBe(false);
});
it("requires consent, same origin and matching environment before queueing", async () => {
  const queued: unknown[] = [];
  const env = {
    ...config,
    BUDGET: { limit: async () => ({ success: true }) },
    DUO_METRICS: {
      send: async (value: unknown) => {
        queued.push(value);
      },
    } as unknown as Queue,
  };
  expect((await collect(request(event), { BUDGET: env.BUDGET })).status).toBe(404);
  for (const [name, value] of [
    ["X-Duo-Consent", "deny"],
    ["X-Duo-Environment", "production"],
    ["Origin", "https://other.example"],
  ] as const)
    expect((await collect(request(event, { [name]: value }), env)).status).toBe(403);
  expect((await collect(request({ ...event, error: "sensitive" }), env)).status).toBe(400);
  expect((await collect(request(event), env)).status).toBe(202);
  expect(queued).toEqual([{ data: event, environment: "staging", uuid: expect.any(String) }]);
});
it("sends a fixed anonymous ingestion body with no browser headers or unvalidated fields", async () => {
  const calls: string[] = [];
  const send = async (url: string, init: RequestInit) => {
    expect(String(url)).toBe("https://eu.i.posthog.com/i/v0/e/");
    expect(init?.headers).toEqual({ "Content-Type": "application/json" });
    calls.push(String(init?.body));
    return new Response(null, { status: 200 });
  };
  const time = new Date(0);
  await forward({ ...event, room: "private" }, config, time, "id", send);
  await forward(event, config, time, "id", send);
  await forward(event, config, time, "id", send);
  expect(calls).toHaveLength(2);
  expect(calls[0]).toBe(calls[1]);
  expect(JSON.parse(calls[0] ?? "")).toEqual({
    ...event,
    api_key: "test-only",
    uuid: "id",
    timestamp: time.toISOString(),
    properties: {
      ...event.properties,
      environment: "staging",
      $insert_id: "id",
      $process_person_profile: false,
      $geoip_disable: true,
    },
  });
});
it("isolates queues, discards altered payloads and retries only failed deliveries", async () => {
  const uuid = crypto.randomUUID();
  let acked = 0,
    retries = 0,
    skipped = 0;
  const message = (body: unknown) => ({
    body,
    ack: () => acked++,
    retry: () => retries++,
    timestamp: new Date(1),
  });
  const good = { data: event, environment: "staging", uuid };
  const batch = {
    queue: "duo-metrics-staging",
    ackAll: () => skipped++,
    messages: [
      message(good),
      message({ ...good, environment: "production" }),
      message({ ...good, token: "redacted" }),
    ],
  } as unknown as MessageBatch<unknown>;
  const ids: string[] = [];
  const send = async (_url: string, init: RequestInit) => {
    ids.push(JSON.parse(String(init.body)).uuid);
    return new Response(null, { status: 503 });
  };
  await consume(batch, { ...config, METRICS_ENV: "production" }, send);
  expect(skipped).toBe(1);
  await consume(batch, config, send);
  expect(ids).toEqual([uuid]);
  expect(retries).toBe(1);
  expect(acked).toBe(2);
});
