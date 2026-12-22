import {
  QUESTION_COUNT,
  QUESTION_LABELS,
  ROSTER,
} from "@web-games/two-player-core/games/97-animal-quiz";
import { render as mount } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";
import type { GameEntry, SeatProps } from "../../catalog";
import { AnimalArt, DRAWINGS, habitatOf } from "./AnimalArt";
import { AnimalSeat, faceOf, statusText } from "./AnimalSeat";
import { game } from "./index";
import { aqLayout, CARDS, cardOrigin, positionAt, sheetOrigin } from "./layout";

const entry: GameEntry = {
  id: 97,
  slug: "animal-quiz",
  name: "Animal Quiz",
  archetype: "OT",
  minTouchPoints: 1,
  hasBot: true,
  batch: 3,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

type Seat = "p1" | "p2";
let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

/** Everything that changes state runs inside act(): Preact flushes state and effects on exit. */
const wait = (ms = 30): Promise<void> =>
  act(async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, ms));
  });
const runFrames = (count: number): void => {
  void act(() => {
    app?.frames(count);
  });
};
const click = (el: Element | null | undefined): void => {
  if (!el) throw new Error("element not found");
  void act(() => {
    (el as HTMLElement).click();
  });
};
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): HTMLElement[] => [
  ...(app?.host.querySelectorAll<HTMLElement>(selector) ?? []),
];
const layout = aqLayout({ width: 390, height: 380 });
const animalId = (name: string): number => ROSTER.findIndex((a) => a.name === name);

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: Parameters<typeof mountApp>[0] = {},
): Promise<Harness> => {
  app = await mountApp({ games: [entry], ...options });
  app.services.router.push("play", { slug: "animal-quiz", mode, level, seed: 5 });
  for (let i = 0; i < 20 && !q("match"); i += 1) await settle();
  await settle();
  runFrames(200);
  await wait();
  return app;
};

const face = (seat: Seat): string | undefined => q(`aq-${seat}`)?.dataset.face;
const ready = async (): Promise<void> => {
  click(q("pass-device-ready"));
  await wait();
};

/** happy-dom has no layout: give the seat's zone the real seat size so its touches mirror. */
const fire = (seat: Seat, type: string, point: [number, number], id = 1): void => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error("no zone");
  zone.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 390, bottom: 380, width: 390, height: 380, x: 0, y: 0 }) as DOMRect;
  void act(() => {
    zone.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: point[0],
        clientY: point[1],
      }),
    );
  });
};
/** A tap on the card of `animal`, as the zone of `seat` would receive it. */
const tapCard = async (seat: Seat, animal: number): Promise<void> => {
  const position = Number(q(`aq-card-${seat}-${animal}`)?.dataset.position);
  const at = cardOrigin(layout, position);
  const x = at.x + layout.cardW / 2;
  const y = at.y + layout.cardH / 2;
  const point: [number, number] = seat === "p1" ? [x, y] : [layout.width - x, layout.height - y];
  fire(seat, "pointerdown", point);
  fire(seat, "pointerup", point);
  await wait();
};
const pickAnimal = async (seat: Seat, name: string): Promise<void> => {
  await tapCard(seat, animalId(name));
  click(q(`aq-confirm-pick-${seat}`));
  await wait();
};
const askQuestion = async (seat: Seat, question: number): Promise<void> => {
  click(q(`aq-ask-${seat}`));
  await wait();
  click(q(`aq-q-${seat}-${question}`));
  await wait();
};

describe("97 Animal Quiz view: art and layout", () => {
  it("draws all 24 animals, each different, on a habitat tile", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const markups = new Set<string>();
    for (const animal of ROSTER) {
      expect(DRAWINGS[animal.name]).toBeTypeOf("function");
      void act(() => {
        mount(<AnimalArt name={animal.name} height={40} />, host);
      });
      const svg = host.querySelector("svg");
      expect(svg?.getAttribute("data-animal")).toBe(animal.name);
      expect(svg?.querySelectorAll("circle, ellipse, path, polygon, rect").length).toBeGreaterThan(
        5,
      );
      markups.add(svg?.innerHTML ?? "");
    }
    expect(markups.size).toBe(ROSTER.length);
    expect(Object.keys(DRAWINGS)).toHaveLength(24);
    expect(habitatOf("dolphin")).toBe("water");
    expect(habitatOf("eagle")).toBe("sky");
    expect(habitatOf("fox")).toBe("land");
  });

  it("fits 24 cards and an 18 question sheet in a seat, with big enough buttons", () => {
    expect(CARDS).toBe(24);
    const last = cardOrigin(layout, 23);
    expect(last.x + layout.cardW).toBeLessThanOrEqual(layout.width);
    expect(layout.barTop + layout.barH).toBeLessThanOrEqual(380);
    expect(layout.barH).toBeGreaterThanOrEqual(56);
    for (let position = 0; position < CARDS; position += 1) {
      const at = cardOrigin(layout, position);
      expect(positionAt(layout, { x: at.x + 3, y: at.y + 3 })).toBe(position);
    }
    expect(positionAt(layout, { x: 1, y: 1 })).toBeNull();
    expect(layout.sheetRowH).toBeGreaterThanOrEqual(48);
    const end = sheetOrigin(layout, QUESTION_COUNT - 1);
    expect(end.y + layout.sheetRowH).toBeLessThanOrEqual(380 - 16);
    expect(layout.sheetHeadH).toBeGreaterThanOrEqual(44);
  });

  it("chooses a face from who is acting and who can look", () => {
    const base = { seat: "p1", mode: "friend", isBot: false } as const;
    const v = (patch: object) => ({ phase: "pick", turn: "p1", winner: null, ...patch }) as never;
    expect(faceOf({ ...base, view: v({}) })).toBe("pick");
    expect(faceOf({ ...base, view: v({ phase: "ask" }) })).toBe("ask");
    expect(faceOf({ ...base, view: v({ phase: "answered" }) })).toBe("answered");
    expect(faceOf({ ...base, view: v({ turn: "p2" }) })).toBe("cover");
    expect(faceOf({ ...base, mode: "bot", view: v({ turn: "p2" }) })).toBe("wait");
    expect(faceOf({ ...base, isBot: true, view: v({ turn: "p2" }) })).toBe("bot");
    expect(faceOf({ ...base, view: v({ phase: "over", winner: "p2" }) })).toBe("over");
  });
});

describe("97 Animal Quiz view: vs Friend", () => {
  it("keeps the shell's seat measure clean: no inner element answers to data-seat", async () => {
    await play("friend");
    for (const seat of ["p1", "p2"]) {
      expect(app?.host.querySelector(`[data-seat='${seat}']`)?.classList.contains("duo-seat")).toBe(
        true,
      );
    }
    expect(app?.host.querySelectorAll(".duo-zone [data-seat]").length).toBe(0);
  });

  it("shows the pick grid to the seat that starts and a cover to the other", async () => {
    await play("friend");
    expect(face("p1")).toBe("pick");
    expect(face("p2")).toBe("cover");
    expect(all("[data-testid^='aq-card-p1-']")).toHaveLength(24);
    expect(all("[data-testid^='aq-card-p2-']")).toHaveLength(0);
    expect(q("aq-cover-p2")?.textContent).toContain("Look away");
    expect(q("aq-status-p1")?.textContent).toContain("Pick a secret animal");
    expect(q("aq-confirm-pick-p1")?.getAttribute("disabled")).not.toBeNull();
    expect(app?.host.querySelector("[data-seat='p1'] .duo-face--p1 .aq")).not.toBeNull();
    expect(app?.host.querySelector("[data-seat='p2'] .duo-face--p2 .aq")).not.toBeNull();
  });

  it("marks a tapped card, then confirms it and hands the device over", async () => {
    await play("friend");
    await tapCard("p1", animalId("fox"));
    expect(q(`aq-card-p1-${animalId("fox")}`)?.dataset.state).toBe("chosen");
    expect(q("aq-status-p1")?.textContent).toContain("Confirm Fox?");
    await tapCard("p1", animalId("owl"));
    expect(q(`aq-card-p1-${animalId("fox")}`)?.dataset.state).toBe("open");
    expect(q(`aq-card-p1-${animalId("owl")}`)?.dataset.state).toBe("chosen");
    click(q("aq-confirm-pick-p1"));
    await wait();
    expect(q("pass-device")?.dataset.to).toBe("p2");
    expect(app?.audioPlayed).toContain("tap");
    await ready();
    expect(q("pass-device")).toBeNull();
    expect(face("p2")).toBe("pick");
    expect(face("p1")).toBe("cover");
  });

  it("never draws the rival's animal on a seat that is not acting", async () => {
    await play("friend");
    await pickAnimal("p1", "eagle");
    // Behind the hand-over cover and after it, the waiting half carries no animal names at all.
    await ready();
    const waiting = q("aq-p1")?.textContent ?? "";
    expect(waiting).not.toMatch(/Eagle|Fox|Owl/);
    expect(q("aq-p1")?.querySelector("svg")).toBeNull();
    await pickAnimal("p2", "frog");
    await ready();
    expect(face("p1")).toBe("ask");
    expect(face("p2")).toBe("cover");
    expect(q("aq-p2")?.textContent).not.toMatch(/Frog|Eagle/);
    expect(q("aq-secret-p1")?.dataset.animal).toBe("eagle");
    expect(q("aq-secret-p2")).toBeNull();
  });

  it("asks from a sheet of 18 questions, answers yes or no, and passes the turn on Done", async () => {
    await play("friend");
    await pickAnimal("p1", "eagle");
    await ready();
    await pickAnimal("p2", "frog");
    await ready();
    click(q("aq-ask-p1"));
    await wait();
    expect(all("[data-testid^='aq-q-p1-']")).toHaveLength(18);
    expect(q("aq-q-p1-0")?.textContent).toContain(QUESTION_LABELS[0]);
    click(q("aq-back-p1"));
    await wait();
    expect(q("aq-grid-p1")).not.toBeNull();
    // Can it fly? A frog cannot.
    await askQuestion("p1", 5);
    expect(face("p1")).toBe("answered");
    expect(q("aq-answer-p1")?.dataset.answer).toBe("no");
    expect(q("aq-answer-p1")?.textContent).toContain(QUESTION_LABELS[5]);
    const left = Number(q("aq-left-p1")?.textContent?.split(" ")[0]);
    expect(left).toBeLessThan(24);
    expect(all("[data-testid^='aq-mini-p1-'][data-state='out']").length).toBe(24 - left);
    expect(face("p2")).toBe("cover");
    click(q("aq-done-p1"));
    await wait();
    expect(q("pass-device")?.dataset.to).toBe("p2");
    await ready();
    expect(face("p2")).toBe("ask");
    expect(face("p1")).toBe("cover");
    // Has it feathers? An eagle has. A question asked once is crossed out the next time the seat opens the sheet.
    await askQuestion("p2", 7);
    expect(q("aq-answer-p2")?.dataset.answer).toBe("yes");
    click(q("aq-done-p2"));
    await wait();
    await ready();
    click(q("aq-ask-p1"));
    await wait();
    expect((q("aq-q-p1-5") as HTMLButtonElement).disabled).toBe(true);
    expect(q("aq-q-p1-5")?.dataset.answer).toBe("no");
    expect((q("aq-q-p1-6") as HTMLButtonElement).disabled).toBe(false);
  });

  it("confirms a guess with two buttons and ends the round on a right one", async () => {
    await play("friend");
    await pickAnimal("p1", "eagle");
    await ready();
    await pickAnimal("p2", "frog");
    await ready();
    click(q("aq-guess-p1"));
    await wait();
    expect(q("aq-status-p1")?.textContent).toContain("Tap your guess");
    await tapCard("p1", animalId("frog"));
    expect(q("aq-confirm-p1")).not.toBeNull();
    expect(q("aq-confirm-name-p1")?.textContent).toBe("Frog");
    click(q("aq-confirm-no-p1"));
    await wait();
    expect(q("aq-confirm-p1")).toBeNull();
    await tapCard("p1", animalId("frog"));
    click(q("aq-confirm-yes-p1"));
    await wait();
    expect(face("p1")).toBe("over");
    expect(face("p2")).toBe("over");
    expect(q("aq-reveal-mine-p1")?.dataset.animal).toBe("eagle");
    expect(q("aq-reveal-theirs-p1")?.dataset.animal).toBe("frog");
    expect(q("aq-reveal-mine-p2")?.dataset.animal).toBe("frog");
    expect(q("aq-status-p1")?.textContent).toContain("Red wins this round");
    expect(q("aq-status-p2")?.textContent).toContain("Red wins this round");
    expect(q("aq-reveal-p1")?.textContent).toContain("guessed Frog, right");
    expect(app?.audioPlayed).toContain("score");
  });

  it("loses the round on a wrong guess", async () => {
    await play("friend");
    await pickAnimal("p1", "eagle");
    await ready();
    await pickAnimal("p2", "frog");
    await ready();
    click(q("aq-guess-p1"));
    await wait();
    await tapCard("p1", animalId("duck"));
    click(q("aq-confirm-yes-p1"));
    await wait();
    expect(q("aq-status-p2")?.textContent).toContain("Blue wins this round");
    expect(q("aq-reveal-p1")?.textContent).toContain("guessed Duck, wrong");
  });

  it("takes the mirrored touches of the top seat", async () => {
    await play("friend");
    await pickAnimal("p1", "eagle");
    await ready();
    await tapCard("p2", animalId("snake"));
    expect(q(`aq-card-p2-${animalId("snake")}`)?.dataset.state).toBe("chosen");
    expect(q("aq-card-p1-0")).toBeNull();
    click(q("aq-confirm-pick-p2"));
    await wait();
    await ready();
    expect(face("p1")).toBe("ask");
    expect(q("aq-secret-p1")?.dataset.animal).toBe("eagle");
  });

  it("drops animations under reduced motion", async () => {
    await play("friend", null, { systemReducedMotion: () => true });
    expect(q("aq-p1")?.classList.contains("aq--still")).toBe(true);
  });
});

describe("97 Animal Quiz view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("plays the bot at level %i through the same actions", async (level) => {
    await play("bot", level);
    expect(face("p1")).toBe("pick");
    expect(face("p2")).toBe("bot");
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("pass-device")).toBeNull();
    await pickAnimal("p1", "eagle");
    expect(q("pass-device")).toBeNull();
    expect(face("p1")).toBe("wait");
    expect(q("aq-status-p1")?.textContent).toContain("Bot is choosing");
    for (let i = 0; i < 12 && face("p1") !== "ask"; i += 1) runFrames(60);
    await wait();
    expect(face("p1")).toBe("ask");
    // Nothing of the bot's animal or its candidates is on its half.
    expect(all("[data-testid^='aq-card-p2-']")).toHaveLength(0);
    expect(q("aq-secret-p2")).toBeNull();
    expect(q("aq-bot-p2")?.textContent).toContain("Bot's questions: 0 of 18");
    await askQuestion("p1", 9);
    expect(face("p1")).toBe("answered");
    click(q("aq-done-p1"));
    await wait();
    for (let i = 0; i < 14 && face("p1") !== "ask"; i += 1) runFrames(60);
    await wait();
    expect(face("p1")).toBe("ask");
    expect(q("aq-log-p1")).toBeNull();
    expect(q("aq-bot-p2")?.textContent).toMatch(/Bot's questions: [1-9]/);
  });

  it("shows what the bot asked about the player's animal while it plays", async () => {
    await play("bot", 2);
    await pickAnimal("p1", "tortoise");
    for (let i = 0; i < 12 && face("p1") !== "ask"; i += 1) runFrames(60);
    await wait();
    await askQuestion("p1", 0);
    click(q("aq-done-p1"));
    await wait();
    for (let i = 0; i < 14 && !q("aq-log-p1")?.textContent?.includes("Bot asked:"); i += 1) {
      runFrames(30);
      await wait();
    }
    expect(face("p1")).toBe("wait");
    expect(q("aq-log-p1")?.textContent).toMatch(/Bot asked: .*\? (Yes|No)/);
    expect(q("aq-status-p1")?.textContent).toContain("Bot is thinking");
    for (let i = 0; i < 14 && face("p1") !== "ask"; i += 1) runFrames(60);
    await wait();
    expect(face("p1")).toBe("ask");
  });
});

const stubProps = (
  view: object,
  patch: Partial<SeatProps<never>> = {},
  submit: (action: never) => boolean = () => true,
): SeatProps<never, never> =>
  ({
    seat: "p1",
    view,
    phase: "playing",
    mode: "friend",
    isBot: false,
    scores: { p1: 0, p2: 0 },
    submit,
    size: { width: 390, height: 380 },
    feel: { emit: vi.fn(), setLayout: vi.fn() } as never,
    reducedMotion: false,
    ...patch,
  }) as never;

const baseView = {
  you: "p1",
  firstSeat: "p1",
  turn: "p1",
  phase: "ask",
  layout: Array.from({ length: 24 }, (_, i) => i),
  secret: 3,
  rivalPicked: true,
  asked: [],
  askedOfMe: [],
  candidates: Array.from({ length: 24 }, (_, i) => i),
  guess: null,
  winner: null,
  reveal: null,
};

const host = (): HTMLElement => {
  const el = document.createElement("div");
  document.body.append(el);
  return el;
};

describe("97 Animal Quiz view: states", () => {
  it("dims the animals the answers ruled out and crosses out asked questions", async () => {
    const el = host();
    const view = {
      ...baseView,
      asked: [{ question: 5, answer: true }],
      candidates: [19, 21, 22, 23],
    };
    void act(() => {
      mount(<AnimalSeat {...stubProps(view)} />, el);
    });
    await wait();
    expect(el.querySelectorAll("[data-state='out']")).toHaveLength(20);
    expect(el.querySelectorAll("[data-state='open']")).toHaveLength(4);
    expect(el.querySelector("[data-testid='aq-status-p1']")?.textContent).toContain("4 left");
  });

  it("announces the round result from each side and names the bot", () => {
    const over = (winner: string) => ({ ...baseView, phase: "over", winner });
    const say = (view: object, mode: "friend" | "bot" = "friend") =>
      statusText(
        { view: view as never, seat: "p1", phase: "round-end", mode },
        "over",
        "browse",
        null,
      );
    expect(say(over("p1"))).toBe("Red wins this round");
    expect(say(over("p2"))).toBe("Blue wins this round");
    expect(say(over("p2"), "bot")).toBe("Bot wins this round");
  });

  it("covers the half in a friend match and shows the bot's panel with no secret", async () => {
    const el = host();
    void act(() => {
      mount(<AnimalSeat {...stubProps({ ...baseView, turn: "p2" })} />, el);
    });
    await wait();
    expect(el.querySelector("[data-testid='aq-cover-p1']")?.textContent).toContain(
      "Blue is playing",
    );
    expect(el.querySelector("svg")).toBeNull();
    const botEl = host();
    void act(() => {
      mount(
        <AnimalSeat
          {...stubProps({ ...baseView, you: "p2" }, { seat: "p2", isBot: true, mode: "bot" })}
        />,
        botEl,
      );
    });
    await wait();
    expect(botEl.querySelector("[data-testid='aq-bot-p2']")).not.toBeNull();
    expect(botEl.querySelector("[data-testid^='aq-secret-']")).toBeNull();
    expect(botEl.querySelector("[data-testid^='aq-card-']")).toBeNull();
  });
});
