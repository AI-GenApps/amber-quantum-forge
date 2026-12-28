import { PLANT_CATALOG } from "./game-rules";
import type { CatalogItem } from "./progression";

const seedPrices: Record<(typeof PLANT_CATALOG)[number]["id"], number> = {
    moss: 0,
    sun: 0,
    moon: 70,
    rose: 95,
    dew: 125,
    ember: 180,
    star: 240,
    pearl: 320,
};

export const catalog: CatalogItem[] = PLANT_CATALOG.map((species, index) => ({
    id: `seed-${species.id}`,
    name: `${species.name} Seed`,
    category: "seed",
    description: `${species.rarity} seed · ${species.growthSeconds}s growth · ${species.compostReward} compost on harvest`,
    price: seedPrices[species.id],
    defaultOwned: index < 2,
    sortOrder: index,
}));
