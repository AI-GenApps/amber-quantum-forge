import { POT_COUNT, POT_LAYOUT, type SessionView } from "../shared/game-rules";

type PotFeedback = {
    model: Model;
    rim: Part;
    highlight: Highlight;
    originalColor: Color3;
};

const feedback = new Map<number, PotFeedback>();
const selectedColor = Color3.fromRGB(247, 223, 165);
const readyColor = Color3.fromRGB(243, 190, 91);
const growingColor = Color3.fromRGB(172, 196, 139);

export function bindPotSelection(workspace: Workspace, selectPot: (index: number) => void): void {
    const terrarium = workspace.WaitForChild("PocketBiomeTerrarium");
    const pots = terrarium.WaitForChild("InteractivePots");
    for (let index = 1; index <= POT_COUNT; index += 1) {
        const model = pots.WaitForChild(`Pot${index}`) as Model;
        const rim = model.WaitForChild("PotRim") as Part;
        const click = rim.WaitForChild("PotTap") as ClickDetector;
        const highlight = new Instance("Highlight");
        highlight.Name = `PotHighlight${index}`;
        highlight.Adornee = model;
        highlight.DepthMode = Enum.HighlightDepthMode.AlwaysOnTop;
        highlight.FillTransparency = 1;
        highlight.OutlineTransparency = 1;
        highlight.Parent = workspace;
        feedback.set(index, { model, rim, highlight, originalColor: rim.Color });
        click.MouseClick.Connect(() => selectPot(index));
    }
}

export function updatePotFeedback(state: SessionView, selectedPot: number, now: number): void {
    state.pots.forEach((pot) => {
        const item = feedback.get(pot.index);
        if (!item) return;
        const selected = pot.index === selectedPot;
        const ready = pot.state === "ready";
        const growing = pot.state === "growing";
        const pulse = (math.sin(now * 4.2 + pot.index) + 1) / 2;
        item.highlight.Enabled = selected || ready;
        if (ready) {
            item.highlight.OutlineColor = readyColor;
            item.highlight.OutlineTransparency = 0.04 + pulse * 0.28;
            item.rim.Color = item.originalColor.Lerp(readyColor, 0.35 + pulse * 0.48);
        } else if (selected) {
            item.highlight.OutlineColor = selectedColor;
            item.highlight.OutlineTransparency = 0.08 + pulse * 0.22;
            item.rim.Color = item.originalColor.Lerp(selectedColor, 0.28 + pulse * 0.12);
        } else {
            item.highlight.OutlineTransparency = 1;
            item.rim.Color = growing ? item.originalColor.Lerp(growingColor, 0.38) : item.originalColor;
        }
    });
}

export function playGardenMoment(parent: Folder, potIndex: number, moment: "seed" | "water" | "harvest"): void {
    const point = POT_LAYOUT[potIndex - 1];
    if (!point) return;
    const tweenService = game.GetService("TweenService");
    const colors = {
        seed: Color3.fromRGB(150, 201, 102),
        water: Color3.fromRGB(138, 215, 230),
        harvest: Color3.fromRGB(249, 196, 91),
    };
    const start = new Vector3(point.x, moment === "water" ? 6.4 : 4.65, point.z);
    for (let index = 0; index < 8; index += 1) {
        const angle = (math.pi * 2 * index) / 8;
        const particle = new Instance("Part");
        particle.Name = `Garden${moment}Sparkle${index}`;
        particle.Anchored = true;
        particle.CanCollide = false;
        particle.CanTouch = false;
        particle.CanQuery = false;
        particle.Shape = Enum.PartType.Block;
        particle.Material = Enum.Material.Neon;
        particle.Color = colors[moment];
        particle.Size = new Vector3(0.16, 0.16, 0.16);
        particle.Position = start;
        const mesh = new Instance("SpecialMesh");
        mesh.MeshType = Enum.MeshType.Sphere;
        mesh.Parent = particle;
        particle.Parent = parent;
        const direction = moment === "water" ? -0.4 : moment === "harvest" ? 1.3 : 0.7;
        const destination = start.add(new Vector3(math.cos(angle) * 1.15, direction + (index % 3) * 0.12, math.sin(angle) * 1.15));
        const tween = tweenService.Create(
            particle,
            new TweenInfo(0.65, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
            { Position: destination, Transparency: 1, Size: new Vector3(0.03, 0.03, 0.03) },
        );
        tween.Completed.Connect(() => particle.Destroy());
        tween.Play();
    }
}
