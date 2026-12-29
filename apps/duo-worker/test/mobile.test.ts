import { expect, test } from "bun:test";
import { androidPath, applePath, association, associations } from "../src/mobile";

test("verified links require signing identities and cover only the release app", () => {
  expect(associations(null, null)).toEqual({ [applePath]: null, [androidPath]: null });
  const fingerprint = Array(32).fill("AA").join(":");
  const records = associations("TESTTEAM01", fingerprint);
  expect(records[applePath]?.applinks.details).toEqual([
    { appID: "TESTTEAM01.app.w3dev.twoplayer", paths: ["/join"] },
  ]);
  expect(records[androidPath]?.[0]?.target).toEqual({
    namespace: "android_app",
    package_name: "app.w3dev.twoplayer",
    sha256_cert_fingerprints: [fingerprint],
  });
  expect(association(new URL("https://example.org" + applePath)).status).toBe(404);
});

test("only production hosts serve configured public association records", async () => {
  const team = "TESTTEAM01";
  const fingerprint = Array(32).fill("AA").join(":");
  for (const [path, record] of Object.entries(associations(team, fingerprint))) {
    for (const host of ["games.w3dev.app", "w3games-two-player.apis.workers.dev"]) {
      const url = new URL("https://" + host + path);
      expect(association(url).status).toBe(404);
      const response = association(url, team, fingerprint);
      expect(response.headers.get("content-type")).toContain("application/json");
      expect(await response.json()).toEqual(record);
    }
    expect(
      association(new URL("https://duo-pilot-staging.apis.workers.dev" + path), team, fingerprint)
        .status,
    ).toBe(404);
  }
});
