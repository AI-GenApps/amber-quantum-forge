import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { LudoEnvironment, LudoMatchView } from "./contracts";
import {
  type FirestoreLikeClient,
  type FirestoreLikeCollection,
  type FirestoreLikeDocument,
  FirestoreMatchViewPublisher,
  ludoMatchAccessCollectionPath,
  ludoMatchPlayerSubjects,
  ludoMatchViewCollectionPath,
} from "./firestore-match-view-publisher";
import { matchViewToWire } from "./wire";

const ENVIRONMENT: LudoEnvironment = "debug";

/**
 * The path literal shared with the Flutter client test and the rules tests
 * (they all read this same file), so the three sides cannot drift.
 */
const PINNED = JSON.parse(
  readFileSync(
    new URL("../../../../../apps-native/games/ludo/firebase/match-view-path.json", import.meta.url),
    "utf8",
  ),
) as {
  collectionPath: string;
  documentPath: string;
  collectionPathTemplate: string;
  accessCollection: string;
  environments: string[];
};

/** The one write to the match collection itself (not an access document). */
function matchDoc(client: FakeFirestoreClient) {
  const docs = client.sets.filter((s) => s.path.endsWith("/matches"));
  expect(docs).toHaveLength(1);
  return docs[0];
}

/** Records every `collection(...).doc(...).set(...)` call, without any real Firestore credentials. */
class FakeFirestoreClient implements FirestoreLikeClient {
  readonly collectionPaths: string[] = [];
  readonly sets: { path: string; docId: string; data: Record<string, unknown> }[] = [];

  collection(path: string): FirestoreLikeCollection {
    this.collectionPaths.push(path);
    return {
      doc: (docId: string): FirestoreLikeDocument => ({
        set: async (data: Record<string, unknown>) => {
          this.sets.push({ path, docId, data });
        },
      }),
    };
  }
}

function fixtureView(matchId: string): LudoMatchView {
  return {
    matchId,
    environment: ENVIRONMENT,
    matchState: {
      matchId,
      environment: ENVIRONMENT,
      mode: "quick",
      status: "active",
      players: [
        {
          seat: 0,
          subject: "subject-0",
          color: "red",
          tokens: [{ id: 0, pathPosition: 4 }],
          captureCount: 0,
        },
      ],
      currentPlayerIndex: 0,
      phase: "awaiting_move",
      currentRoll: 5,
      consecutiveSixes: 0,
      winnerOrder: [],
      deadlineAt: "2026-01-01T00:00:30.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    recentEvents: [
      {
        type: "dice_rolled",
        eventId: `${matchId}:0`,
        matchId,
        sequence: 0,
        createdAt: "2026-01-01T00:00:00.000Z",
        seat: 0,
        roll: 5,
      },
    ],
    publishedAt: "2026-01-01T00:00:01.000Z",
  };
}

describe("FirestoreMatchViewPublisher", () => {
  it("writes to games/{appId}/environments/{environment}/matches/{matchId}", async () => {
    const client = new FakeFirestoreClient();
    const publisher = new FirestoreMatchViewPublisher(client);
    const view = fixtureView("match-1");

    await publisher.publish("ludo", ENVIRONMENT, "match-1", view);

    expect(client.collectionPaths).toContain(ludoMatchViewCollectionPath("ludo", ENVIRONMENT));
    const matchDocs = client.sets.filter((s) => s.path === "games/ludo/environments/debug/matches");
    expect(matchDocs).toHaveLength(1);
    expect(matchDocs[0].docId).toBe("match-1");
  });

  it("writes the exact wire payload shape a client would read back", async () => {
    const client = new FakeFirestoreClient();
    const publisher = new FirestoreMatchViewPublisher(client);
    const view = fixtureView("match-2");

    await publisher.publish("ludo", ENVIRONMENT, "match-2", view);

    // Exactly the wire view fanned out to everyone: no uid list, no padding, nothing extra.
    expect(matchDoc(client).data).toEqual(matchViewToWire(view, null));
  });

  it("overwrites the same document on a second publish for the same match", async () => {
    const client = new FakeFirestoreClient();
    const publisher = new FirestoreMatchViewPublisher(client);

    await publisher.publish("ludo", ENVIRONMENT, "match-3", fixtureView("match-3"));
    await publisher.publish("ludo", ENVIRONMENT, "match-3", {
      ...fixtureView("match-3"),
      publishedAt: "2026-01-01T00:05:00.000Z",
    });

    const matchDocs = client.sets.filter((s) => s.path.endsWith("/matches"));
    expect(matchDocs).toHaveLength(2);
    expect(matchDocs.every((s) => s.docId === "match-3")).toBe(true);
    expect(matchDocs[1].data.published_at).toBe("2026-01-01T00:05:00.000Z");
  });

  it("scopes the collection path per environment", async () => {
    const client = new FakeFirestoreClient();
    const publisher = new FirestoreMatchViewPublisher(client);

    await publisher.publish("ludo", "staging", "match-4", fixtureView("match-4"));

    expect(client.collectionPaths).toContain("games/ludo/environments/staging/matches");
    expect(client.collectionPaths).toContain(
      "games/ludo/environments/staging/matches/match-4/access",
    );
  });
});

describe("ludoMatchViewCollectionPath", () => {
  it("has an odd segment count, so it is a valid Firestore collection path", () => {
    for (const environment of ["debug", "staging", "production"] as const) {
      const path = ludoMatchViewCollectionPath("ludo", environment);
      expect(path.split("/").length % 2).toBe(1);
      // The document under it has an even count, as Firestore requires.
      expect(`${path}/match-1`.split("/").length % 2).toBe(0);
    }
  });

  it("matches the literal pinned for the client and the rules", () => {
    expect(ludoMatchViewCollectionPath("ludo", "debug")).toBe(PINNED.collectionPath);
    expect(`${PINNED.collectionPath}/match-1`).toBe(PINNED.documentPath);
    expect(PINNED.collectionPath.split("/")).toHaveLength(5);
    expect(PINNED.collectionPathTemplate.split("/")).toHaveLength(5);
    expect(PINNED.environments).toEqual(["debug", "staging", "production"]);
  });
});

describe("per-uid access documents", () => {
  function viewWithSubjects(subjects: string[]): LudoMatchView {
    const base = fixtureView("match-5");
    return {
      ...base,
      matchState: {
        ...base.matchState,
        players: subjects.map((subject, seat) => ({
          seat,
          subject,
          color: (["red", "green", "yellow", "blue"] as const)[seat],
          tokens: [],
          captureCount: 0,
        })),
      },
    };
  }

  function accessDocs(client: FakeFirestoreClient, matchId: string): string[] {
    const collection = ludoMatchAccessCollectionPath("ludo", ENVIRONMENT, matchId);
    return client.sets
      .filter((s) => s.path === collection)
      .map((s) => s.docId)
      .sort();
  }

  it("lists the human seats' subjects, deduplicated, without bots or unfilled seats", () => {
    expect(ludoMatchPlayerSubjects(viewWithSubjects(["uid-a", "uid-b", "uid-a"]))).toEqual([
      "uid-a",
      "uid-b",
    ]);
    expect(
      ludoMatchPlayerSubjects(viewWithSubjects(["uid-a", "bot:1b9d6bcd", "", "uid-b"])),
    ).toEqual(["uid-a", "uid-b"]);
  });

  it("puts the access collection under the match document and matches the pinned contract", () => {
    expect(ludoMatchAccessCollectionPath("ludo", "debug", "match-1")).toBe(
      `${PINNED.collectionPath}/match-1/${PINNED.accessCollection}`,
    );
    // A collection path has an odd segment count.
    expect(ludoMatchAccessCollectionPath("ludo", "debug", "match-1").split("/").length % 2).toBe(1);
  });

  it("writes one access document per human seat, named by the uid", async () => {
    const client = new FakeFirestoreClient();
    await new FirestoreMatchViewPublisher(client).publish(
      "ludo",
      ENVIRONMENT,
      "match-5",
      viewWithSubjects(["uid-a", "uid-b"]),
    );
    expect(accessDocs(client, "match-5")).toEqual(["uid-a", "uid-b"]);
  });

  it("writes the access documents before the match document", async () => {
    const client = new FakeFirestoreClient();
    await new FirestoreMatchViewPublisher(client).publish(
      "ludo",
      ENVIRONMENT,
      "match-5",
      viewWithSubjects(["uid-a"]),
    );
    expect(client.sets.map((s) => s.path.endsWith("/access"))).toEqual([true, false]);
  });

  it("leaves no trace of a bot seat or an unfilled seat anywhere", async () => {
    const client = new FakeFirestoreClient();
    await new FirestoreMatchViewPublisher(client).publish(
      "ludo",
      ENVIRONMENT,
      "match-5",
      viewWithSubjects(["uid-a", "bot:1b9d6bcd", ""]),
    );
    expect(accessDocs(client, "match-5")).toEqual(["uid-a"]);
    expect(JSON.stringify(client.sets)).not.toContain("bot:");
  });

  it("publishes no uid in the match document, whoever sits in the match", async () => {
    const client = new FakeFirestoreClient();
    await new FirestoreMatchViewPublisher(client).publish(
      "ludo",
      ENVIRONMENT,
      "match-5",
      viewWithSubjects(["uid-alice", "uid-bob"]),
    );
    const published = JSON.stringify(matchDoc(client).data);
    expect(published).not.toContain("uid-alice");
    expect(published).not.toContain("uid-bob");
    expect(published).not.toContain("playerSubjects");
    expect(Object.keys(matchDoc(client).data).sort()).toEqual([
      "environment",
      "match_id",
      "match_state",
      "published_at",
      "recent_events",
    ]);
  });

  it("does not rewrite an access document it already wrote, and adds a new player's", async () => {
    const client = new FakeFirestoreClient();
    const publisher = new FirestoreMatchViewPublisher(client);
    await publisher.publish("ludo", ENVIRONMENT, "match-5", viewWithSubjects(["uid-a"]));
    await publisher.publish("ludo", ENVIRONMENT, "match-5", viewWithSubjects(["uid-a"]));
    expect(accessDocs(client, "match-5")).toEqual(["uid-a"]);
    await publisher.publish("ludo", ENVIRONMENT, "match-5", viewWithSubjects(["uid-a", "uid-b"]));
    expect(accessDocs(client, "match-5")).toEqual(["uid-a", "uid-b"]);
  });

  it("scopes access documents per match", async () => {
    const client = new FakeFirestoreClient();
    const publisher = new FirestoreMatchViewPublisher(client);
    await publisher.publish("ludo", ENVIRONMENT, "match-5", viewWithSubjects(["uid-a"]));
    await publisher.publish("ludo", ENVIRONMENT, "match-6", {
      ...viewWithSubjects(["uid-a"]),
      matchId: "match-6",
    });
    expect(accessDocs(client, "match-5")).toEqual(["uid-a"]);
    expect(accessDocs(client, "match-6")).toEqual(["uid-a"]);
  });
});
