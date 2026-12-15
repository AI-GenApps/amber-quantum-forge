import {
    type GameSnapshot,
    type OutfitPiece,
    type OutfitSlot,
} from "../shared/game-rules";
import { renderMannequin } from "./mannequin";
import { createScreen, selectedPieces, type ScreenUI } from "./screen";
import { hideScoreStars, revealScoreStars } from "./score-effects";
import { palette } from "./ui-kit";
import { renderWardrobe } from "./wardrobe";

type ClientRequest =
    | { action: "get" | "submit" | "restart" | "next" }
    | { action: "choose"; slot: OutfitSlot; pieceId: string };
type ServerResponse = { ok: boolean; state: GameSnapshot; error: string | undefined };

const players = game.GetService("Players");
const replicatedStorage = game.GetService("ReplicatedStorage");
const player = players.LocalPlayer;
const playerGui = player.WaitForChild("PlayerGui") as PlayerGui;
const remote = replicatedStorage.WaitForChild("DressRehearsalRequest") as RemoteFunction;
let currentState: GameSnapshot | undefined;
let selectedSlot: OutfitSlot = "top";
let noticeText = "Choose pieces to start your fitting.";
let screen: ScreenUI | undefined;

function parseResponse(value: unknown): ServerResponse | undefined {
    if (!typeIs(value, "table")) return undefined;
    const candidate = value as { ok?: unknown; state?: unknown; error?: unknown };
    if (!typeIs(candidate.ok, "boolean") || !typeIs(candidate.state, "table")) return undefined;
    return candidate as ServerResponse;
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
    if (!response.ok) noticeText = `Could not apply · ${response.error ?? "unknown error"}.`;
    else if (request.action === "choose") noticeText = "Piece added to the look.";
    else if (request.action === "restart") noticeText = `${response.state.challenge.client} is ready for a fresh look.`;
    else if (request.action === "next") noticeText = `New brief: ${response.state.challenge.title}.`;
    else if (request.action === "submit") noticeText = "Result updated.";
    else noticeText = "Choose pieces to start your fitting.";
    const activeScreen = screen;
    if (!activeScreen) return;
    render();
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
);

screen.finish.Activated.Connect(() => send({ action: "submit" }));
send({ action: "get" });
