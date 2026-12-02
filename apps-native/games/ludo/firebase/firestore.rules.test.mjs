// Firestore rules tests for Ludo Vortex match views, run against the Firestore
// emulator by the `ludo_firestore_rules` job in .github/workflows/games-ci.yml:
//
//   npx --yes firebase-tools@15.34.0 emulators:exec --only firestore \
//     --project demo-ludo-rules "node --test firestore.rules.test.mjs"
//
// (run from this directory; needs Node 20+ and Java 21+ for the emulator).
//
// It talks to the emulator's REST API directly, so it needs no npm
// dependencies and no credentials. `Authorization: Bearer owner` bypasses the
// rules and is used only to seed documents; every assertion is made as an
// unauthenticated caller or as a Firebase user holding an unsigned token,
// which the emulator turns into `request.auth` (uid = token `user_id`).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const PROJECT = process.env.GCLOUD_PROJECT || "demo-ludo-rules";
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
if (!HOST) {
  throw new Error("FIRESTORE_EMULATOR_HOST is not set; run through `firebase emulators:exec`.");
}
if (!PROJECT.startsWith("demo-")) {
  throw new Error(`Refusing to run against non-demo project ${PROJECT}.`);
}

const here = (name) => new URL(name, import.meta.url);
const PINNED = JSON.parse(readFileSync(here("match-view-path.json"), "utf8"));
const RULES = readFileSync(here("firestore.rules"), "utf8");

const DOCS = `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;
const COLLECTION = PINNED.collectionPath; // games/ludo/environments/debug/matches
const DOC = PINNED.documentPath;
const ENV_PARENT = COLLECTION.split("/").slice(0, -1).join("/"); // games/ludo/environments/debug

const ALICE = "uid-alice";
const BOB = "uid-bob";
const CAROL = "uid-carol";

function base64Url(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

/** An unsigned Firebase ID token, as the emulator accepts for `request.auth`. */
function tokenFor(uid, provider = "anonymous") {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: `https://securetoken.google.com/${PROJECT}`,
    aud: PROJECT,
    auth_time: now,
    user_id: uid,
    sub: uid,
    iat: now,
    exp: now + 3600,
    firebase: { identities: {}, sign_in_provider: provider },
  };
  return `${base64Url({ alg: "none", typ: "JWT" })}.${base64Url(payload)}.`;
}

function headers(auth) {
  const result = { "Content-Type": "application/json" };
  if (auth === "owner") result.Authorization = "Bearer owner";
  else if (auth) result.Authorization = `Bearer ${tokenFor(auth)}`;
  return result;
}

async function request(method, path, auth, body) {
  const response = await fetch(`${DOCS}/${path}`, {
    method,
    headers: headers(auth),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, text };
}

function matchFields(playerSubjects) {
  return {
    match_id: { stringValue: "match-1" },
    published_at: { stringValue: "2026-01-01T00:00:01.000Z" },
    playerSubjects: {
      arrayValue: { values: playerSubjects.map((uid) => ({ stringValue: uid })) },
    },
  };
}

/** Writes a document bypassing the rules (the Admin SDK equivalent). */
async function seed(path, fields) {
  const { status, text } = await request("PATCH", path, "owner", { fields });
  assert.equal(status, 200, `seeding ${path} failed: ${text}`);
}

async function assertAllowed(promise, label) {
  const { status, text } = await promise;
  assert.equal(status, 200, `${label}: expected 200, got ${status}: ${text}`);
}

async function assertDenied(promise, label) {
  const { status, text } = await promise;
  assert.equal(status, 403, `${label}: expected 403 PERMISSION_DENIED, got ${status}: ${text}`);
}

describe("pinned path literal", () => {
  it("has an odd collection and even document segment count", () => {
    assert.equal(COLLECTION.split("/").length % 2, 1);
    assert.equal(DOC.split("/").length % 2, 0);
    assert.equal(DOC, `${COLLECTION}/match-1`);
  });

  it("is the path the rule matches", () => {
    const template = PINNED.collectionPathTemplate.replace("{appId}", "ludo");
    assert.ok(
      RULES.includes(`match /${template}/{matchId}`),
      `firestore.rules does not contain match /${template}/{matchId}`,
    );
  });
});

describe("match view reads", () => {
  it("allows a seated player to get the match document", async () => {
    await seed(DOC, matchFields([ALICE, BOB]));
    await assertAllowed(request("GET", DOC, ALICE), "alice get");
    await assertAllowed(request("GET", DOC, BOB), "bob get");
  });

  it("allows a seated player signed in with a non-anonymous provider", async () => {
    await seed(DOC, matchFields([ALICE]));
    const response = await fetch(`${DOCS}/${DOC}`, {
      headers: { Authorization: `Bearer ${tokenFor(ALICE, "google.com")}` },
    });
    assert.equal(response.status, 200);
  });

  it("allows staging and production documents for their players", async () => {
    for (const environment of ["staging", "production"]) {
      const path = `games/ludo/environments/${environment}/matches/match-1`;
      await seed(path, matchFields([ALICE]));
      await assertAllowed(request("GET", path, ALICE), `${environment} get`);
    }
  });

  it("denies a signed-in user who is not a player", async () => {
    await seed(DOC, matchFields([ALICE, BOB]));
    await assertDenied(request("GET", DOC, CAROL), "carol get");
  });

  it("denies an unauthenticated caller", async () => {
    await seed(DOC, matchFields([ALICE]));
    await assertDenied(request("GET", DOC, null), "unauthenticated get");
  });

  it("denies a document without playerSubjects", async () => {
    const path = `${COLLECTION}/match-no-subjects`;
    await seed(path, { match_id: { stringValue: "match-no-subjects" } });
    await assertDenied(request("GET", path, ALICE), "no playerSubjects get");
  });

  it("denies a document whose playerSubjects is not a list", async () => {
    const path = `${COLLECTION}/match-string-subjects`;
    await seed(path, { playerSubjects: { stringValue: ALICE } });
    await assertDenied(request("GET", path, ALICE), "string playerSubjects get");
  });

  it("denies a missing document without erroring", async () => {
    await assertDenied(request("GET", `${COLLECTION}/does-not-exist`, ALICE), "missing doc get");
  });

  it("denies a bad environment even for a listed player", async () => {
    const path = "games/ludo/environments/sandbox/matches/match-1";
    await seed(path, matchFields([ALICE]));
    await assertDenied(request("GET", path, ALICE), "bad environment get");
  });

  it("denies other games and other collections", async () => {
    for (const path of [
      "games/other/environments/debug/matches/match-1",
      "games/ludo/environments/debug/other/match-1",
    ]) {
      await seed(path, matchFields([ALICE]));
      await assertDenied(request("GET", path, ALICE), `${path} get`);
    }
  });
});

describe("match view listing", () => {
  it("denies listing the collection, even for a seated player", async () => {
    await seed(DOC, matchFields([ALICE]));
    await assertDenied(request("GET", COLLECTION, ALICE), "list as player");
    await assertDenied(request("GET", COLLECTION, null), "list unauthenticated");
  });

  it("denies a query that would only match the caller's own matches", async () => {
    await seed(DOC, matchFields([ALICE]));
    const query = {
      structuredQuery: {
        from: [{ collectionId: "matches" }],
        where: {
          fieldFilter: {
            field: { fieldPath: "playerSubjects" },
            op: "ARRAY_CONTAINS",
            value: { stringValue: ALICE },
          },
        },
      },
    };
    await assertDenied(request("POST", `${ENV_PARENT}:runQuery`, ALICE, query), "query as player");
  });
});

describe("client writes", () => {
  it("denies create, update and delete for a seated player", async () => {
    await seed(DOC, matchFields([ALICE]));
    await assertDenied(
      request("PATCH", `${COLLECTION}/created-by-client`, ALICE, { fields: matchFields([ALICE]) }),
      "player create",
    );
    await assertDenied(
      request("PATCH", DOC, ALICE, { fields: matchFields([ALICE, CAROL]) }),
      "player update",
    );
    await assertDenied(request("DELETE", DOC, ALICE), "player delete");
  });

  it("denies writes for non-players and unauthenticated callers", async () => {
    await seed(DOC, matchFields([ALICE]));
    await assertDenied(
      request("PATCH", DOC, CAROL, { fields: matchFields([CAROL]) }),
      "non-player update",
    );
    await assertDenied(
      request("PATCH", DOC, null, { fields: matchFields([CAROL]) }),
      "unauthenticated update",
    );
    await assertDenied(request("DELETE", DOC, null), "unauthenticated delete");
  });

  it("leaves the document unchanged after the denied writes", async () => {
    await seed(DOC, matchFields([ALICE]));
    await request("PATCH", DOC, ALICE, { fields: matchFields([ALICE, CAROL]) });
    await assertDenied(request("GET", DOC, CAROL), "carol still denied");
  });
});

describe("everything else", () => {
  it("denies reads and writes outside the match collection", async () => {
    for (const path of ["games/ludo", "games/ludo/environments/debug", "users/uid-alice"]) {
      await assertDenied(request("GET", path, ALICE), `${path} get`);
    }
    await assertDenied(
      request("PATCH", "users/uid-alice", ALICE, { fields: matchFields([ALICE]) }),
      "users write",
    );
  });
});
