import type { PlotCenter } from "../shared/plot-layout";

export function aimCameraAtGarden(center: PlotCenter): void {
    const workspace = game.GetService("Workspace");
    const camera = workspace.CurrentCamera;
    if (!camera) return;
    const target = new Vector3(center.x, 0, center.z);
    const portrait = camera.ViewportSize.X < camera.ViewportSize.Y;
    const position = portrait ? new Vector3(center.x, 39, center.z + 32) : new Vector3(center.x, 28, center.z + 24);
    camera.CameraType = Enum.CameraType.Scriptable;
    camera.FieldOfView = portrait ? 48 : 54;
    camera.CFrame = CFrame.lookAt(position, target);
    camera.Focus = new CFrame(target);
}
