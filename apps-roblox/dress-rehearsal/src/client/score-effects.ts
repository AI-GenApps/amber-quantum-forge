export function hideScoreStars(stars: TextLabel): void {
    stars.Visible = false;
    stars.TextTransparency = 1;
    const scale = stars.FindFirstChildOfClass("UIScale");
    if (scale) scale.Scale = 0.72;
}

export function revealScoreStars(stars: TextLabel, earned: number): void {
    let text = "";
    for (let index = 0; index < 3; index += 1) {
        text += index < earned ? "★" : "☆";
        if (index < 2) text += "   ";
    }
    stars.Text = text;
    stars.Visible = true;
    stars.TextTransparency = 1;
    let scale = stars.FindFirstChildOfClass("UIScale");
    if (!scale) {
        scale = new Instance("UIScale");
        scale.Parent = stars;
    }
    scale.Scale = 0.72;
    const tweenService = game.GetService("TweenService");
    const info = new TweenInfo(0.32, Enum.EasingStyle.Back, Enum.EasingDirection.Out);
    tweenService.Create(stars, info, { TextTransparency: 0 }).Play();
    tweenService.Create(scale, info, { Scale: 1 }).Play();
}
