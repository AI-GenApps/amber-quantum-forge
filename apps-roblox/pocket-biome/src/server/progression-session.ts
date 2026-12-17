import type { JsonObject, Profile } from "../shared/progression";

export type ProgressionSession = {
    player: Player;
    profile: Profile;
    leaseId: string;
    ready: boolean;
    doubleEarn: boolean;
    dirtyVersion: number;
    savedVersion: number;
    saveFailures: number;
    publishedBest: number;
    saveScheduled: boolean;
    releasing: boolean;
    fenced: boolean;
};

export type ProgressionReducer = (current: Readonly<JsonObject>) => JsonObject;
