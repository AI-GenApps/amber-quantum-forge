/** True in every portal build, false in the default build. A constant in each build, so dead branches are dropped. */
export const PORTAL_BUILD: boolean = import.meta.env.PORTAL !== undefined;
