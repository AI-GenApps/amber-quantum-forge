import { MissionRoutes, type RunStatus } from "../shared/ParcelHop";
import { createHudFeedback } from "./HudFeedback";

export type HudStatus = RunStatus & { coins: number; best: number; progressionReady: boolean; vehicleId: string };

export type StreetHud = {
	screen: ScreenGui;
	startButton: TextButton;
	update: (status: HudStatus) => void;
	setSpeed: (speed: number) => void;
	setMotion: (speed: number) => void;
};

function addLabel(
	parent: Instance,
	name: string,
	position: UDim2,
	size: UDim2,
	text: string,
	font: Enum.Font,
	textSize: number,
	color: Color3,
): TextLabel {
	const label = new Instance("TextLabel");
	label.Name = name;
	label.Position = position;
	label.Size = size;
	label.BackgroundTransparency = 1;
	label.Font = font;
	label.Text = text;
	label.TextColor3 = color;
	label.TextSize = textSize;
	label.TextXAlignment = Enum.TextXAlignment.Left;
	label.TextYAlignment = Enum.TextYAlignment.Center;
	label.TextWrapped = true;
	label.Parent = parent;
	return label;
}

function addCorner(parent: Instance, radius: number): void {
	const corner = new Instance("UICorner");
	corner.CornerRadius = new UDim(0, radius);
	corner.Parent = parent;
}

function routeNumber(routeId: HudStatus["routeId"]): string {
	for (let index = 0; index < MissionRoutes.size(); index += 1) {
		if (MissionRoutes[index].id === routeId) return string.format("%02d", index + 1);
	}
	return "01";
}

function compactCount(value: number): string {
	if (value >= 1_000_000) return `${math.floor(value / 100_000) / 10}M`;
	if (value >= 10_000) return `${math.floor(value / 1_000)}K`;
	return `${value}`;
}

export function createHud(playerGui: PlayerGui): StreetHud {
	const screen = new Instance("ScreenGui");
	screen.Name = "StreetRoyaleHud";
	screen.ResetOnSpawn = false;
	screen.IgnoreGuiInset = false;
	screen.DisplayOrder = 25;
	screen.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
	screen.Parent = playerGui;

	const panel = new Instance("Frame");
	panel.Name = "CoastalMissionStrip";
	panel.Position = UDim2.fromOffset(10, 9);
	panel.Size = UDim2.fromOffset(300, 178);
	panel.BackgroundColor3 = Color3.fromRGB(17, 26, 54);
	panel.BackgroundTransparency = 0.08;
	panel.Parent = screen;
	addCorner(panel, 17);
	const panelGradient = new Instance("UIGradient");
	panelGradient.Color = new ColorSequence(Color3.fromRGB(45, 48, 87), Color3.fromRGB(13, 29, 51));
	panelGradient.Rotation = 90;
	panelGradient.Parent = panel;
	const panelStroke = new Instance("UIStroke");
	panelStroke.Color = Color3.fromRGB(255, 174, 111);
	panelStroke.Transparency = 0.42;
	panelStroke.Thickness = 1.25;
	panelStroke.Parent = panel;
	const panelScale = new Instance("UIScale");
	panelScale.Parent = panel;

	const accent = new Instance("Frame");
	accent.Name = "SunsetAccent";
	accent.Position = UDim2.fromOffset(13, 0);
	accent.Size = UDim2.fromOffset(56, 3);
	accent.BackgroundColor3 = Color3.fromRGB(255, 174, 111);
	accent.BorderSizePixel = 0;
	accent.Parent = panel;
	addCorner(accent, 3);
	const brand = addLabel(panel, "Brand", UDim2.fromOffset(10, 4), UDim2.fromOffset(176, 21), "STREET ROYALE", Enum.Font.GothamBlack, 15, Color3.fromRGB(255, 239, 219));
	const speedChip = new Instance("Frame");
	speedChip.Name = "SpeedChip";
	speedChip.Position = new UDim2(1, -90, 0, 4);
	speedChip.Size = UDim2.fromOffset(86, 38);
	speedChip.BackgroundColor3 = Color3.fromRGB(12, 23, 45);
	speedChip.Parent = panel;
	addCorner(speedChip, 12);
	const speedStroke = new Instance("UIStroke");
	speedStroke.Color = Color3.fromRGB(107, 223, 229);
	speedStroke.Transparency = 0.3;
	speedStroke.Thickness = 1;
	speedStroke.Parent = speedChip;
	const speedValue = addLabel(speedChip, "SpeedValue", UDim2.fromOffset(2, 0), UDim2.fromOffset(46, 36), "00", Enum.Font.GothamBlack, 19, Color3.fromRGB(255, 199, 127));
	speedValue.TextXAlignment = Enum.TextXAlignment.Center;
	const speedUnit = addLabel(speedChip, "SpeedUnit", UDim2.fromOffset(49, 0), UDim2.fromOffset(35, 36), "kph", Enum.Font.GothamBold, 14, Color3.fromRGB(201, 219, 232));
	speedUnit.TextXAlignment = Enum.TextXAlignment.Center;
	speedUnit.TextWrapped = false;

	const route = addLabel(panel, "RouteName", UDim2.fromOffset(10, 29), new UDim2(1, -20, 0, 20), "ROUTE 01  /  BOARDWALK SPRINT", Enum.Font.GothamBold, 14, Color3.fromRGB(129, 224, 230));
	const objective = addLabel(panel, "Objective", UDim2.fromOffset(10, 52), new UDim2(1, -20, 0, 34), "Start a run. Collect the parcel, then deliver.", Enum.Font.GothamMedium, 14, Color3.fromRGB(255, 246, 235));
	const metrics = addLabel(panel, "RunMetrics", UDim2.fromOffset(10, 87), new UDim2(1, -20, 0, 20), "TIME 80  ·  HITS 0/3  ·  COINS 0", Enum.Font.GothamBold, 14, Color3.fromRGB(214, 220, 234));
	const progressTrack = new Instance("Frame");
	progressTrack.Name = "TimeTrack";
	progressTrack.Position = UDim2.fromOffset(128, 111);
	progressTrack.Size = new UDim2(1, -138, 0, 4);
	progressTrack.BackgroundColor3 = Color3.fromRGB(63, 67, 98);
	progressTrack.BorderSizePixel = 0;
	progressTrack.Parent = panel;
	addCorner(progressTrack, 3);
	const progressFill = new Instance("Frame");
	progressFill.Name = "TimeFill";
	progressFill.Size = UDim2.fromScale(1, 1);
	progressFill.BackgroundColor3 = Color3.fromRGB(255, 183, 104);
	progressFill.BorderSizePixel = 0;
	progressFill.Parent = progressTrack;
	addCorner(progressFill, 3);
	const sessionNote = addLabel(panel, "SavedProgressNote", UDim2.fromOffset(10, 108), new UDim2(0, 112, 0, 20), "SAVED", Enum.Font.GothamBold, 14, Color3.fromRGB(168, 202, 215));

	const startButton = new Instance("TextButton");
	startButton.Name = "StartButton";
	startButton.Position = UDim2.fromOffset(9, 137);
	startButton.Size = new UDim2(1, -18, 0, 44);
	startButton.BackgroundColor3 = Color3.fromRGB(255, 186, 112);
	startButton.Font = Enum.Font.GothamBlack;
	startButton.Text = "START RUN";
	startButton.TextColor3 = Color3.fromRGB(28, 40, 60);
	startButton.TextSize = 14;
	startButton.Parent = panel;
	addCorner(startButton, 9);
	const buttonGradient = new Instance("UIGradient");
	buttonGradient.Color = new ColorSequence(Color3.fromRGB(255, 215, 138), Color3.fromRGB(248, 145, 105));
	buttonGradient.Rotation = 90;
	buttonGradient.Parent = startButton;
	const feedback = createHudFeedback(screen, panel);
	let previousStatus: HudStatus | undefined;
	let driving = false;
	const layout = (): void => {
		const width = math.max(250, math.min(340, math.floor(screen.AbsoluteSize.X * 0.43)));
		const compact = screen.AbsoluteSize.X < 900 || screen.AbsoluteSize.Y < 500;
		panel.Size = UDim2.fromOffset(width, driving ? 122 : 188);
		brand.TextSize = compact ? 15 : 16;
		brand.Size = UDim2.fromOffset(width - (compact ? 112 : 122), 21);
		speedChip.Position = new UDim2(1, compact ? -90 : -94, 0, 4);
		speedChip.Size = UDim2.fromOffset(compact ? 86 : 90, 38);
		speedValue.Size = UDim2.fromOffset(compact ? 46 : 49, 36);
		speedValue.TextSize = compact ? 20 : 22;
		speedUnit.Position = UDim2.fromOffset(compact ? 49 : 52, 0);
		speedUnit.Size = UDim2.fromOffset(compact ? 35 : 36, 36);
		route.TextSize = compact ? 14 : 15;
		objective.TextSize = compact ? 14 : 15;
		metrics.TextSize = compact ? 14 : 15;
		sessionNote.TextSize = compact ? 14 : 15;
		startButton.TextSize = compact ? 14 : 15;
	};
	screen.GetPropertyChangedSignal("AbsoluteSize").Connect(layout);
	task.defer(layout);
	startButton.Activated.Connect(() => {
		game.GetService("TweenService").Create(
			startButton,
			new TweenInfo(0.16, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
			{ BackgroundColor3: Color3.fromRGB(255, 225, 156) },
		).Play();
	});

	const setSpeed = (speed: number): void => {
		const value = math.floor(math.max(0, math.min(speed, 99)) + 0.5);
		speedValue.Text = value < 10 ? `0${value}` : `${value}`;
	};
	const update = (status: HudStatus): void => {
		const active = status.progressionReady && (status.phase === "toPickup" || status.phase === "toDropoff");
		driving = active;
		layout();
		const objectiveText = status.phase === "ready"
			? status.progressionReady ? "Start a run. Collect the parcel, then deliver." : "Loading saved profile."
			: status.phase === "toPickup"
				? "Find the amber gate and grab your parcel."
				: status.phase === "toDropoff"
					? "Parcel aboard. Follow green to the pier."
					: status.phase === "complete"
						? `Clean delivery: ${status.stars} ${status.stars === 1 ? "star" : "stars"}, +${status.reward} coins.`
						: status.reason === "time_limit" ? "Time is up. Reset and take another route." : "Too many hits. Reset and try a new route.";
		route.Text = `ROUTE ${routeNumber(status.routeId)}  /  ${status.routeTitle}`;
		objective.Text = objectiveText;
		sessionNote.Visible = !active;
		sessionNote.Size = UDim2.fromOffset(status.progressionReady ? 112 : 136, 20);
		sessionNote.Text = status.progressionReady ? `SAVED ${compactCount(status.coins)}` : "SYNCING PROFILE";
		metrics.Text = `TIME ${string.format("%02d", math.floor(status.timeLeft))}  ·  HITS ${status.damage}/3  ·  ${compactCount(status.coins)} COINS`;
		progressFill.Size = new UDim2(math.max(0, math.min(status.timeLeft / status.timeLimit, 1)), 0, 1, 0);
		progressFill.BackgroundColor3 = status.phase === "toDropoff" ? Color3.fromRGB(96, 237, 196) : Color3.fromRGB(255, 183, 104);
		startButton.Visible = !active;
		startButton.Text = !status.progressionReady ? "LOADING PROFILE" : status.phase === "ready" ? "START RUN" : status.phase === "complete" ? "DRIVE AGAIN" : "TRY NEXT ROUTE";
		startButton.Active = status.progressionReady;
		startButton.BackgroundColor3 = status.progressionReady ? Color3.fromRGB(255, 186, 112) : Color3.fromRGB(120, 129, 151);
		feedback.update(previousStatus, status);
		previousStatus = status;
	};
	return { screen, startButton, update, setSpeed, setMotion: feedback.setMotion };
}
