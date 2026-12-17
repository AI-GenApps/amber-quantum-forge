/// An in-memory Firestore for the Ludo mirror tests (publisher, cleanup, cron, account erasure):
/// it implements the small surfaces `firestore-match-view-publisher.ts` and
/// `firestore-match-view-cleanup.ts` declare, so no Admin SDK credentials or network are needed.
/// Not imported by production code.
import type {
  FirestoreCleanupClient,
  FirestoreCleanupCollection,
  FirestoreCleanupDocumentRef,
} from "./firestore-match-view-cleanup";
import type {
  FirestoreLikeClient,
  FirestoreLikeCollection,
  FirestoreLikeDocument,
} from "./firestore-match-view-publisher";

export type FakeFirestoreOperation = "set" | "delete" | "list" | "query";

export class FakeFirestore implements FirestoreLikeClient, FirestoreCleanupClient {
  /** The stored documents, keyed by full path (`collection/id`). */
  readonly docs = new Map<string, Record<string, unknown>>();
  readonly collectionPaths: string[] = [];
  /** Every `set`, in call order. */
  readonly sets: { path: string; docId: string; data: Record<string, unknown> }[] = [];
  /** Full paths of every `delete`, in call order. */
  readonly deletes: string[] = [];
  /** Makes the matching operation reject with `Error("firestore down")` (for failure tests). */
  failWhen: ((operation: FakeFirestoreOperation, path: string) => boolean) | null = null;

  private check(operation: FakeFirestoreOperation, path: string): void {
    if (this.failWhen?.(operation, path)) throw new Error("firestore down");
  }

  /** Ids of the documents directly in `path`. */
  idsIn(path: string): string[] {
    return [...this.docs.keys()]
      .filter((key) => key.startsWith(`${path}/`) && !key.slice(path.length + 1).includes("/"))
      .map((key) => key.slice(path.length + 1))
      .sort();
  }

  collection(path: string): FirestoreLikeCollection & FirestoreCleanupCollection {
    this.collectionPaths.push(path);
    return {
      doc: (docId: string): FirestoreLikeDocument & { delete(): Promise<unknown> } => ({
        set: async (data: Record<string, unknown>) => {
          this.check("set", `${path}/${docId}`);
          this.sets.push({ path, docId, data });
          this.docs.set(`${path}/${docId}`, data);
        },
        delete: async () => {
          this.check("delete", `${path}/${docId}`);
          this.deletes.push(`${path}/${docId}`);
          this.docs.delete(`${path}/${docId}`);
        },
      }),
      listDocuments: async (): Promise<FirestoreCleanupDocumentRef[]> => {
        this.check("list", path);
        return this.idsIn(path).map((id) => ({
          id,
          delete: async () => {
            this.check("delete", `${path}/${id}`);
            this.deletes.push(`${path}/${id}`);
            this.docs.delete(`${path}/${id}`);
          },
        }));
      },
      where: (field: string, _op: "<=", value: string) => ({
        limit: (n: number) => ({
          get: async () => {
            this.check("query", path);
            const due = this.idsIn(path).filter((id) => {
              const fieldValue = this.docs.get(`${path}/${id}`)?.[field];
              return typeof fieldValue === "string" && fieldValue <= value;
            });
            return { docs: due.slice(0, n).map((id) => ({ id })) };
          },
        }),
      }),
    };
  }
}
