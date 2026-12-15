import {
    DECORATION_CATALOG,
    getPlantSpecies,
    PLANT_CATALOG,
    PLANT_COUNT,
    WATER_COST,
    type PlantId,
    type SessionView,
} from "../shared/game-rules";
import type { GardenHud, PickerMode } from "./hud";
import { palette, seedColors } from "./hud-theme";

type ChoiceButtons = {
    potChoices: TextButton[];
    speciesChoices: Record<PlantId, TextButton>;
    decorationChoices: Record<string, TextButton>;
};

function discoveredCount(album: Record<string, number>): number {
    let count = 0;
    PLANT_CATALOG.forEach((species) => {
        if ((album[species.id] ?? 0) > 0) count += 1;
    });
    return count;
}

export function renderGardenChoices(
    choices: ChoiceButtons,
    mode: PickerMode,
    state: SessionView | undefined,
    ownedSpecies: Record<string, boolean>,
    selectedSpecies: PlantId,
    selectedPot: number,
): void {
    for (let index = 0; index < choices.potChoices.size(); index += 1) {
        const button = choices.potChoices[index];
        if (!button) continue;
        const status = state?.pots[index];
        button.Visible = mode === "pots";
        const stateText = status?.state === "ready" ? "READY" : status?.state === "growing" ? "GROWING" : "EMPTY";
        button.Text = `POT ${index + 1} · ${stateText}`;
        button.BackgroundColor3 = index + 1 === selectedPot ? palette.sage : palette.paper;
    }
    PLANT_CATALOG.forEach((species) => {
        const button = choices.speciesChoices[species.id];
        const owned = ownedSpecies[species.id] === true;
        button.Visible = mode === "seeds";
        button.Active = owned;
        button.AutoButtonColor = owned;
        button.Text = `${species.name} · ${species.rarity}${owned ? "" : " · SHOP"}`;
        button.BackgroundColor3 = owned ? seedColors[species.id] : Color3.fromRGB(205, 202, 188);
        const outline = button.FindFirstChildOfClass("UIStroke");
        if (outline) outline.Color = species.id === selectedSpecies ? palette.gold : Color3.fromRGB(255, 250, 229);
    });
    DECORATION_CATALOG.forEach((decoration) => {
        const button = choices.decorationChoices[decoration.id];
        const purchased = state?.decorations.includes(decoration.id) === true;
        const available = state !== undefined && !purchased && state.compost >= decoration.cost;
        button.Visible = mode === "decorations";
        button.Active = available;
        button.AutoButtonColor = available;
        button.Text = purchased ? `${decoration.name} · PLACED` : `${decoration.name} · ${decoration.cost} COMPOST`;
        button.BackgroundColor3 = available ? Color3.fromRGB(225, 216, 187) : palette.sage;
    });
}

export function renderGardenHud(
    hud: GardenHud,
    choices: ChoiceButtons,
    state: SessionView,
    selectedPot: number,
    selectedSpecies: PlantId,
    ownedSpecies: Record<string, boolean>,
    noticeText: string,
    viewingGarden: boolean,
): void {
    const status = state.pots[selectedPot - 1];
    const species = getPlantSpecies(selectedSpecies) ?? PLANT_CATALOG[0];
    hud.albumValue.Text = `FLOWERS ${discoveredCount(state.album)} / ${PLANT_COUNT}`;
    hud.compostValue.Text = `COMPOST ${tostring(state.compost)}`;
    hud.notice.Text = viewingGarden ? "You are visiting another player's garden." : noticeText;
    hud.potButton.Text = `POT ${selectedPot}`;
    hud.seedButton.Text = string.upper(species.id);
    if (!status) return;
    hud.actionButton.Active = !viewingGarden;
    hud.waterButton.Active = !viewingGarden;
    hud.potButton.Active = !viewingGarden;
    hud.seedButton.Active = !viewingGarden;
    hud.decorateButton.Active = !viewingGarden;
    if (viewingGarden) {
        hud.actionButton.Text = "VISITING";
        hud.waterButton.Text = "WATER";
    } else if (status.state === "empty") {
        const owned = ownedSpecies[species.id] === true;
        hud.actionButton.Text = !owned ? "UNLOCK" : state.compost < species.seedCost ? "COMPOST" : "PLANT";
        hud.actionButton.Active = owned && state.compost >= species.seedCost;
        hud.actionButton.BackgroundColor3 = palette.leaf;
        hud.waterButton.Text = "WATER";
        hud.waterButton.Active = false;
    } else if (status.state === "growing") {
        hud.actionButton.Text = `${status.remainingSeconds}s`;
        hud.actionButton.Active = false;
        hud.waterButton.Text = status.watered ? "WATERED" : `WATER · ${WATER_COST}`;
        hud.waterButton.Active = !status.watered && state.compost >= WATER_COST;
    } else {
        const plantedSpecies = getPlantSpecies(status.speciesId);
        hud.actionButton.Text = `HARVEST · +${plantedSpecies?.compostReward ?? 0}`;
        hud.actionButton.Active = !viewingGarden;
        hud.actionButton.BackgroundColor3 = palette.clay;
        hud.waterButton.Text = "READY";
        hud.waterButton.Active = false;
    }
    renderGardenChoices(choices, hud.pickerMode(), state, ownedSpecies, selectedSpecies, selectedPot);
}
