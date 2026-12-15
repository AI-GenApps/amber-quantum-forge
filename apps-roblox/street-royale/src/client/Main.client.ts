import type { RunStatus } from "../shared/ParcelHop";

type HudStatus = RunStatus & { coins: number };
type ControlField = "throttle" | "brake" | "left" | "right";

const Players = game.GetService("Players");
const ReplicatedStorage = game.GetService("ReplicatedStorage");
const ContextActionService = game.GetService("ContextActionService");
const RunService = game.GetService("RunService");
const Workspace = game.GetService("Workspace");
const player = Players.LocalPlayer;
const remotes = ReplicatedStorage.WaitForChild("StreetRoyaleRemotes") as Folder;
const inputRemote = remotes.WaitForChild("Input") as RemoteEvent;
const statusRemote = remotes.WaitForChild("Status") as RemoteEvent;
const controls: Record<ControlField, boolean> = { throttle: false, brake: false, left: false, right: false };
let active = false;
let receivedStatus = false;

const screen = new Instance("ScreenGui");
screen.Name = "StreetRoyaleHud";
screen.ResetOnSpawn = false;
screen.IgnoreGuiInset = true;
screen.Parent = player.WaitForChild("PlayerGui");

const panel = new Instance("Frame");
panel.Name = "MissionPanel";
panel.Position = UDim2.fromOffset(20, 20);
panel.Size = UDim2.fromOffset(330, 184);
panel.BackgroundColor3 = Color3.fromRGB(20, 26, 35);
panel.BackgroundTransparency = 0.08;
panel.Parent = screen;

const panelCorner = new Instance("UICorner");
panelCorner.CornerRadius = new UDim(0, 14);
panelCorner.Parent = panel;

function createLabel(name: string, position: UDim2, size: UDim2, text: string, textSize: number): TextLabel {
	const label = new Instance("TextLabel");
	label.Name = name;
	label.Position = position;
	label.Size = size;
	label.BackgroundTransparency = 1;
	label.Font = Enum.Font.GothamMedium;
	label.Text = text;
	label.TextColor3 = Color3.fromRGB(244, 246, 248);
	label.TextSize = textSize;
	label.TextWrapped = true;
	label.TextXAlignment = Enum.TextXAlignment.Left;
	label.Parent = panel;
	return label;
}

const title = createLabel("Title", UDim2.fromOffset(16, 12), new UDim2(1, -32, 0, 28), "STREET ROYALE  /  PARCEL HOP", 16);
title.Font = Enum.Font.GothamBold;
title.TextColor3 = Color3.fromRGB(255, 194, 26);

const objective = createLabel(
	"Objective",
	UDim2.fromOffset(16, 48),
	new UDim2(1, -32, 0, 44),
	"Loading your private city block...",
	15,
);

const metrics = createLabel(
	"Metrics",
	UDim2.fromOffset(16, 94),
	new UDim2(1, -32, 0, 26),
	"Time 80.0   Damage 0/3   Coins 0",
	14,
);
metrics.TextColor3 = Color3.fromRGB(197, 205, 215);

const startButton = new Instance("TextButton");
startButton.Name = "StartButton";
startButton.Position = UDim2.fromOffset(16, 132);
startButton.Size = new UDim2(1, -32, 0, 38);
startButton.BackgroundColor3 = Color3.fromRGB(255, 194, 26);
startButton.Font = Enum.Font.GothamBold;
startButton.Text = "START PARCEL HOP";
startButton.TextColor3 = Color3.fromRGB(23, 27, 34);
startButton.TextSize = 15;
startButton.Visible = false;
startButton.Parent = panel;

const buttonCorner = new Instance("UICorner");
buttonCorner.CornerRadius = new UDim(0, 9);
buttonCorner.Parent = startButton;

function bindControl(
	actionName: string,
	titleText: string,
	field: ControlField,
	position: UDim2,
	keys: Enum.KeyCode[],
): void {
	ContextActionService.BindAction(
		actionName,
		(_name, inputState) => {
			controls[field] = inputState === Enum.UserInputState.Begin || inputState === Enum.UserInputState.Change;
			return Enum.ContextActionResult.Sink;
		},
		true,
		...keys,
	);
	ContextActionService.SetTitle(actionName, titleText);
	ContextActionService.SetPosition(actionName, position);
}

bindControl("StreetRoyaleThrottle", "GAS", "throttle", new UDim2(1, -150, 1, -210), [Enum.KeyCode.W, Enum.KeyCode.Up]);
bindControl("StreetRoyaleBrake", "BRAKE", "brake", new UDim2(1, -150, 1, -135), [Enum.KeyCode.S, Enum.KeyCode.Down]);
bindControl("StreetRoyaleLeft", "LEFT", "left", new UDim2(0, 80, 1, -175), [Enum.KeyCode.A, Enum.KeyCode.Left]);
bindControl("StreetRoyaleRight", "RIGHT", "right", new UDim2(0, 155, 1, -175), [Enum.KeyCode.D, Enum.KeyCode.Right]);

startButton.Activated.Connect(() => inputRemote.FireServer("start"));

statusRemote.OnClientEvent.Connect((payload) => {
	const status = payload as HudStatus;
	receivedStatus = true;
	active = status.phase === "toPickup" || status.phase === "toDropoff";
	startButton.Visible = !active;
	if (status.phase === "ready") {
		objective.Text = "Drive to the parcel marker, then deliver it to the green lights.";
		startButton.Text = "START PARCEL HOP";
	} else if (status.phase === "toPickup") {
		objective.Text = "Pick up the parcel at the amber marker.";
	} else if (status.phase === "toDropoff") {
		objective.Text = "Parcel aboard. Deliver it to the green marker.";
	} else if (status.phase === "complete") {
		objective.Text = `Delivery complete: ${status.stars} star(s), +${status.reward} coins.`;
		startButton.Text = "DRIVE AGAIN";
	} else {
		objective.Text = status.reason === "time_limit"
			? "Time is up. Restart the delivery."
			: "Too much damage. Restart the delivery.";
		startButton.Text = "TRY AGAIN";
	}
	metrics.Text = `Time ${string.format("%.1f", status.timeLeft)}   Damage ${status.damage}/3   Coins ${status.coins}`;
});

task.spawn(() => {
	inputRemote.FireServer("ready");
	while (true) {
		if (active) {
			const throttle = (controls.throttle ? 1 : 0) - (controls.brake ? 1 : 0);
			const steer = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
			inputRemote.FireServer("input", throttle, steer);
		}
		task.wait(0.1);
	}
});

RunService.RenderStepped.Connect(() => {
	const camera = Workspace.CurrentCamera;
	if (!camera) {
		return;
	}
	const cell = Workspace.FindFirstChild(`StreetRoyaleCell_${player.UserId}`);
	const car = cell?.FindFirstChild("StreetRoyaleCar");
	const root = car?.FindFirstChild("Root");
	if (!root?.IsA("BasePart")) {
		return;
	}
	camera.CameraType = Enum.CameraType.Scriptable;
	const focus = root.Position.add(root.CFrame.LookVector.mul(8)).add(new Vector3(0, 1, 0));
	const cameraPosition = root.Position.sub(root.CFrame.LookVector.mul(22)).add(new Vector3(0, 11, 0));
	const target = CFrame.lookAt(cameraPosition, focus);
	camera.CFrame = camera.CFrame.Lerp(target, 0.16);
});

task.spawn(() => {
	while (!receivedStatus) {
		task.wait(1);
		inputRemote.FireServer("ready");
	}
});
