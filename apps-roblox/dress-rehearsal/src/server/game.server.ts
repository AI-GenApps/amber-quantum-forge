import {
    CHALLENGE,
    CHALLENGES,
    choosePiece,
    getPiecesForSlot,
    nextChallengeIndex,
    scoreOutfit,
    SLOT_ORDER,
    type GameSnapshot,
    type Outfit,
    type OutfitScore,
    type OutfitSlot,
} from "../shared/game-rules";
import { buildStage } from "./world";

type DressSession = { challengeIndex: number; outfit: Outfit; result: OutfitScore | undefined };
type ServerRequest = { action: string; slot?: unknown; pieceId?: unknown };

const players = game.GetService("Players");
const replicatedStorage = game.GetService("ReplicatedStorage");
const sessions = new Map<number, DressSession>();
const oldRemote = replicatedStorage.FindFirstChild("DressRehearsalRequest");
oldRemote?.Destroy();
const remote = new Instance("RemoteFunction");
remote.Name = "DressRehearsalRequest";
remote.Parent = replicatedStorage;

function createSession(): DressSession {
    return { challengeIndex: 0, outfit: {}, result: undefined };
}

function isSlot(value: unknown): value is OutfitSlot {
    return SLOT_ORDER.some((slot) => slot === value);
}

function getSession(userId: number): DressSession {
    let session = sessions.get(userId);
    if (!session) {
        session = createSession();
        sessions.set(userId, session);
    }
    return session;
}

function snapshot(session: DressSession): GameSnapshot {
    const challenge = CHALLENGES[session.challengeIndex] ?? CHALLENGE;
    return {
        challenge,
        slots: SLOT_ORDER,
        choices: {
            top: getPiecesForSlot("top"),
            bottom: getPiecesForSlot("bottom"),
            shoes: getPiecesForSlot("shoes"),
            bag: getPiecesForSlot("bag"),
            hat: getPiecesForSlot("hat"),
            accessory: getPiecesForSlot("accessory"),
        },
        look: { ...session.outfit },
        metrics: scoreOutfit(session.outfit, challenge),
        result: session.result,
    };
}

function response(session: DressSession, errorMessage: string | undefined): { ok: boolean; state: GameSnapshot; error: string | undefined } {
    return { ok: errorMessage === undefined, state: snapshot(session), error: errorMessage };
}

function parseRequest(value: unknown): ServerRequest | undefined {
    if (!typeIs(value, "table")) return undefined;
    const request = value as { action?: unknown; slot?: unknown; pieceId?: unknown };
    if (!typeIs(request.action, "string")) return undefined;
    return { action: request.action, slot: request.slot, pieceId: request.pieceId };
}

buildStage();

remote.OnServerInvoke = (player, payload: unknown) => {
    const session = getSession(player.UserId);
    const request = parseRequest(payload);
    if (!request) return response(session, "invalid-request");

    if (request.action === "choose") {
        if (!isSlot(request.slot) || !typeIs(request.pieceId, "string")) {
            return response(session, "invalid-choice");
        }
        const outfit = choosePiece(session.outfit, request.slot, request.pieceId);
        if (!outfit) return response(session, "piece-does-not-fit-slot");
        session.outfit = outfit;
        session.result = undefined;
    } else if (request.action === "submit") {
        session.result = scoreOutfit(session.outfit, CHALLENGES[session.challengeIndex] ?? CHALLENGE);
    } else if (request.action === "restart") {
        sessions.set(player.UserId, createSession());
        const resetSession = getSession(player.UserId);
        resetSession.challengeIndex = session.challengeIndex;
        return response(resetSession, undefined);
    } else if (request.action === "next") {
        session.challengeIndex = nextChallengeIndex(session.challengeIndex);
        session.outfit = {};
        session.result = undefined;
    } else if (request.action !== "get") {
        return response(session, "unknown-action");
    }

    return response(session, undefined);
};

players.PlayerRemoving.Connect((player) => {
    sessions.delete(player.UserId);
});
