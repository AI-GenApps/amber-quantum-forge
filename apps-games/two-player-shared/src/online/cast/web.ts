import { castId } from "./config";
import { namespace } from "./protocol";
import { message, type Sender } from "./sender";

type Listener = (ns: string, data: string) => void;
interface Session {
  getCastDevice(): { friendlyName: string };
  addMessageListener(ns: string, cb: Listener): void;
  removeMessageListener(ns: string, cb: Listener): void;
  sendMessage(ns: string, data: string): Promise<void>;
}
interface Context {
  setOptions(options: object): void;
  getCastState(): string;
  getCurrentSession(): Session | null;
  requestSession(): Promise<void>;
  endCurrentSession(stop: boolean): void;
  addEventListener(event: string, cb: () => void): void;
  removeEventListener(event: string, cb: () => void): void;
}
declare const chrome: { cast: { AutoJoinPolicy: { TAB_AND_ORIGIN_SCOPED: string } } };
declare const cast: {
  framework: {
    CastContext: { getInstance(): Context };
    CastContextEventType: { CAST_STATE_CHANGED: string; SESSION_STATE_CHANGED: string };
  };
};
function web(): Sender {
  const context = cast.framework.CastContext.getInstance();
  const events = cast.framework.CastContextEventType;
  context.setOptions({
    receiverApplicationId: castId,
    autoJoinPolicy: chrome.cast.AutoJoinPolicy.TAB_AND_ORIGIN_SCOPED,
  });
  return {
    watch(fn) {
      let current: Session | null = null;
      const listen: Listener = (_, raw) => message(raw);
      const update = () => {
        const session = context.getCurrentSession();
        if (session !== current) {
          current?.removeMessageListener(namespace, listen);
          current = session;
          current?.addMessageListener(namespace, listen);
        }
        fn(
          current
            ? { available: true, name: current.getCastDevice().friendlyName }
            : { available: context.getCastState() === "NOT_CONNECTED" },
        );
      };
      context.addEventListener(events.CAST_STATE_CHANGED, update);
      context.addEventListener(events.SESSION_STATE_CHANGED, update);
      update();
      return () => {
        current?.removeMessageListener(namespace, listen);
        context.removeEventListener(events.CAST_STATE_CHANGED, update);
        context.removeEventListener(events.SESSION_STATE_CHANGED, update);
      };
    },
    choose: () => context.requestSession(),
    async send(data) {
      await context.getCurrentSession()?.sendMessage(namespace, data);
    },
    async stop() {
      context.endCurrentSession(true);
    },
  };
}
let ready: Promise<Sender> | undefined;
export function load() {
  if (!ready)
    ready = new Promise<Sender>((resolve, reject) => {
      Object.assign(window, {
        __onGCastApiAvailable: (ok: boolean) => {
          try {
            if (!ok) throw Error("Cast unavailable");
            resolve(web());
          } catch (error) {
            reject(error);
          }
        },
      });
      const script = document.createElement("script");
      script.src = "https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1";
      script.onerror = reject;
      document.head.append(script);
    });
  return ready;
}
