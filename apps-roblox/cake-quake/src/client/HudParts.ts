export function corner(parent: Instance, radius: number): void {
	const value = new Instance("UICorner");
	value.CornerRadius = new UDim(0, radius);
	value.Parent = parent;
}

export function stroke(parent: Instance, color: Color3, thickness: number): void {
	const value = new Instance("UIStroke");
	value.Color = color;
	value.Thickness = thickness;
	value.ApplyStrokeMode = Enum.ApplyStrokeMode.Border;
	value.Parent = parent;
}

export function label(
	parent: Instance,
	name: string,
	position: UDim2,
	size: UDim2,
	text: string,
	textSize: number,
	color: Color3,
	font: Enum.Font = Enum.Font.GothamBold,
): TextLabel {
	const value = new Instance("TextLabel");
	value.Name = name;
	value.Position = position;
	value.Size = size;
	value.BackgroundTransparency = 1;
	value.BorderSizePixel = 0;
	value.Font = font;
	value.Text = text;
	value.TextColor3 = color;
	value.TextSize = textSize;
	value.TextWrapped = true;
	value.TextXAlignment = Enum.TextXAlignment.Center;
	value.TextYAlignment = Enum.TextYAlignment.Center;
	value.Parent = parent;
	return value;
}

export function pill(parent: Instance, name: string, position: UDim2, size: UDim2, tint: Color3): Frame {
	const value = new Instance("Frame");
	value.Name = name;
	value.Position = position;
	value.Size = size;
	value.BackgroundColor3 = tint;
	value.BorderSizePixel = 0;
	value.Parent = parent;
	corner(value, 12);
	return value;
}

export function createButton(parent: Instance, name: string, text: string, fill: Color3, textColor: Color3, outline: Color3): TextButton {
	const button = new Instance("TextButton");
	button.Name = name;
	button.AutoButtonColor = false;
	button.BackgroundColor3 = fill;
	button.BorderSizePixel = 0;
	button.Font = Enum.Font.GothamBlack;
	button.Text = text;
	button.TextColor3 = textColor;
	button.TextSize = 18;
	button.TextWrapped = true;
	button.Parent = parent;
	corner(button, 19);
	stroke(button, outline, 2.5);
	return button;
}
