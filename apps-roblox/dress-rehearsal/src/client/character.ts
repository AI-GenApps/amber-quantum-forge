import { createPart } from "./part-kit";

const skin = Color3.fromRGB(225, 163, 128);
const hair = Color3.fromRGB(93, 54, 42);
const hairLight = Color3.fromRGB(145, 85, 59);
const eye = Color3.fromRGB(46, 105, 111);
const ink = Color3.fromRGB(53, 43, 43);

function addBody(parent: Instance): void {
    createPart(parent, "LeftLeg", new Vector3(0.49, 1.78, 0.5), new Vector3(-0.29, -0.4, 0.02), skin, Enum.PartType.Block);
    createPart(parent, "RightLeg", new Vector3(0.49, 1.78, 0.5), new Vector3(0.29, -0.4, 0.02), skin, Enum.PartType.Block);
    createPart(parent, "LeftFoot", new Vector3(0.38, 0.3, 0.68), new Vector3(-0.31, -1.23, -0.12), skin);
    createPart(parent, "RightFoot", new Vector3(0.38, 0.3, 0.68), new Vector3(0.31, -1.23, -0.12), skin);
    createPart(parent, "Hips", new Vector3(0.96, 0.76, 0.62), new Vector3(0, 1.18, 0.02), skin, Enum.PartType.Block);
    createPart(parent, "Waist", new Vector3(0.82, 0.86, 0.62), new Vector3(0, 1.84, 0.01), skin, Enum.PartType.Block);
    createPart(parent, "Torso", new Vector3(1.08, 1.52, 0.66), new Vector3(0, 2.47, 0.01), skin, Enum.PartType.Block);
    createPart(parent, "Shoulders", new Vector3(1.56, 0.4, 0.62), new Vector3(0, 2.96, 0.01), skin, Enum.PartType.Block);
    createPart(parent, "Neck", new Vector3(0.38, 0.5, 0.38), new Vector3(0, 3.2, 0), skin, Enum.PartType.Block);
    createPart(parent, "LeftArm", new Vector3(0.43, 1.42, 0.44), new Vector3(-0.79, 2.17, 0.01), skin, Enum.PartType.Ball, new Vector3(0, 0, math.rad(-6)));
    createPart(parent, "RightArm", new Vector3(0.43, 1.42, 0.44), new Vector3(0.79, 2.17, 0.01), skin, Enum.PartType.Ball, new Vector3(0, 0, math.rad(6)));
    createPart(parent, "LeftHand", new Vector3(0.32, 0.36, 0.3), new Vector3(-0.82, 1.39, -0.01), skin);
    createPart(parent, "RightHand", new Vector3(0.32, 0.36, 0.3), new Vector3(0.82, 1.39, -0.01), skin);
    createPart(parent, "Head", new Vector3(1.05, 1.18, 0.86), new Vector3(0, 3.88, 0), skin);
    createPart(parent, "LeftEar", new Vector3(0.2, 0.27, 0.18), new Vector3(-0.51, 3.86, 0.01), skin);
    createPart(parent, "RightEar", new Vector3(0.2, 0.27, 0.18), new Vector3(0.51, 3.86, 0.01), skin);
}

function addEyes(parent: Instance): void {
    for (const side of [-1, 1]) {
        const x = side * 0.23;
        createPart(parent, `EyeWhite${side}`, new Vector3(0.21, 0.19, 0.05), new Vector3(x, 3.93, -0.431), Color3.fromRGB(255, 250, 239));
        createPart(parent, `Iris${side}`, new Vector3(0.12, 0.14, 0.045), new Vector3(x, 3.925, -0.47), eye);
        createPart(parent, `Pupil${side}`, new Vector3(0.062, 0.088, 0.03), new Vector3(x, 3.929, -0.498), ink);
        createPart(parent, `Catchlight${side}`, new Vector3(0.042, 0.046, 0.022), new Vector3(x - 0.018, 3.968, -0.519), Color3.fromRGB(255, 255, 249));
        createPart(parent, `Brow${side}`, new Vector3(0.25, 0.06, 0.045), new Vector3(x, 4.105, -0.433), hair, Enum.PartType.Block, new Vector3(0, 0, math.rad(side * -5)));
        createPart(parent, `Blush${side}`, new Vector3(0.21, 0.11, 0.025), new Vector3(side * 0.35, 3.71, -0.415), Color3.fromRGB(240, 145, 135), Enum.PartType.Ball, Vector3.zero, Enum.Material.SmoothPlastic, 0.34);
    }
    createPart(parent, "Nose", new Vector3(0.08, 0.1, 0.065), new Vector3(0, 3.81, -0.482), Color3.fromRGB(211, 137, 106));
    createPart(parent, "SmileLeft", new Vector3(0.08, 0.045, 0.028), new Vector3(-0.085, 3.67, -0.477), Color3.fromRGB(151, 69, 67));
    createPart(parent, "SmileCenter", new Vector3(0.12, 0.04, 0.028), new Vector3(0, 3.645, -0.482), Color3.fromRGB(151, 69, 67));
    createPart(parent, "SmileRight", new Vector3(0.08, 0.045, 0.028), new Vector3(0.085, 3.67, -0.477), Color3.fromRGB(151, 69, 67));
}

function addHair(parent: Instance): void {
    createPart(parent, "BobCrown", new Vector3(1.22, 1.24, 0.92), new Vector3(0, 4.03, 0.2), hair);
    createPart(parent, "BobLeft", new Vector3(0.25, 0.66, 0.42), new Vector3(-0.49, 3.64, 0.04), hair);
    createPart(parent, "BobRight", new Vector3(0.25, 0.66, 0.42), new Vector3(0.49, 3.64, 0.04), hair);
    createPart(parent, "SolidFringe", new Vector3(1.06, 0.32, 0.28), new Vector3(0, 4.34, -0.29), hair);
    createPart(parent, "HairGlint", new Vector3(0.11, 0.3, 0.08), new Vector3(-0.39, 4.31, -0.38), hairLight, Enum.PartType.Ball, new Vector3(0, 0, math.rad(-18)));
}

export function createCharacter(parent: Instance): void {
    addBody(parent);
    addEyes(parent);
    addHair(parent);
}
