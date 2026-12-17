export function createPart(
	parent: Instance,
	name: string,
	size: Vector3,
	cframe: CFrame,
	color: Color3,
	shape: Enum.PartType = Enum.PartType.Block,
	material: Enum.Material = Enum.Material.SmoothPlastic,
	transparency = 0,
): Part {
	const part = new Instance("Part");
	part.Name = name;
	part.Size = size;
	part.CFrame = cframe;
	part.Color = color;
	part.Shape = shape;
	part.Material = material;
	part.Transparency = transparency;
	part.Anchored = true;
	part.CanCollide = false;
	part.CanTouch = false;
	part.CanQuery = false;
	part.CastShadow = false;
	part.TopSurface = Enum.SurfaceType.Smooth;
	part.BottomSurface = Enum.SurfaceType.Smooth;
	part.Parent = parent;
	return part;
}

export function createEllipsoid(
	parent: Instance,
	name: string,
	size: Vector3,
	cframe: CFrame,
	color: Color3,
	material: Enum.Material = Enum.Material.SmoothPlastic,
	transparency = 0,
): Part {
	const part = createPart(parent, name, size, cframe, color, Enum.PartType.Block, material, transparency);
	const mesh = new Instance("SpecialMesh");
	mesh.MeshType = Enum.MeshType.Sphere;
	mesh.Scale = Vector3.one;
	mesh.Parent = part;
	return part;
}

export function createVerticalCylinder(
	parent: Instance,
	name: string,
	diameter: number,
	height: number,
	position: Vector3,
	color: Color3,
	material: Enum.Material = Enum.Material.SmoothPlastic,
): Part {
	const cframe = new CFrame(position).mul(CFrame.Angles(0, 0, math.rad(90)));
	return createPart(parent, name, new Vector3(height, diameter, diameter), cframe, color, Enum.PartType.Cylinder, material);
}
