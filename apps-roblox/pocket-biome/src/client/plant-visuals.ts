import { GROWTH_SECONDS, POT_LAYOUT, type SessionView } from "../shared/game-rules";

type MosslingModel = {
    body: Part;
    stem: Part;
    face: Part;
    leaves: Part[];
    eyes: Part[];
    cheeks: Part[];
    mouth: Part;
};

const models = new Map<number, MosslingModel>();
const ink = Color3.fromRGB(72, 49, 40);
const faceColor = Color3.fromRGB(242, 218, 170);
const leafColors = [
    Color3.fromRGB(104, 151, 77),
    Color3.fromRGB(132, 171, 93),
    Color3.fromRGB(159, 185, 107),
    Color3.fromRGB(88, 131, 70),
    Color3.fromRGB(177, 194, 115),
];
const crownOffsets = [
    new Vector3(-0.42, 0.02, 0),
    new Vector3(0.42, 0.04, 0),
    new Vector3(-0.67, 0.18, -0.03),
    new Vector3(0.67, 0.2, -0.03),
    new Vector3(0, 0.34, -0.04),
    new Vector3(-0.3, 0.48, -0.08),
    new Vector3(0.3, 0.5, -0.08),
    new Vector3(-0.78, -0.13, 0.03),
    new Vector3(0.78, -0.1, 0.03),
];

function makePart(parent: Instance, name: string, shape: Enum.PartType, color: Color3): Part {
    const part = new Instance("Part");
    part.Name = name;
    part.Anchored = true;
    part.CanCollide = false;
    part.CanTouch = false;
    part.CanQuery = false;
    part.Material = Enum.Material.SmoothPlastic;
    part.Shape = shape === Enum.PartType.Ball ? Enum.PartType.Block : shape;
    part.Color = color;
    if (shape === Enum.PartType.Ball) {
        const mesh = new Instance("SpecialMesh");
        mesh.MeshType = Enum.MeshType.Sphere;
        mesh.Parent = part;
    }
    part.Parent = parent;
    return part;
}

function createModel(parent: Instance, index: number): MosslingModel {
    const prefix = `Mossling${index}`;
    const stem = makePart(parent, `${prefix}Stem`, Enum.PartType.Cylinder, Color3.fromRGB(91, 132, 69));
    stem.Orientation = new Vector3(0, 0, 90);
    const body = makePart(parent, `${prefix}Body`, Enum.PartType.Ball, Color3.fromRGB(126, 164, 91));
    const face = makePart(parent, `${prefix}Face`, Enum.PartType.Ball, faceColor);
    const leaves: Part[] = [];
    for (let leafIndex = 0; leafIndex < crownOffsets.size(); leafIndex += 1) {
        const leaf = makePart(parent, `${prefix}Leaf${leafIndex + 1}`, Enum.PartType.Ball, leafColors[leafIndex % leafColors.size()] ?? leafColors[0] ?? Color3.fromRGB(104, 151, 77));
        leaves.push(leaf);
    }
    const eyes: Part[] = [];
    for (let eyeIndex = 0; eyeIndex < 2; eyeIndex += 1) {
        eyes.push(makePart(parent, `${prefix}Eye${eyeIndex + 1}`, Enum.PartType.Ball, ink));
    }
    const cheeks: Part[] = [];
    for (let cheekIndex = 0; cheekIndex < 2; cheekIndex += 1) {
        cheeks.push(makePart(parent, `${prefix}Cheek${cheekIndex + 1}`, Enum.PartType.Ball, Color3.fromRGB(219, 133, 111)));
    }
    const mouth = makePart(parent, `${prefix}Smile`, Enum.PartType.Block, ink);
    return { body, stem, face, leaves, eyes, cheeks, mouth };
}

function placeFace(model: MosslingModel, center: Vector3, bodySize: Vector3): void {
    const camera = game.GetService("Workspace").CurrentCamera;
    const fallbackCamera = center.add(new Vector3(0, 8, 14));
    const cameraPosition = camera?.CFrame.Position ?? fallbackCamera;
    const direction = cameraPosition.sub(center).Unit;
    const faceCenter = center.add(direction.mul(bodySize.Z * 0.48));
    const faceFrame = CFrame.lookAt(faceCenter, cameraPosition);
    const faceWidth = bodySize.X * 0.72;
    const faceHeight = bodySize.Y * 0.68;
    model.face.Size = new Vector3(faceWidth, faceHeight, 0.12);
    model.face.CFrame = faceFrame;
    const eyeSize = new Vector3(0.14, 0.16, 0.08);
    const eyeLeft = model.eyes[0];
    const eyeRight = model.eyes[1];
    if (eyeLeft) {
        eyeLeft.Size = eyeSize;
        eyeLeft.Position = faceFrame.PointToWorldSpace(new Vector3(-faceWidth * 0.23, faceHeight * 0.12, -0.075));
    }
    if (eyeRight) {
        eyeRight.Size = eyeSize;
        eyeRight.Position = faceFrame.PointToWorldSpace(new Vector3(faceWidth * 0.23, faceHeight * 0.12, -0.075));
    }
    const cheekLeft = model.cheeks[0];
    const cheekRight = model.cheeks[1];
    if (cheekLeft) {
        cheekLeft.Size = new Vector3(0.17, 0.1, 0.06);
        cheekLeft.Position = faceFrame.PointToWorldSpace(new Vector3(-faceWidth * 0.38, -faceHeight * 0.16, -0.075));
    }
    if (cheekRight) {
        cheekRight.Size = new Vector3(0.17, 0.1, 0.06);
        cheekRight.Position = faceFrame.PointToWorldSpace(new Vector3(faceWidth * 0.38, -faceHeight * 0.16, -0.075));
    }
    model.mouth.Size = new Vector3(0.16, 0.045, 0.045);
    model.mouth.Position = faceFrame.PointToWorldSpace(new Vector3(0, -faceHeight * 0.24, -0.08));
}

function updateModel(model: MosslingModel, state: SessionView["pots"][number]): void {
    const point = POT_LAYOUT[state.index - 1];
    if (!point) return;
    const progress = math.clamp((GROWTH_SECONDS - state.remainingSeconds) / GROWTH_SECONDS, 0, 1);
    const soilTop = 4.34;
    const height = 0.5 + progress;
    const stemSize = 0.17 + progress * 0.05;
    const bodyScale = 0.48 + progress * 0.68;
    const bodySize = new Vector3(bodyScale, bodyScale * 0.9, bodyScale * 0.82);
    const bodyCenter = new Vector3(point.x, soilTop + height * 0.52, point.z);
    model.stem.Size = new Vector3(height, stemSize, stemSize);
    model.stem.Position = new Vector3(point.x, soilTop + height / 2, point.z);
    model.body.Size = bodySize;
    model.body.Position = bodyCenter;
    placeFace(model, bodyCenter, bodySize);
    const leafScale = 0.55 + progress * 0.7;
    const crownCenter = new Vector3(point.x, soilTop + height * 0.82, point.z);
    model.leaves.forEach((leaf, index) => {
        const offset = crownOffsets[index];
        if (!offset) return;
        const leafLength = (index === 4 ? 0.9 : index >= 5 ? 1.06 : 1.16) * leafScale;
        leaf.Size = new Vector3(leafLength, 0.28 * leafScale, 0.5 * leafScale);
        leaf.Position = crownCenter.add(new Vector3(offset.X * leafScale, offset.Y * leafScale, offset.Z));
        const tilt = offset.X < -0.2 ? -38 : offset.X > 0.2 ? 38 : 0;
        leaf.Orientation = new Vector3(0, index * 17, tilt);
    });
}

function removeModel(index: number): void {
    const model = models.get(index);
    if (!model) return;
    model.stem.Destroy();
    model.body.Destroy();
    model.face.Destroy();
    model.leaves.forEach((leaf) => leaf.Destroy());
    model.eyes.forEach((eye) => eye.Destroy());
    model.cheeks.forEach((cheek) => cheek.Destroy());
    model.mouth.Destroy();
    models.delete(index);
}

export function updatePlantVisuals(folder: Folder, state: SessionView): void {
    state.pots.forEach((pot) => {
        if (pot.state === "empty") {
            removeModel(pot.index);
            return;
        }
        const model = models.get(pot.index) ?? createModel(folder, pot.index);
        models.set(pot.index, model);
        updateModel(model, pot);
    });
}
