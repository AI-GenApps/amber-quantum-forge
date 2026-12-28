import type { CatalogItem } from "../shared/progression";

export function makeLabel(parent: Instance, name: string, text: string, position: UDim2, size: UDim2, textSize: number, color: Color3): TextLabel {
    const label = new Instance("TextLabel");
    label.Name = name;
    label.BackgroundTransparency = 1;
    label.Position = position;
    label.Size = size;
    label.Font = Enum.Font.GothamMedium;
    label.Text = text;
    label.TextColor3 = color;
    label.TextSize = textSize;
    label.TextWrapped = true;
    label.TextXAlignment = Enum.TextXAlignment.Left;
    label.Parent = parent;
    return label;
}

export function makeButton(parent: Instance, name: string, text: string, position: UDim2, size: UDim2, color: Color3): TextButton {
    const button = new Instance("TextButton");
    button.Name = name;
    button.Position = position;
    button.Size = size;
    button.BackgroundColor3 = color;
    button.BorderSizePixel = 0;
    button.Font = Enum.Font.GothamBold;
    button.Text = text;
    button.TextColor3 = Color3.fromRGB(255, 255, 255);
    button.TextSize = 14;
    button.TextWrapped = true;
    button.AutoButtonColor = true;
    button.Parent = parent;
    const corner = new Instance("UICorner");
    corner.CornerRadius = new UDim(0, 12);
    corner.Parent = button;
    return button;
}

export function sortedCatalog(catalog: readonly CatalogItem[]): CatalogItem[] {
    const items = [...catalog];
    for (let start = 0; start < items.size(); start += 1) {
        for (let index = start + 1; index < items.size(); index += 1) {
            const current = items[start];
            const candidate = items[index];
            if (current && candidate && candidate.sortOrder < current.sortOrder) {
                items[start] = candidate;
                items[index] = current;
            }
        }
    }
    return items;
}
