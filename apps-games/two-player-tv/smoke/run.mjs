import { setTimeout as sleep } from "node:timers/promises";
import {
  app,
  background,
  capture,
  chess,
  evaluate,
  key,
  pairing,
  shell,
  start,
  ui,
  until,
} from "./device.mjs";
import { network } from "./network.mjs";
import { play } from "./phones.mjs";

async function checkRoom(expected) {
  if ((await chess()) !== expected) throw Error("Room changed");
}

async function game(room) {
  key("BACK");
  await until("Back prompts", () =>
    evaluate(
      "document.querySelector('button')?.textContent==='Cancel' && document.body.innerText.includes('Confirm leave')",
    ),
  );
  await capture("leave-confirm");
  key("BACK");
  await until("Back cancels", () =>
    evaluate("document.querySelector('button')?.textContent==='Leave TV'"),
  );
  await checkRoom(room);
  await sleep(2000);
  await capture("chess-playing");
  await background();
  start();
  await checkRoom(room);
  shell("am", "force-stop", app);
  start();
  await checkRoom(room);
  const time = await evaluate("performance.timeOrigin");
  try {
    await network(false);
    await until("page reconnecting", () => evaluate("!!document.querySelector('.tv-retry')"), 9000);
  } finally {
    await network(true);
  }
  await checkRoom(room);
  if ((await evaluate("performance.timeOrigin")) !== time) throw Error("Short drop reloaded page");
  console.log("PASS short drop");
}

async function run() {
  key("HOME");
  await sleep(3500);
  key("ALL_APPS");
  await sleep(2000);
  for (let i = 0; i < 10; i++) {
    const xml = ui();
    if (/<node [^>]*(?:Thumbfoolery[^>]*focused="true"|focused="true"[^>]*Thumbfoolery)/.test(xml))
      break;
    key("DPAD_RIGHT");
  }
  await capture("home-screen");
  key("DPAD_CENTER");
  await until("Leanback launcher opened TV app", () =>
    shell("dumpsys window | grep mCurrentFocus").includes(app),
  );
  const first = await pairing();
  key("DPAD_LEFT");
  await until("New code focused", () =>
    evaluate("document.activeElement?.textContent==='New code'"),
  );
  await capture("connect");
  key("DPAD_CENTER");
  await until("OK renewed code", async () => (await pairing()) !== first);
  key("BACK");
  await until(
    "Back exits",
    () =>
      !shell("dumpsys activity activities | grep mResumedActivity || true").includes(app) &&
      !shell("dumpsys window | grep mCurrentFocus").includes(app),
  );
  start();
  await pairing();
  await play(game);
  await pairing();
  try {
    await network(false);
    await sleep(15500);
    await until("native offline with focused retry", () => {
      const xml = ui();
      return (
        xml.includes("No internet connection") && /text="Try again"[^>]*focused="true"/.test(xml)
      );
    });
    await capture("offline");
  } finally {
    await network(true);
  }
  await pairing();
}

try {
  await run();
} catch (error) {
  await capture("failure");
  console.log(shell("dumpsys window | grep mCurrentFocus"));
  throw error;
}
