import type { CatalogItem } from "./progression";
import { cakeThemes } from "./themes";

export const catalog: CatalogItem[] = cakeThemes.map((theme, index) => ({
    id: theme.id,
    name: theme.name,
    category: "theme",
    description: `${theme.name} cake and bakery colors`,
    price: index < 3 ? 0 : 70 + (index - 2) * 35,
    defaultOwned: index < 3,
    sortOrder: index,
}));
