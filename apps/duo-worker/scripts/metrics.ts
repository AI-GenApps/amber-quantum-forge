import { readFile, writeFile } from "node:fs/promises";

const region = process.argv[2];
if (region !== "us" && region !== "eu")
  throw new Error("Specify the staging PostHog region (us or eu).");
const config = JSON.parse(await readFile("wrangler.jsonc", "utf8"));
const staging = config.env.staging;
const queue = "duo-metrics-staging";
staging.vars.METRICS_ENV = "staging";
staging.vars.POSTHOG_REGION = region;
staging.queues = {
  producers: [{ binding: "DUO_METRICS", queue }],
  consumers: [{ queue, max_batch_size: 5, max_batch_timeout: 5, max_retries: 3 }],
};
await writeFile("wrangler.metrics.json", JSON.stringify({ ...config, env: { staging } }, null, 2));
