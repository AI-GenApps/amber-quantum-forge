import { applyDailyClaim, applyEquip, applyPurchase, applyReceipt, dailyRewardForClaim, toPublicProfile, type CatalogItem, type PublicProfile } from "../shared/progression";
import { COIN_BUNDLE_GRANT, DOUBLE_EARN_PASS_ID, getCoinBundleGrant, isCoinBundleEnabled, isDoubleEarnPassEnabled } from "../shared/monetization-config";
import { peekLeaderboard, readLeaderboard, type LeaderboardSnapshot } from "./progression-leaderboard";
import type { ProgressionStore } from "./progression-store";
import type { ProgressionSession } from "./progression-session";

export type ProgressionResponse = {
    ok: boolean;
    ready: boolean;
    profile?: PublicProfile;
    leaderboard: LeaderboardSnapshot;
    hasDoubleEarnPass: boolean;
    doubleEarnPassEnabled: boolean;
    coinBundleEnabled: boolean;
    coinBundleGrant: number;
    message: string;
};

type ProgressionAction = { action: string; itemId?: string };
type RequestTimestamp = number;
type RemotesOptions = {
    catalog: readonly CatalogItem[];
    sessions: Map<number, ProgressionSession>;
    store: ProgressionStore;
    markDirty(session: ProgressionSession): void;
    disableSession(session: ProgressionSession, message: string): void;
};

const REQUEST_WINDOW_SECONDS = 2;
const REQUEST_BURST_LIMIT = 8;

export type ProgressionRemotes = {
    start(): void;
    checkPass(session: ProgressionSession): void;
    sendUpdate(session: ProgressionSession, message?: string): void;
    sendLoading(player: Player): void;
};

export function createProgressionRemotes(options: RemotesOptions): ProgressionRemotes {
    const players = game.GetService("Players");
    const replicatedStorage = game.GetService("ReplicatedStorage");
    const marketplaceService = game.GetService("MarketplaceService");
    const requestRemote = new Instance("RemoteFunction");
    requestRemote.Name = "ProgressionRequest";
    requestRemote.Parent = replicatedStorage;
    const updateRemote = new Instance("RemoteEvent");
    updateRemote.Name = "ProgressionUpdated";
    updateRemote.Parent = replicatedStorage;
    let started = false;
    const requestTimes = new Map<number, RequestTimestamp[]>();

    function sessionFor(player: Player): ProgressionSession | undefined {
        return options.sessions.get(player.UserId);
    }

    function response(player: Player, ok: boolean, message: string, withLeaderboard: boolean): ProgressionResponse {
        const session = sessionFor(player);
        return {
            ok,
            ready: session?.ready === true,
            profile: session?.ready ? toPublicProfile(session.profile) : undefined,
            leaderboard: withLeaderboard ? readLeaderboard() : peekLeaderboard(),
            hasDoubleEarnPass: session?.doubleEarn === true,
            doubleEarnPassEnabled: isDoubleEarnPassEnabled(),
            coinBundleEnabled: isCoinBundleEnabled(),
            coinBundleGrant: COIN_BUNDLE_GRANT,
            message,
        };
    }

    function requestAllowed(player: Player): boolean {
        const now = os.clock();
        const timestamps = requestTimes.get(player.UserId) ?? [];
        while (timestamps.size() > 0 && now - (timestamps[0] ?? now) >= REQUEST_WINDOW_SECONDS) timestamps.shift();
        if (timestamps.size() >= REQUEST_BURST_LIMIT) {
            requestTimes.set(player.UserId, timestamps);
            return false;
        }
        timestamps.push(now);
        requestTimes.set(player.UserId, timestamps);
        return true;
    }

    function throttledResponse(player: Player): ProgressionResponse {
        const session = sessionFor(player);
        return {
            ok: false,
            ready: session?.ready === true,
            profile: session?.ready ? toPublicProfile(session.profile) : undefined,
            leaderboard: { available: false, studio: options.store.isStudio, entries: [] },
            hasDoubleEarnPass: session?.doubleEarn === true,
            doubleEarnPassEnabled: isDoubleEarnPassEnabled(),
            coinBundleEnabled: isCoinBundleEnabled(),
            coinBundleGrant: COIN_BUNDLE_GRANT,
            message: "Please wait before trying again.",
        };
    }

    function parseAction(value: unknown): ProgressionAction | undefined {
        if (!typeIs(value, "table")) return undefined;
        const raw = value as Record<string, unknown>;
        if (!typeIs(raw.action, "string")) return undefined;
        return { action: raw.action, itemId: typeIs(raw.itemId, "string") ? raw.itemId : undefined };
    }

    function handleRequest(player: Player, value: unknown): ProgressionResponse {
        const action = parseAction(value);
        const session = sessionFor(player);
        if (!action) return response(player, false, "Invalid request", false);
        if (action.action === "snapshot") return response(player, session?.ready === true, session?.ready ? "Progression ready" : "Loading save…", true);
        if (!session?.ready) return response(player, false, "Save is unavailable", false);
        if (action.action === "purchase" && action.itemId !== undefined) {
            const result = applyPurchase(session.profile, options.catalog, action.itemId);
            if (result.profile !== session.profile) {
                session.profile = result.profile;
                options.markDirty(session);
            }
            return response(player, result.result === "purchased", result.result, true);
        }
        if (action.action === "equip" && action.itemId !== undefined) {
            const result = applyEquip(session.profile, options.catalog, action.itemId);
            if (result.profile !== session.profile) {
                session.profile = result.profile;
                options.markDirty(session);
            }
            return response(player, result.result === "equipped", result.result, true);
        }
        if (action.action === "daily") {
            const utcDay = math.floor(os.time() / 86_400);
            const amount = dailyRewardForClaim(session.profile.daily.lastClaimDay, session.profile.daily.streak, utcDay) * (session.doubleEarn ? 2 : 1);
            const result = applyDailyClaim(session.profile, utcDay, amount);
            if (result.profile !== session.profile) {
                session.profile = result.profile;
                options.markDirty(session);
            }
            return response(player, result.result === "claimed", result.result, true);
        }
        return response(player, false, "Unknown action", false);
    }

    function processReceipt(receiptInfo: ReceiptInfo): Enum.ProductPurchaseDecision {
        const coins = getCoinBundleGrant(receiptInfo.ProductId);
        if (options.store.isStudio || coins === undefined) return Enum.ProductPurchaseDecision.NotProcessedYet;
        const player = players.GetPlayerByUserId(receiptInfo.PlayerId);
        if (!player) return Enum.ProductPurchaseDecision.NotProcessedYet;
        const session = sessionFor(player);
        if (!session?.ready) return Enum.ProductPurchaseDecision.NotProcessedYet;
        const receiptStatus = options.store.applyReceipt(player.UserId, session.leaseId, receiptInfo.PurchaseId, coins, options.catalog);
        if (receiptStatus === "uncertain") return Enum.ProductPurchaseDecision.NotProcessedYet;
        if (receiptStatus === "lease-lost") {
            options.disableSession(session, "Purchase confirmation is waiting for save access.");
            return Enum.ProductPurchaseDecision.NotProcessedYet;
        }
        const result = applyReceipt(session.profile, receiptInfo.PurchaseId, coins);
        if (result.applied) {
            session.profile = result.profile;
            options.markDirty(session);
        }
        return Enum.ProductPurchaseDecision.PurchaseGranted;
    }

    return {
        start() {
            if (started) return;
            started = true;
            requestRemote.OnServerInvoke = (player, payload: unknown) => requestAllowed(player) ? handleRequest(player, payload) : throttledResponse(player);
            players.PlayerRemoving.Connect((player) => requestTimes.delete(player.UserId));
            marketplaceService.ProcessReceipt = processReceipt;
            marketplaceService.PromptGamePassPurchaseFinished.Connect((player, passId, wasPurchased) => {
                if (wasPurchased && passId === DOUBLE_EARN_PASS_ID && isDoubleEarnPassEnabled()) {
                    const session = sessionFor(player);
                    if (session) this.checkPass(session);
                }
            });
        },
        checkPass(session) {
            if (options.store.isStudio || !isDoubleEarnPassEnabled()) return;
            task.spawn(() => {
                const [success, ownsPass] = pcall(() => marketplaceService.UserOwnsGamePassAsync(session.player.UserId as unknown as User, DOUBLE_EARN_PASS_ID));
                if (success && options.sessions.get(session.player.UserId) === session && session.ready) {
                    session.doubleEarn = ownsPass;
                    this.sendUpdate(session);
                }
            });
        },
        sendUpdate(session, message = "") {
            if (session.player.Parent === players) updateRemote.FireClient(session.player, response(session.player, true, message, false));
        },
        sendLoading(player) {
            if (player.Parent === players) updateRemote.FireClient(player, response(player, false, "Loading save…", false));
        },
    };
}
