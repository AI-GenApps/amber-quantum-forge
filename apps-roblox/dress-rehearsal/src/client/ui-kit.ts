export const palette = {
    paper: Color3.fromRGB(248, 243, 234),
    card: Color3.fromRGB(255, 253, 248),
    ink: Color3.fromRGB(38, 59, 59),
    muted: Color3.fromRGB(112, 126, 120),
    teal: Color3.fromRGB(62, 124, 130),
    tealDeep: Color3.fromRGB(42, 86, 92),
    seaGlass: Color3.fromRGB(213, 232, 226),
    coral: Color3.fromRGB(202, 117, 96),
    gold: Color3.fromRGB(207, 159, 99),
    sand: Color3.fromRGB(235, 222, 200),
    linen: Color3.fromRGB(242, 232, 213),
    line: Color3.fromRGB(230, 220, 203),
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
