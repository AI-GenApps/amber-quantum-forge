import {
    createSession,
    createSessionView,
    harvestPlant,
    plantSeed,
    type Session,
    type SessionView,
    waterPlant,
} from "../shared/game-rules";
import { buildTerrarium } from "./world";

type ServerRequest = { action: string; potIndex?: unknown; speciesId?: unknown };
type ServerResponse = { ok: boolean; state: SessionView; error: string | undefined };

const players = game.GetService("Players");
const replicatedStorage = game.GetService("ReplicatedStorage");
const sessions = new Map<number, Session>();
replicatedStorage.FindFirstChild("PocketBiomeRequest")?.Destroy();
const remote = new Instance("RemoteFunction");
remote.Name = "PocketBiomeRequest";
remote.Parent = replicatedStorage;

function getSession(userId: number): Session {
    let session = sessions.get(userId);
    if (!session) {
        session = createSession();
        sessions.set(userId, session);
    }
    return session;
}

function parseRequest(value: unknown): ServerRequest | undefined {
    if (!typeIs(value, "table")) return undefined;
    const request = value as { action?: unknown; potIndex?: unknown; speciesId?: unknown };
    if (!typeIs(request.action, "string")) return undefined;
    return { action: request.action, potIndex: request.potIndex, speciesId: request.speciesId };
}

function response(session: Session, now: number, errorMessage: string | undefined): ServerResponse {
    return { ok: errorMessage === undefined, state: createSessionView(session, now), error: errorMessage };
}

buildTerrarium();

remote.OnServerInvoke = (player, payload: unknown) => {
    let session = getSession(player.UserId);
    const request = parseRequest(payload);
    if (!request) return response(session, os.time(), "invalid-request");
    const now = os.time();

    if (request.action === "plant") {
        if (!typeIs(request.potIndex, "number") || !typeIs(request.speciesId, "string")) {
            return response(session, now, "invalid-plant-request");
        }
        const result = plantSeed(session, request.potIndex, request.speciesId, now);
        if (result.ok) session = result.session;
        if (result.ok) sessions.set(player.UserId, session);
        return response(session, now, result.ok ? undefined : result.reason);
    }

    if (request.action === "harvest") {
        if (!typeIs(request.potIndex, "number")) return response(session, now, "invalid-harvest-request");
        const result = harvestPlant(session, request.potIndex, now);
        if (result.ok) {
            session = result.session;
            sessions.set(player.UserId, session);
        }
        return response(session, now, result.ok ? undefined : result.reason);
    }

    if (request.action === "water") {
        if (!typeIs(request.potIndex, "number")) return response(session, now, "invalid-water-request");
        const result = waterPlant(session, request.potIndex, now);
        if (result.ok) {
            session = result.session;
            sessions.set(player.UserId, session);
        }
        return response(session, now, result.ok ? undefined : result.reason);
    }

    if (request.action !== "get") return response(session, now, "unknown-action");
    return response(session, now, undefined);
};

players.PlayerRemoving.Connect((player) => {
    sessions.delete(player.UserId);
});
