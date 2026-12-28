export function createPart(
    parent: Instance,
    name: string,
    size: Vector3,
    position: Vector3,
    color: Color3,
    shape: Enum.PartType = Enum.PartType.Ball,
    rotation = Vector3.zero,
    material: Enum.Material = Enum.Material.SmoothPlastic,
    transparency = 0,
): Part {
    const part = new Instance("Part");
    part.Name = name;
    part.Anchored = true;
    part.CanCollide = false;
    part.CanTouch = false;
    part.CastShadow = false;
    const ellipsoid = shape === Enum.PartType.Ball;
    part.Shape = ellipsoid ? Enum.PartType.Block : shape;
    part.Size = size;
    part.Color = color;
    part.Material = material;
    part.Transparency = transparency;
    part.CFrame = new CFrame(position).ToWorldSpace(CFrame.Angles(rotation.X, rotation.Y, rotation.Z));
    if (ellipsoid) {
        const mesh = new Instance("SpecialMesh");
        mesh.MeshType = Enum.MeshType.Sphere;
        mesh.Scale = Vector3.one;
        mesh.Parent = part;
    }
    part.Parent = parent;
    return part;
}

export function createVerticalCylinder(
    parent: Instance,
    name: string,
    size: Vector3,
    position: Vector3,
    color: Color3,
    material: Enum.Material = Enum.Material.SmoothPlastic,
): Part {
    return createPart(parent, name, size, position, color, Enum.PartType.Cylinder, new Vector3(0, 0, math.rad(90)), material);
}
