import { type PluginListenerHandle, registerPlugin } from "@capacitor/core";
import { castId } from "../../two-player-shared/src/online/cast/config";
import { namespace } from "../../two-player-shared/src/online/cast/protocol";
import { type Device, message, type Sender } from "../../two-player-shared/src/online/cast/sender";

interface RoomCast {
  addListener(event: "device", fn: (value: Device) => void): Promise<PluginListenerHandle>;
  addListener(
    event: "message",
    fn: (value: { data: string }) => void,
  ): Promise<PluginListenerHandle>;
  discover(options: { id: string; namespace: string }): Promise<Device>;
  close(): Promise<void>;
  choose(): Promise<void>;
  send(options: { data: string }): Promise<void>;
  stop(): Promise<void>;
}
const plugin = registerPlugin<RoomCast>("RoomCast");
export function load(): Sender {
  return {
    watch(fn) {
      const device = plugin.addListener("device", fn);
      const messages = plugin.addListener("message", ({ data }) => message(data));
      void plugin
        .discover({ id: castId, namespace })
        .then(fn)
        .catch(() => console.warn("Cast unavailable"));
      return () => {
        void device.then((h) => h.remove());
        void messages.then((h) => h.remove());
        void plugin.close();
      };
    },
    choose: () => plugin.choose(),
    send: (data) => plugin.send({ data }),
    stop: () => plugin.stop(),
  };
}
