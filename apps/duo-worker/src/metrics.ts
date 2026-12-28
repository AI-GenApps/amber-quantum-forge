import { metric, queuedMetric } from "@repo/duo-protocol/metrics";
import { type Env, fail } from "./http";

type Config = Pick<Env, "POSTHOG_REGION" | "METRICS_ENV" | "POSTHOG_PROJECT_TOKEN">;
function configured(env: Config) {
  return (
    (env.METRICS_ENV === "staging" || env.METRICS_ENV === "production") &&
    (env.POSTHOG_REGION === "us" || env.POSTHOG_REGION === "eu") &&
    Boolean(env.POSTHOG_PROJECT_TOKEN)
  );
}
export async function collect(req: Request, env: Config & Pick<Env, "DUO_METRICS" | "BUDGET">) {
  if (!configured(env) || !env.DUO_METRICS) return fail("closed", 404);
  const url = new URL(req.url);
  if (
    req.method !== "POST" ||
    url.search ||
    req.headers.get("Origin") !== url.origin ||
    req.headers.get("Content-Type") !== "application/json" ||
    req.headers.get("X-Duo-Consent") !== "allow" ||
    req.headers.get("X-Duo-Environment") !== env.METRICS_ENV
  )
    return fail("forbidden", 403);
  if (Number(req.headers.get("Content-Length") ?? Infinity) > 1024) return fail("invalid", 413);
  if (
    !(
      await env.BUDGET.limit({ key: "metrics:" + (req.headers.get("CF-Connecting-IP") ?? "local") })
    ).success
  )
    return fail("limited", 429);
  const data = metric.safeParse(await req.json().catch(() => null));
  if (!data.success) return fail("invalid");
  try {
    await env.DUO_METRICS.send({
      environment: env.METRICS_ENV,
      uuid: crypto.randomUUID(),
      data: data.data,
    });
    return new Response(null, { status: 202 });
  } catch {
    return fail("unavailable", 503);
  }
}
export async function forward(
  body: unknown,
  env: Config,
  timestamp: Date,
  id: string,
  send: (url: string, init: RequestInit) => Promise<Response> = fetch,
) {
  const parsed = metric.safeParse(body);
  if (!parsed.success || !configured(env)) return;
  const { event, distinct_id, properties } = parsed.data;
  const response = await send("https://" + env.POSTHOG_REGION + ".i.posthog.com/i/v0/e/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(6000),
    body: JSON.stringify({
      api_key: env.POSTHOG_PROJECT_TOKEN,
      uuid: id,
      event,
      distinct_id,
      timestamp: timestamp.toISOString(),
      properties: {
        ...properties,
        environment: env.METRICS_ENV,
        $insert_id: id,
        $process_person_profile: false,
        $geoip_disable: true,
      },
    }),
  });
  if (!response.ok) throw Error("Metrics delivery failed");
}
export async function deliver(batch: MessageBatch<unknown>, env: Env) {
  return consume(batch, env, fetch);
}
export async function consume(
  batch: MessageBatch<unknown>,
  env: Config,
  send: (url: string, init: RequestInit) => Promise<Response>,
) {
  if (!configured(env) || batch.queue !== "duo-metrics-" + env.METRICS_ENV) {
    batch.ackAll();
    return;
  }
  for (const message of batch.messages) {
    try {
      const entry = queuedMetric.safeParse(message.body);
      if (entry.success && entry.data.environment === env.METRICS_ENV)
        await forward(entry.data.data, env, message.timestamp, entry.data.uuid, send);
      message.ack();
    } catch {
      message.retry({ delaySeconds: 60 });
    }
  }
}
