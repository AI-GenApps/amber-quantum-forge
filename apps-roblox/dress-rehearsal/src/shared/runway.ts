export type RunwayEntry = {
    ownerUserId: number;
    ownerName: string;
    lookId: number;
    briefTitle: string;
    pieceIds: string[];
    pieceNames: string[];
    stars: number;
    harmony: number;
    votes: number;
    voted: boolean;
};

export type RunwayVoteState = { lookId: number; voters: Set<number> };
export type RunwayVotes = Map<number, RunwayVoteState>;
export type VoteChange = { ownerUserId: number; votes: number };
export type VoteResult = { ok: true; votes: number } | { ok: false; reason: "missing-look" | "self-vote" | "stale-look" | "already-voted" };

export function countRunwayVotes(voters: Set<number>): number {
    let count = 0;
    for (const _ of voters) count += 1;
    return count;
}

export function castRunwayVote(votes: RunwayVotes, voterUserId: number, ownerUserId: number, lookId: number): VoteResult {
    const state = votes.get(ownerUserId);
    if (!state) return { ok: false, reason: "missing-look" };
    if (voterUserId === ownerUserId) return { ok: false, reason: "self-vote" };
    if (state.lookId !== lookId) return { ok: false, reason: "stale-look" };
    if (state.voters.has(voterUserId)) return { ok: false, reason: "already-voted" };
    state.voters.add(voterUserId);
    return { ok: true, votes: countRunwayVotes(state.voters) };
}

export function removeRunwayVotesByPlayer(votes: RunwayVotes, voterUserId: number): VoteChange[] {
    const changed: VoteChange[] = [];
    for (const [ownerUserId, state] of votes) {
        if (!state.voters.delete(voterUserId)) continue;
        changed.push({ ownerUserId, votes: countRunwayVotes(state.voters) });
    }
    return changed;
}
