import { themeById } from "../shared/themes";
import { cue } from "./Music";

const RunService = game.GetService("RunService");
const Debris = game.GetService("Debris");
const LAYER_HEIGHT = 1.75;
const CENTER_HEIGHT = 0.875;

function sprinkleBits(parent: Folder, position: Vector3, themeId: string): void {
	const theme = themeById(themeId);
	const colors = [theme.cake.icing, theme.cake.berry, theme.cake.leaf, theme.stage.glow].map((rgb) =>
		Color3.fromRGB(math.floor(rgb / 65536) % 256, math.floor(rgb / 256) % 256, rgb % 256),
	);
	for (let index = 0; index < 8; index += 1) {
		const piece = new Instance("Part");
		piece.Name = "FlyingSprinkle";
		piece.Size = new Vector3(0.22, 0.44, 0.16);
		piece.Material = Enum.Material.SmoothPlastic;
		const color = colors[index % colors.size()];
		if (color) piece.Color = color;
		piece.CFrame = new CFrame(position.add(new Vector3(0, 0.3, 0)));
		piece.Anchored = true;
		piece.CanCollide = false;
		piece.CanTouch = false;
		piece.CanQuery = false;
		piece.CastShadow = false;
		piece.Parent = parent;
		const side = index % 2 === 0 ? 1 : -1;
		const destination = piece.Position.add(new Vector3(side * (1.6 + index % 3), 1.8 + (index % 4) * 0.42, index % 3 - 1));
		const tween = game.GetService("TweenService").Create(piece, new TweenInfo(0.72, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
			Position: destination,
			Transparency: 1,
			Orientation: new Vector3(index * 38, index * 49, index * 61),
		});
		tween.Play();
		Debris.AddItem(piece, 0.8);
	}
}

export function collapseTower(parent: Folder, models: Model[], positions: number[], lastX: number, themeId: string, firstLayer: number): void {
	const missY = CENTER_HEIGHT + LAYER_HEIGHT * (firstLayer + positions.size() - 1);
	sprinkleBits(parent, new Vector3(lastX, missY, 0), themeId);
	cue("miss");
	task.spawn(() => {
		const clock = os.clock();
		const duration = 1.24;
		while (os.clock() - clock < duration) {
			const elapsed = os.clock() - clock;
			let hasVisibleLayer = false;
			for (let index = 0; index < models.size(); index += 1) {
				const model = models[index];
				if (!model?.Parent || elapsed < index * 0.045) continue;
				hasVisibleLayer = true;
				const alpha = math.clamp((elapsed - index * 0.045) / 0.88, 0, 1);
				const arc = math.sin(math.pi * alpha);
				const side = index % 2 === 0 ? -1 : 1;
				const baseX = positions[index] ?? lastX;
				const baseY = CENTER_HEIGHT + LAYER_HEIGHT * (firstLayer + index);
				const x = baseX + side * (alpha * 3.8 + arc * 0.9);
				const y = baseY * (1 - alpha) - alpha * 2.25 + arc * 1.15;
				model.PivotTo(new CFrame(x, y, arc * 1.3).mul(CFrame.Angles(alpha * math.pi * 1.5, alpha * math.pi * 1.8, side * alpha * math.pi * 2.6)));
			}
			if (!hasVisibleLayer) return;
			RunService.RenderStepped.Wait();
		}
		for (const model of models) {
			if (model.Parent) model.Destroy();
		}
	});
}
