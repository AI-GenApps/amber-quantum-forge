export function configureHudLayout(
    gui: ScreenGui,
    header: Frame,
    dock: Frame,
    choicePanel: Frame,
    choiceList: ScrollingFrame,
): void {
    const workspace = game.GetService("Workspace");
    const update = (): void => {
        const camera = workspace.CurrentCamera;
        if (!camera) return;
        const viewport = camera.ViewportSize;
        const narrow = viewport.X < 390;
        header.Position = UDim2.fromOffset(narrow ? 8 : 12, 8);
        header.Size = new UDim2(1, narrow ? -16 : -24, 0, 68);
        dock.Position = new UDim2(0, narrow ? 8 : 12, 1, -88);
        dock.Size = new UDim2(1, narrow ? -16 : -24, 0, 76);
        choicePanel.Position = UDim2.fromOffset(narrow ? 8 : 12, 178);
        choicePanel.Size = new UDim2(1, narrow ? -16 : -24, 1, -188);
        choiceList.Size = new UDim2(1, -20, 1, -64);
    };
    update();
    let connection: RBXScriptConnection | undefined;
    const connectCamera = (): void => {
        connection?.Disconnect();
        const camera = workspace.CurrentCamera;
        if (camera) connection = camera.GetPropertyChangedSignal("ViewportSize").Connect(update);
        update();
    };
    workspace.GetPropertyChangedSignal("CurrentCamera").Connect(connectCamera);
    connectCamera();
    gui.Destroying.Connect(() => connection?.Disconnect());
}
