export function createPart(
	parent: Instance,
	name: string,
	size: Vector3,
	cframe: CFrame,
	color: Color3,
	material: Enum.Material,
	canCollide: boolean,
	shape: Enum.PartType = Enum.PartType.Block,
): Part {
	const part = new Instance("Part");
	part.Name = name;
	part.Size = size;
	part.CFrame = cframe;
	part.Color = color;
	part.Material = material;
	part.Shape = shape;
	part.Anchored = true;
	part.CanCollide = canCollide;
	part.CanTouch = false;
	part.CanQuery = canCollide;
	part.CastShadow = false;
	part.Parent = parent;
	return part;
}

export function createSurfaceSign(parent: Part, textValue: string, accent: Color3): void {
	const surface = new Instance("SurfaceGui");
	surface.Name = "StorefrontSign";
	surface.Face = Enum.NormalId.Front;
	surface.LightInfluence = 0;
	surface.AlwaysOnTop = false;
	surface.Parent = parent;

	const label = new Instance("TextLabel");
	label.Size = UDim2.fromScale(1, 1);
	label.BackgroundTransparency = 1;
	label.Font = Enum.Font.GothamBlack;
	label.Text = textValue;
	label.TextColor3 = Color3.fromRGB(250, 249, 234);
	label.TextScaled = true;
	label.TextStrokeColor3 = accent;
	label.TextStrokeTransparency = 0.45;
	label.Parent = surface;
}
