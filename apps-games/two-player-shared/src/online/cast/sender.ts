import { response } from "./protocol";
export type Device = { available: boolean; name?: string };
export type Sender = {
  watch: (fn: (value: Device) => void) => () => void;
  choose: () => Promise<void>;
  send: (data: string) => Promise<void>;
  stop: () => Promise<void>;
};
let receive: ((raw: string) => void) | undefined;
export const message = (raw: string) => receive?.(raw);
export function pairingCode(sender: Sender, signal: AbortSignal) {
  const request = crypto.randomUUID();
  return new Promise<string | null>((resolve, reject) => {
    const done = (code?: string | null) => {
      clearInterval(timer);
      signal.removeEventListener("abort", cancel);
      receive = undefined;
      if (code !== undefined) resolve(code);
      else reject(Error("Cast pairing interrupted"));
    };
    const cancel = () => done();
    const until = Date.now() + 15000;
    const poll = () => {
      if (signal.aborted || Date.now() >= until) return cancel();
      void sender.send(JSON.stringify({ request })).catch(() => console.warn("Retrying Cast"));
    };
    const timer = setInterval(poll, 750);
    receive = (raw) => {
      const code = response(raw, request, Date.now());
      if (code !== undefined) done(code);
    };
    signal.addEventListener("abort", cancel);
    poll();
  });
}

export function button(device: Device | undefined, connecting: boolean) {
  if (connecting) return "Connecting…";
  if (device?.name) return "Stop casting";
  if (device?.available) return "Cast";
  return null;
}
