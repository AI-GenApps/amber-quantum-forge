import { GROWTH_SECONDS, POT_LAYOUT, type SessionView } from "../shared/game-rules";

type MosslingModel = {
    body: Part;
    stem: Part;
    leaves: Part[];
    eyes: Part[];
    cheeks: Part[];
    mouth: Part;
};

const models = new Map<number, MosslingModel>();
const ink = Color3.fromRGB(73, 55, 45);
const leafColors = [
    Color3.fromRGB(103, 148, 78),
    Color3.fromRGB(128, 166, 92),
    Color3.fromRGB(151, 178, 101),
    Color3.fromRGB(91, 132, 74),
    Color3.fromRGB(173, 191, 113),
];

function makePart(parent: Instance, name: string, shape: Enum.PartType, color: Color3): Part {
    const part = new Instance("Part");
    part.Name = name;
    part.Anchored = true;
    part.CanCollide = false;
    part.CanTouch = false;
    part.CanQuery = false;
    part.Material = Enum.Material.SmoothPlastic;
    part.Shape = shape;
    part.Color = color;
    part.Parent = parent;
    return part;
}

function createModel(parent: Instance, index: number): MosslingModel {
    const prefix = `Mossling${index}`;
    const stem = makePart(parent, `${prefix}Stem`, Enum.PartType.Cylinder, Color3.fromRGB(92, 131, 69));
    stem.Orientation = new Vector3(0, 0, 90);
    const body = makePart(parent, `${prefix}Body`, Enum.PartType.Ball, Color3.fromRGB(126, 163, 92));
    const leaves: Part[] = [];
    for (let leafIndex = 0; leafIndex < 5; leafIndex += 1) {
        const leaf = makePart(parent, `${prefix}Leaf${leafIndex + 1}`, Enum.PartType.Ball, leafColors[leafIndex] ?? leafColors[0] ?? Color3.fromRGB(103, 148, 78));
        leaves.push(leaf);
    }
    const eyes: Part[] = [];
    for (let eyeIndex = 0; eyeIndex < 4; eyeIndex += 1) {
        eyes.push(makePart(parent, `${prefix}Eye${eyeIndex + 1}`, Enum.PartType.Ball, ink));
    }
    const cheeks: Part[] = [];
    for (let cheekIndex = 0; cheekIndex < 2; cheekIndex += 1) {
        cheeks.push(makePart(parent, `${prefix}Cheek${cheekIndex + 1}`, Enum.PartType.Ball, Color3.fromRGB(221, 149, 121)));
    }
    const mouth = makePart(parent, `${prefix}Smile`, Enum.PartType.Block, ink);
    return { body, stem, leaves, eyes, cheeks, mouth };
}

function setFace(model: MosslingModel, center: Vector3, bodySize: Vector3): void {
    const frontLeft = model.eyes[0];
    const frontRight = model.eyes[1];
    const sideFront = model.eyes[2];
    const sideBack = model.eyes[3];
    if (frontLeft) {
        frontLeft.Size = new Vector3(0.08, 0.1, 0.05);
        frontLeft.Position = center.add(new Vector3(-0.16, 0.07, bodySize.Z * 0.48));
    }
    if (frontRight) {
        frontRight.Size = new Vector3(0.08, 0.1, 0.05);
        frontRight.Position = center.add(new Vector3(0.16, 0.07, bodySize.Z * 0.48));
    }
    if (sideFront) {
        sideFront.Size = new Vector3(0.05, 0.1, 0.08);
        sideFront.Position = center.add(new Vector3(bodySize.X * 0.48, 0.07, -0.15));
    }
    if (sideBack) {
        sideBack.Size = new Vector3(0.05, 0.1, 0.08);
        sideBack.Position = center.add(new Vector3(bodySize.X * 0.48, 0.07, 0.15));
    }
    const leftCheek = model.cheeks[0];
    const rightCheek = model.cheeks[1];
    if (leftCheek) {
        leftCheek.Size = new Vector3(0.13, 0.07, 0.04);
        leftCheek.Position = center.add(new Vector3(-0.3, -0.1, bodySize.Z * 0.48));
    }
    if (rightCheek) {
        rightCheek.Size = new Vector3(0.13, 0.07, 0.04);
        rightCheek.Position = center.add(new Vector3(0.3, -0.1, bodySize.Z * 0.48));
    }
    model.mouth.Size = new Vector3(0.13, 0.035, 0.035);
    model.mouth.Position = center.add(new Vector3(0, -0.09, bodySize.Z * 0.5));
}

function updateModel(model: MosslingModel, state: SessionView["pots"][number]): void {
    const point = POT_LAYOUT[state.index - 1];
    if (!point) return;
    const progress = math.clamp((GROWTH_SECONDS - state.remainingSeconds) / GROWTH_SECONDS, 0, 1);
    const soilTop = 4.34;
    const height = 0.48 + progress * 1.15;
    const stemSize = 0.17 + progress * 0.06;
    const bodyScale = 0.38 + progress * 0.48;
    const bodySize = new Vector3(bodyScale, bodyScale * 0.82, bodyScale * 0.78);
    const bodyCenter = new Vector3(point.x, soilTop + height * 0.52, point.z);
    model.stem.Size = new Vector3(stemSize, height, stemSize);
    model.stem.Position = new Vector3(point.x, soilTop + height / 2, point.z);
    model.body.Size = bodySize;
    model.body.Position = bodyCenter;
    setFace(model, bodyCenter, bodySize);
    const leafScale = 0.4 + progress * 0.8;
    const leaves = model.leaves;
    const positions = [
        new Vector3(point.x - 0.26 * leafScale, soilTop + height * 0.76, point.z),
        new Vector3(point.x + 0.27 * leafScale, soilTop + height * 0.81, point.z),
        new Vector3(point.x, soilTop + height, point.z),
        new Vector3(point.x - 0.34 * leafScale, soilTop + height * 0.56, point.z - 0.08),
        new Vector3(point.x + 0.32 * leafScale, soilTop + height * 0.55, point.z - 0.08),
    ];
    leaves.forEach((leaf, index) => {
        const position = positions[index];
        if (!position) return;
        const wide = index === 2 ? 0.68 : 0.9;
        leaf.Size = new Vector3(wide * leafScale, 0.2 * leafScale, 0.48 * leafScale);
        leaf.Position = position;
        leaf.Orientation = new Vector3(0, index * 19, index === 0 || index === 3 ? -34 : index === 1 || index === 4 ? 34 : 0);
    });
}

function removeModel(index: number): void {
    const model = models.get(index);
    if (!model) return;
    model.stem.Destroy();
    model.body.Destroy();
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
