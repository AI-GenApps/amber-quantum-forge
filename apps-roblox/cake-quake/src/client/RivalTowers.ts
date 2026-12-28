import { MAX_VISIBLE_LAYERS } from "../shared/rules";
import { MAX_CAKE_RIVALS, type CakeRivalSnapshot } from "../shared/social";
import { isCakeThemeId, themeById } from "../shared/themes";

const LAYER_HEIGHT = 1.75;
const CENTER_HEIGHT = 0.875;
const LANES = [
	{ x: -14, z: -8 },
	{ x: -7, z: -14 },
	{ x: 7, z: -14 },
	{ x: 14, z: -8 },
	{ x: 0, z: -20 },
];

type RivalTower = { key: string; model: Model };

function finite(value: unknown): value is number {
	return typeIs(value, "number") && value - value === 0;
}

function isIntegerAtLeast(value: unknown, minimum: number): value is number {
	return finite(value) && value >= minimum && value % 1 === 0;
}

function isRivalSnapshot(value: unknown): value is CakeRivalSnapshot {
	if (!typeIs(value, "table")) return false;
	const rival = value as Record<string, unknown>;
	if (!isIntegerAtLeast(rival.userId, 1) || !typeIs(rival.displayName, "string")) return false;
	if (!isCakeThemeId(rival.theme) || (rival.phase !== "playing" && rival.phase !== "lost")) return false;
	if (!isIntegerAtLeast(rival.score, 1) || !isIntegerAtLeast(rival.best, rival.score) || !isIntegerAtLeast(rival.revision, 0)) return false;
	if (!typeIs(rival.positions, "table")) return false;
	const positions = rival.positions as number[];
	if (positions.size() === 0 || positions.size() > MAX_VISIBLE_LAYERS || positions.size() > rival.score) return false;
	for (const position of positions) if (!finite(position) || position < -8 || position > 8) return false;
	return true;
}

export function isCakeRivalSnapshotList(value: unknown): value is CakeRivalSnapshot[] {
	if (!typeIs(value, "table")) return false;
	const snapshots = value as unknown[];
	if (snapshots.size() > MAX_CAKE_RIVALS) return false;
	const seen = new Set<number>();
	for (const candidate of snapshots) {
		if (!isRivalSnapshot(candidate) || seen.has(candidate.userId)) return false;
		seen.add(candidate.userId);
	}
	return true;
}

function color(rgb: number): Color3 {
	return Color3.fromRGB(math.floor(rgb / 65536) % 256, math.floor(rgb / 256) % 256, rgb % 256);
}

function buildRivalTower(parent: Folder, rival: CakeRivalSnapshot, laneIndex: number, viewerScore: number): Model {
	const model = new Instance("Model");
	model.Name = `RivalTower${rival.userId}`;
	const lane = LANES[laneIndex] ?? LANES[0];
	const palette = themeById(rival.theme).cake;
	const relativeScore = math.max(1, viewerScore + math.clamp(rival.score - viewerScore, -8, 8));
	const visibleCount = math.min(rival.positions.size(), math.min(MAX_VISIBLE_LAYERS, relativeScore));
	const firstPosition = rival.positions.size() - visibleCount;
	let topPart: Part | undefined;

	for (let index = 0; index < visibleCount; index += 1) {
		const position = rival.positions[firstPosition + index] ?? 0;
		const layer = relativeScore - visibleCount + index;
		const part = new Instance("Part");
		part.Name = `RivalCake${layer + 1}`;
		part.Size = new Vector3(2.8, 0.42, 1.9);
		part.CFrame = new CFrame(lane.x + math.clamp(position * 0.12, -0.85, 0.85), CENTER_HEIGHT + layer * LAYER_HEIGHT, lane.z);
		part.Material = Enum.Material.SmoothPlastic;
		part.Color = index % 2 === 0 ? color(palette.sponge) : color(palette.icing);
		part.Transparency = rival.phase === "lost" ? 0.48 : 0.08;
		part.Anchored = true;
		part.CanCollide = false;
		part.CanTouch = false;
		part.CanQuery = false;
		part.CastShadow = false;
		part.Parent = model;
		topPart = part;
	}

	if (topPart) {
		const billboard = new Instance("BillboardGui");
		billboard.Name = "RivalScoreTag";
		billboard.Size = new UDim2(0, 142, 0, 30);
		billboard.StudsOffset = new Vector3(0, 1.25, 0);
		billboard.AlwaysOnTop = true;
		billboard.MaxDistance = 180;
		billboard.Adornee = topPart;
		billboard.Parent = topPart;
		const label = new Instance("TextLabel");
		label.Size = UDim2.fromScale(1, 1);
		label.BackgroundColor3 = Color3.fromRGB(40, 44, 78);
		label.BackgroundTransparency = 0.16;
		label.BorderSizePixel = 0;
		label.Font = Enum.Font.GothamBold;
		label.Text = `${rival.displayName}  ${rival.score} • BEST ${rival.best}`;
		label.TextColor3 = Color3.fromRGB(255, 246, 221);
		label.TextScaled = true;
		label.TextStrokeTransparency = 0.72;
		label.Parent = billboard;
	}

	model.Parent = parent;
	return model;
}

export function createRivalTowers(parent: Folder): { update: (snapshots: unknown, viewerScore: number) => void; destroy: () => void } {
	const folder = new Instance("Folder");
	folder.Name = "SameServerRivalTowers";
	folder.Parent = parent;
	const towers = new Map<number, RivalTower>();

	const update = (value: unknown, viewerScore: number): void => {
		if (!isCakeRivalSnapshotList(value)) return;
		const seen = new Set<number>();
		for (let index = 0; index < value.size(); index += 1) {
			const rival = value[index];
			const lane = LANES[index] ? index : 0;
			if (!rival) continue;
			seen.add(rival.userId);
			const key = `${rival.revision}:${rival.score}:${rival.best}:${rival.theme}:${rival.phase}:${rival.displayName}:${lane}:${viewerScore}`;
			const existing = towers.get(rival.userId);
			if (existing?.key === key) continue;
			existing?.model.Destroy();
			towers.set(rival.userId, { key, model: buildRivalTower(folder, rival, lane, viewerScore) });
		}
		for (const [userId, tower] of towers) {
			if (seen.has(userId)) continue;
			tower.model.Destroy();
			towers.delete(userId);
		}
	};

	const destroy = (): void => {
		towers.clear();
		folder.Destroy();
	};

	return { update, destroy };
}
