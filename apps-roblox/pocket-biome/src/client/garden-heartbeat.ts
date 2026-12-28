import type { SessionView } from "../shared/game-rules";
import type { PlotCenter } from "../shared/plot-layout";
import type { GardenListing } from "../shared/social";
import { clearPlantVisuals, updatePlantVisuals } from "./plant-visuals";
import { clearGardenScenery, createGardenScenery } from "./garden-scenery";

type GardenView = {
    plot: GardenListing;
    folder: Folder;
    sceneryFolder: Folder;
    center: PlotCenter;
    growthEndsAt: Map<number, number>;
};

type HeartbeatOptions = {
    userId: number;
    gardens: Map<number, GardenView>;
    isNearViewer: (center: PlotCenter) => boolean;
    currentGardenCenter: () => PlotCenter | undefined;
    getState: () => SessionView | undefined;
    completionRequested: Set<number>;
    completionRetryAt: Map<number, number>;
    render: () => void;
    requestRefresh: () => void;
};

export function startGardenHeartbeat(options: HeartbeatOptions): void {
    const runService = game.GetService("RunService");
    let lastVisualRefresh = 0;
    let lastProfileRefresh = 0;
    runService.Heartbeat.Connect(() => {
        const now = os.clock();
        if (now - lastVisualRefresh >= 1) {
            lastVisualRefresh = now;
            for (const [ownerUserId, garden] of options.gardens) {
                if (!options.isNearViewer(garden.center)) {
                    clearPlantVisuals(ownerUserId);
                    clearGardenScenery(garden.sceneryFolder);
                    continue;
                }
                createGardenScenery(garden.sceneryFolder, garden.center, garden.plot.slot);
                const pots = garden.plot.pots.map((pot) => {
                    if (pot.state !== "growing") return pot;
                    const endTime = garden.growthEndsAt.get(pot.index) ?? now + pot.remainingSeconds;
                    const remainingSeconds = math.max(0, math.ceil(endTime - now));
                    return { ...pot, state: remainingSeconds === 0 ? "ready" as const : "growing" as const, remainingSeconds };
                });
                updatePlantVisuals(garden.folder, ownerUserId, { pots }, garden.center, now);
            }
            if (options.getState()) options.render();
        }
        const state = options.getState();
        if (!state) return;
        let needsRefresh = false;
        const center = options.currentGardenCenter();
        const ownGarden = options.gardens.get(options.userId);
        state.pots.forEach((pot) => {
            if (pot.state !== "growing") return;
            const endTime = center ? ownGarden?.growthEndsAt.get(pot.index) : undefined;
            const secondsLeft = endTime === undefined ? pot.remainingSeconds : endTime - now;
            if (secondsLeft <= 0) {
                pot.remainingSeconds = 0;
                const retryAt = options.completionRetryAt.get(pot.index) ?? now;
                if (now >= retryAt && !options.completionRequested.has(pot.index)) {
                    options.completionRequested.add(pot.index);
                    needsRefresh = true;
                }
            } else pot.remainingSeconds = math.ceil(secondsLeft);
        });
        if (needsRefresh) options.requestRefresh();
        if (now - lastProfileRefresh >= 15) {
            lastProfileRefresh = now;
            options.requestRefresh();
        }
    });
}
