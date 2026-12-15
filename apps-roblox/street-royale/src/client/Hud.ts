import type { RunStatus } from "../shared/ParcelHop";

export type HudStatus = RunStatus & { coins: number };

export type StreetHud = {
	screen: ScreenGui;
	startButton: TextButton;
	update: (status: HudStatus) => void;
	setSpeed: (speed: number) => void;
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
	align: Enum.TextXAlignment = Enum.TextXAlignment.Left,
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
	label.TextXAlignment = align;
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

function makeSpeedPanel(screen: ScreenGui): { panel: Frame; value: TextLabel } {
	const panel = new Instance("Frame");
	panel.Name = "SpeedPanel";
	panel.AnchorPoint = new Vector2(0.5, 1);
	panel.Position = new UDim2(0.5, 0, 1, -18);
	panel.Size = UDim2.fromOffset(188, 72);
	panel.BackgroundColor3 = Color3.fromRGB(12, 32, 49);
	panel.BackgroundTransparency = 0.04;
	panel.Parent = screen;
	addCorner(panel, 18);
	const stroke = new Instance("UIStroke");
	stroke.Color = Color3.fromRGB(53, 195, 212);
	stroke.Transparency = 0.35;
	stroke.Thickness = 1.5;
	stroke.Parent = panel;
	addLabel(panel, "TelemetryTag", UDim2.fromOffset(14, 8), UDim2.fromOffset(160, 16), "LIVE TELEMETRY", Enum.Font.GothamBold, 10, Color3.fromRGB(112, 211, 218));
	const speed = addLabel(panel, "SpeedValue", UDim2.fromOffset(12, 23), UDim2.fromOffset(112, 42), "000", Enum.Font.GothamBlack, 34, Color3.fromRGB(250, 246, 224));
	addLabel(panel, "SpeedUnit", UDim2.fromOffset(124, 30), UDim2.fromOffset(56, 27), "KM/H", Enum.Font.GothamBold, 12, Color3.fromRGB(255, 181, 96));
	return { panel, value: speed };
}

export function createHud(playerGui: PlayerGui): StreetHud {
	const screen = new Instance("ScreenGui");
	screen.Name = "StreetRoyaleHud";
	screen.ResetOnSpawn = false;
	screen.IgnoreGuiInset = true;
	screen.DisplayOrder = 25;
	screen.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
	screen.Parent = playerGui;

	const panel = new Instance("Frame");
	panel.Name = "CoastlineMissionCard";
	panel.AnchorPoint = new Vector2(1, 0);
	panel.Position = new UDim2(1, -18, 0, 18);
	panel.Size = UDim2.fromOffset(330, 196);
	panel.BackgroundColor3 = Color3.fromRGB(14, 31, 48);
	panel.BackgroundTransparency = 0.035;
	panel.Parent = screen;
	addCorner(panel, 18);
	const panelGradient = new Instance("UIGradient");
	panelGradient.Color = new ColorSequence(Color3.fromRGB(23, 49, 67), Color3.fromRGB(9, 24, 39));
	panelGradient.Rotation = 90;
	panelGradient.Parent = panel;
	const panelStroke = new Instance("UIStroke");
	panelStroke.Color = Color3.fromRGB(70, 197, 209);
	panelStroke.Transparency = 0.42;
	panelStroke.Thickness = 1.5;
	panelStroke.Parent = panel;

	const accent = new Instance("Frame");
	accent.Name = "CoastalAccent";
	accent.Position = UDim2.fromOffset(14, 0);
	accent.Size = UDim2.fromOffset(62, 4);
	accent.BackgroundColor3 = Color3.fromRGB(255, 178, 92);
	accent.BorderSizePixel = 0;
	accent.Parent = panel;
	addCorner(accent, 3);
	const brand = addLabel(panel, "Brand", UDim2.fromOffset(16, 11), UDim2.fromOffset(185, 22), "STREET ROYALE", Enum.Font.GothamBlack, 16, Color3.fromRGB(249, 244, 226));
	const district = addLabel(panel, "District", UDim2.fromOffset(17, 33), UDim2.fromOffset(176, 17), "SUNSET COAST  /  ROUTE 01", Enum.Font.GothamBold, 9, Color3.fromRGB(109, 199, 208));

	const speedChip = new Instance("Frame");
	speedChip.Name = "SpeedChip";
	speedChip.Position = new UDim2(1, -105, 0, 12);
	speedChip.Size = UDim2.fromOffset(89, 36);
	speedChip.BackgroundColor3 = Color3.fromRGB(7, 20, 32);
	speedChip.BackgroundTransparency = 0.06;
	speedChip.Parent = panel;
	addCorner(speedChip, 11);
	const chipStroke = new Instance("UIStroke");
	chipStroke.Color = Color3.fromRGB(252, 173, 88);
	chipStroke.Transparency = 0.48;
	chipStroke.Parent = speedChip;
	const chipValue = addLabel(speedChip, "SpeedChipValue", UDim2.fromOffset(1, 0), UDim2.fromOffset(53, 36), "000", Enum.Font.GothamBlack, 19, Color3.fromRGB(255, 207, 140), Enum.TextXAlignment.Center);
	addLabel(speedChip, "SpeedChipUnit", UDim2.fromOffset(54, 1), UDim2.fromOffset(33, 34), "KM/H", Enum.Font.GothamBold, 8, Color3.fromRGB(255, 216, 168), Enum.TextXAlignment.Center);

	const missionTag = addLabel(panel, "MissionTag", UDim2.fromOffset(17, 56), UDim2.fromOffset(294, 15), "PARCEL HOP  •  READY", Enum.Font.GothamBold, 10, Color3.fromRGB(255, 187, 99));
	const objective = addLabel(panel, "Objective", UDim2.fromOffset(17, 74), UDim2.fromOffset(296, 40), "Start a run to activate your delivery route.", Enum.Font.GothamMedium, 14, Color3.fromRGB(242, 244, 235));
	const metrics = addLabel(panel, "RunMetrics", UDim2.fromOffset(17, 119), UDim2.fromOffset(296, 20), "TIME 80   •   DAMAGE 0/3   •   COINS 0", Enum.Font.GothamBold, 10, Color3.fromRGB(177, 198, 202));
	const progressTrack = new Instance("Frame");
	progressTrack.Name = "ProgressTrack";
	progressTrack.Position = UDim2.fromOffset(17, 145);
	progressTrack.Size = new UDim2(1, -34, 0, 5);
	progressTrack.BackgroundColor3 = Color3.fromRGB(48, 78, 91);
	progressTrack.BorderSizePixel = 0;
	progressTrack.Parent = panel;
	addCorner(progressTrack, 4);
	const progressFill = new Instance("Frame");
	progressFill.Name = "ProgressFill";
	progressFill.Size = new UDim2(1, 0, 1, 0);
	progressFill.BackgroundColor3 = Color3.fromRGB(59, 223, 177);
	progressFill.BorderSizePixel = 0;
	progressFill.Parent = progressTrack;
	addCorner(progressFill, 4);
	const routeHint = addLabel(panel, "RouteHint", UDim2.fromOffset(17, 151), UDim2.fromOffset(296, 31), "FOLLOW THE GLOWING ROUTE", Enum.Font.GothamBold, 10, Color3.fromRGB(108, 218, 195));
	const startButton = new Instance("TextButton");
	startButton.Name = "StartButton";
	startButton.Position = UDim2.fromOffset(16, 151);
	startButton.Size = new UDim2(1, -32, 0, 32);
	startButton.BackgroundColor3 = Color3.fromRGB(255, 183, 94);
	startButton.Font = Enum.Font.GothamBlack;
	startButton.Text = "START PARCEL HOP";
	startButton.TextColor3 = Color3.fromRGB(23, 38, 49);
	startButton.TextSize = 13;
	startButton.Parent = panel;
	addCorner(startButton, 10);
	const buttonGradient = new Instance("UIGradient");
	buttonGradient.Color = new ColorSequence(Color3.fromRGB(255, 206, 114), Color3.fromRGB(250, 154, 81));
	buttonGradient.Rotation = 90;
	buttonGradient.Parent = startButton;

	const { panel: speedPanel, value: speedValue } = makeSpeedPanel(screen);
	let compact = false;
	const layout = (): void => {
		const size = screen.AbsoluteSize;
		const width = size.X < 520 ? math.min(330, math.max(150, math.floor(size.X * 0.42))) : math.min(330, size.X - 28);
		compact = width < 250;
		panel.Size = UDim2.fromOffset(width, 196);
		brand.Text = compact ? "SR" : "STREET ROYALE";
		brand.TextSize = compact ? 12 : 16;
		brand.Size = UDim2.fromOffset(compact ? width - 122 : 185, 22);
		district.Visible = !compact;
		speedChip.Position = new UDim2(1, compact ? -96 : -105, 0, 12);
		speedChip.Size = UDim2.fromOffset(compact ? 80 : 89, 36);
		chipValue.Size = UDim2.fromOffset(compact ? 46 : 53, 36);
		chipValue.TextSize = compact ? 15 : 19;
		missionTag.Size = new UDim2(1, -34, 0, 15);
		missionTag.TextSize = compact ? 8 : 10;
		objective.Size = new UDim2(1, -34, 0, 40);
		objective.TextSize = compact ? 11 : 14;
		metrics.Size = new UDim2(1, -34, 0, 20);
		metrics.TextSize = compact ? 8 : 10;
		routeHint.Size = new UDim2(1, -34, 0, 31);
		routeHint.TextSize = compact ? 9 : 10;
		startButton.TextSize = compact ? 10 : 13;
		speedPanel.Visible = size.X >= 650 && size.Y >= 420;
	};
	screen.GetPropertyChangedSignal("AbsoluteSize").Connect(layout);
	task.defer(layout);

	const setSpeed = (speed: number): void => {
		const value = math.floor(math.max(0, math.min(speed, 99)) + 0.5);
		const display = value < 10 ? `00${value}` : value < 100 ? `0${value}` : `${value}`;
		chipValue.Text = display;
		speedValue.Text = display;
	};
	const update = (status: HudStatus): void => {
		const active = status.phase === "toPickup" || status.phase === "toDropoff";
		missionTag.Text = status.phase === "toPickup"
			? "PARCEL HOP  •  PICKUP"
			: status.phase === "toDropoff"
				? "PARCEL HOP  •  DELIVERY"
				: status.phase === "complete"
					? "PARCEL HOP  •  COMPLETE"
					: status.phase === "failed"
						? "PARCEL HOP  •  TRY AGAIN"
						: "PARCEL HOP  •  READY";
		objective.Text = status.phase === "ready"
			? compact ? "Start a run to begin." : "Start a run to activate your delivery route."
			: status.phase === "toPickup"
				? compact ? "Find amber pickup." : "Grab the parcel at the amber pickup gate."
				: status.phase === "toDropoff"
					? compact ? "Deliver at green gate." : "Parcel aboard. Race through the green drop-off gate."
					: status.phase === "complete"
						? compact ? `${status.stars} stars  •  +${status.reward} coins.` : `Clean delivery: ${status.stars} star(s), +${status.reward} coins.`
						: status.reason === "time_limit"
							? compact ? "Time up. Try again." : "Time is up. Reset and take the coastal route again."
							: compact ? "Too much damage." : "Too much damage. Reset and try a smoother line.";
		metrics.Text = compact
			? `TIME ${string.format("%02d", math.floor(status.timeLeft))}  •  D ${status.damage}/3  •  C ${status.coins}`
			: `TIME ${string.format("%02d", math.floor(status.timeLeft))}   •   DAMAGE ${status.damage}/3   •   COINS ${status.coins}`;
		progressFill.Size = new UDim2(math.max(0, math.min(status.timeLeft / 80, 1)), 0, 1, 0);
		progressFill.BackgroundColor3 = status.phase === "toDropoff" ? Color3.fromRGB(72, 230, 175) : Color3.fromRGB(255, 190, 67);
		routeHint.Visible = active;
		routeHint.Text = compact ? "FOLLOW THE GLOW" : "FOLLOW THE GLOWING ROUTE";
		startButton.Visible = !active;
		startButton.Text = status.phase === "ready" ? "START PARCEL HOP" : status.phase === "complete" ? "DRIVE AGAIN" : "TRY AGAIN";
	};
	return { screen, startButton, update, setSpeed };
}
