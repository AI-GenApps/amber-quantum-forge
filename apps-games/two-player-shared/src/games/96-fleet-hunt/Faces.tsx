import type { Seat } from "@web-games/two-player-core";
import type { FleetHuntView } from "@web-games/two-player-core/games/96-fleet-hunt";
import { fill } from "../../i18n";
import type { FleetLayout } from "./layout";
import { text } from "./messages";
import { Sea } from "./Sea";

/** The half that must show nothing while the rival plays. No grid, no fleet, no shot. */
export function Cover({ seat, layout, name }: { seat: Seat; layout: FleetLayout; name: string }) {
  return (
    <div
      class="fh-cover"
      data-testid={`fh-cover-${seat}`}
      style={{ top: `${layout.gridTop}px`, height: `${layout.gridSize}px` }}
    >
      <p class="fh-cover__big">{text.lookAway}</p>
      <p class="fh-cover__small">{fill(text.playing, { name })}</p>
    </div>
  );
}

/** Your own fleet, while the bot places: nothing to do but wait. */
export function Waiting({
  seat,
  view,
  layout,
}: {
  seat: Seat;
  view: FleetHuntView;
  layout: FleetLayout;
}) {
  return (
    <div class="fh-wait" data-testid={`fh-wait-${seat}`}>
      <div class="fh__abs" style={{ left: `${layout.gridLeft}px`, top: `${layout.gridTop}px` }}>
        <Sea
          kind="own"
          seat={seat}
          cell={layout.cell}
          fleet={view.fleet}
          shots={view.incoming}
          animate={false}
          testId={`fh-sea-${seat}`}
        />
      </div>
    </div>
  );
}

/** The bot's half: it shows no board, only how the bot is doing. */
export function BotPanel({
  seat,
  view,
  layout,
}: {
  seat: Seat;
  view: FleetHuntView;
  layout: FleetLayout;
}) {
  return (
    <div
      class="fh-bot"
      data-testid={`fh-bot-${seat}`}
      style={{ top: `${layout.gridTop}px`, height: `${layout.gridSize}px` }}
    >
      <p class="fh-bot__big">{view.phase === "placement" ? text.hiding : text.hunting}</p>
      <p class="fh-bot__small" data-testid={`fh-bot-count-${seat}`}>
        {fill(text.botSunk, { count: view.sunk.length })}
      </p>
    </div>
  );
}
