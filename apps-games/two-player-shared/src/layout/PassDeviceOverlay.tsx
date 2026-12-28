import type { Seat } from "@web-games/two-player-core";
import { seatName } from "../shell/seats";

export interface PassDeviceOverlayProps {
  /** The seat the device is being handed to. */
  to: Seat;
  onReady(): void;
}

/**
 * Covers the whole play area while the device changes hands in a game with hidden information.
 * Nothing of the board shows. The receiving player taps their half to continue; the other half
 * tells the player who just moved to hand the device over.
 */
export function PassDeviceOverlay({ to, onReady }: PassDeviceOverlayProps) {
  const half = (seat: Seat) =>
    seat === to ? (
      <div class={`duo-pass__half duo-pass__half--${seat}`}>
        <div class={`duo-face duo-face--${seat}`}>
          <p class="duo-pass__title">{seatName(seat)}, your turn</p>
          <button
            type="button"
            class="duo-pass__ready"
            data-testid="pass-device-ready"
            onClick={onReady}
          >
            Tap when you hold the device
          </button>
        </div>
      </div>
    ) : (
      <div class={`duo-pass__half duo-pass__half--${seat}`}>
        <div class={`duo-face duo-face--${seat}`}>
          <p class="duo-pass__title">Pass the device to {seatName(to)}</p>
          <p class="duo-pass__hint">Hand it over, then look away.</p>
        </div>
      </div>
    );
  return (
    <div
      class="duo-pass"
      role="dialog"
      aria-modal="true"
      aria-label="Pass the device"
      data-testid="pass-device"
      data-to={to}
    >
      {half("p2")}
      {half("p1")}
    </div>
  );
}
