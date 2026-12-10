import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createGame, START_FEN, WHITE } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import { applyQaParams } from "../../src/qa/devParams";
import { controllerFor, open, playSan } from "./driver";
import { EVIDENCE_DIR } from "./paths";
import { MOVE_SCRIPTS, QA_SCRIPTS } from "./qaScripts";

const checklist = readFileSync(join(EVIDENCE_DIR, "qa-checklist.md"), "utf8");

describe("owner QA scripts reach the endings the checklist promises", () => {
  for (const script of QA_SCRIPTS) {
    it(`${script.name}: ${script.moves}`, async () => {
      const services = await open();
      let resume = null;
      if (script.fen !== null) {
        const query = `?qa=fen:${script.fen.replaceAll(" ", "_")}`;
        expect(await applyQaParams(services, query)).toBe(true);
        resume = services.state.save.get().game;
        expect(resume?.initialFen).toBe(script.fen);
      }
      const controller = controllerFor(services, "pass", null, WHITE, 1, resume);
      await controller.start();
      for (const san of script.moves.split(" ")) {
        expect(controller.view.get().finished, `before ${san}`).toBeNull();
        await playSan(controller, san);
      }
      const finished = controller.view.get().finished;
      expect(finished).toMatchObject({ token: script.token, reason: script.reason, rated: false });
      expect(services.state.save.get().game).toBeNull();
      expect(services.state.save.get().history[0]?.result).toBe(script.token);
    });

    it(`${script.name} is written in qa-checklist.md`, () => {
      expect(checklist).toContain(script.moves);
      if (script.fen !== null) expect(checklist).toContain(script.fen.replaceAll(" ", "_"));
    });
  }

  for (const script of MOVE_SCRIPTS) {
    it(`${script.name}: ${script.moves}`, async () => {
      const services = await open();
      const controller = controllerFor(services, "pass", null, WHITE, 1);
      await controller.start();
      for (const san of script.moves.split(" ")) await playSan(controller, san);
      const sans = controller.view.get().sans;
      for (const wanted of script.expect) expect(sans).toContain(wanted);
      expect(checklist).toContain(script.moves);
      const replay = createGame(START_FEN);
      for (const san of script.moves.split(" ")) expect(replay.play(san).ok, san).toBe(true);
    });
  }
});
