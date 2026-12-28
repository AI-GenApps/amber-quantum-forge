export type ControlField = "throttle" | "brake" | "left" | "right";

export type ControlState = Record<ControlField, boolean>;

type TouchButton = {
	field: ControlField;
	label: string;
	anchor: Vector2;
	position: UDim2;
	accent: Color3;
};

const touchButtons: TouchButton[] = [
	{ field: "left", label: "‹", anchor: new Vector2(0, 1), position: new UDim2(0, 10, 1, -18), accent: Color3.fromRGB(115, 219, 232) },
	{ field: "right", label: "›", anchor: new Vector2(0, 1), position: new UDim2(0, 0, 1, -18), accent: Color3.fromRGB(115, 219, 232) },
	{ field: "brake", label: "BRAKE", anchor: new Vector2(1, 1), position: new UDim2(1, -10, 1, -18), accent: Color3.fromRGB(255, 154, 143) },
	{ field: "throttle", label: "GAS", anchor: new Vector2(1, 1), position: new UDim2(1, 0, 1, -18), accent: Color3.fromRGB(255, 193, 112) },
];

function setButtonStyle(button: TextButton, accent: Color3, pressed: boolean): void {
	const scale = button.FindFirstChildOfClass("UIScale");
	const stroke = button.FindFirstChildOfClass("UIStroke");
	if (scale) {
		scale.Scale = pressed ? 1.06 : 1;
	}
	if (stroke) {
		stroke.Transparency = pressed ? 0.02 : 0.38;
	}
	button.BackgroundColor3 = pressed ? accent : Color3.fromRGB(18, 35, 59);
	button.BackgroundTransparency = pressed ? 0.08 : 0.2;
	button.TextColor3 = pressed ? Color3.fromRGB(24, 35, 52) : Color3.fromRGB(245, 244, 236);
}

export function createTouchControls(playerGui: PlayerGui, update: (state: ControlState) => void): ScreenGui {
	const screen = new Instance("ScreenGui");
	screen.Name = "StreetRoyaleTouchControls";
	screen.ResetOnSpawn = false;
	screen.IgnoreGuiInset = false;
	screen.DisplayOrder = 28;
	screen.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
	screen.Enabled = game.GetService("UserInputService").TouchEnabled;
	screen.Parent = playerGui;
	const controls: ControlState = { throttle: false, brake: false, left: false, right: false };
	const heldInputs = new Map<InputObject, ControlField>();
	const heldCounts: Record<ControlField, number> = { throttle: 0, brake: 0, left: 0, right: 0 };
	const buttons = new Map<ControlField, TextButton>();
	const accents = new Map<ControlField, Color3>();
	const report = (): void => update({ ...controls });
	const refreshField = (field: ControlField): void => {
		controls[field] = heldCounts[field] > 0;
		const button = buttons.get(field);
		const accent = accents.get(field);
		if (button && accent) {
			setButtonStyle(button, accent, controls[field]);
		}
		report();
	};
	const release = (input: InputObject): void => {
		const field = heldInputs.get(input);
		if (!field) {
			return;
		}
		heldInputs.delete(input);
		heldCounts[field] = math.max(0, heldCounts[field] - 1);
		refreshField(field);
	};
	for (const config of touchButtons) {
		const button = new Instance("TextButton");
		button.Name = `${config.field}TouchButton`;
		button.AnchorPoint = config.anchor;
		button.Position = config.position;
		button.Size = UDim2.fromOffset(68, 68);
		button.BackgroundColor3 = Color3.fromRGB(18, 35, 59);
		button.BackgroundTransparency = 0.2;
		button.BorderSizePixel = 0;
		button.AutoButtonColor = false;
		button.Selectable = false;
		button.Font = config.field === "left" || config.field === "right" ? Enum.Font.GothamBlack : Enum.Font.GothamBold;
		button.Text = config.label;
		button.TextColor3 = Color3.fromRGB(245, 244, 236);
		button.TextSize = config.field === "left" || config.field === "right" ? 40 : 15;
		button.ZIndex = 5;
		button.Parent = screen;
		addCorner(button, config.field === "left" || config.field === "right" ? 22 : 18);
		const stroke = new Instance("UIStroke");
		stroke.Color = config.accent;
		stroke.Transparency = 0.38;
		stroke.Thickness = 1.5;
		stroke.Parent = button;
		const scale = new Instance("UIScale");
		scale.Parent = button;
		buttons.set(config.field, button);
		accents.set(config.field, config.accent);
		button.InputBegan.Connect((input) => {
			if (input.UserInputType !== Enum.UserInputType.Touch && input.UserInputType !== Enum.UserInputType.MouseButton1) {
				return;
			}
			heldInputs.set(input, config.field);
			heldCounts[config.field] += 1;
			setButtonStyle(button, config.accent, true);
			controls[config.field] = true;
			report();
		});
	}
	game.GetService("UserInputService").InputEnded.Connect(release);
	const layout = (): void => {
		const width = screen.AbsoluteSize.X;
		const size = math.max(62, math.min(76, math.floor((width - 40) / 5)));
		for (const config of touchButtons) {
			const button = buttons.get(config.field);
			if (!button) {
				continue;
			}
			button.Size = UDim2.fromOffset(size, size);
			button.TextSize = config.field === "left" || config.field === "right" ? math.floor(size * 0.58) : 15;
			if (config.field === "right") {
				button.Position = new UDim2(0, 10 + size + 6, 1, -18);
			} else if (config.field === "throttle") {
				button.Position = new UDim2(1, -10 - size - 6, 1, -18);
			}
		}
	};
	screen.GetPropertyChangedSignal("AbsoluteSize").Connect(layout);
	task.defer(layout);
	return screen;
}

function addCorner(parent: Instance, radius: number): void {
	const corner = new Instance("UICorner");
	corner.CornerRadius = new UDim(0, radius);
	corner.Parent = parent;
}
