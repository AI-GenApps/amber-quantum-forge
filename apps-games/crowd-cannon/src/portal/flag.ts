/** True in every portal build, false in the default build. A constant in each build, so dead branches are dropped. */
export const PORTAL_BUILD: boolean = import.meta.env.PORTAL !== undefined;

/**
 * Whether the Escape key does anything. Everywhere but Playgama it pauses and closes the pause sheet
 * (YouTube Playables wants Escape to close a dialog); Playgama rule 1.5.2 asks games to ignore it.
 */
export const ESCAPE_ENABLED: boolean = import.meta.env.PORTAL !== "playgama";
