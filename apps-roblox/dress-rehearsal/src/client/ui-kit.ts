export const palette = {
    paper: Color3.fromRGB(247, 241, 228),
    card: Color3.fromRGB(255, 252, 245),
    ink: Color3.fromRGB(34, 51, 54),
    muted: Color3.fromRGB(100, 116, 111),
    teal: Color3.fromRGB(49, 103, 119),
    tealDeep: Color3.fromRGB(33, 75, 87),
    seaGlass: Color3.fromRGB(194, 217, 210),
    coral: Color3.fromRGB(190, 100, 75),
    gold: Color3.fromRGB(200, 157, 91),
    sand: Color3.fromRGB(229, 213, 184),
    linen: Color3.fromRGB(233, 220, 194),
    line: Color3.fromRGB(225, 216, 199),
    white: Color3.fromRGB(255, 255, 255),
};

export function createFrame(
    parent: Instance,
    name: string,
    position: UDim2,
    size: UDim2,
    color: Color3,
    transparency = 0,
): Frame {
    const frame = new Instance("Frame");
    frame.Name = name;
    frame.Position = position;
    frame.Size = size;
    frame.BackgroundColor3 = color;
    frame.BackgroundTransparency = transparency;
    frame.BorderSizePixel = 0;
    frame.Parent = parent;
    return frame;
}

export function createText(
    parent: Instance,
    name: string,
    text: string,
    position: UDim2,
    size: UDim2,
    textSize: number,
    color = palette.ink,
    font: Enum.Font = Enum.Font.GothamMedium,
    alignment: Enum.TextXAlignment = Enum.TextXAlignment.Left,
): TextLabel {
    const label = new Instance("TextLabel");
    label.Name = name;
    label.Text = text;
    label.Position = position;
    label.Size = size;
    label.BackgroundTransparency = 1;
    label.TextColor3 = color;
    label.Font = font;
    label.TextSize = textSize;
    label.TextWrapped = true;
    label.TextXAlignment = alignment;
    label.TextYAlignment = Enum.TextYAlignment.Center;
    label.Parent = parent;
    return label;
}

export function createButton(
    parent: Instance,
    name: string,
    text: string,
    position: UDim2,
    size: UDim2,
    background: Color3,
    foreground = palette.ink,
    textSize = 14,
): TextButton {
    const button = new Instance("TextButton");
    button.Name = name;
    button.Text = text;
    button.Position = position;
    button.Size = size;
    button.BackgroundColor3 = background;
    button.BorderSizePixel = 0;
    button.TextColor3 = foreground;
    button.Font = Enum.Font.GothamBold;
    button.TextSize = textSize;
    button.TextWrapped = true;
    button.AutoButtonColor = false;
    button.Parent = parent;
    addCorner(button, 12);
    return button;
}

export function addCorner(parent: Instance, radius: number): UICorner {
    const corner = new Instance("UICorner");
    corner.CornerRadius = new UDim(0, radius);
    corner.Parent = parent;
    return corner;
}

export function addStroke(parent: Instance, color: Color3, thickness = 1, transparency = 0): UIStroke {
    const stroke = new Instance("UIStroke");
    stroke.Color = color;
    stroke.Thickness = thickness;
    stroke.Transparency = transparency;
    stroke.Parent = parent;
    return stroke;
}
