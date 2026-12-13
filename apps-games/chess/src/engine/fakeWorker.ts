import type { EngineWorkerLike } from "./engineClient";

/** A scripted stand-in for the engine Worker: records what the client sends, emits what a test says. */
export class FakeWorker implements EngineWorkerLike {
  readonly sent: string[] = [];
  terminated = false;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onmessageerror: ((event: unknown) => void) | null = null;
  postMessage(message: string): void {
    this.sent.push(message);
  }
  terminate(): void {
    this.terminated = true;
  }
  emit(...lines: string[]): void {
    for (const line of lines) this.onmessage?.({ data: line });
  }
  get searches(): string[][] {
    const groups: string[][] = [];
    for (const line of this.sent) {
      if (line === "stop") groups.push([line]);
      else groups.at(-1)?.push(line);
    }
    return groups.filter((group) => group.some((line) => line.startsWith("go ")));
  }
}
