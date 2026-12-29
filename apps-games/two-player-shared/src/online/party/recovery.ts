import { grace } from "@repo/duo-protocol/party";
export class RecoveryWindow {
  private deadline = 0;
  private attempt = 0;
  private stable = 0;
  get exhausted() {
    return !this.stable && this.deadline > 0 && performance.now() >= this.deadline;
  }
  lost(admitted: boolean) {
    clearTimeout(this.stable);
    this.stable = 0;
    this.deadline ||= performance.now() + (admitted ? grace : 30000);
  }
  reset() {
    this.deadline = this.attempt = 0;
    clearTimeout(this.stable);
    this.stable = 0;
  }
  healthy(connected = true) {
    if (!connected) {
      clearTimeout(this.stable);
      this.stable = 0;
      return;
    }
    if (!this.deadline || this.stable || this.exhausted) return;
    this.stable = window.setTimeout(() => this.reset(), 5000);
  }
  delay(admitted: boolean) {
    this.lost(admitted);
    const now = performance.now();
    const delay =
      Math.min(12000, 500 * 2 ** Math.min(this.attempt++, 5)) * (1 + Math.random() * 0.25);
    return this.exhausted ? null : Math.min(delay, this.deadline - now);
  }
}
