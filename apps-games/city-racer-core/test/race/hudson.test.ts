import { describe } from "vitest";
import { checkRoute } from "./routes";
import { hudson } from "./run";

describe("races on this route", () => checkRoute(hudson));
