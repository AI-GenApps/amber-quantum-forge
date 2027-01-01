import { describe } from "vitest";
import { checkRoute } from "./routes";
import { seaport } from "./run";

describe("races on this route", () => checkRoute(seaport));
