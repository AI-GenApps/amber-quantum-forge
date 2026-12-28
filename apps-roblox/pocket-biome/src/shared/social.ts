import type { SessionView } from "./game-rules";

export type GardenListing = {
    ownerUserId: number;
    ownerName: string;
    slot: number;
    pots: SessionView["pots"];
    decorations: readonly string[];
    votes: number;
    votedByViewer?: boolean;
};

export type VoteResult =
    | { ok: true; votes: number }
    | { ok: false; reason: "self-vote" | "already-voted" };

function countVotes(voters: Set<number>): number {
    let count = 0;
    for (const _ of voters) count += 1;
    return count;
}

export function castGardenVote(
    votesByOwner: Map<number, Set<number>>,
    voterUserId: number,
    ownerUserId: number,
): VoteResult {
    if (voterUserId === ownerUserId) return { ok: false, reason: "self-vote" };
    const voters = votesByOwner.get(ownerUserId) ?? new Set<number>();
    if (voters.has(voterUserId)) return { ok: false, reason: "already-voted" };
    voters.add(voterUserId);
    votesByOwner.set(ownerUserId, voters);
    return { ok: true, votes: countVotes(voters) };
}

export function removeGardenVotes(votesByOwner: Map<number, Set<number>>, userId: number): Array<{ ownerUserId: number; votes: number }> {
    votesByOwner.delete(userId);
    const changed: Array<{ ownerUserId: number; votes: number }> = [];
    for (const [ownerUserId, voters] of votesByOwner) {
        if (voters.delete(userId)) changed.push({ ownerUserId, votes: countVotes(voters) });
        if (countVotes(voters) === 0) votesByOwner.delete(ownerUserId);
    }
    return changed;
}
