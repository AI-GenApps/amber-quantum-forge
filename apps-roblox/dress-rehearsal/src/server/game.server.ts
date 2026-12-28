import { CHALLENGES, choosePiece, PIECES, scoreOutfit, SLOT_ORDER, type GameSnapshot, type OutfitSlot } from "../shared/game-rules";
import { catalog } from "../shared/progression-catalog";
import { allowGameRequest, createRateLimitState, forgetRateLimitPlayer } from "../shared/rate-limit";
import { castRunwayVote, countRunwayVotes, removeRunwayVotesByPlayer, type RunwayEntry, type RunwayVotes } from "../shared/runway";
import { createDressSession, restoreDressSession, serializeDressSession, snapshotFromSession, sumChallengeStars, type DressSession } from "../shared/session-persistence";
import { progression } from "./progression-service";
import { buildStage } from "./world";

type ServerRequest = { action: string; slot?: unknown; pieceId?: unknown; ownerUserId?: unknown; lookId?: unknown };
type ServerResponse = { ok: boolean; state: GameSnapshot; error: string | undefined; runway?: RunwayEntry[] };
type RunwayUpdate =
    | { action: "upsert"; entry: Omit<RunwayEntry, "voted"> }
    | { action: "remove"; ownerUserId: number }
    | { action: "votes"; counts: Array<{ ownerUserId: number; lookId: number; votes: number }> };

const players = game.GetService("Players");
const replicatedStorage = game.GetService("ReplicatedStorage");
const sessions = new Map<number, DressSession>();
const busyPlayers = new Set<number>();
const rateLimits = createRateLimitState();
const runwayEntries = new Map<number, Omit<RunwayEntry, "votes" | "voted">>();
const runwayVotes: RunwayVotes = new Map();
const lookSequences = new Map<number, number>();
replicatedStorage.FindFirstChild("DressRehearsalRequest")?.Destroy();
replicatedStorage.FindFirstChild("DressRehearsalRunway")?.Destroy();
const remote = new Instance("RemoteFunction");
remote.Name = "DressRehearsalRequest";
remote.Parent = replicatedStorage;
const runwayRemote = new Instance("RemoteEvent");
runwayRemote.Name = "DressRehearsalRunway";
runwayRemote.Parent = replicatedStorage;

function parseRequest(value: unknown): ServerRequest | undefined {
    if (!typeIs(value, "table")) return undefined;
    const request = value as ServerRequest;
    if (!typeIs(request.action, "string")) return undefined;
    return request;
}

function isSlot(value: unknown): value is OutfitSlot {
    return SLOT_ORDER.some((slot) => slot === value);
}

function ownsPiece(player: Player, pieceId: string): boolean {
    const item = catalog.find((entry) => entry.id === pieceId);
    const profile = progression.getProfile(player);
    return item !== undefined && (item.defaultOwned || profile?.owned[item.id] === true);
}

function ownedSnapshot(player: Player, session: DressSession): GameSnapshot {
    const state = snapshotFromSession(session);
    const choices: GameSnapshot["choices"] = { top: [], bottom: [], shoes: [], bag: [], hat: [], accessory: [] };
    for (const slot of SLOT_ORDER) {
        for (const piece of state.choices[slot]) {
            if (ownsPiece(player, piece.id)) choices[slot].push(piece);
        }
    }
    return { ...state, choices };
}

function runwaySnapshot(player: Player): RunwayEntry[] {
    const entries: RunwayEntry[] = [];
    for (const [ownerUserId, entry] of runwayEntries) {
        const votes = runwayVotes.get(ownerUserId);
        entries.push({ ...entry, votes: votes ? countRunwayVotes(votes.voters) : 0, voted: votes?.voters.has(player.UserId) ?? false });
    }
    return entries;
}

function response(player: Player, session: DressSession, errorMessage: string | undefined, includeRunway = false): ServerResponse {
    const result: ServerResponse = { ok: errorMessage === undefined, state: ownedSnapshot(player, session), error: errorMessage };
    if (includeRunway) result.runway = runwaySnapshot(player);
    return result;
}

function persistSession(player: Player, session: DressSession): void {
    progression.updateProgress(player, (current) => ({ ...current, dressRehearsal: serializeDressSession(session) }));
}

function buildRunwayEntry(player: Player, session: DressSession, lookId: number): Omit<RunwayEntry, "votes" | "voted"> {
    const challenge = CHALLENGES[session.challengeIndex] ?? CHALLENGES[0];
    const pieceIds: string[] = [];
    const pieceNames: string[] = [];
    for (const slot of SLOT_ORDER) {
        const id = session.outfit[slot];
        const piece = PIECES.find((item) => item.id === id && item.slot === slot);
        if (piece) {
            pieceIds.push(piece.id);
            pieceNames.push(piece.name);
        }
    }
    const score = session.result ?? scoreOutfit(session.outfit, challenge);
    return {
        ownerUserId: player.UserId,
        ownerName: player.DisplayName,
        lookId,
        briefTitle: challenge.title,
        pieceIds,
        pieceNames,
        stars: score.stars,
        harmony: score.harmony,
    };
}

function publishRunwayLook(player: Player, session: DressSession): void {
    const lookId = (lookSequences.get(player.UserId) ?? 0) + 1;
    lookSequences.set(player.UserId, lookId);
    const entry = buildRunwayEntry(player, session, lookId);
    runwayEntries.set(player.UserId, entry);
    runwayVotes.set(player.UserId, { lookId, voters: new Set<number>() });
    runwayRemote.FireAllClients({ action: "upsert", entry: { ...entry, votes: 0 } } satisfies RunwayUpdate);
}

function updateBestStars(player: Player, session: DressSession): void {
    const challenge = CHALLENGES[session.challengeIndex];
    const result = session.result;
    if (!challenge || !result?.complete) return;
    const previous = session.challengeStars[challenge.id] ?? 0;
    if (result.stars <= previous) return;
    for (let star = previous + 1; star <= result.stars; star += 1) progression.award(player, 6, `dress-${challenge.id}-star-${star}`);
    session.challengeStars[challenge.id] = result.stars;
    progression.recordBest(player, "dress-total-stars", sumChallengeStars(session.challengeStars));
}

function loadPlayer(player: Player): void {
    while (player.Parent === players && !progression.isReady(player)) task.wait(0.5);
    if (player.Parent === undefined || !progression.isReady(player) || sessions.has(player.UserId)) return;
    const profile = progression.getProfile(player);
    if (!profile) return;
    sessions.set(player.UserId, restoreDressSession(profile.progress.dressRehearsal));
}

function applyRequest(player: Player, request: ServerRequest): ServerResponse {
    const session = sessions.get(player.UserId);
    if (!session || !progression.isReady(player)) return response(player, session ?? createDressSession(), "profile-loading", request.action === "runway-get");
    if (request.action === "get" || request.action === "runway-get") return response(player, session, undefined, true);
    if (busyPlayers.has(player.UserId)) return response(player, session, "fitting-busy");
    busyPlayers.add(player.UserId);
    let errorMessage: string | undefined;
    try {
        if (request.action === "choose") {
            if (!isSlot(request.slot) || !typeIs(request.pieceId, "string")) errorMessage = "invalid-choice";
            else if (!ownsPiece(player, request.pieceId)) errorMessage = "piece-not-owned";
            else {
                const outfit = choosePiece(session.outfit, request.slot, request.pieceId);
                if (!outfit) errorMessage = "piece-does-not-fit-slot";
                else {
                    session.outfit = outfit;
                    session.result = undefined;
                    persistSession(player, session);
                }
            }
        } else if (request.action === "submit") {
            const challenge = CHALLENGES[session.challengeIndex] ?? CHALLENGES[0];
            session.result = scoreOutfit(session.outfit, challenge);
            if (session.result.complete) {
                updateBestStars(player, session);
                publishRunwayLook(player, session);
            }
            persistSession(player, session);
        } else if (request.action === "restart") {
            session.outfit = {};
            session.result = undefined;
            persistSession(player, session);
        } else if (request.action === "next") {
            session.challengeIndex = session.challengeIndex >= CHALLENGES.size() - 1 ? 0 : session.challengeIndex + 1;
            session.outfit = {};
            session.result = undefined;
            persistSession(player, session);
        } else if (request.action === "vote") {
            if (!typeIs(request.ownerUserId, "number") || request.ownerUserId % 1 !== 0 || !typeIs(request.lookId, "number") || request.lookId % 1 !== 0) errorMessage = "invalid-vote";
            else {
                const result = castRunwayVote(runwayVotes, player.UserId, request.ownerUserId, request.lookId);
                if (!result.ok) errorMessage = result.reason;
                else runwayRemote.FireAllClients({ action: "votes", counts: [{ ownerUserId: request.ownerUserId, lookId: request.lookId, votes: result.votes }] } satisfies RunwayUpdate);
            }
        } else errorMessage = "unknown-action";
    } finally {
        busyPlayers.delete(player.UserId);
    }
    return response(player, session, errorMessage, request.action === "vote");
}

buildStage();
remote.OnServerInvoke = (player, payload: unknown) => {
    if (!allowGameRequest(rateLimits, player.UserId, os.clock())) return response(player, sessions.get(player.UserId) ?? createDressSession(), "rate-limited");
    const request = parseRequest(payload);
    if (!request) return response(player, sessions.get(player.UserId) ?? createDressSession(), "invalid-request");
    return applyRequest(player, request);
};

players.PlayerAdded.Connect((player) => task.spawn(() => loadPlayer(player)));
players.GetPlayers().forEach((player) => task.spawn(() => loadPlayer(player)));
players.PlayerRemoving.Connect((player) => {
    const session = sessions.get(player.UserId);
    if (session) persistSession(player, session);
    sessions.delete(player.UserId);
    runwayEntries.delete(player.UserId);
    runwayVotes.delete(player.UserId);
    runwayRemote.FireAllClients({ action: "remove", ownerUserId: player.UserId } satisfies RunwayUpdate);
    const voteChanges = removeRunwayVotesByPlayer(runwayVotes, player.UserId);
    if (voteChanges.size() > 0) {
        const counts = voteChanges.map((item) => ({ ...item, lookId: runwayVotes.get(item.ownerUserId)?.lookId ?? 0 }));
        runwayRemote.FireAllClients({ action: "votes", counts } satisfies RunwayUpdate);
    }
    lookSequences.delete(player.UserId);
    busyPlayers.delete(player.UserId);
    forgetRateLimitPlayer(rateLimits, player.UserId);
    progression.release(player);
});
