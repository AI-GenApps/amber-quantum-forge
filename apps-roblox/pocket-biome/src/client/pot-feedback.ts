import { POT_COUNT, type SessionView } from "../shared/game-rules";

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
