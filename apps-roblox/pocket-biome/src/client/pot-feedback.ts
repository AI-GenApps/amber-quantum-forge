import { POT_LAYOUT } from "../shared/game-rules";
import type { PlotCenter } from "../shared/plot-layout";

export function playGardenMoment(
    parent: Folder,
    center: PlotCenter,
    potIndex: number,
    moment: "seed" | "water" | "harvest" | "decorate",
): void {
    const point = POT_LAYOUT[potIndex - 1];
    if (!point) return;
    const tweenService = game.GetService("TweenService");
    const colors = {
        seed: Color3.fromRGB(150, 201, 102),
        water: Color3.fromRGB(138, 215, 230),
        harvest: Color3.fromRGB(249, 196, 91),
        decorate: Color3.fromRGB(204, 173, 229),
    };
    const start = new Vector3(center.x + point.x, 2.1, center.z + point.z);
    for (let index = 0; index < 8; index += 1) {
        const angle = (math.pi * 2 * index) / 8;
        const particle = new Instance("Part");
        particle.Name = `Garden${moment}Sparkle${index}`;
        particle.Anchored = true;
        particle.CanCollide = false;
        particle.CanTouch = false;
        particle.CanQuery = false;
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
