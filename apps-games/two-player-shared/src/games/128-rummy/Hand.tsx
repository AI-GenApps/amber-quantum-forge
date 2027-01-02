import { isRun } from "@web-games/two-player-core/games/128-rummy";
import type { ComponentChildren } from "preact";
import { text } from "./messages";

/** Groups on light strips with their word, then any cards outside a group. */
export function Hand({
  groups,
  loose,
  card,
}: {
  groups: readonly number[][];
  loose?: readonly number[];
  card(id: number, group: "inRun" | "inSet" | "isLoose"): ComponentChildren;
}) {
  return (
    <>
      {groups.map((group) => {
        const run = isRun(group);
        return (
          <fieldset key={group.join()} class="rm-group" aria-label={run ? text.run : text.set}>
            <span class="rm-cards">{group.map((id) => card(id, run ? "inRun" : "inSet"))}</span>
            <small aria-hidden="true">{run ? text.run : text.set}</small>
          </fieldset>
        );
      })}
      {loose && loose.length > 0 && (
        <span class="rm-cards">{loose.map((id) => card(id, "isLoose"))}</span>
      )}
    </>
  );
}
