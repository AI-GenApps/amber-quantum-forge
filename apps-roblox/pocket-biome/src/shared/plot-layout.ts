export const PLOT_SLOT_CAPACITY = 50;
export const PLOT_SIDE_CAPACITY = 25;
export const PLOT_COLUMNS = 5;
export const PLOT_SPACING = 24;

export type PlotCenter = { x: number; z: number };

export function findAvailablePlotSlot(occupied: ReadonlySet<number>): number | undefined {
    for (let slot = 0; slot < PLOT_SLOT_CAPACITY; slot += 1) {
        if (!occupied.has(slot)) return slot;
    }
    return undefined;
}

export function getPlotCenter(slot: number): PlotCenter | undefined {
    if (slot % 1 !== 0 || slot < 0 || slot >= PLOT_SLOT_CAPACITY) return undefined;
    const localSlot = slot < PLOT_SIDE_CAPACITY ? slot : slot - PLOT_SIDE_CAPACITY;
    const side = slot < PLOT_SIDE_CAPACITY ? -1 : 1;
    const column = localSlot % PLOT_COLUMNS;
    const row = math.floor(localSlot / PLOT_COLUMNS);
    return {
        x: side * (48 + column * PLOT_SPACING),
        z: (row - 2) * PLOT_SPACING,
    };
}
