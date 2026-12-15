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
	panel.Size = UDim2.fromOffset(330, 222);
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
	const brand = addLabel(panel, "Brand", UDim2.fromOffset(16, 12), UDim2.fromOffset(185, 24), "STREET ROYALE", Enum.Font.GothamBlack, 18, Color3.fromRGB(249, 244, 226));
	const district = addLabel(panel, "District", UDim2.fromOffset(17, 38), UDim2.fromOffset(176, 18), "SUNSET COAST  /  ROUTE 01", Enum.Font.GothamBold, 10, Color3.fromRGB(109, 199, 208));

	const speedChip = new Instance("Frame");
	speedChip.Name = "SpeedReadout";
	speedChip.Position = new UDim2(1, -143, 0, 12);
	speedChip.Size = UDim2.fromOffset(127, 50);
	speedChip.BackgroundColor3 = Color3.fromRGB(7, 20, 32);
	speedChip.BackgroundTransparency = 0.02;
	speedChip.Parent = panel;
	addCorner(speedChip, 13);
	const chipStroke = new Instance("UIStroke");
	chipStroke.Color = Color3.fromRGB(252, 173, 88);
	chipStroke.Transparency = 0.35;
	chipStroke.Thickness = 1.4;
	chipStroke.Parent = speedChip;
	const chipValue = addLabel(speedChip, "SpeedValue", UDim2.fromOffset(3, 0), UDim2.fromOffset(82, 50), "000", Enum.Font.GothamBlack, 27, Color3.fromRGB(255, 207, 140), Enum.TextXAlignment.Center);
	const chipUnit = addLabel(speedChip, "SpeedUnit", UDim2.fromOffset(84, 0), UDim2.fromOffset(40, 50), "KM/H", Enum.Font.GothamBold, 9, Color3.fromRGB(255, 216, 168), Enum.TextXAlignment.Center);

	const missionTag = addLabel(panel, "MissionTag", UDim2.fromOffset(17, 70), UDim2.fromOffset(296, 18), "PARCEL HOP  •  READY", Enum.Font.GothamBold, 12, Color3.fromRGB(255, 187, 99));
	const objective = addLabel(panel, "Objective", UDim2.fromOffset(17, 92), UDim2.fromOffset(296, 43), "Start a run to activate your delivery route.", Enum.Font.GothamMedium, 16, Color3.fromRGB(242, 244, 235));
	const metrics = addLabel(panel, "RunMetrics", UDim2.fromOffset(17, 140), UDim2.fromOffset(296, 20), "TIME 80   •   DAMAGE 0/3   •   COINS 0", Enum.Font.GothamBold, 11, Color3.fromRGB(193, 211, 213));
	const progressTrack = new Instance("Frame");
	progressTrack.Name = "ProgressTrack";
	progressTrack.Position = UDim2.fromOffset(17, 166);
	progressTrack.Size = new UDim2(1, -34, 0, 6);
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
	const routeHint = addLabel(panel, "RouteHint", UDim2.fromOffset(17, 177), UDim2.fromOffset(296, 34), "FOLLOW THE GLOWING ROUTE", Enum.Font.GothamBold, 11, Color3.fromRGB(108, 218, 195));
	const startButton = new Instance("TextButton");
	startButton.Name = "StartButton";
	startButton.Position = UDim2.fromOffset(16, 177);
	startButton.Size = new UDim2(1, -32, 0, 35);
	startButton.BackgroundColor3 = Color3.fromRGB(255, 183, 94);
	startButton.Font = Enum.Font.GothamBlack;
	startButton.Text = "START PARCEL HOP";
	startButton.TextColor3 = Color3.fromRGB(23, 38, 49);
	startButton.TextSize = 14;
	startButton.Parent = panel;
	addCorner(startButton, 11);
	const buttonGradient = new Instance("UIGradient");
	buttonGradient.Color = new ColorSequence(Color3.fromRGB(255, 206, 114), Color3.fromRGB(250, 154, 81));
	buttonGradient.Rotation = 90;
	buttonGradient.Parent = startButton;

	let compact = false;
	const layout = (): void => {
		const size = screen.AbsoluteSize;
		const width = size.X < 520 ? math.min(330, math.max(150, math.floor(size.X * 0.42))) : math.min(330, size.X - 28);
		compact = width < 250;
		panel.Size = UDim2.fromOffset(width, 222);
		brand.Text = compact ? "SR" : "STREET ROYALE";
		brand.TextSize = compact ? 14 : 18;
		brand.Size = UDim2.fromOffset(compact ? width - 114 : 166, 24);
		district.Visible = !compact;
		speedChip.Position = new UDim2(1, compact ? -94 : -143, 0, 12);
		speedChip.Size = UDim2.fromOffset(compact ? 78 : 127, compact ? 42 : 50);
		chipValue.Position = UDim2.fromOffset(2, 0);
		chipValue.Size = UDim2.fromOffset(compact ? 47 : 82, compact ? 42 : 50);
		chipValue.TextSize = compact ? 19 : 27;
		chipUnit.Position = UDim2.fromOffset(compact ? 48 : 84, 0);
		chipUnit.Size = UDim2.fromOffset(compact ? 29 : 40, compact ? 42 : 50);
		chipUnit.TextSize = compact ? 7 : 9;
		missionTag.Size = new UDim2(1, -34, 0, 18);
		missionTag.TextSize = compact ? 9 : 12;
		objective.Size = new UDim2(1, -34, 0, 43);
		objective.TextSize = compact ? 12 : 16;
		metrics.Size = new UDim2(1, -34, 0, 20);
		metrics.TextSize = compact ? 8 : 11;
		progressTrack.Size = new UDim2(1, -34, 0, 6);
		routeHint.Size = new UDim2(1, -34, 0, 34);
		routeHint.TextSize = compact ? 9 : 11;
		startButton.Size = new UDim2(1, -32, 0, 35);
		startButton.TextSize = compact ? 11 : 14;
	};
	screen.GetPropertyChangedSignal("AbsoluteSize").Connect(layout);
	task.defer(layout);

	const setSpeed = (speed: number): void => {
		const value = math.floor(math.max(0, math.min(speed, 99)) + 0.5);
		chipValue.Text = value < 10 ? `00${value}` : value < 100 ? `0${value}` : `${value}`;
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
