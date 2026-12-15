import type { HudStatus } from "./Hud";

type HudFeedback = {
	setMotion: (speed: number) => void;
	update: (previous: HudStatus | undefined, current: HudStatus) => void;
};

function routeTitle(status: HudStatus): string {
	return status.routeId === "boardwalk" ? "BOARDWALK SPRINT" : status.routeId === "marina" ? "MARINA SWITCHBACK" : "PIER DASH";
}

function addTrail(screen: ScreenGui, index: number): Frame {
	const trail = new Instance("Frame");
	trail.Name = `SpeedTrail${index}`;
	trail.AnchorPoint = new Vector2(0.5, 0.5);
	trail.Position = new UDim2(0.38 + (index % 7) * 0.09, 0, 0.2 + (index % 5) * 0.12, 0);
	trail.Size = new UDim2(0, 38 + index % 5 * 14, 0, 2 + index % 2);
	trail.BackgroundColor3 = index % 2 === 0 ? Color3.fromRGB(126, 245, 235) : Color3.fromRGB(255, 170, 116);
	trail.BackgroundTransparency = 1;
	trail.BorderSizePixel = 0;
	trail.Rotation = index % 2 === 0 ? -11 : 8;
	trail.ZIndex = 1;
	trail.Parent = screen;
	const corner = new Instance("UICorner");
	corner.CornerRadius = new UDim(1, 0);
	corner.Parent = trail;
	return trail;
}

function pulse(panel: Frame): void {
	const scale = panel.FindFirstChildOfClass("UIScale");
	if (!scale) {
		return;
	}
	scale.Scale = 0.97;
	const tween = game.GetService("TweenService").Create(
		scale,
		new TweenInfo(0.32, Enum.EasingStyle.Back, Enum.EasingDirection.Out),
		{ Scale: 1 },
	);
	tween.Play();
}

function flash(screen: ScreenGui, color: Color3): void {
	const overlay = new Instance("Frame");
	overlay.Name = "MissionFlash";
	overlay.Size = UDim2.fromScale(1, 1);
	overlay.BackgroundColor3 = color;
	overlay.BackgroundTransparency = 0.78;
	overlay.BorderSizePixel = 0;
	overlay.ZIndex = 2;
	overlay.Parent = screen;
	const tween = game.GetService("TweenService").Create(
		overlay,
		new TweenInfo(0.42, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
		{ BackgroundTransparency: 1 },
	);
	tween.Completed.Connect(() => overlay.Destroy());
	tween.Play();
}

function banner(screen: ScreenGui, textValue: string, color: Color3, reward = false): void {
	const label = new Instance("TextLabel");
	label.Name = "MissionFeedback";
	label.AnchorPoint = new Vector2(0.5, 0.5);
	label.Position = new UDim2(0.5, 0, 0.43, 18);
	label.Size = new UDim2(0.86, 0, 0, reward ? 68 : 48);
	label.BackgroundTransparency = 1;
	label.Font = Enum.Font.GothamBlack;
	label.Text = textValue;
	label.TextColor3 = color;
	label.TextScaled = true;
	label.TextStrokeColor3 = Color3.fromRGB(29, 35, 66);
	label.TextStrokeTransparency = 1;
	label.TextTransparency = 1;
	label.ZIndex = 4;
	label.Parent = screen;
	const service = game.GetService("TweenService");
	const appear = service.Create(
		label,
		new TweenInfo(0.4, Enum.EasingStyle.Back, Enum.EasingDirection.Out),
		{ Position: new UDim2(0.5, 0, 0.43, 0), TextTransparency: 0, TextStrokeTransparency: 0.28 },
	);
	appear.Completed.Connect(() => {
		task.delay(reward ? 1.25 : 0.75, () => {
			if (!label.Parent) {
				return;
			}
			const fade = service.Create(
				label,
				new TweenInfo(0.38, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
				{ TextTransparency: 1, TextStrokeTransparency: 1, Position: new UDim2(0.5, 0, 0.39, -12) },
			);
			fade.Completed.Connect(() => label.Destroy());
			fade.Play();
		});
	});
	appear.Play();
}

export function createHudFeedback(screen: ScreenGui, panel: Frame): HudFeedback {
	const trails: Frame[] = [];
	for (let index = 0; index < 14; index += 1) {
		trails.push(addTrail(screen, index));
	}
	let motion = 0;
	game.GetService("RunService").RenderStepped.Connect((delta) => {
		for (const trail of trails) {
			if (motion < 0.24) {
				trail.BackgroundTransparency = 1;
				continue;
			}
			const position = trail.Position;
			const nextX = position.X.Scale - delta * motion * 0.7;
			trail.Position = new UDim2(nextX < 0.28 ? 1 + (math.random() * 0.15) : nextX, 0, position.Y.Scale, 0);
			trail.BackgroundTransparency = 0.94 - motion * 0.45;
		}
	});
	let lastDamage = 0;
	const setMotion = (speed: number): void => {
		motion = math.clamp((speed - 38) / 65, 0, 0.95);
	};
	const update = (previous: HudStatus | undefined, current: HudStatus): void => {
		if (current.damage > lastDamage) {
			flash(screen, Color3.fromRGB(255, 91, 113));
			pulse(panel);
		}
		if (previous && previous.phase !== current.phase) {
			pulse(panel);
			if (current.phase === "toDropoff") {
				flash(screen, Color3.fromRGB(86, 233, 193));
				banner(screen, "PARCEL SECURED  •  DELIVER!", Color3.fromRGB(154, 255, 222));
			} else if (current.phase === "complete") {
				flash(screen, Color3.fromRGB(255, 200, 120));
				const starLabel = current.stars === 1 ? "STAR" : "STARS";
				banner(screen, `★ ${current.stars} ${starLabel}  •  +${current.reward} SESSION COINS`, Color3.fromRGB(255, 221, 145), true);
			} else if (current.phase === "failed") {
				flash(screen, Color3.fromRGB(255, 91, 113));
				banner(screen, current.reason === "time_limit" ? "TIME UP  •  RUN IT BACK" : "ROUTE FAILED  •  RUN IT BACK", Color3.fromRGB(255, 149, 153));
			}
		}
		if (current.routeId !== previous?.routeId && previous && current.phase === "toPickup") {
			banner(screen, routeTitle(current), Color3.fromRGB(255, 205, 144));
		}
		lastDamage = current.damage;
	};
	return { setMotion, update };
}
