import { deepStrictEqual, ok } from "node:assert";
import { associations } from "../../../apps/duo-worker/src/mobile";
import { legacy, production } from "../release.json";

const records = Object.entries(
  associations(process.env.APPLE_TEAM_ID, process.env.PLAY_SIGNING_SHA256),
);
const missing = records.filter(([, value]) => !value);
if (missing.length) {
  throw Error(
    "Verified links blocked. Provide APPLE_TEAM_ID (10 characters) and PLAY_SIGNING_SHA256 (Play app signing SHA-256, colon separated). Missing or invalid: " +
      missing.map(([name]) => name).join(", "),
  );
}
for (const host of [production, legacy]) {
  for (const [path, value] of records) {
    const url = host + path;
    const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10000) });
    ok(res.status === 200 && res.headers.get("content-type")?.startsWith("application/json"), url);
    deepStrictEqual(await res.json(), value, url);
  }
}
