import {
    type GameSnapshot,
    type OutfitPiece,
    type OutfitSlot,
} from "../shared/game-rules";
import type { RunwayEntry } from "../shared/runway";
import { renderMannequin } from "./mannequin";
import { createScreen, selectedPieces, type ScreenUI } from "./screen";
import { hideScoreStars, revealScoreStars } from "./score-effects";
import { cue } from "./Music";
import { renderRunway as renderRunwayUI } from "./runway";
import { palette } from "./ui-kit";
import { renderWardrobe } from "./wardrobe";

type ClientRequest =
    | { action: "get" | "submit" | "restart" | "next" | "runway-get" }
    | { action: "vote"; ownerUserId: number; lookId: number }
    | { action: "choose"; slot: OutfitSlot; pieceId: string };
type ServerResponse = { ok: boolean; state: GameSnapshot; error: string | undefined; runway?: RunwayEntry[] };
type RunwayUpdate =
    | { action: "upsert"; entry: Omit<RunwayEntry, "voted"> }
    | { action: "remove"; ownerUserId: number }
    | { action: "votes"; counts: Array<{ ownerUserId: number; lookId: number; votes: number }> };

const players = game.GetService("Players");
const replicatedStorage = game.GetService("ReplicatedStorage");
const player = players.LocalPlayer;
const playerGui = player.WaitForChild("PlayerGui") as PlayerGui;
const remote = replicatedStorage.WaitForChild("DressRehearsalRequest") as RemoteFunction;
const runwayRemote = replicatedStorage.WaitForChild("DressRehearsalRunway") as RemoteEvent;
const progressionUpdated = replicatedStorage.WaitForChild("ProgressionUpdated") as RemoteEvent;
let currentState: GameSnapshot | undefined;
let runwayEntries: RunwayEntry[] = [];
let selectedSlot: OutfitSlot = "top";
let noticeText = "Choose pieces to start your fitting.";
let screen: ScreenUI | undefined;
let profileRetryScheduled = false;
let profileRefreshScheduled = false;

function parseResponse(value: unknown): ServerResponse | undefined {
    if (!typeIs(value, "table")) return undefined;
    const candidate = value as { ok?: unknown; state?: unknown; error?: unknown };
    if (!typeIs(candidate.ok, "boolean") || !typeIs(candidate.state, "table")) return undefined;
    return candidate as ServerResponse;
}

function parseRunwayEntry(value: unknown, includeVoted: boolean): RunwayEntry | Omit<RunwayEntry, "voted"> | undefined {
    if (!typeIs(value, "table")) return undefined;
    const candidate = value as Partial<RunwayEntry>;
    if (!typeIs(candidate.ownerUserId, "number") || !typeIs(candidate.ownerName, "string") || !typeIs(candidate.lookId, "number")) return undefined;
    if (!typeIs(candidate.briefTitle, "string") || !typeIs(candidate.pieceIds, "table") || !typeIs(candidate.pieceNames, "table") || !typeIs(candidate.stars, "number") || !typeIs(candidate.harmony, "number")) return undefined;
    const pieceIds: string[] = [];
    for (const id of candidate.pieceIds as string[]) {
        if (typeIs(id, "string")) pieceIds.push(id);
    }
    const pieceNames: string[] = [];
    for (const name of candidate.pieceNames as string[]) {
        if (typeIs(name, "string")) pieceNames.push(name);
    }
    const entry = { ownerUserId: candidate.ownerUserId, ownerName: candidate.ownerName, lookId: candidate.lookId, briefTitle: candidate.briefTitle, pieceIds, pieceNames, stars: candidate.stars, harmony: candidate.harmony };
    if (!typeIs(candidate.votes, "number")) return undefined;
    if (!includeVoted) return { ...entry, votes: candidate.votes };
    if (!typeIs(candidate.voted, "boolean")) return undefined;
    return { ...entry, votes: candidate.votes, voted: candidate.voted };
}

function parseRunwayEntries(value: unknown): RunwayEntry[] | undefined {
    if (!typeIs(value, "table")) return undefined;
    const entries: RunwayEntry[] = [];
    for (const candidate of value as unknown[]) {
        const entry = parseRunwayEntry(candidate, true);
        if (entry && "voted" in entry) entries.push(entry);
    }
    return entries;
}

function renderSharedRunway(): void {
    if (screen) renderRunwayUI(screen.runway, runwayEntries, player.UserId);
}

function parseRunwayUpdate(value: unknown): RunwayUpdate | undefined {
    if (!typeIs(value, "table")) return undefined;
    const update = value as { action?: unknown; entry?: unknown; ownerUserId?: unknown; counts?: unknown };
    if (update.action === "upsert") {
        const entry = parseRunwayEntry(update.entry, false);
        if (!entry) return undefined;
        return { action: "upsert", entry };
    }
    if (update.action === "remove" && typeIs(update.ownerUserId, "number")) return { action: "remove", ownerUserId: update.ownerUserId };
    if (update.action !== "votes" || !typeIs(update.counts, "table")) return undefined;
    const counts: Array<{ ownerUserId: number; lookId: number; votes: number }> = [];
    for (const raw of update.counts as unknown[]) {
        if (!typeIs(raw, "table")) continue;
        const item = raw as { ownerUserId?: unknown; lookId?: unknown; votes?: unknown };
        if (typeIs(item.ownerUserId, "number") && typeIs(item.lookId, "number") && typeIs(item.votes, "number")) {
            counts.push({ ownerUserId: item.ownerUserId, lookId: item.lookId, votes: item.votes });
        }
    }
    return { action: "votes", counts };
}

function applyRunwayUpdate(value: unknown): void {
    const update = parseRunwayUpdate(value);
    if (!update) return;
    if (update.action === "upsert") {
        const previous = runwayEntries.find((entry) => entry.ownerUserId === update.entry.ownerUserId);
        const voted = previous?.lookId === update.entry.lookId ? previous.voted : false;
        runwayEntries = runwayEntries.filter((entry) => entry.ownerUserId !== update.entry.ownerUserId);
        runwayEntries.push({ ...update.entry, voted });
    } else if (update.action === "remove") {
        runwayEntries = runwayEntries.filter((entry) => entry.ownerUserId !== update.ownerUserId);
    } else {
        for (const change of update.counts) {
            const entry = runwayEntries.find((candidate) => candidate.ownerUserId === change.ownerUserId && candidate.lookId === change.lookId);
            if (entry) entry.votes = change.votes;
        }
    }
    renderSharedRunway();
}

function updateResult(): void {
    if (!currentState || !screen) return;
    const metrics = currentState.metrics;
    const ruleNotes = currentState.challenge.rules.map((rule, index) => {
        const status = metrics.ruleChecks[index] ? "✓" : "○";
        return `${rule.label} ${status}`;
    });
    screen.summary.Text = `${metrics.filled} / 6 PIECES  ·  ${ruleNotes.join("  ·  ")}`;
    screen.summary.TextColor3 = metrics.rulesMet === 2 ? palette.tealDeep : palette.coral;
    if (currentState.result?.complete) {
        const result = currentState.result;
        screen.result.Text = `${result.stars} / 3 STARS  ·  HARMONY ${result.harmony}`;
        screen.result.TextColor3 = result.stars === 3 ? palette.tealDeep : palette.ink;
        screen.stars.Text = "★  ★  ★";
        screen.stars.Visible = true;
    } else if (currentState.result) {
        screen.result.Text = `Add ${6 - metrics.filled} pieces to finish this look.`;
        screen.result.TextColor3 = palette.coral;
        screen.stars.Visible = false;
    } else if (metrics.complete) {
        screen.result.Text = "All six pieces are in place. Finish to see your stars.";
        screen.result.TextColor3 = palette.ink;
        screen.stars.Visible = false;
    } else {
        screen.result.Text = noticeText;
        screen.result.TextColor3 = palette.muted;
        screen.stars.Visible = false;
    }
}

function render(): void {
    if (!currentState || !screen) return;
    renderWardrobe(screen.wardrobe, currentState, selectedSlot);
    renderMannequin(screen.mannequin, selectedPieces(currentState));
    screen.challengeTitle.Text = currentState.challenge.title;
    screen.brief.Text = `${currentState.challenge.client} · ${currentState.challenge.brief}`;
    updateResult();
}

function send(request: ClientRequest): void {
    const [ok, value] = pcall(() => remote.InvokeServer(request));
    if (!ok) {
        noticeText = "Fitting desk offline · tap to retry.";
        updateResult();
        return;
    }
    const response = parseResponse(value);
    if (!response) {
        noticeText = "Fitting response unreadable · retry.";
        updateResult();
        return;
    }
    currentState = response.state;
    if (response.runway) runwayEntries = parseRunwayEntries(response.runway) ?? runwayEntries;
    if (response.ok) profileRetryScheduled = false;
    if (!response.ok) {
        noticeText = `Could not apply · ${response.error ?? "unknown error"}.`;
        cue("miss");
        if (response.error === "profile-loading" && !profileRetryScheduled) {
            profileRetryScheduled = true;
            task.delay(2, () => {
                profileRetryScheduled = false;
                send({ action: "get" });
            });
        }
    } else if (request.action === "choose") {
        noticeText = "Piece added to the look.";
        cue("action");
    } else if (request.action === "restart") {
        noticeText = `${response.state.challenge.client} is ready for a fresh look.`;
        cue("action");
    } else if (request.action === "next") {
        noticeText = `New brief: ${response.state.challenge.title}.`;
        cue("action");
    } else if (request.action === "submit") {
        noticeText = "Result updated.";
        cue(response.state.result?.complete ? "success" : "miss");
    } else if (request.action === "vote") {
        noticeText = "Your vote is on the runway.";
        cue("success");
    } else if (request.action !== "runway-get") noticeText = "Choose pieces to start your fitting.";
    const activeScreen = screen;
    if (!activeScreen) return;
    render();
    renderSharedRunway();
    if (request.action === "submit" && response.state.result?.complete) {
        revealScoreStars(activeScreen.stars, response.state.result.stars);
    } else if (request.action !== "get") {
        hideScoreStars(activeScreen.stars);
    }
}

function pieceForIndex(index: number): OutfitPiece | undefined {
    return currentState?.choices[selectedSlot][index];
}

screen = createScreen(
    playerGui,
    (slot) => {
        selectedSlot = slot;
        render();
    },
    (index) => {
        const piece = pieceForIndex(index);
        if (piece) send({ action: "choose", slot: selectedSlot, pieceId: piece.id });
    },
    () => {
        selectedSlot = "top";
        send({ action: "restart" });
    },
    () => {
        selectedSlot = "top";
        send({ action: "next" });
    },
    () => send({ action: "runway-get" }),
    (ownerUserId, lookId) => send({ action: "vote", ownerUserId, lookId }),
);

screen.finish.Activated.Connect(() => send({ action: "submit" }));
runwayRemote.OnClientEvent.Connect((value) => applyRunwayUpdate(value));
progressionUpdated.OnClientEvent.Connect(() => {
    if (profileRefreshScheduled) return;
    profileRefreshScheduled = true;
    task.delay(0.2, () => {
        profileRefreshScheduled = false;
        send({ action: "get" });
    });
});
send({ action: "get" });
