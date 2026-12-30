import { createConnection } from "node:net";
import { createInterface } from "node:readline";
import { shell } from "./device.mjs";

export async function network(on) {
  shell("svc", "wifi", "disable");
  const socket = createConnection("/tmp/tv.qmp");
  socket.setTimeout(5000, () => socket.destroy(Error("QMP timeout")));
  const lines = createInterface({ input: socket })[Symbol.asyncIterator]();
  async function command(execute, args = {}) {
    socket.write(`${JSON.stringify({ execute, arguments: args })}\n`);
    while (true) {
      const { value, done } = await lines.next();
      if (done) throw Error("QMP closed");
      const reply = JSON.parse(value);
      if (reply.error) throw Error(reply.error.desc);
      if ("return" in reply) return reply.return;
    }
  }
  try {
    await command("qmp_capabilities");
    const info = await command("human-monitor-command", { "command-line": "info network" });
    console.log(info);
    const devices = Array.from(info.matchAll(/^\s*([^:\s]+):.*type=nic/gm), (m) => m[1]);
    if (!devices.length) throw Error("Missing virtual network card");
    for (const name of devices) await command("set_link", { name, up: on });
    console.log("Virtual link up", on);
  } finally {
    socket.destroy();
  }
}
