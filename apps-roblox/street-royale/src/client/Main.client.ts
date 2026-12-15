import { createHud, type HudStatus } from "./Hud";
import { createSunsetBackdrop } from "./SunsetBackdrop";
import { createTouchControls, type ControlField, type ControlState } from "./TouchControls";

const Players = game.GetService("Players");
const ReplicatedStorage = game.GetService("ReplicatedStorage");
const RunService = game.GetService("RunService");
const StarterGui = game.GetService("StarterGui");
const UserInputService = game.GetService("UserInputService");
const Workspace = game.GetService("Workspace");
const player = Players.LocalPlayer;
const remotes = ReplicatedStorage.WaitForChild("StreetRoyaleRemotes") as Folder;
const inputRemote = remotes.WaitForChild("Input") as RemoteEvent;
const statusRemote = remotes.WaitForChild("Status") as RemoteEvent;
const controls: ControlState = { throttle: false, brake: false, left: false, right: false };
const keyboardInputs = new Map<Enum.KeyCode, ControlField>();
const touchInputs: ControlState = { throttle: false, brake: false, left: false, right: false };
const hud = createHud(player.WaitForChild("PlayerGui") as PlayerGui);
const backdrop = createSunsetBackdrop();
createTouchControls(player.WaitForChild("PlayerGui") as PlayerGui, (state) => {
	touchInputs.throttle = state.throttle;
	touchInputs.brake = state.brake;
	touchInputs.left = state.left;
	touchInputs.right = state.right;
	syncControls();
});
let active = false;
let receivedStatus = false;
let previousPosition: Vector3 | undefined;
let lastSpeedAt = 0;
let currentStatus: HudStatus | undefined;

function hideCoreOverlay(): void {
	pcall(() => {
		StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, false);
		StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.Chat, false);
	});
	if (UserInputService.TouchEnabled) {
		const touchGuiService = game.GetService("GuiService") as { TouchControlsEnabled: boolean };
		pcall(() => {
			touchGuiService.TouchControlsEnabled = false;
		});
	}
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

function fieldForKey(keyCode: Enum.KeyCode): ControlField | undefined {
	if (keyCode === Enum.KeyCode.W || keyCode === Enum.KeyCode.Up) {
		return "throttle";
	}
	if (keyCode === Enum.KeyCode.S || keyCode === Enum.KeyCode.Down) {
		return "brake";
	}
	if (keyCode === Enum.KeyCode.A || keyCode === Enum.KeyCode.Left) {
		return "left";
	}
	if (keyCode === Enum.KeyCode.D || keyCode === Enum.KeyCode.Right) {
		return "right";
	}
	return undefined;
}

function syncControls(): void {
	for (const field of ["throttle", "brake", "left", "right"] as const) {
		const keyboardHeld = field === "throttle"
			? keyboardInputs.has(Enum.KeyCode.W) || keyboardInputs.has(Enum.KeyCode.Up)
			: field === "brake"
				? keyboardInputs.has(Enum.KeyCode.S) || keyboardInputs.has(Enum.KeyCode.Down)
				: field === "left"
					? keyboardInputs.has(Enum.KeyCode.A) || keyboardInputs.has(Enum.KeyCode.Left)
					: keyboardInputs.has(Enum.KeyCode.D) || keyboardInputs.has(Enum.KeyCode.Right);
		controls[field] = keyboardHeld || touchInputs[field];
	}
}

function setKeyboard(input: InputObject, pressed: boolean): void {
	const field = fieldForKey(input.KeyCode);
	if (!field) {
		return;
	}
	if (pressed) {
		keyboardInputs.set(input.KeyCode, field);
	} else {
		keyboardInputs.delete(input.KeyCode);
	}
	syncControls();
}

player.CharacterAdded.Connect(hideCharacter);
if (player.Character) {
	hideCharacter(player.Character);
}

UserInputService.InputBegan.Connect((input, processed) => {
	if (!processed) {
		setKeyboard(input, true);
	}
});
UserInputService.InputEnded.Connect((input) => setKeyboard(input, false));
hud.startButton.Activated.Connect(() => inputRemote.FireServer("start"));

statusRemote.OnClientEvent.Connect((payload) => {
	const status = payload as HudStatus;
	receivedStatus = true;
	active = status.phase === "toPickup" || status.phase === "toDropoff";
	currentStatus = status;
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
		task.wait(0.05);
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
		hud.setMotion(0);
		return;
	}
	backdrop.follow(root);
	camera.CameraType = Enum.CameraType.Scriptable;
	const now = os.clock();
	if (now - lastSpeedAt >= 0.12) {
		let speed = 0;
		if (previousPosition) {
			speed = root.Position.sub(previousPosition).Magnitude / (now - lastSpeedAt) * 3.6;
			hud.setSpeed(speed);
		}
		previousPosition = root.Position;
		lastSpeedAt = now;
		hud.setMotion(speed);
		camera.FieldOfView = 70 + math.min(9, speed / 100 * 9);
	}
	const focus = root.Position.add(root.CFrame.LookVector.mul(8)).add(new Vector3(0, 0.8, 0));
	const cameraPosition = root.Position.sub(root.CFrame.LookVector.mul(23)).add(new Vector3(0, 10, 0));
	const steerLean = ((controls.right ? 1 : 0) - (controls.left ? 1 : 0)) * 0.018;
	const target = CFrame.lookAt(cameraPosition, focus).mul(CFrame.Angles(0, 0, -steerLean));
	camera.CFrame = camera.CFrame.Lerp(target, 0.15);
	const routeId = currentStatus?.routeId ?? "boardwalk";
	const phase = currentStatus?.phase;
	if (phase === "toPickup" || phase === "toDropoff") {
		const markerName = phase === "toPickup" ? `Pickup_${routeId}GlowRing` : `Dropoff_${routeId}GlowRing`;
		const marker = cell?.FindFirstChild(markerName);
		if (marker?.IsA("BasePart")) {
			const pulse = 16 + math.sin(now * 2.8) * 1.4;
			marker.Size = new Vector3(0.45, pulse, pulse);
		}
	}
});

task.spawn(() => {
	while (!receivedStatus) {
		task.wait(1);
		inputRemote.FireServer("ready");
	}
});
