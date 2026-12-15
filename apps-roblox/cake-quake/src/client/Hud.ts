import type { GameState } from "./GameState";
import { corner, createButton, label, pill, stroke } from "./HudParts";

const TweenService = game.GetService("TweenService");
const NAVY = Color3.fromRGB(40, 44, 78);
const CREAM = Color3.fromRGB(255, 246, 221);
const CORAL = Color3.fromRGB(244, 102, 125);
const PINK = Color3.fromRGB(203, 58, 91);
const WHITE = Color3.fromRGB(255, 255, 255);
const TEAM_COLORS = [
	Color3.fromRGB(255, 211, 94),
	Color3.fromRGB(247, 103, 129),
	Color3.fromRGB(114, 223, 194),
	Color3.fromRGB(174, 151, 234),
];

export type Hud = {
	dropButton: TextButton;
	retryButton: TextButton;
	replayButton: TextButton;
	skipReplayButton: TextButton;
	render: (state: GameState, ready: boolean, pending: "sync" | "drop" | "retry" | undefined, replaying: boolean, terminalReady: boolean) => void;
	emitTeamConfetti: () => void;
	showVerdict: (text: string, tint: Color3) => void;
	destroy: () => void;
};

function makeShadow(parent: Instance, name: string, size: UDim2, position: UDim2, radius: number): Frame {
	const shadow = new Instance("Frame");
	shadow.Name = name;
	shadow.Size = size;
	shadow.Position = position;
	shadow.BackgroundColor3 = NAVY;
	shadow.BorderSizePixel = 0;
	shadow.ZIndex = 1;
	shadow.Parent = parent;
	corner(shadow, radius);
	return shadow;
}

function createStat(parent: Instance, name: string, x: number, width: number): TextLabel {
	const value = label(parent, name, new UDim2(0, x, 0, 0), new UDim2(0, width, 0, 18), "", 11, NAVY);
	value.TextXAlignment = Enum.TextXAlignment.Left;
	value.TextWrapped = false;
	return value;
}

export function createHud(playerGui: PlayerGui): Hud {
	const gui = new Instance("ScreenGui");
	gui.Name = "WobblecakeHud";
	gui.ResetOnSpawn = false;
	gui.IgnoreGuiInset = false;
	gui.DisplayOrder = 20;
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
	gui.Parent = playerGui;

	const root = new Instance("Frame");
	root.Name = "Overlay";
	root.Size = new UDim2(1, 0, 1, 0);
	root.BackgroundTransparency = 1;
	root.Parent = gui;

	const header = pill(root, "ScorePanel", new UDim2(0, 14, 0, 10), new UDim2(0, 290, 0, 62), CREAM);
	header.ZIndex = 2;
	stroke(header, NAVY, 2.4);
	const title = label(header, "GameTitle", new UDim2(0, 11, 0, 4), new UDim2(1, -22, 0, 21), "WOBBLECAKE!", 15, CORAL, Enum.Font.GothamBlack);
	title.TextXAlignment = Enum.TextXAlignment.Left;
	title.ZIndex = 3;
	const stackStat = createStat(header, "StackStat", 11, 91);
	const bestStat = createStat(header, "BestStat", 103, 72);
	const teamStat = createStat(header, "TeamStat", 178, 98);
	stackStat.ZIndex = 3;
	bestStat.ZIndex = 3;
	teamStat.ZIndex = 3;

	const dropSize = new UDim2(0, 184, 0, 56);
	const dropPosition = new UDim2(1, -202, 1, -17);
	const dropShadow = makeShadow(root, "DropShadow", dropSize, new UDim2(1, -202, 1, -11), 19);
	const dropButton = createButton(root, "DropButton", "DROP!", PINK, WHITE, NAVY);
	dropButton.AnchorPoint = new Vector2(0, 1);
	dropShadow.AnchorPoint = new Vector2(0, 1);
	dropButton.Size = dropSize;
	dropButton.Position = dropPosition;
	dropButton.ZIndex = 3;
	dropButton.TextSize = 20;
	const dropConstraint = new Instance("UISizeConstraint");
	dropConstraint.MinSize = new Vector2(154, 48);
	dropConstraint.MaxSize = new Vector2(204, 62);
	dropConstraint.Parent = dropButton;
	const dropShadowConstraint = new Instance("UISizeConstraint");
	dropShadowConstraint.MinSize = dropConstraint.MinSize;
	dropShadowConstraint.MaxSize = dropConstraint.MaxSize;
	dropShadowConstraint.Parent = dropShadow;

	const verdict = label(root, "Verdict", new UDim2(0.5, -120, 0, 80), new UDim2(0, 240, 0, 34), "", 18, WHITE, Enum.Font.GothamBlack);
	verdict.TextStrokeColor3 = NAVY;
	verdict.TextStrokeTransparency = 0.1;
	verdict.ZIndex = 5;
	verdict.Visible = false;

	const resultShadow = makeShadow(root, "ResultShadow", new UDim2(0, 246, 0, 106), new UDim2(1, -270, 0, 14), 18);
	const result = pill(root, "ResultPanel", new UDim2(1, -270, 0, 8), new UDim2(0, 246, 0, 106), CREAM);
	result.ZIndex = 2;
	stroke(result, NAVY, 2.4);
	const resultConstraint = new Instance("UISizeConstraint");
	resultConstraint.MinSize = new Vector2(220, 94);
	resultConstraint.MaxSize = new Vector2(260, 110);
	resultConstraint.Parent = result;
	const resultShadowConstraint = new Instance("UISizeConstraint");
	resultShadowConstraint.MinSize = resultConstraint.MinSize;
	resultShadowConstraint.MaxSize = resultConstraint.MaxSize;
	resultShadowConstraint.Parent = resultShadow;
	const resultTitle = label(result, "ResultTitle", new UDim2(0, 11, 0, 7), new UDim2(1, -22, 0, 30), "", 18, CORAL, Enum.Font.GothamBlack);
	resultTitle.ZIndex = 3;
	const retryButton = createButton(result, "RetryButton", "STACK AGAIN", PINK, WHITE, NAVY);
	retryButton.Size = new UDim2(0, 132, 0, 39);
	retryButton.Position = new UDim2(0, 10, 0, 58);
	retryButton.ZIndex = 4;
	retryButton.TextSize = 13;
	const replayButton = createButton(result, "ReplayButton", "REPLAY", Color3.fromRGB(255, 214, 112), NAVY, NAVY);
	replayButton.Size = new UDim2(0, 87, 0, 39);
	replayButton.Position = new UDim2(1, -97, 0, 58);
	replayButton.ZIndex = 4;
	replayButton.TextSize = 13;
	result.Visible = false;
	resultShadow.Visible = false;

	const skipReplayButton = createButton(root, "SkipReplayButton", "SKIP", NAVY, WHITE, CREAM);
	skipReplayButton.Size = new UDim2(0, 82, 0, 38);
	skipReplayButton.Position = new UDim2(1, -98, 0, 14);
	skipReplayButton.ZIndex = 6;
	skipReplayButton.TextSize = 13;
	skipReplayButton.Visible = false;

	const rootConnections: RBXScriptConnection[] = [];
	const tweens: Tween[] = [];
	let toastSequence = 0;
	let isDestroyed = false;

	const applyLayout = (): void => {
		const viewport = gui.AbsoluteSize;
		const aspect = viewport.X / math.max(viewport.Y, 1);
		const short = viewport.Y < 400 && aspect > 1.35;
		const bottomLeftHeader = aspect > 1;
		if (short) {
			header.Size = new UDim2(0, 276, 0, 56);
			header.AnchorPoint = bottomLeftHeader ? new Vector2(0, 1) : Vector2.zero;
			header.Position = bottomLeftHeader ? new UDim2(0, 14, 1, -11) : new UDim2(0, 14, 0, 10);
			title.Size = new UDim2(1, -22, 0, 18);
			title.TextSize = 13;
			stackStat.Position = new UDim2(0, 11, 0, 27);
			bestStat.Position = new UDim2(0, 99, 0, 27);
			teamStat.Position = new UDim2(0, 166, 0, 27);
			stackStat.TextSize = 10;
			bestStat.TextSize = 10;
			teamStat.TextSize = 10;
			dropButton.Size = new UDim2(0, 160, 0, 48);
			dropButton.Position = new UDim2(1, -174, 1, -13);
			dropShadow.Size = dropButton.Size;
			dropShadow.Position = new UDim2(1, -174, 1, -8);
			result.Size = new UDim2(0, 226, 0, 96);
			result.Position = new UDim2(1, -242, 0, 8);
			resultShadow.Size = result.Size;
			resultShadow.Position = new UDim2(1, -242, 0, 13);
			resultTitle.TextSize = 16;
			retryButton.Position = new UDim2(0, 9, 0, 52);
			retryButton.Size = new UDim2(0, 120, 0, 36);
			replayButton.Position = new UDim2(1, -91, 0, 52);
			replayButton.Size = new UDim2(0, 82, 0, 36);
			verdict.Position = new UDim2(0.5, -100, 0, 72);
			verdict.Size = new UDim2(0, 200, 0, 28);
		} else {
			header.Size = new UDim2(0, 290, 0, 62);
			header.AnchorPoint = bottomLeftHeader ? new Vector2(0, 1) : Vector2.zero;
			header.Position = bottomLeftHeader ? new UDim2(0, 14, 1, -11) : new UDim2(0, 14, 0, 10);
			title.Size = new UDim2(1, -22, 0, 21);
			title.TextSize = 15;
			stackStat.Position = new UDim2(0, 11, 0, 30);
			bestStat.Position = new UDim2(0, 103, 0, 30);
			teamStat.Position = new UDim2(0, 178, 0, 30);
			stackStat.TextSize = 11;
			bestStat.TextSize = 11;
			teamStat.TextSize = 11;
			dropButton.Size = new UDim2(0, 184, 0, 56);
			dropButton.Position = new UDim2(1, -202, 1, -17);
			dropShadow.Size = dropButton.Size;
			dropShadow.Position = new UDim2(1, -202, 1, -11);
			result.Size = new UDim2(0, 246, 0, 106);
			result.Position = new UDim2(1, -270, 0, 8);
			resultShadow.Size = result.Size;
			resultShadow.Position = new UDim2(1, -270, 0, 13);
			resultTitle.TextSize = 18;
			retryButton.Position = new UDim2(0, 10, 0, 58);
			retryButton.Size = new UDim2(0, 132, 0, 39);
			replayButton.Position = new UDim2(1, -97, 0, 58);
			replayButton.Size = new UDim2(0, 87, 0, 39);
			verdict.Position = new UDim2(0.5, -120, 0, 80);
			verdict.Size = new UDim2(0, 240, 0, 34);
		}
	};

	rootConnections.push(gui.GetPropertyChangedSignal("AbsoluteSize").Connect(applyLayout));
	applyLayout();

	const render = (state: GameState, ready: boolean, pending: "sync" | "drop" | "retry" | undefined, replaying: boolean, terminalReady: boolean): void => {
		stackStat.Text = `STACK ${math.min(state.positions.size(), 8)}/8`;
		bestStat.Text = `BEST ${state.best}`;
		const teamProgress = state.team > 0 && state.team % 12 === 0 ? 12 : state.team % 12;
		teamStat.Text = `TEAM ${teamProgress}/12`;
		const terminal = state.phase === "won" || state.phase === "lost";
		header.Visible = !replaying;
		dropButton.Visible = !replaying && (!terminal || !terminalReady);
		dropButton.Text = terminal ? "STACK AGAIN" : pending === "drop" ? "DROPPING..." : ready ? "DROP!" : "GET READY";
		dropButton.Active = terminal || ready;
		dropButton.BackgroundColor3 = terminal || ready ? PINK : Color3.fromRGB(178, 94, 113);
		dropShadow.Visible = dropButton.Visible;
		result.Visible = !replaying && terminal && terminalReady;
		resultShadow.Visible = result.Visible;
		resultTitle.Text = state.phase === "won" ? "YOU DID IT!" : "OH CRUMBS!";
		replayButton.Visible = terminal && terminalReady && !replaying;
		retryButton.Visible = terminal && terminalReady && !replaying;
		skipReplayButton.Visible = replaying;
		if (replaying) {
			dropButton.Visible = false;
			result.Visible = false;
			resultShadow.Visible = false;
			verdict.Visible = false;
		}
	};

	const showVerdict = (text: string, tint: Color3): void => {
		toastSequence += 1;
		const sequence = toastSequence;
		verdict.Text = text;
		verdict.TextColor3 = tint;
		verdict.TextTransparency = 0;
		verdict.Visible = true;
		task.delay(0.9, () => {
			if (isDestroyed || sequence !== toastSequence || !verdict.Parent) return;
			verdict.Visible = false;
		});
	};

	const emitTeamConfetti = (): void => {
		if (isDestroyed || !gui.Parent) return;
		for (let index = 0; index < 22; index += 1) {
			const piece = new Instance("Frame");
			piece.Name = "TeamConfetti";
			piece.Size = new UDim2(0, 8 + index % 5, 0, 12 + index % 4);
			piece.Position = new UDim2(0.2 + math.random() * 0.6, 0, 0.24 + math.random() * 0.2, 0);
			piece.Rotation = math.random(0, 180);
			piece.BackgroundColor3 = TEAM_COLORS[index % TEAM_COLORS.size()] ?? CREAM;
			piece.BorderSizePixel = 0;
			piece.ZIndex = 7;
			piece.Parent = root;
			const tween = TweenService.Create(piece, new TweenInfo(1.35, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
				Position: new UDim2(0.08 + math.random() * 0.84, 0, 1.15, 0),
				Rotation: piece.Rotation + math.random(-540, 540),
				BackgroundTransparency: 1,
			});
			tweens.push(tween);
			tween.Play();
			task.delay(1.5, () => {
				if (piece.Parent) piece.Destroy();
			});
		}
	};

	const destroy = (): void => {
		if (isDestroyed) return;
		isDestroyed = true;
		toastSequence += 1;
		for (const connection of rootConnections) connection.Disconnect();
		for (const tween of tweens) tween.Cancel();
		gui.Destroy();
	};

	return { dropButton, retryButton, replayButton, skipReplayButton, render, emitTeamConfetti, showVerdict, destroy };
}
