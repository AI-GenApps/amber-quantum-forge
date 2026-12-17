type HudLayoutTargets = {
	gui: ScreenGui;
	header: Frame;
	title: TextLabel;
	stackStat: TextLabel;
	bestStat: TextLabel;
	cakesStat: TextLabel;
	teamStat: TextLabel;
	dropButton: TextButton;
	dropShadow: Frame;
	result: Frame;
	resultShadow: Frame;
	resultTitle: TextLabel;
	retryButton: TextButton;
	replayButton: TextButton;
	skipReplayButton: TextButton;
	verdict: TextLabel;
};

export function applyCakeHudLayout(targets: HudLayoutTargets): void {
	const { gui, header, title, stackStat, bestStat, cakesStat, teamStat, dropButton, dropShadow, result, resultShadow, resultTitle, retryButton, replayButton, skipReplayButton, verdict } = targets;
	const viewport = gui.AbsoluteSize;
	const aspect = viewport.X / math.max(viewport.Y, 1);
	const portrait = aspect < 0.86;
	const short = viewport.Y < 460 && aspect > 1.35;
	const compactStats = portrait || short;
	const width = math.max(220, math.min(330, viewport.X - 24));
	const headerWidth = compactStats ? math.max(220, math.min(350, viewport.X - 24)) : width;
	const headerHeight = compactStats ? 76 : 68;
	header.Size = UDim2.fromOffset(headerWidth, headerHeight);
	header.Position = new UDim2(0, 12, 0, 8);
	title.Size = new UDim2(1, -22, 0, 22);
	title.TextSize = compactStats ? 16 : 14;
	if (compactStats) {
		const secondColumn = math.floor(headerWidth / 2);
		const statWidth = math.floor(headerWidth / 2) - 17;
		stackStat.Position = UDim2.fromOffset(11, 30);
		bestStat.Position = UDim2.fromOffset(secondColumn, 30);
		cakesStat.Position = UDim2.fromOffset(11, 52);
		teamStat.Position = UDim2.fromOffset(secondColumn, 52);
		for (const stat of [stackStat, cakesStat]) stat.Size = UDim2.fromOffset(statWidth, 19);
		for (const stat of [bestStat, teamStat]) stat.Size = UDim2.fromOffset(headerWidth - secondColumn - 11, 19);
	} else {
		stackStat.Position = UDim2.fromOffset(11, 35);
		bestStat.Position = UDim2.fromOffset(89, 35);
		cakesStat.Position = UDim2.fromOffset(164, 35);
		teamStat.Position = UDim2.fromOffset(242, 35);
		stackStat.Size = UDim2.fromOffset(78, 18);
		bestStat.Size = UDim2.fromOffset(72, 18);
		cakesStat.Size = UDim2.fromOffset(74, 18);
		teamStat.Size = UDim2.fromOffset(72, 18);
	}
	for (const stat of [stackStat, bestStat, cakesStat, teamStat]) stat.TextSize = compactStats ? 14 : 11;
	const dropWidth = short ? 154 : portrait ? 164 : 184;
	const dropHeight = short ? 48 : 56;
	dropButton.Size = UDim2.fromOffset(dropWidth, dropHeight);
	dropButton.Position = new UDim2(1, -dropWidth - 14, 1, -16);
	dropShadow.Size = dropButton.Size;
	dropShadow.Position = new UDim2(1, -dropWidth - 14, 1, -10);
	const resultWidth = math.max(214, math.min(250, viewport.X - 28));
	result.Size = UDim2.fromOffset(resultWidth, compactStats ? 108 : 104);
	resultShadow.Size = result.Size;
	if (portrait) {
		result.Position = new UDim2(0, 12, 0, 82);
		resultShadow.Position = new UDim2(0, 12, 0, 87);
	} else {
		result.Position = new UDim2(1, -resultWidth - 12, 0, 10);
		resultShadow.Position = new UDim2(1, -resultWidth - 12, 0, 15);
	}
	resultTitle.TextSize = compactStats ? 16 : 17;
	retryButton.Position = UDim2.fromOffset(10, compactStats ? 56 : 56);
	retryButton.Size = new UDim2(0.57, -13, 0, 44);
	retryButton.TextSize = 12;
	replayButton.Position = new UDim2(1, -95, 0, compactStats ? 56 : 56);
	replayButton.Size = new UDim2(0, 84, 0, 44);
	replayButton.TextSize = 12;
	skipReplayButton.Size = UDim2.fromOffset(82, 44);
	verdict.Position = new UDim2(0.5, -110, 0, portrait ? 160 : 82);
	verdict.Size = new UDim2(0, 220, 0, 34);
}
