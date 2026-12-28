import type { GardenListing } from "../shared/social";
import type { PlotCenter } from "../shared/plot-layout";
import { aimCameraAtGarden } from "./garden-camera";
import { createVisitPanel, renderVisitPanel, type VisitPanel } from "./visit-panel";

type GardenSocialOptions = {
    getGardens: () => GardenListing[];
    getCenter: (ownerUserId: number) => PlotCenter | undefined;
    onVote: (ownerUserId: number) => void;
    onNotice: (message: string) => void;
};

export type GardenSocialUI = {
    panel: VisitPanel;
    open: () => void;
    home: () => void;
    visit: (ownerUserId: number) => void;
    refresh: () => void;
    isVisiting: () => boolean;
    viewedOwner: () => number | undefined;
};

export function createGardenSocialUI(playerGui: PlayerGui, userId: number, options: GardenSocialOptions): GardenSocialUI {
    let viewingOwnerId: number | undefined;
    let panel: VisitPanel;
    const close = (): void => {
        panel.panel.Visible = false;
    };
    const home = (): void => {
        viewingOwnerId = undefined;
        close();
        const center = options.getCenter(userId);
        if (center) aimCameraAtGarden(center);
        options.onNotice("Home again. Choose a pot and keep growing.");
    };
    const visit = (ownerUserId: number): void => {
        const center = options.getCenter(ownerUserId);
        if (!center) return;
        viewingOwnerId = ownerUserId;
        close();
        aimCameraAtGarden(center);
        const garden = options.getGardens().find((entry) => entry.ownerUserId === ownerUserId);
        options.onNotice(garden ? `Visiting ${garden.ownerName}'s garden.` : "Visiting a neighbor's garden.");
    };
    panel = createVisitPanel(
        playerGui,
        (ownerUserId) => visit(ownerUserId),
        (ownerUserId) => options.onVote(ownerUserId),
        close,
    );
    return {
        panel,
        open: () => {
            panel.panel.Visible = true;
            renderVisitPanel(panel, options.getGardens(), userId);
        },
        home,
        visit,
        refresh: () => renderVisitPanel(panel, options.getGardens(), userId),
        isVisiting: () => viewingOwnerId !== undefined,
        viewedOwner: () => viewingOwnerId,
    };
}
