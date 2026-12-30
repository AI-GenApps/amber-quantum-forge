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
import { play } from "./phones.mjs";

function network(on) {
  console.log("Network", on);
  const state = on ? "enable" : "disable";
  console.log(shell("svc", "wifi", state));
  console.log(
    shell(`if [ -d /sys/class/net/eth0 ]; then ip link set eth0 ${on ? "up" : "down"}; fi`),
  );
  console.log(shell("ip -br addr || ip addr"));
}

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
  await background();
  start();
  await checkRoom(room);
  shell("am", "force-stop", app);
  start();
  await checkRoom(room);
  const time = await evaluate("performance.timeOrigin");
  try {
    network(false);
    await until("page reconnecting", () => evaluate("!!document.querySelector('.tv-retry')"), 9000);
  } finally {
    network(true);
  }
  await checkRoom(room);
  if ((await evaluate("performance.timeOrigin")) !== time) throw Error("Short drop reloaded page");
  console.log("PASS short drop");
}

async function run() {
  key("HOME");
  await sleep(3500);
  await capture("home-screen");
  if (!ui().includes("Thumbfoolery")) {
    key("ALL_APPS");
    await sleep(2000);
    await capture("apps");
    key("HOME");
  }
  start();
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
    network(false);
    await sleep(15500);
    await until("native offline with focused retry", () => {
      const xml = ui();
      return (
        xml.includes("No internet connection") && /text="Try again"[^>]*focused="true"/.test(xml)
      );
    });
    await capture("offline");
  } finally {
    network(true);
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
