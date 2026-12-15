import { createHud, type HudStatus } from "./Hud";

type ControlField = "throttle" | "brake" | "left" | "right";

const Players = game.GetService("Players");
const ReplicatedStorage = game.GetService("ReplicatedStorage");
const ContextActionService = game.GetService("ContextActionService");
const RunService = game.GetService("RunService");
const StarterGui = game.GetService("StarterGui");
const Workspace = game.GetService("Workspace");
const player = Players.LocalPlayer;
const remotes = ReplicatedStorage.WaitForChild("StreetRoyaleRemotes") as Folder;
const inputRemote = remotes.WaitForChild("Input") as RemoteEvent;
const statusRemote = remotes.WaitForChild("Status") as RemoteEvent;
const controls: Record<ControlField, boolean> = { throttle: false, brake: false, left: false, right: false };
const hud = createHud(player.WaitForChild("PlayerGui") as PlayerGui);
let active = false;
let receivedStatus = false;
let previousPosition: Vector3 | undefined;
let lastSpeedAt = 0;

function hideCoreOverlay(): void {
	pcall(() => {
		StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, false);
		StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.Chat, false);
	});
}

hideCoreOverlay();
task.delay(1, hideCoreOverlay);

function hideCharacterPart(descendant: Instance): void {
	if (descendant.IsA("BasePart")) {
		descendant.LocalTransparencyModifier = 1;
		descendant.Transparency = 1;
	} else if (descendant.IsA("Decal")) {
		descendant.Transparency = 1;
	}
}

function hideCharacter(character: Model): void {
	for (const descendant of character.GetDescendants()) {
		hideCharacterPart(descendant);
	}
	character.DescendantAdded.Connect(hideCharacterPart);
}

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

player.CharacterAdded.Connect(hideCharacter);
if (player.Character) {
	hideCharacter(player.Character);
}

bindControl("StreetRoyaleThrottle", "GAS", "throttle", new UDim2(1, -150, 1, -210), [Enum.KeyCode.W, Enum.KeyCode.Up]);
bindControl("StreetRoyaleBrake", "BRAKE", "brake", new UDim2(1, -150, 1, -135), [Enum.KeyCode.S, Enum.KeyCode.Down]);
bindControl("StreetRoyaleLeft", "LEFT", "left", new UDim2(0, 80, 1, -175), [Enum.KeyCode.A, Enum.KeyCode.Left]);
bindControl("StreetRoyaleRight", "RIGHT", "right", new UDim2(0, 155, 1, -175), [Enum.KeyCode.D, Enum.KeyCode.Right]);

hud.startButton.Activated.Connect(() => inputRemote.FireServer("start"));

statusRemote.OnClientEvent.Connect((payload) => {
	const status = payload as HudStatus;
	receivedStatus = true;
	active = status.phase === "toPickup" || status.phase === "toDropoff";
	hud.update(status);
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
		previousPosition = undefined;
		return;
	}
	camera.CameraType = Enum.CameraType.Scriptable;
	const now = os.clock();
	if (now - lastSpeedAt >= 0.12) {
		if (previousPosition) {
			const speed = root.Position.sub(previousPosition).Magnitude / (now - lastSpeedAt) * 3.6;
			hud.setSpeed(speed);
		}
		previousPosition = root.Position;
		lastSpeedAt = now;
	}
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
