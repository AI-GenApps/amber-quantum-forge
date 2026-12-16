import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { LudoEnvironment, LudoMatchView } from "./contracts";
import {
  type FirestoreLikeClient,
  type FirestoreLikeCollection,
  type FirestoreLikeDocument,
  FirestoreMatchViewPublisher,
  ludoMatchPlayerAcl,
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
  playerSubjectsField: string;
  environments: string[];
};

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

    expect(client.collectionPaths).toEqual([ludoMatchViewCollectionPath("ludo", ENVIRONMENT)]);
    expect(client.collectionPaths[0]).toBe("games/ludo/environments/debug/matches");
    expect(client.sets).toHaveLength(1);
    expect(client.sets[0].docId).toBe("match-1");
  });

  it("writes the exact wire payload shape a client would read back", async () => {
    const client = new FakeFirestoreClient();
    const publisher = new FirestoreMatchViewPublisher(client);
    const view = fixtureView("match-2");

    await publisher.publish("ludo", ENVIRONMENT, "match-2", view);

    expect(client.sets[0].data).toEqual({
      ...matchViewToWire(view, null),
      playerSubjects: ["subject-0"],
    });
  });

  it("overwrites the same document on a second publish for the same match", async () => {
    const client = new FakeFirestoreClient();
    const publisher = new FirestoreMatchViewPublisher(client);

    await publisher.publish("ludo", ENVIRONMENT, "match-3", fixtureView("match-3"));
    await publisher.publish("ludo", ENVIRONMENT, "match-3", {
      ...fixtureView("match-3"),
      publishedAt: "2026-01-01T00:05:00.000Z",
    });

    expect(client.sets).toHaveLength(2);
    expect(client.sets.every((s) => s.docId === "match-3")).toBe(true);
    expect(client.sets[1].data.published_at).toBe("2026-01-01T00:05:00.000Z");
  });

  it("scopes the collection path per environment", async () => {
    const client = new FakeFirestoreClient();
    const publisher = new FirestoreMatchViewPublisher(client);

    await publisher.publish("ludo", "staging", "match-4", fixtureView("match-4"));

    expect(client.collectionPaths[0]).toBe("games/ludo/environments/staging/matches");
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

describe("playerSubjects", () => {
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

  it("is a flat, deduplicated list of the human seats' subjects", () => {
    expect(ludoMatchPlayerSubjects(viewWithSubjects(["uid-a", "uid-b", "uid-a"]))).toEqual([
      "uid-a",
      "uid-b",
    ]);
  });

  it("excludes bot seats and unfilled seats", () => {
    expect(
      ludoMatchPlayerSubjects(viewWithSubjects(["uid-a", "bot:1b9d6bcd", "", "uid-b"])),
    ).toEqual(["uid-a", "uid-b"]);
  });

  it("publishes the field named in the pinned contract", async () => {
    const client = new FakeFirestoreClient();
    await new FirestoreMatchViewPublisher(client).publish(
      "ludo",
      ENVIRONMENT,
      "match-5",
      viewWithSubjects(["uid-a", "bot:x"]),
    );
    const published = client.sets[0].data[PINNED.playerSubjectsField] as string[];
    expect(published).toContain("uid-a");
    expect(published).toHaveLength(2);
    expect(published.join(" ")).not.toContain("bot:");
  });

  it("pads the list to the seat count so its length never reveals a bot seat", () => {
    const vsBot = ludoMatchPlayerAcl(viewWithSubjects(["uid-a", "bot:1b9d6bcd"]));
    const vsHuman = ludoMatchPlayerAcl(viewWithSubjects(["uid-a", "uid-b"]));
    expect(vsBot).toHaveLength(2);
    expect(vsHuman).toHaveLength(2);
    expect(vsBot).toContain("uid-a");
    expect(vsBot.filter((entry) => entry !== "uid-a")[0]).toMatch(/^pad_[0-9a-f]{28}$/);
    expect(vsBot.join(" ")).not.toMatch(/bot:|seat_/);
  });

  it("uses fresh padding tokens on every call", () => {
    const view = viewWithSubjects(["uid-a", "bot:x"]);
    const pad = (acl: string[]) => acl.find((entry) => entry !== "uid-a");
    expect(pad(ludoMatchPlayerAcl(view))).not.toBe(pad(ludoMatchPlayerAcl(view)));
  });

  it("publishes only the wire view plus playerSubjects, nothing hidden", async () => {
    const client = new FakeFirestoreClient();
    await new FirestoreMatchViewPublisher(client).publish(
      "ludo",
      ENVIRONMENT,
      "match-5",
      viewWithSubjects(["uid-a"]),
    );
    expect(Object.keys(client.sets[0].data).sort()).toEqual([
      "environment",
      "match_id",
      "match_state",
      "playerSubjects",
      "published_at",
      "recent_events",
    ]);
  });
});
