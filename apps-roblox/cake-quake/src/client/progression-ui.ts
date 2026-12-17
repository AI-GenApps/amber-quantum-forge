import { type PublicProfile } from "../shared/progression";
import { catalog } from "../shared/progression-catalog";
import { COIN_BUNDLE_GRANT, COIN_BUNDLE_PRODUCT_ID, DOUBLE_EARN_PASS_ID } from "../shared/monetization-config";
import { makeButton, makeLabel, sortedCatalog } from "./progression-ui-components";

type LeaderboardEntry = { rank: number; userId: number; username: string; score: number };
type UiResponse = {
    ok: boolean;
    ready: boolean;
    profile?: PublicProfile;
    leaderboard: { available: boolean; studio: boolean; entries: LeaderboardEntry[] };
    hasDoubleEarnPass: boolean;
    doubleEarnPassEnabled: boolean;
    coinBundleEnabled: boolean;
    coinBundleGrant: number;
    message: string;
};

const NAVY = Color3.fromRGB(82, 47, 56);
const PANEL = Color3.fromRGB(255, 239, 216);
const LIST_PANEL = Color3.fromRGB(255, 248, 233);
const CORAL = Color3.fromRGB(204, 78, 100);
const INK = Color3.fromRGB(66, 45, 48);
const MINT = Color3.fromRGB(154, 190, 107);

export function mountProgressionUI(): void {
    const player = game.GetService("Players").LocalPlayer;
    const playerGui = player.WaitForChild("PlayerGui") as PlayerGui;
    const replicatedStorage = game.GetService("ReplicatedStorage");
    const marketplaceService = game.GetService("MarketplaceService");
    const requestRemote = replicatedStorage.WaitForChild("ProgressionRequest") as RemoteFunction;
    const updateRemote = replicatedStorage.WaitForChild("ProgressionUpdated") as RemoteEvent;
    const gui = new Instance("ScreenGui");
    gui.Name = "ProgressionGui";
    gui.ResetOnSpawn = false;
    gui.IgnoreGuiInset = false;
    gui.DisplayOrder = 30;
    gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
    gui.Parent = playerGui;

    const launcher = makeButton(gui, "ProgressionLauncher", "SHOP · LOADING", new UDim2(1, -12, 0, 128), UDim2.fromOffset(148, 46), CORAL);
    launcher.AnchorPoint = new Vector2(1, 0);
    launcher.TextSize = 14;
    const modalShield = new Instance("TextButton");
    modalShield.Name = "ProgressionModalShield";
    modalShield.Size = UDim2.fromScale(1, 1);
    modalShield.BackgroundTransparency = 1;
    modalShield.Text = "";
    modalShield.Active = true;
    modalShield.AutoButtonColor = false;
    modalShield.Visible = false;
    modalShield.ZIndex = 4;
    modalShield.Parent = gui;

    const panel = new Instance("Frame");
    panel.Name = "ProgressionPanel";
    panel.AnchorPoint = new Vector2(0.5, 0.5);
    panel.Position = UDim2.fromScale(0.5, 0.5);
    panel.Size = new UDim2(0.94, 0, 0.9, 0);
    panel.BackgroundColor3 = PANEL;
    panel.BorderSizePixel = 0;
    panel.Visible = false;
    panel.ZIndex = 5;
    panel.Parent = gui;
    const panelConstraint = new Instance("UISizeConstraint");
    panelConstraint.MinSize = new Vector2(260, 300);
    panelConstraint.MaxSize = new Vector2(760, 680);
    panelConstraint.Parent = panel;
    const panelCorner = new Instance("UICorner");
    panelCorner.CornerRadius = new UDim(0, 18);
    panelCorner.Parent = panel;

    makeLabel(panel, "ProgressionTitle", "YOUR COLLECTION", UDim2.fromOffset(16, 11), new UDim2(1, -118, 0, 28), 19, INK).ZIndex = 6;
    const readiness = makeLabel(panel, "ProgressionReady", "Loading save…", UDim2.fromOffset(17, 41), new UDim2(1, -124, 0, 44), 14, CORAL);
    readiness.ZIndex = 6;
    const musicMuted = player.GetAttribute("MusicMuted") === true;
    const musicButton = makeButton(panel, "ProgressionMusicToggle", musicMuted ? "MUSIC OFF" : "MUSIC ON", new UDim2(1, -12, 0, 46), UDim2.fromOffset(92, 44), NAVY);
    musicButton.AnchorPoint = new Vector2(1, 0);
    musicButton.ZIndex = 6;
    const closeButton = makeButton(panel, "ProgressionClose", "CLOSE", new UDim2(1, -12, 0, 0), UDim2.fromOffset(80, 44), CORAL);
    closeButton.AnchorPoint = new Vector2(1, 0);
    closeButton.ZIndex = 6;

    const wallet = makeLabel(panel, "ProgressionWallet", "Coins 0 · Daily streak 0", UDim2.fromOffset(16, 92), new UDim2(0.52, -20, 0, 48), 14, INK);
    wallet.ZIndex = 6;
    const dailyButton = makeButton(panel, "ProgressionDailyClaim", "CLAIM DAILY", new UDim2(1, -14, 0, 92), new UDim2(0.46, -8, 0, 52), MINT);
    dailyButton.AnchorPoint = new Vector2(1, 0);
    dailyButton.TextColor3 = INK;
    dailyButton.ZIndex = 6;
    const coinProduct = makeButton(panel, "ProgressionCoinProduct", `${COIN_BUNDLE_GRANT} COINS · DISABLED`, new UDim2(0, 14, 0, 149), new UDim2(0.5, -20, 0, 52), NAVY);
    coinProduct.Visible = COIN_BUNDLE_PRODUCT_ID > 0;
    coinProduct.ZIndex = 6;
    const passProduct = makeButton(panel, "ProgressionDoubleEarnPass", "2× EARNED COINS · DISABLED", new UDim2(0.5, 6, 0, 149), new UDim2(0.5, -20, 0, 52), NAVY);
    passProduct.Visible = DOUBLE_EARN_PASS_ID > 0;
    passProduct.ZIndex = 6;

    const list = new Instance("ScrollingFrame");
    list.Name = "ProgressionShopList";
    let listTop = COIN_BUNDLE_PRODUCT_ID > 0 || DOUBLE_EARN_PASS_ID > 0 ? 207 : 149;
    list.Position = UDim2.fromOffset(14, listTop);
    list.Size = new UDim2(1, -28, 1, -(listTop + 14));
    list.BackgroundColor3 = LIST_PANEL;
    list.BorderSizePixel = 0;
    list.ScrollBarThickness = 6;
    list.CanvasSize = UDim2.fromOffset(0, 0);
    list.AutomaticCanvasSize = Enum.AutomaticSize.Y;
    list.ZIndex = 6;
    list.Parent = panel;
    const listCorner = new Instance("UICorner");
    listCorner.CornerRadius = new UDim(0, 12);
    listCorner.Parent = list;
    const padding = new Instance("UIPadding");
    padding.PaddingLeft = new UDim(0, 9);
    padding.PaddingRight = new UDim(0, 9);
    padding.PaddingTop = new UDim(0, 8);
    padding.PaddingBottom = new UDim(0, 8);
    padding.Parent = list;
    const layout = new Instance("UIListLayout");
    layout.Padding = new UDim(0, 7);
    layout.SortOrder = Enum.SortOrder.LayoutOrder;
    layout.Parent = list;
    const rows: Instance[] = [];
    let latest: UiResponse | undefined;
    let currentMuted = musicMuted;
    let rowOrder = 0;

    function clearRows(): void {
        for (const row of rows) row.Destroy();
        rows.clear();
        rowOrder = 0;
    }

    function addSection(text: string): void {
        const header = makeLabel(list, "ProgressionSection", text, UDim2.fromOffset(0, 0), new UDim2(1, -8, 0, 32), 15, CORAL);
        header.LayoutOrder = rowOrder;
        header.ZIndex = 7;
        rowOrder += 1;
        rows.push(header);
    }

    function addLine(text: string): void {
        const line = makeLabel(list, "ProgressionLeaderboardRow", text, UDim2.fromOffset(0, 0), new UDim2(1, -8, 0, 40), 14, INK);
        line.LayoutOrder = rowOrder;
        line.ZIndex = 7;
        rowOrder += 1;
        rows.push(line);
    }

    function render(response: UiResponse): void {
        latest = response;
        const profile = response.profile;
        const coins = profile?.coins ?? 0;
        const streak = profile?.daily.streak ?? 0;
        launcher.Text = response.ready ? `SHOP · ${coins} COINS` : "SHOP · LOADING";
        readiness.Text = response.ready ? response.message || "Progression ready" : response.message || "Loading save…";
        readiness.TextColor3 = response.ready ? INK : CORAL;
        wallet.Text = `Coins ${coins} · Daily streak ${streak}`;
        dailyButton.Active = response.ready && response.ok;
        dailyButton.Text = response.ready ? `CLAIM DAILY · ${streak} DAY STREAK` : "DAILY CLAIM LOCKED";
        const coinEnabled = response.coinBundleEnabled && COIN_BUNDLE_PRODUCT_ID > 0;
        const passEnabled = response.doubleEarnPassEnabled && DOUBLE_EARN_PASS_ID > 0;
        coinProduct.Visible = coinEnabled;
        passProduct.Visible = passEnabled;
        coinProduct.Active = coinEnabled;
        coinProduct.BackgroundTransparency = coinProduct.Active ? 0 : 0.38;
        coinProduct.Text = `${response.coinBundleGrant} COINS`;
        passProduct.Active = passEnabled;
        passProduct.BackgroundTransparency = passProduct.Active ? 0 : 0.38;
        passProduct.Text = response.hasDoubleEarnPass ? "2× EARNED COINS · OWNED" : "2× EARNED COINS";
        if (coinEnabled && passEnabled) {
            coinProduct.Position = new UDim2(0, 14, 0, 149);
            coinProduct.Size = new UDim2(0.5, -20, 0, 52);
            passProduct.Position = new UDim2(0.5, 6, 0, 149);
            passProduct.Size = new UDim2(0.5, -20, 0, 52);
        } else if (coinEnabled) {
            coinProduct.Position = new UDim2(0, 14, 0, 149);
            coinProduct.Size = new UDim2(1, -28, 0, 52);
        } else if (passEnabled) {
            passProduct.Position = new UDim2(0, 14, 0, 149);
            passProduct.Size = new UDim2(1, -28, 0, 52);
        }
        listTop = coinEnabled || passEnabled ? 207 : 149;
        list.Position = UDim2.fromOffset(14, listTop);
        list.Size = new UDim2(1, -28, 1, -(listTop + 14));
        clearRows();
        addSection("SHOP · EQUIP YOUR COLLECTION");
        for (const item of sortedCatalog(catalog)) {
            const owned = profile?.owned[item.id] === true;
            const equipped = profile?.equipped[item.category] === item.id;
            const action = equipped ? "EQUIPPED" : owned ? "EQUIP" : `${item.price} COINS`;
            const row = makeButton(list, "ProgressionItemButton", `${item.name} · ${item.description} · ${action}`, UDim2.fromOffset(0, 0), new UDim2(1, -8, 0, 64), owned ? NAVY : CORAL);
            row.TextSize = 14;
            row.LayoutOrder = rowOrder;
            row.ZIndex = 7;
            rowOrder += 1;
            row.Active = response.ready && !equipped;
            row.Activated.Connect(() => {
                const request = { action: owned ? "equip" : "purchase", itemId: item.id };
                const [success, result] = pcall(() => requestRemote.InvokeServer(request));
                if (success) render(result as UiResponse);
                else readiness.Text = "Shop request failed. Try again.";
            });
            rows.push(row);
        }
        addSection("GLOBAL BEST SCORES");
        if (response.leaderboard.available && response.leaderboard.entries.size() > 0) {
            for (const entry of response.leaderboard.entries) addLine(`${entry.rank}. ${entry.username} · ${entry.score}`);
        } else {
            addLine(response.leaderboard.studio ? "Global board is disabled in Studio." : "Global board will appear in a published server.");
        }
    }

    function refresh(): void {
        const [success, result] = pcall(() => requestRemote.InvokeServer({ action: "snapshot" }));
        if (success) render(result as UiResponse);
        else readiness.Text = "Save is unavailable. Reconnect to retry.";
    }

    launcher.Activated.Connect(() => {
        panel.Visible = !panel.Visible;
        modalShield.Visible = panel.Visible;
        launcher.Visible = !panel.Visible;
        if (panel.Visible) refresh();
    });
    closeButton.Activated.Connect(() => {
        panel.Visible = false;
        modalShield.Visible = false;
        launcher.Visible = true;
    });
    musicButton.Activated.Connect(() => {
        currentMuted = !currentMuted;
        player.SetAttribute("MusicMuted", currentMuted);
        musicButton.Text = currentMuted ? "MUSIC OFF" : "MUSIC ON";
    });
    dailyButton.Activated.Connect(() => {
        const [success, result] = pcall(() => requestRemote.InvokeServer({ action: "daily" }));
        if (success) render(result as UiResponse);
        else readiness.Text = "Daily claim failed. Try again.";
    });
    coinProduct.Activated.Connect(() => {
        if (COIN_BUNDLE_PRODUCT_ID > 0) marketplaceService.PromptProductPurchase(player, COIN_BUNDLE_PRODUCT_ID);
        else readiness.Text = "Coin product is disabled until an ID is configured.";
    });
    passProduct.Activated.Connect(() => {
        if (DOUBLE_EARN_PASS_ID > 0) marketplaceService.PromptGamePassPurchase(player, DOUBLE_EARN_PASS_ID);
        else readiness.Text = "Pass is disabled until an ID is configured.";
    });
    updateRemote.OnClientEvent.Connect((payload: unknown) => {
        if (typeIs(payload, "table")) render(payload as UiResponse);
    });
    marketplaceService.PromptGamePassPurchaseFinished.Connect((purchasingPlayer, passId, purchased) => {
        if (purchasingPlayer === player && passId === DOUBLE_EARN_PASS_ID && purchased) task.delay(1, refresh);
    });
    refresh();
    task.spawn(() => {
        while (gui.Parent !== undefined && latest?.ready !== true) {
            task.wait(4);
            refresh();
        }
    });
}
