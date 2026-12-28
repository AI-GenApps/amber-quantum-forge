export type Path = "unknown" | "direct" | "relay";
export async function selectedPath(pc: RTCPeerConnection): Promise<Path> {
  try {
    const report = await pc.getStats();
    let selected: string | undefined;
    report.forEach((entry) => {
      if (entry.type === "transport") selected = entry.selectedCandidatePairId;
    });
    const pair = selected && report.get(selected);
    if (!pair) return "unknown";
    const candidates = [report.get(pair.localCandidateId), report.get(pair.remoteCandidateId)];
    if (candidates.some((c) => c?.candidateType === "relay")) return "relay";
    return candidates.every((c) => c?.candidateType) ? "direct" : "unknown";
  } catch {
    return "unknown";
  }
}
export function developerMode() {
  if (!import.meta.env.DEV && import.meta.env.MODE !== "staging") return false;
  try {
    return sessionStorage.getItem("duo.developerMode") === "true";
  } catch {
    return false;
  }
}
export class Diagnostics {
  private start = performance.now();
  private first = true;
  private path: Path = "unknown";
  private connectMs = 0;
  private bytes = 0;
  private queued = 0;
  private drops = 0;
  private restarts = 0;
  paired() {
    if (this.first) this.start = performance.now();
  }
  async opened(pc: RTCPeerConnection) {
    if (this.first) this.connectMs = Math.round(performance.now() - this.start);
    else this.restarts++;
    this.first = false;
    this.path = await selectedPath(pc);
  }
  send(size: number, buffer: number, drop: boolean) {
    this.queued = Math.max(buffer, this.queued);
    if (drop) this.drops++;
    else this.bytes += size;
  }
  summary() {
    return [
      this.path,
      this.connectMs + " ms to connect",
      Math.ceil(this.bytes / 1024) + " KiB sent",
      this.queued + " B peak queue",
      this.drops + " skipped",
      this.restarts + " reconnects",
    ].join(" · ");
  }
}
