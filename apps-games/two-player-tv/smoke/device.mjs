import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

export const origin = "https://duo-pilot-staging.apis.workers.dev";
export const app = "app.w3dev.twoplayer.tv.staging.debug";
const adb = (...args) => execFileSync("adb", args, { timeout: 15000, maxBuffer: 12000000 });
export const shell = (...args) =>
  adb("shell", ...args)
    .toString()
    .trim();
export const key = (name) => shell("input", "keyevent", `KEYCODE_${name}`);
export const ui = () => shell("uiautomator dump /sdcard/ui.xml >/dev/null && cat /sdcard/ui.xml");

export async function capture(name) {
  await sleep(650);
  const png = adb("exec-out", "screencap", "-p");
  writeFileSync(`screens/${name}.png`, png);
  if (png.readUInt32BE(16) !== 1920 || png.readUInt32BE(20) !== 1080) throw Error("Expected 1080p");
  console.log("Captured", name);
}

export async function until(label, check, ms = 25000) {
  const end = Date.now() + ms;
  let last;
  do {
    try {
      const result = await check();
      if (result) {
        console.log("PASS", label);
        return result;
      }
    } catch (error) {
      last = error;
    }
    await sleep(400);
  } while (Date.now() < end);
  throw Error(`Timeout: ${label}`, { cause: last });
}

async function targets() {
  const pid = shell("pidof", app);
  adb("forward", "tcp:9222", `localabstract:webview_devtools_remote_${pid}`);
  const res = await fetch("http://127.0.0.1:9222/json/list", { signal: AbortSignal.timeout(2000) });
  return (await res.json()).filter((t) => t.url === `${origin}/tv`);
}

export async function evaluate(expression) {
  const [target] = await targets();
  if (!target) return;
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  let timer;
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(Error("CDP timed out")), 3000);
    socket.onopen = () =>
      socket.send(
        JSON.stringify({
          id: 1,
          method: "Runtime.evaluate",
          params: { expression, returnByValue: true },
        }),
      );
    socket.onmessage = ({ data }) => {
      const reply = JSON.parse(data);
      if (reply.id !== 1) return;
      if (reply.error || reply.result.exceptionDetails) reject(Error("CDP evaluation failed"));
      else resolve(reply.result.result.value);
    };
    socket.onclose = () => reject(Error("DevTools closed"));
    socket.onerror = () => reject(Error("DevTools unavailable"));
  }).finally(() => {
    socket.close();
    clearTimeout(timer);
  });
}

export function start() {
  console.log(
    shell(
      "am",
      "start",
      "-W",
      "-a",
      "android.intent.action.MAIN",
      "-c",
      "android.intent.category.LEANBACK_LAUNCHER",
      "-n",
      `${app}/app.w3dev.twoplayer.tv.TvActivity`,
    ),
  );
}
export const code = `document.querySelector('.tv-qr img')?.naturalWidth && document.querySelector('.tv-qr b')?.textContent.replace(/\\s/g,'')`;
export const pairing = () =>
  until("pairing code", async () => {
    const value = await evaluate(code);
    return /^[A-Z0-9]{6}$/.test(value) && value;
  });
export const chess = () =>
  until("live Chess", () =>
    evaluate(
      `document.querySelector('.tv-split[data-game="chess"] .public-board')?.offsetWidth && !document.querySelector('.tv-retry') && JSON.parse(localStorage.getItem('duo.tv')).room`,
    ),
  );
export async function background() {
  key("HOME");
  await until(
    "background WebView closed",
    async () =>
      !shell("cat /proc/net/unix").includes(`webview_devtools_remote_${shell("pidof", app)}`) ||
      (await targets()).length === 0,
  );
}
