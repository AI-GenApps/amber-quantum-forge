import { PIECES } from "./wardrobe-catalog";
import type { CatalogItem } from "./progression";

const starterPieceIds = new Set([
    "item-riviera-1",
    "item-riviera-2",
    "item-rainy-city-3",
    "item-riviera-3",
    "item-riviera-4",
    "item-rainy-city-4",
    "item-riviera-5",
    "item-rainy-city-5",
    "item-riviera-6",
    "item-rainy-city-6",
    "item-riviera-7",
    "roblox-no-hat",
    "item-riviera-8",
    "item-rainy-city-8",
    "roblox-no-accessory",
    "item-riviera-9",
    "item-riviera-11",
    "item-riviera-12",
    "item-riviera-14",
    "item-riviera-15",
    "item-riviera-16",
    "item-riviera-18",
    "item-riviera-19",
    "item-riviera-21",
    "item-riviera-22",
    "item-riviera-24",
    "item-riviera-25",
]);

export const catalog: CatalogItem[] = PIECES.map((piece, index) => ({
    id: piece.id,
    name: piece.name,
    category: piece.slot,
    description: `${piece.era} · ${piece.colour} · warmth ${piece.warmth}`,
    price: piece.absence ? 0 : piece.price,
    defaultOwned: starterPieceIds.has(piece.id),
    sortOrder: index,
}));
