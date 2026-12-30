import { render } from "preact";
import { castId } from "../../two-player-shared/src/online/cast/config";
import { namespace, request } from "../../two-player-shared/src/online/cast/protocol";
import { connect, type Display } from "./connect";
import { Room } from "./Room";

interface Receiver {
  addCustomMessageListener(
    ns: string,
    fn: (event: { senderId: string; data: unknown }) => void,
  ): void;
  addEventListener(type: string, fn: () => void): void;
  sendCustomMessage(ns: string, sender: string, data: object): void;
  start(options: object): void;
  stop(): void;
}
declare const cast: {
  framework: {
    CastReceiverContext: { getInstance(): Receiver };
    system: { EventType: { SHUTDOWN: string }; MessageType: { JSON: string } };
  };
};
const root = document.getElementById("app")!;
function start() {
  const { CastReceiverContext, system } = cast.framework;
  const context = CastReceiverContext.getInstance();
  let state: Display = {};
  let closing = false;
  const leave = connect(
    (next) => {
      state = next;
      render(
        <main class="tv">
          {next.frame ? <Room frame={next.frame} leave={leave} /> : <p>Connecting to your room…</p>}
          {next.retry && <span class="tv-retry">Reconnecting…</span>}
        </main>,
        root,
      );
    },
    () => {
      render(null, root);
      if (!closing) context.stop();
    },
  );
  context.addCustomMessageListener(namespace, ({ senderId, data }) => {
    const id = request(data);
    if (id && state.frame) {
      context.sendCustomMessage(namespace, senderId, { request: id });
      return;
    }
    if (id && state.code && state.until && state.until > Date.now())
      context.sendCustomMessage(namespace, senderId, {
        request: id,
        code: state.code,
        until: state.until,
      });
  });
  context.addEventListener(system.EventType.SHUTDOWN, () => {
    closing = true;
    leave();
  });
  context.start({
    disableIdleTimeout: true,
    customNamespaces: { [namespace]: system.MessageType.JSON },
  });
}
if (castId && Number(navigator.userAgent.match(/Chrome\/(\d+)/)?.[1]) >= 94) {
  render(<p>Starting Thumbfoolery…</p>, root);
  const script = document.createElement("script");
  script.src = "https://www.gstatic.com/cast/sdk/libs/caf_receiver/v3/cast_receiver_framework.js";
  script.onload = start;
  script.onerror = () =>
    render(<p>Couldn’t load Cast. Check your connection and try again.</p>, root);
  document.head.append(script);
}
