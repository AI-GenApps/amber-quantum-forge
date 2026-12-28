import type { Seat } from "@repo/duo-protocol";
export class Timing {
  private samples: { rtt: number; offset: number }[] = [];
  get best() {
    return this.samples.reduce((a, b) => (a.rtt < b.rtt ? a : b), { rtt: Infinity, offset: 0 });
  }
  get synced() {
    return this.samples.length >= 3;
  }
  record(sent: number, remote: number, now: number) {
    const rtt = now - sent;
    if (rtt < 0 || rtt > 2000) return;
    this.samples.push({ rtt, offset: remote - (sent + now) / 2 });
    if (this.samples.length > 8) this.samples.shift();
  }
}
export class TapQueue {
  private taps = new Map<Seat, number>();
  enqueue(seat: Seat, at: number, now: number) {
    if (at < now - 145 || at > now + 40 || this.taps.has(seat)) return false;
    this.taps.set(seat, at + 150);
    return true;
  }
  flush(now: number, apply: (seat: Seat) => void) {
    for (const [seat, due] of this.taps) {
      if (due > now) continue;
      this.taps.delete(seat);
      apply(seat);
    }
  }
  clear() {
    this.taps.clear();
  }
}
