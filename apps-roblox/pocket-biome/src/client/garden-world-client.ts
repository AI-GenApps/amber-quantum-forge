import type { PlotCenter } from "../shared/plot-layout";
import { getPlotCenter } from "../shared/plot-layout";
import type { GardenListing } from "../shared/social";
import { aimCameraAtGarden } from "./garden-camera";
import { clearGardenScenery, createGardenScenery } from "./garden-scenery";
import { clearPlantVisuals, updatePlantVisuals } from "./plant-visuals";

export type GardenView = {
    plot: GardenListing;
    folder: Folder;
    sceneryFolder: Folder;
    center: PlotCenter;
    growthEndsAt: Map<number, number>;
};

type WorldClientOptions = {
    userId: number;
    workspace: Workspace;
    viewsRoot: Folder;
    viewedOwner: () => number | undefined;
    isVisiting: () => boolean;
    hasState: () => boolean;
    requestState: () => void;
    refreshVisits: () => void;
    returnHome: () => void;
};

export type GardenWorldClient = {
    gardens: Map<number, GardenView>;
    currentGardenCenter: () => PlotCenter | undefined;
    isNearViewer: (center: PlotCenter) => boolean;
    update: (value: unknown) => void;
    listings: () => GardenListing[];
};

export function createGardenWorldClient(options: WorldClientOptions): GardenWorldClient {
    const gardens = new Map<number, GardenView>();
    const currentGardenCenter = (): PlotCenter | undefined => gardens.get(options.userId)?.center;
    const isNearViewer = (center: PlotCenter): boolean => {
        const camera = options.workspace.CurrentCamera;
        if (!camera) return false;
        const dx = camera.CFrame.Position.X - center.x;
        const dz = camera.CFrame.Position.Z - center.z;
        return dx * dx + dz * dz <= 72 * 72;
    };
    const upsertGarden = (plot: GardenListing): void => {
        const center = getPlotCenter(plot.slot);
        if (!center) return;
        let garden = gardens.get(plot.ownerUserId);
        if (!garden) {
            const folder = new Instance("Folder");
            folder.Name = `Plants_${plot.ownerUserId}`;
            folder.Parent = options.viewsRoot;
            const sceneryFolder = new Instance("Folder");
            sceneryFolder.Name = `GardenScenery_${plot.ownerUserId}`;
            sceneryFolder.Parent = options.viewsRoot;
            garden = { plot, folder, sceneryFolder, center, growthEndsAt: new Map() };
            gardens.set(plot.ownerUserId, garden);
        }
        if (plot.votedByViewer === undefined) plot.votedByViewer = garden.plot.votedByViewer;
        garden.plot = plot;
        garden.center = center;
        if (plot.ownerUserId === options.viewedOwner() || (plot.ownerUserId === options.userId && !options.isVisiting())) aimCameraAtGarden(center);
        const now = os.clock();
        plot.pots.forEach((pot) => {
            if (pot.state === "growing") garden?.growthEndsAt.set(pot.index, now + pot.remainingSeconds);
            else garden?.growthEndsAt.delete(pot.index);
        });
        if (isNearViewer(center)) {
            updatePlantVisuals(garden.folder, plot.ownerUserId, plot, center, now);
            createGardenScenery(garden.sceneryFolder, center, plot.slot);
        } else {
            clearPlantVisuals(plot.ownerUserId);
            clearGardenScenery(garden.sceneryFolder);
        }
    };
    const removeGarden = (ownerUserId: number): void => {
        const garden = gardens.get(ownerUserId);
        if (!garden) return;
        if (options.viewedOwner() === ownerUserId) options.returnHome();
        clearPlantVisuals(ownerUserId);
        clearGardenScenery(garden.sceneryFolder);
        garden.folder.Destroy();
        garden.sceneryFolder.Destroy();
        gardens.delete(ownerUserId);
    };
    const update = (value: unknown): void => {
        if (!typeIs(value, "table")) return;
        const event = value as { action?: unknown; plot?: unknown; ownerUserId?: unknown; plots?: unknown; counts?: unknown };
        if (event.action === "upsert" && typeIs(event.plot, "table")) upsertGarden(event.plot as GardenListing);
        else if (event.action === "remove" && typeIs(event.ownerUserId, "number")) removeGarden(event.ownerUserId);
        else if (event.action === "snapshot" && typeIs(event.plots, "table")) {
            for (const [ownerUserId] of gardens) removeGarden(ownerUserId);
            for (const plot of event.plots as GardenListing[]) upsertGarden(plot);
        } else if (event.action === "votes" && typeIs(event.counts, "table")) {
            for (const item of event.counts as Array<{ ownerUserId: number; votes: number }>) {
                const garden = gardens.get(item.ownerUserId);
                if (garden) garden.plot = { ...garden.plot, votes: item.votes };
            }
        }
        options.refreshVisits();
        if (gardens.has(options.userId) && !options.hasState()) options.requestState();
    };
    const listings = (): GardenListing[] => {
        const result: GardenListing[] = [];
        for (const [, garden] of gardens) result.push(garden.plot);
        return result;
    };
    return { gardens, currentGardenCenter, isNearViewer, update, listings };
}
