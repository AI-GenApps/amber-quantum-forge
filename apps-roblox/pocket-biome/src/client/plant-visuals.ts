import { getPlantSpecies, POT_LAYOUT, type PlantId, type SessionView } from "../shared/game-rules";
import type { PlotCenter } from "../shared/plot-layout";

type PlantAppearance = { leaves: Color3; bloom: Color3; center: Color3 };
type PlantModel = { speciesId: PlantId; stem: Part; body: Part; leaves: Part[]; bloom: Part; center: Part };

const models = new Map<string, PlantModel>();
const appearances: Record<PlantId, PlantAppearance> = {
    moss: { leaves: Color3.fromRGB(111, 151, 82), bloom: Color3.fromRGB(249, 220, 142), center: Color3.fromRGB(180, 111, 52) },
    sun: { leaves: Color3.fromRGB(151, 168, 74), bloom: Color3.fromRGB(247, 178, 70), center: Color3.fromRGB(145, 83, 44) },
    moon: { leaves: Color3.fromRGB(114, 153, 132), bloom: Color3.fromRGB(183, 174, 229), center: Color3.fromRGB(103, 75, 144) },
    rose: { leaves: Color3.fromRGB(126, 159, 99), bloom: Color3.fromRGB(238, 143, 154), center: Color3.fromRGB(167, 92, 65) },
    dew: { leaves: Color3.fromRGB(126, 161, 164), bloom: Color3.fromRGB(210, 236, 235), center: Color3.fromRGB(145, 180, 176) },
    ember: { leaves: Color3.fromRGB(162, 112, 63), bloom: Color3.fromRGB(243, 117, 68), center: Color3.fromRGB(119, 57, 37) },
    star: { leaves: Color3.fromRGB(108, 123, 175), bloom: Color3.fromRGB(230, 223, 255), center: Color3.fromRGB(112, 101, 179) },
    pearl: { leaves: Color3.fromRGB(98, 151, 125), bloom: Color3.fromRGB(245, 228, 204), center: Color3.fromRGB(195, 161, 118) },
};

function makePart(parent: Instance, name: string, color: Color3, round = false): Part {
    const part = new Instance("Part");
    part.Name = name;
    part.Anchored = true;
    part.CanCollide = false;
    part.CanTouch = false;
    part.CanQuery = false;
    part.Material = Enum.Material.SmoothPlastic;
    part.Color = color;
    if (round) {
        const mesh = new Instance("SpecialMesh");
        mesh.MeshType = Enum.MeshType.Sphere;
        mesh.Parent = part;
    }
    part.Parent = parent;
    return part;
}

function createModel(parent: Instance, ownerUserId: number, index: number, speciesId: PlantId): PlantModel {
    const appearance = appearances[speciesId];
    const prefix = `Plant_${ownerUserId}_${index}`;
    const stem = makePart(parent, `${prefix}_Stem`, Color3.fromRGB(84, 126, 67));
    stem.Shape = Enum.PartType.Cylinder;
    const body = makePart(parent, `${prefix}_Body`, appearance.center, true);
    const leaves = [makePart(parent, `${prefix}_LeafA`, appearance.leaves, true), makePart(parent, `${prefix}_LeafB`, appearance.leaves.Lerp(Color3.fromRGB(233, 228, 168), 0.24), true)];
    const bloom = makePart(parent, `${prefix}_Bloom`, appearance.bloom, true);
    const center = makePart(parent, `${prefix}_Center`, appearance.center, true);
    return { speciesId, stem, body, leaves, bloom, center };
}

function updateModel(model: PlantModel, pot: SessionView["pots"][number], center: PlotCenter, now: number): void {
    const point = POT_LAYOUT[pot.index - 1];
    const species = getPlantSpecies(pot.speciesId);
    if (!point || !species) return;
    const progress = math.clamp((species.growthSeconds - pot.remainingSeconds) / species.growthSeconds, 0, 1);
    const base = new Vector3(center.x + point.x, 0, center.z + point.z);
    const bodyScale = 0.52 + progress * 0.56;
    const bodySize = new Vector3(bodyScale, bodyScale * 0.92, bodyScale * 0.84);
    const bodyCenter = base.add(new Vector3(0, 1.9 + bodySize.Y * 0.48 + math.sin(now * 2 + pot.index) * 0.025, 0));
    model.body.Size = bodySize;
    model.body.Position = bodyCenter;
    const stemHeight = 0.24 + progress * 0.72;
    model.stem.Size = new Vector3(0.12, stemHeight, 0.12);
    model.stem.Orientation = new Vector3(0, 0, 90);
    model.stem.Position = base.add(new Vector3(0, 1.79 + stemHeight * 0.5, 0));
    model.leaves.forEach((leaf, index) => {
        const side = index === 0 ? -1 : 1;
        leaf.Size = new Vector3(0.62 + progress * 0.3, 0.22 + progress * 0.08, 0.4);
        leaf.Position = bodyCenter.add(new Vector3(side * (0.36 + progress * 0.14), 0.05, 0));
        leaf.Orientation = new Vector3(0, index * 24, side * -28);
    });
    const bloomSize = math.clamp((progress - 0.2) / 0.8, 0.08, 1);
    const bloomCenter = bodyCenter.add(new Vector3(0, bodySize.Y * 0.6, 0));
    model.bloom.Size = new Vector3(0.28 + bloomSize * 0.36, 0.22 + bloomSize * 0.28, 0.26 + bloomSize * 0.32);
    model.bloom.Position = bloomCenter;
    model.bloom.Transparency = progress > 0.18 ? 0 : 1;
    model.center.Size = new Vector3(0.16 * bloomSize, 0.16 * bloomSize, 0.16 * bloomSize);
    model.center.Position = bloomCenter.add(new Vector3(0, 0.01, 0));
    model.center.Transparency = progress > 0.35 ? 0 : 1;
    model.center.Material = pot.state === "ready" ? Enum.Material.Neon : Enum.Material.SmoothPlastic;
}

function modelKey(ownerUserId: number, potIndex: number): string {
    return `${ownerUserId}:${potIndex}`;
}

function removeModel(ownerUserId: number, potIndex: number): void {
    const key = modelKey(ownerUserId, potIndex);
    const model = models.get(key);
    if (!model) return;
    model.stem.Destroy();
    model.body.Destroy();
    model.leaves.forEach((leaf) => leaf.Destroy());
    model.bloom.Destroy();
    model.center.Destroy();
    models.delete(key);
}

export function clearPlantVisuals(ownerUserId: number): void {
    for (let index = 1; index <= POT_LAYOUT.size(); index += 1) removeModel(ownerUserId, index);
}

export function updatePlantVisuals(
    folder: Folder,
    ownerUserId: number,
    state: Pick<SessionView, "pots">,
    center: PlotCenter,
    now: number,
): void {
    state.pots.forEach((pot) => {
        if (pot.state === "empty" || !pot.speciesId) {
            removeModel(ownerUserId, pot.index);
            return;
        }
        const key = modelKey(ownerUserId, pot.index);
        let model = models.get(key);
        if (model && model.speciesId !== pot.speciesId) {
            removeModel(ownerUserId, pot.index);
            model = undefined;
        }
        model ??= createModel(folder, ownerUserId, pot.index, pot.speciesId);
        models.set(key, model);
        updateModel(model, pot, center, now);
    });
}
