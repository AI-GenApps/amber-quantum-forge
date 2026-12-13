import {
  freecellOptions,
  klondikeOptions,
  newGame,
  STUCK_BUDGET,
  solveState,
} from "@web-games/solitaire-core";
import { describe, expect, it, vi } from "vitest";
import { createStuckChecker, type WorkerLike } from "../src/game/stuckChecker";
import { answerRequest, type SolveRequest, type SolveResponse } from "../src/game/stuckSolve";

const fresh = (seed: number) => newGame({ options: freecellOptions(), seed });

/** A worker that answers on demand, so a test decides when (and whether) a reply arrives. */
const fakeWorker = () => {
  const requests: SolveRequest[] = [];
  const worker: WorkerLike & { terminated: boolean } = {
    terminated: false,
    onmessage: null,
    onerror: null,
    postMessage: (message) => void requests.push(message),
    terminate() {
      worker.terminated = true;
    },
  };
  const reply = (request: SolveRequest): void =>
    worker.onmessage?.({ data: answerRequest(request) as SolveResponse });
  return { worker, requests, reply };
};

describe("the worker's answer", () => {
  it("is the solver's answer, tagged with the request id", () => {
    const state = fresh(1);
    const response = answerRequest({ id: 7, state, budget: STUCK_BUDGET });
    expect(response.id).toBe(7);
    expect(response.result).toEqual(solveState(state, { budget: STUCK_BUDGET }));
  });

  it("survives a structured clone, which is how a worker receives it", () => {
    const state = fresh(2);
    const request = structuredClone({ id: 1, state, budget: 2000 } satisfies SolveRequest);
    expect(answerRequest(request).result.status).toBe(solveState(state, { budget: 2000 }).status);
  });
});

describe("the stuck checker with a worker", () => {
  it("posts the position with a budget and resolves with the worker's answer", async () => {
    const { worker, requests, reply } = fakeWorker();
    const checker = createStuckChecker({ createWorker: () => worker });
    const state = fresh(1);
    const answer = checker.solve(state);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.budget).toBe(STUCK_BUDGET);
    reply(requests[0] as SolveRequest);
    expect((await answer)?.status).toBe(solveState(state, { budget: STUCK_BUDGET }).status);
  });

  it("resolves null when the request is cancelled, and keeps the worker", async () => {
    const { worker, requests, reply } = fakeWorker();
    const checker = createStuckChecker({ createWorker: () => worker });
    const answer = checker.solve(fresh(1));
    checker.cancel();
    expect(worker.terminated).toBe(false);
    expect(await answer).toBeNull();
    reply(requests[0] as SolveRequest);
  });

  it("reuses one worker across cancels and newer positions", async () => {
    let made = 0;
    const handle = fakeWorker();
    const checker = createStuckChecker({
      createWorker: () => {
        made += 1;
        return handle.worker;
      },
    });
    for (let seed = 1; seed <= 5; seed++) {
      void checker.solve(fresh(seed));
      checker.cancel();
    }
    const last = checker.solve(fresh(6));
    handle.reply(handle.requests[handle.requests.length - 1] as SolveRequest);
    expect(await last).not.toBeNull();
    expect(made).toBe(1);
    expect(handle.requests).toHaveLength(6);
    expect(handle.worker.terminated).toBe(false);
  });

  it("drops a stale answer when a newer position was asked about, but remembers it", async () => {
    const { worker, requests, reply } = fakeWorker();
    const checker = createStuckChecker({ createWorker: () => worker });
    const first = checker.solve(fresh(1));
    const second = checker.solve(fresh(2));
    expect(requests).toHaveLength(2);
    expect(worker.terminated).toBe(false);
    expect(await first).toBeNull();
    // The worker answers the old request first: it is not delivered as the new answer...
    reply(requests[0] as SolveRequest);
    let delivered = false;
    void second.then(() => {
      delivered = true;
    });
    await Promise.resolve();
    expect(delivered).toBe(false);
    // ...and the new one still gets its own.
    reply(requests[1] as SolveRequest);
    expect(await second).not.toBeNull();
    // The stale answer was kept: asking about that position again needs no new request.
    expect(await checker.solve(fresh(1))).not.toBeNull();
    expect(requests).toHaveLength(2);
  });

  it("terminates the worker on dispose", async () => {
    const { worker } = fakeWorker();
    const checker = createStuckChecker({ createWorker: () => worker });
    const answer = checker.solve(fresh(1));
    checker.dispose();
    expect(worker.terminated).toBe(true);
    expect(await answer).toBeNull();
  });

  it("gives up on a request the worker never answers, replaces the worker and carries on", async () => {
    const workers: ReturnType<typeof fakeWorker>[] = [];
    let fire: () => void = () => undefined;
    const checker = createStuckChecker({
      createWorker: () => {
        const next = fakeWorker();
        workers.push(next);
        return next.worker;
      },
      timeoutMs: 5000,
      clock: (run, ms) => {
        expect(ms).toBe(5000);
        fire = run;
        return () => {
          fire = () => undefined;
        };
      },
    });
    const hung = checker.solve(fresh(1));
    expect(workers).toHaveLength(1);
    fire();
    expect(await hung).toBeNull();
    expect(workers[0]?.worker.terminated).toBe(true);
    const next = checker.solve(fresh(2));
    expect(workers).toHaveLength(2);
    workers[1]?.reply(workers[1].requests[0] as SolveRequest);
    expect(await next).not.toBeNull();
    // An answer in time cancels the timer.
    fire();
    expect(workers[1]?.worker.terminated).toBe(false);
  });

  it("answers a position it has already solved without asking again", async () => {
    const { worker, requests, reply } = fakeWorker();
    const checker = createStuckChecker({ createWorker: () => worker });
    const state = fresh(3);
    const first = checker.solve(state);
    reply(requests[0] as SolveRequest);
    await first;
    expect(await checker.solve(state)).not.toBeNull();
    expect(requests).toHaveLength(1);
  });

  it("falls back to a chunked run when the worker fails", async () => {
    const { worker, requests } = fakeWorker();
    const timers: Array<() => void> = [];
    const checker = createStuckChecker({
      createWorker: () => worker,
      defer: (run) => {
        timers.push(run);
        return () => undefined;
      },
    });
    const state = fresh(1);
    const answer = checker.solve(state);
    expect(requests).toHaveLength(1);
    worker.onerror?.(new Error("blocked"));
    expect(worker.terminated).toBe(true);
    while (timers.length > 0) (timers.shift() as () => void)();
    expect((await answer)?.status).toBe(solveState(state, { budget: STUCK_BUDGET }).status);
  });
});

describe("the stuck checker without a worker", () => {
  it("runs the search in slices, one attempt per tick, so input is never blocked", async () => {
    const ticks: Array<() => void> = [];
    const checker = createStuckChecker({
      createWorker: () => null,
      defer: (run) => {
        ticks.push(run);
        return () => undefined;
      },
      budget: 600,
    });
    // A deal the budget cannot finish keeps trying every configuration, one per tick.
    const state = newGame({ options: klondikeOptions(3), seed: 12 });
    let done = false;
    const answer = checker.solve(state).then((result) => {
      done = true;
      return result;
    });
    expect(done).toBe(false);
    expect(ticks).toHaveLength(1);
    let slices = 0;
    while (ticks.length > 0 && !done) {
      (ticks.shift() as () => void)();
      slices += 1;
      await Promise.resolve();
    }
    expect((await answer)?.status).toBe(solveState(state, { budget: 600 }).status);
    expect(slices).toBeGreaterThanOrEqual(1);
  });

  it("cancels a slice that has not run yet", async () => {
    const stop = vi.fn();
    const checker = createStuckChecker({
      createWorker: () => null,
      defer: () => stop,
    });
    const answer = checker.solve(fresh(1));
    checker.cancel();
    expect(stop).toHaveBeenCalled();
    expect(await answer).toBeNull();
  });
});
