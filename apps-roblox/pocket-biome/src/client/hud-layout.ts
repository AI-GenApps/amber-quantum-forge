export function configureHudLayout(
    gui: ScreenGui,
    scale: UIScale,
    canvas: Frame,
    header: Frame,
    kicker: TextLabel,
    title: TextLabel,
    seedTray: Frame,
    noticeFrame: Frame,
    notice: TextLabel,
): void {
    const camera = game.GetService("Workspace").CurrentCamera;
    if (!camera) return;
    const update = (): void => {
        const viewport = camera.ViewportSize;
        scale.Scale = math.clamp(viewport.Y / 650, 0.72, 1);
        const compact = viewport.Y <= 400;
        if (compact) {
            kicker.Visible = false;
            title.Position = UDim2.fromOffset(13, 3);
            title.Size = new UDim2(0.46, 0, 0, 34);
            seedTray.Position = new UDim2(0, 12, 1, -122);
            seedTray.Size = new UDim2(1, -24, 0, 36);
            noticeFrame.Parent = header;
            noticeFrame.Position = UDim2.fromOffset(13, 40);
            noticeFrame.Size = new UDim2(0.49, 0, 0, 23);
            notice.Position = UDim2.fromOffset(8, 1);
            notice.Size = new UDim2(1, -16, 1, -2);
            return;
        }
        kicker.Visible = true;
        title.Position = UDim2.fromOffset(13, 21);
        title.Size = new UDim2(0.46, 0, 0, 34);
        seedTray.Position = new UDim2(0, 12, 1, -178);
        seedTray.Size = new UDim2(1, -24, 0, 52);
        noticeFrame.Parent = canvas;
        noticeFrame.Position = new UDim2(0.12, 0, 1, -210);
        noticeFrame.Size = new UDim2(0.76, 0, 0, 25);
        notice.Position = UDim2.fromOffset(10, 2);
        notice.Size = new UDim2(1, -20, 0, 21);
    };
    update();
    const connection = camera.GetPropertyChangedSignal("ViewportSize").Connect(update);
    gui.Destroying.Connect(() => connection.Disconnect());
}
