import type { Routes } from "../../src/app/routes";

export type RouteSpec = {
  [K in keyof Routes]: { name: K } & (undefined extends Routes[K]
    ? { params?: Routes[K] }
    : { params: Routes[K] });
}[keyof Routes];
