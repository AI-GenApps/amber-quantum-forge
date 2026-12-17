import { afterEach, describe, expect, it, vi } from "vitest";
import {
  deleteMatchViewTree,
  FirestoreMatchViewCleaner,
  LUDO_VIEW_CLEANUP_BATCH_LIMIT,
  NullMatchViewCleaner,
} from "./firestore-match-view-cleanup";
import {
  ludoMatchAccessCollectionPath,
  ludoMatchViewCleanupCollectionPath,
  ludoMatchViewCollectionPath,
} from "./firestore-match-view-publisher";
import { FakeFirestore } from "./firestore-test-support";

const ENVIRONMENT = "staging" as const;
const NOW = Date.parse("2026-03-01T12:00:00.000Z");
const MATCHES = ludoMatchViewCollectionPath("ludo", ENVIRONMENT);
const MARKERS = ludoMatchViewCleanupCollectionPath("ludo", ENVIRONMENT);

/** A published match: its document, one access document per uid and, when `dueAt`, its marker. */
function seedMatch(client: FakeFirestore, matchId: string, uids: string[], dueAt?: number): void {
  client.docs.set(`${MATCHES}/${matchId}`, { match_id: matchId });
  for (const uid of uids) {
    client.docs.set(`${ludoMatchAccessCollectionPath("ludo", ENVIRONMENT, matchId)}/${uid}`, {
      match_id: matchId,
    });
  }
  if (dueAt !== undefined) {
    client.docs.set(`${MARKERS}/${matchId}`, {
      match_id: matchId,
      delete_after: new Date(dueAt).toISOString(),
    });
  }
}

function accessIds(client: FakeFirestore, matchId: string): string[] {
  return client.idsIn(ludoMatchAccessCollectionPath("ludo", ENVIRONMENT, matchId));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("deleteMatchViewTree", () => {
  it("removes the access documents (every player's), the match document and the marker", async () => {
    const client = new FakeFirestore();
    seedMatch(client, "m1", ["uid-a", "uid-b"], NOW);
    seedMatch(client, "m2", ["uid-a"], NOW);

    await deleteMatchViewTree(client, "ludo", ENVIRONMENT, "m1");

    expect(accessIds(client, "m1")).toEqual([]);
    expect(client.docs.has(`${MATCHES}/m1`)).toBe(false);
    expect(client.docs.has(`${MARKERS}/m1`)).toBe(false);
    // Another match of the same player is untouched.
    expect(accessIds(client, "m2")).toEqual(["uid-a"]);
    expect(client.docs.has(`${MATCHES}/m2`)).toBe(true);
  });

  it("keeps the marker when an earlier step failed, so a retry can finish", async () => {
    const client = new FakeFirestore();
    seedMatch(client, "m1", ["uid-a"], NOW);
    client.failWhen = (operation, path) => operation === "delete" && path === `${MATCHES}/m1`;

    await expect(deleteMatchViewTree(client, "ludo", ENVIRONMENT, "m1")).rejects.toThrow(
      "firestore down",
    );
    expect(client.docs.has(`${MARKERS}/m1`)).toBe(true);

    client.failWhen = null;
    await deleteMatchViewTree(client, "ludo", ENVIRONMENT, "m1");
    expect(client.docs.has(`${MATCHES}/m1`)).toBe(false);
    expect(client.docs.has(`${MARKERS}/m1`)).toBe(false);
  });
});

describe("FirestoreMatchViewCleaner", () => {
  it("deletes a terminal match once its grace period is over, and only then", async () => {
    const client = new FakeFirestore();
    seedMatch(client, "due", ["uid-a", "uid-b"], NOW - 1);
    seedMatch(client, "within-grace", ["uid-c"], NOW + 60_000);
    seedMatch(client, "live", ["uid-d"]);
    const cleaner = new FirestoreMatchViewCleaner(client, () => NOW);

    expect(await cleaner.sweepTerminal(ENVIRONMENT)).toEqual({ deleted: 1, failed: 0 });

    expect(accessIds(client, "due")).toEqual([]);
    expect(client.docs.has(`${MATCHES}/due`)).toBe(false);
    expect(client.docs.has(`${MARKERS}/due`)).toBe(false);
    expect(accessIds(client, "within-grace")).toEqual(["uid-c"]);
    expect(client.docs.has(`${MATCHES}/within-grace`)).toBe(true);
    expect(accessIds(client, "live")).toEqual(["uid-d"]);
    expect(client.docs.has(`${MATCHES}/live`)).toBe(true);
  });

  it("does nothing for another environment and is idempotent", async () => {
    const client = new FakeFirestore();
    seedMatch(client, "due", ["uid-a"], NOW - 1);
    const cleaner = new FirestoreMatchViewCleaner(client, () => NOW);

    expect(await cleaner.sweepTerminal("production")).toEqual({ deleted: 0, failed: 0 });
    expect(client.docs.has(`${MATCHES}/due`)).toBe(true);

    expect(await cleaner.sweepTerminal(ENVIRONMENT)).toEqual({ deleted: 1, failed: 0 });
    expect(await cleaner.sweepTerminal(ENVIRONMENT)).toEqual({ deleted: 0, failed: 0 });
  });

  it("bounds the work of one sweep and finishes the rest on the next", async () => {
    const client = new FakeFirestore();
    const total = LUDO_VIEW_CLEANUP_BATCH_LIMIT + 5;
    for (let i = 0; i < total; i++) seedMatch(client, `m${String(i).padStart(3, "0")}`, ["u"], 0);
    const cleaner = new FirestoreMatchViewCleaner(client, () => NOW);

    expect((await cleaner.sweepTerminal(ENVIRONMENT)).deleted).toBe(LUDO_VIEW_CLEANUP_BATCH_LIMIT);
    expect((await cleaner.sweepTerminal(ENVIRONMENT)).deleted).toBe(5);
    expect(client.idsIn(MARKERS)).toEqual([]);
  });

  it("logs and counts a failing match, keeps its marker and still cleans the others", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const client = new FakeFirestore();
    seedMatch(client, "bad", ["uid-a"], NOW - 1);
    seedMatch(client, "good", ["uid-b"], NOW - 1);
    client.failWhen = (operation, path) =>
      operation === "delete" &&
      path === `${ludoMatchAccessCollectionPath("ludo", ENVIRONMENT, "bad")}/uid-a`;
    const cleaner = new FirestoreMatchViewCleaner(client, () => NOW);

    expect(await cleaner.sweepTerminal(ENVIRONMENT)).toEqual({ deleted: 1, failed: 1 });

    expect(client.docs.has(`${MARKERS}/bad`)).toBe(true);
    expect(client.docs.has(`${MATCHES}/good`)).toBe(false);
    expect(error).toHaveBeenCalledTimes(1);
    expect(String(error.mock.calls[0]?.[0])).toContain("ludo_match_view_cleanup_failed");
    expect(String(error.mock.calls[0]?.[0])).toContain("bad");

    client.failWhen = null;
    expect(await cleaner.sweepTerminal(ENVIRONMENT)).toEqual({ deleted: 1, failed: 0 });
    expect(client.docs.has(`${MARKERS}/bad`)).toBe(false);
  });

  it("rejects when the marker query itself fails, so the cron reports the stage", async () => {
    const client = new FakeFirestore();
    client.failWhen = (operation) => operation === "query";
    await expect(
      new FirestoreMatchViewCleaner(client, () => NOW).sweepTerminal(ENVIRONMENT),
    ).rejects.toThrow("firestore down");
  });

  it("the null cleaner reports nothing to do", async () => {
    expect(await new NullMatchViewCleaner().sweepTerminal()).toEqual({ deleted: 0, failed: 0 });
  });
});
