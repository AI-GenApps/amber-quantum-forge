import { getPlantSpecies, POT_LAYOUT, type PlantId, type SessionView } from "../shared/game-rules";

type PlantAppearance = { body: Color3; leaves: Color3[]; petals: Color3; center: Color3; petalCount: number };
type GardenPlantModel = {
    speciesId: PlantId;
    body: Part;
    stem: Part;
    face: Part;
    leaves: Part[];
    eyes: Part[];
    cheeks: Part[];
    mouth: Part;
    petals: Part[];
    flowerCenter: Part;
};

const models = new Map<number, GardenPlantModel>();
const ink = Color3.fromRGB(64, 48, 42);
const faceColor = Color3.fromRGB(247, 227, 184);
const appearances: Record<PlantId, PlantAppearance> = {
    moss: {
        body: Color3.fromRGB(122, 161, 91),
        leaves: [Color3.fromRGB(91, 143, 74), Color3.fromRGB(127, 164, 85), Color3.fromRGB(164, 186, 105)],
        petals: Color3.fromRGB(249, 220, 142),
        center: Color3.fromRGB(180, 111, 52),
        petalCount: 5,
    },
    sun: {
        body: Color3.fromRGB(173, 179, 91),
        leaves: [Color3.fromRGB(112, 151, 70), Color3.fromRGB(160, 176, 79), Color3.fromRGB(192, 185, 95)],
        petals: Color3.fromRGB(247, 178, 70),
        center: Color3.fromRGB(145, 83, 44),
        petalCount: 7,
    },
    moon: {
        body: Color3.fromRGB(118, 157, 138),
        leaves: [Color3.fromRGB(83, 127, 112), Color3.fromRGB(130, 166, 141), Color3.fromRGB(173, 187, 149)],
        petals: Color3.fromRGB(183, 174, 229),
        center: Color3.fromRGB(103, 75, 144),
        petalCount: 6,
    },
    rose: {
        body: Color3.fromRGB(181, 133, 116),
        leaves: [Color3.fromRGB(91, 141, 91), Color3.fromRGB(134, 166, 107), Color3.fromRGB(180, 184, 117)],
        petals: Color3.fromRGB(238, 143, 154),
        center: Color3.fromRGB(167, 92, 65),
        petalCount: 6,
    },
};

const leafOffsets = [
    new Vector3(-0.48, 0.08, 0.03),
    new Vector3(0.48, 0.12, 0.02),
    new Vector3(-0.7, 0.25, -0.12),
    new Vector3(0.7, 0.28, -0.12),
    new Vector3(-0.25, 0.48, -0.2),
    new Vector3(0.28, 0.52, -0.2),
    new Vector3(-0.82, -0.1, 0.06),
    new Vector3(0.82, -0.08, 0.06),
];

function makePart(parent: Instance, name: string, color: Color3, round = false): Part {
    const part = new Instance("Part");
    part.Name = name;
    part.Anchored = true;
    part.CanCollide = false;
    part.CanTouch = false;
    part.CanQuery = false;
    part.Material = Enum.Material.SmoothPlastic;
    part.Shape = Enum.PartType.Block;
    part.Color = color;
    if (round) {
        const mesh = new Instance("SpecialMesh");
        mesh.MeshType = Enum.MeshType.Sphere;
        mesh.Parent = part;
    }
    part.Parent = parent;
    return part;
}

function createModel(parent: Instance, index: number, speciesId: PlantId): GardenPlantModel {
    const appearance = appearances[speciesId];
    const prefix = `${speciesId}Friend${index}`;
    const body = makePart(parent, `${prefix}Body`, appearance.body, true);
    const stem = makePart(parent, `${prefix}Stem`, Color3.fromRGB(84, 126, 67));
    stem.Shape = Enum.PartType.Cylinder;
    const face = makePart(parent, `${prefix}Face`, faceColor, true);
    const leaves: Part[] = [];
    for (let leafIndex = 0; leafIndex < leafOffsets.size(); leafIndex += 1) {
        const leafColor = appearance.leaves[leafIndex % appearance.leaves.size()] ?? appearance.leaves[0] ?? Color3.fromRGB(104, 151, 77);
        leaves.push(makePart(parent, `${prefix}Leaf${leafIndex + 1}`, leafColor, true));
    }
    const eyes = [makePart(parent, `${prefix}EyeLeft`, ink, true), makePart(parent, `${prefix}EyeRight`, ink, true)];
    const cheeks = [
        makePart(parent, `${prefix}CheekLeft`, Color3.fromRGB(226, 132, 118), true),
        makePart(parent, `${prefix}CheekRight`, Color3.fromRGB(226, 132, 118), true),
    ];
    const mouth = makePart(parent, `${prefix}Smile`, ink);
    const petals: Part[] = [];
    for (let petalIndex = 0; petalIndex < 7; petalIndex += 1) {
        petals.push(makePart(parent, `${prefix}Petal${petalIndex + 1}`, appearance.petals, true));
    }
    const flowerCenter = makePart(parent, `${prefix}FlowerCenter`, appearance.center, true);
    return { speciesId, body, stem, face, leaves, eyes, cheeks, mouth, petals, flowerCenter };
}

function placeFace(model: GardenPlantModel, center: Vector3, bodySize: Vector3, blink: boolean): void {
    const camera = game.GetService("Workspace").CurrentCamera;
    const cameraPosition = camera?.CFrame.Position ?? center.add(new Vector3(0, 8, 14));
    const direction = cameraPosition.sub(center).Unit;
    const faceCenter = center.add(direction.mul(bodySize.Z * 0.44));
    const faceFrame = CFrame.lookAt(faceCenter, cameraPosition);
    const faceWidth = bodySize.X * 0.68;
    const faceHeight = bodySize.Y * 0.62;
    model.face.Size = new Vector3(faceWidth, faceHeight, 0.12);
    model.face.CFrame = faceFrame;
    const eyeHeight = blink ? 0.035 : 0.15;
    for (let eyeIndex = 0; eyeIndex < model.eyes.size(); eyeIndex += 1) {
        const eye = model.eyes[eyeIndex];
        if (!eye) continue;
        const side = eyeIndex === 0 ? -1 : 1;
        eye.Size = new Vector3(0.13, eyeHeight, 0.07);
        eye.Position = faceFrame.PointToWorldSpace(new Vector3(side * faceWidth * 0.22, faceHeight * 0.1, -0.075));
    }
    for (let cheekIndex = 0; cheekIndex < model.cheeks.size(); cheekIndex += 1) {
        const cheek = model.cheeks[cheekIndex];
        if (!cheek) continue;
        const side = cheekIndex === 0 ? -1 : 1;
        cheek.Size = new Vector3(0.16, 0.09, 0.05);
        cheek.Position = faceFrame.PointToWorldSpace(new Vector3(side * faceWidth * 0.34, -faceHeight * 0.18, -0.075));
    }
    model.mouth.Size = new Vector3(0.12, 0.035, 0.035);
    model.mouth.Position = faceFrame.PointToWorldSpace(new Vector3(0, -faceHeight * 0.25, -0.08));
}

function updateModel(model: GardenPlantModel, state: SessionView["pots"][number], now: number): void {
    const point = POT_LAYOUT[state.index - 1];
    const species = getPlantSpecies(state.speciesId);
    if (!point || !species) return;
    const appearance = appearances[species.id];
    const progress = math.clamp((species.growthSeconds - state.remainingSeconds) / species.growthSeconds, 0, 1);
    const soilTop = 4.34;
    const bodyScale = 0.62 + progress * 0.58;
    const bodySize = new Vector3(bodyScale, bodyScale * 0.92, bodyScale * 0.86);
    const bob = math.sin(now * 2.1 + state.index) * 0.035;
    const bodyCenter = new Vector3(point.x, soilTop + bodySize.Y * 0.49 + bob, point.z);
    model.body.Size = bodySize;
    model.body.Position = bodyCenter;
    const stemHeight = bodySize.Y * 0.72;
    model.stem.Size = new Vector3(0.12, stemHeight, 0.12);
    model.stem.Orientation = new Vector3(0, 0, 90);
    model.stem.Position = new Vector3(point.x, soilTop + stemHeight * 0.5, point.z);
    const blink = math.sin(now * 0.9 + state.index * 2.7) > 0.985;
    placeFace(model, bodyCenter, bodySize, blink);
    const leafScale = 0.5 + progress * 0.62;
    model.leaves.forEach((leaf, index) => {
        const offset = leafOffsets[index];
        if (!offset) return;
        const side = offset.X < -0.2 ? -1 : offset.X > 0.2 ? 1 : 0;
        const sway = math.sin(now * 2.8 + index * 0.8 + state.index) * 4;
        leaf.Size = new Vector3((index > 5 ? 0.8 : 0.96) * leafScale, 0.24 * leafScale, 0.44 * leafScale);
        leaf.Position = bodyCenter.add(new Vector3(offset.X * leafScale, bodySize.Y * 0.26 + offset.Y * leafScale, offset.Z));
        leaf.Orientation = new Vector3(0, index * 22, side * (30 + sway));
    });
    const bloomSize = math.clamp((progress - 0.12) / 0.88, 0.08, 1);
    const bloomCenter = bodyCenter.add(new Vector3(0, bodySize.Y * 0.58, 0));
    model.petals.forEach((petal, index) => {
        if (index >= appearance.petalCount) {
            petal.Transparency = 1;
            return;
        }
        petal.Transparency = 0;
        const angle = (math.pi * 2 * index) / appearance.petalCount + now * 0.18;
        petal.Size = new Vector3(0.32 * bloomSize, 0.14 * bloomSize, 0.25 * bloomSize);
        petal.Position = bloomCenter.add(new Vector3(math.cos(angle) * 0.2 * bloomSize, math.sin(angle) * 0.14 * bloomSize, 0));
    });
    model.flowerCenter.Size = new Vector3(0.18 * bloomSize, 0.18 * bloomSize, 0.18 * bloomSize);
    model.flowerCenter.Position = bloomCenter;
    model.flowerCenter.Material = state.state === "ready" ? Enum.Material.Neon : Enum.Material.SmoothPlastic;
}

function removeModel(index: number): void {
    const model = models.get(index);
    if (!model) return;
    model.body.Destroy();
    model.stem.Destroy();
    model.face.Destroy();
    model.leaves.forEach((leaf) => leaf.Destroy());
    model.eyes.forEach((eye) => eye.Destroy());
    model.cheeks.forEach((cheek) => cheek.Destroy());
    model.mouth.Destroy();
    model.petals.forEach((petal) => petal.Destroy());
    model.flowerCenter.Destroy();
    models.delete(index);
}

export function updatePlantVisuals(folder: Folder, state: SessionView, now: number): void {
    state.pots.forEach((pot) => {
        if (pot.state === "empty" || !pot.speciesId) {
            removeModel(pot.index);
            return;
        }
        let model = models.get(pot.index);
        if (model && model.speciesId !== pot.speciesId) {
            removeModel(pot.index);
            model = undefined;
        }
        model ??= createModel(folder, pot.index, pot.speciesId);
        models.set(pot.index, model);
        updateModel(model, pot, now);
    });
}
