export function nextCompletionRetryDelay(previousDelay: number | undefined): number {
    if (previousDelay === undefined || previousDelay < 1) return 1;
    const nextDelay = previousDelay * 2;
    return nextDelay > 8 ? 8 : nextDelay;
}
