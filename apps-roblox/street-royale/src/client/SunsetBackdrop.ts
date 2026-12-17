function visualPart(
	parent: Instance,
	name: string,
	size: Vector3,
	cframe: CFrame,
	color: Color3,
	material: Enum.Material,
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
	part.CanCollide = false;
	part.CanTouch = false;
	part.CanQuery = false;
	part.CastShadow = false;
	part.Parent = parent;
	return part;
}

function addSkyPanel(parent: Model): void {
	const panel = visualPart(
		parent,
		"LavenderSunsetSky",
		new Vector3(1050, 620, 2),
		new CFrame(0, 190, -440).mul(CFrame.Angles(0, math.rad(180), 0)),
		Color3.fromRGB(183, 149, 202),
		Enum.Material.SmoothPlastic,
	);
	const surface = new Instance("SurfaceGui");
	surface.Name = "DuskGradient";
	surface.Face = Enum.NormalId.Front;
	surface.LightInfluence = 0;
	surface.AlwaysOnTop = false;
	surface.Parent = panel;
	const fill = new Instance("Frame");
	fill.Size = UDim2.fromScale(1, 1);
	fill.BackgroundColor3 = Color3.fromRGB(255, 255, 255);
	fill.BorderSizePixel = 0;
	fill.Parent = surface;
	const gradient = new Instance("UIGradient");
	gradient.Color = new ColorSequence(Color3.fromRGB(139, 132, 204), Color3.fromRGB(255, 177, 133));
	gradient.Rotation = 90;
	gradient.Parent = fill;
}

function addSun(parent: Model): void {
	const halo = visualPart(
		parent,
		"SunsetHalo",
		new Vector3(1.2, 152, 152),
		new CFrame(0, 88, -408).mul(CFrame.Angles(0, math.rad(90), 0)),
		Color3.fromRGB(250, 111, 157),
		Enum.Material.Neon,
		Enum.PartType.Cylinder,
	);
	halo.Transparency = 0.68;
	const sun = visualPart(
		parent,
		"CoastalSunDisk",
		new Vector3(1.8, 126, 126),
		new CFrame(0, 88, -402).mul(CFrame.Angles(0, math.rad(90), 0)),
		Color3.fromRGB(255, 172, 109),
		Enum.Material.Neon,
		Enum.PartType.Cylinder,
	);
	const sunlight = new Instance("PointLight");
	sunlight.Color = Color3.fromRGB(255, 154, 118);
	sunlight.Range = 110;
	sunlight.Brightness = 1.2;
	sunlight.Shadows = false;
	sunlight.Parent = sun;
}

function addHeadland(parent: Model, x: number, y: number, z: number, size: Vector3, color: Color3): void {
	const hill = visualPart(parent, "LayeredHeadland", size, new CFrame(x, y, z), color, Enum.Material.Grass);
	const sphere = new Instance("SpecialMesh");
	sphere.MeshType = Enum.MeshType.Sphere;
	sphere.Scale = new Vector3(1, 1, 1);
	sphere.Parent = hill;
}

function addCity(parent: Model): void {
	const heights = [28, 46, 22, 56, 34, 48, 25, 43, 31, 58, 24, 39, 29, 51];
	const colors = [Color3.fromRGB(63, 67, 112), Color3.fromRGB(73, 67, 119), Color3.fromRGB(83, 69, 113)];
	for (let index = 0; index < heights.size(); index += 1) {
		const x = -310 + index * 46;
		const height = heights[index];
		visualPart(
			parent,
			"DistantCoastalTower",
			new Vector3(30 + index % 3 * 5, height, 14),
			new CFrame(x, height / 2, -336),
			colors[index % 3],
			Enum.Material.SmoothPlastic,
		);
		if (index % 2 === 0) {
			for (let floor = 0; floor < math.floor(height / 15); floor += 1) {
				for (const offset of [-8, 0, 8]) {
					visualPart(
						parent,
						"DuskWindowGrid",
						new Vector3(3.4, 5.6, 0.4),
						new CFrame(x + offset, 7 + floor * 14, -328.7),
						Color3.fromRGB(255, 183, 128),
						Enum.Material.Neon,
					);
				}
			}
		}
	}
}

export function createSunsetBackdrop(): { follow: (root: BasePart) => void } {
	const model = new Instance("Model");
	model.Name = "StreetRoyaleLocalSunsetBackdrop";
	const pivot = visualPart(model, "BackdropPivot", new Vector3(1, 1, 1), new CFrame(), Color3.fromRGB(255, 255, 255), Enum.Material.SmoothPlastic);
	pivot.Transparency = 1;
	model.PrimaryPart = pivot;
	addSkyPanel(model);
	addHeadland(model, -230, 13, -370, new Vector3(290, 86, 102), Color3.fromRGB(133, 112, 155));
	addHeadland(model, 12, 18, -390, new Vector3(360, 110, 110), Color3.fromRGB(117, 105, 157));
	addHeadland(model, 255, 9, -365, new Vector3(275, 74, 96), Color3.fromRGB(146, 117, 157));
	addCity(model);
	addSun(model);
	model.Parent = game.GetService("Workspace");
	return {
		follow: (root: BasePart): void => {
			model.PivotTo(CFrame.lookAt(root.Position, root.Position.add(root.CFrame.LookVector)));
		},
	};
}
