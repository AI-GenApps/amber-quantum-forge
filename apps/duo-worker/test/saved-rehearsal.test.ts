import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { credentials, root, support } from "@repo/duo-protocol/party";
import { savedEvent, savedSupport } from "@repo/duo-protocol/saved-party";
import { random } from "../src/http";

const entry = `
import {partyRoute} from "../../src/party-route";
import {Party as Current} from "../../src/party";
import {Results} from "../../src/results";
import {createState,admit,participant,clearGame} from "../../src/saved-state";
import {gameCommand} from "../../src/saved-game";
import {digest} from "../../src/http";
export class Party extends Current {
 async fetch(req){
 const {pathname}=new URL(req.url);
 const storage=this.ctx.storage;
 const db=new Results(storage.sql);
 if(pathname==="/seed"){
 const guest=await digest(await req.text());
 const now=Date.now();
 const s=createState("a".repeat(64),"b".repeat(64),5,now);
 db.init(s);
 const host=s.members[0];
 admit(s,host,"c".repeat(64),host.profile,now);
 s.members.push(participant(guest,2,host.profile,now,"e".repeat(64)));
 s.selected="tic-tac-toe";
 for(const m of s.members)gameCommand(s,m,{type:"pairReady",game:s.selected,revision:s.revision,afterMatchId:null},db,now);
 const finish={type:"finish",game:s.selected,matchId:s.active.matchId,winnerId:host.id};
 db.report(s,host.id,finish,now);
 storage.sql.exec("UPDATE saved_meta SET played=?",s.lastPlayedAt);
 storage.kv.put("savedParty",s);
 return Response.json(finish);
 }
 if(pathname==="/damage"||pathname==="/expire"||pathname==="/wake"){
 const s=storage.kv.get("savedParty");
 if(pathname==="/damage"){
 clearGame(s);
 for(const [i,m] of s.members.entries())admit(s,m,String(i+1).repeat(64),m.profile,Date.now());
 s.selected="poker";
 const command=(m,type)=>gameCommand(s,m,{type,revision:s.revision,generation:s.generation},db,Date.now());
 for(const m of s.members)command(m,"ready");
 command(s.members[0],"start");
 s.table.state.dealer=900;
 storage.sql.exec("UPDATE saved_meta SET played=?",s.lastPlayedAt);
 }
 if(pathname==="/expire"){
 const age=91*86400000;
 s.createdAt-=age;s.lastPlayedAt-=age;s.expires-=age;
 storage.sql.exec("UPDATE saved_meta SET created=?,played=?",s.createdAt,s.lastPlayedAt);
 storage.sql.exec("UPDATE results SET finished_at=finished_at-?",age);
 s.members=null;
 }
 s.invite="b".repeat(64);s.inviteUntil=s.createdAt+1;
 storage.kv.put("savedParty",s);
 await storage.setAlarm(Date.now()+100);
 return new Response("ok");
 }
 if(pathname==="/inspect"){
 const s=storage.kv.get("savedParty");
 return Response.json(s?{phase:s.phase,invite:s.inviteUntil,isolated:!!s.quarantine,score:s.members?db.standings(s).headToHead?.wins:null}:null);
 }
 return super.fetch(req);
 }
}
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 if(path==="/api/duo/v2/parties"){
 let charges=0;
 const r=await partyRoute(req,{...env,PARTY_GAME:"snakes-ladders",PARTY_MAX:5,BUDGET:{limit:async()=>{charges++;return {success:true}}}},new URL(req.url));
 const response=new Response(r.body,r);
 response.headers.set("X-Charges",String(charges));
 return response;
 }
 if(path==="/")return Response.json(env.SAVED_ROOMS);
 const name=path.endsWith("/parties")?"fresh":"existing";
 return env.PARTIES.get(env.PARTIES.idFromName(name)).fetch(req);
}};
`;
test("Wrangler creation-off rollback, alarm, reconnect, confirmation, upgrade and damaged-room cleanup", async () => {
  await mkdir(join(import.meta.dir, "../.wrangler"), { recursive: true });
  const dir = await mkdtemp(join(import.meta.dir, "../.wrangler/rehearse-"));
  const origin = "http://127.0.0.1:18881";
  let dev: ReturnType<typeof Bun.spawn> | undefined;
  async function stop() {
    if (dev) {
      dev.kill();
      await dev.exited;
      dev = undefined;
    }
  }
  async function start(enabled: boolean) {
    await stop();
    const file = join(dir, "wrangler.json");
    await Bun.write(
      file,
      JSON.stringify({
        name: "saved-rehearsal",
        main: "index.ts",
        compatibility_date: "2026-07-01",
        vars: { SAVED_ROOMS: enabled },
        durable_objects: { bindings: [{ name: "PARTIES", class_name: "Party" }] },
        migrations: [{ tag: "v1", new_sqlite_classes: ["Party"] }],
        ratelimits: [{ name: "BUDGET", namespace_id: "3401", simple: { limit: 60, period: 60 } }],
      }),
    );
    dev = Bun.spawn(
      [
        "bunx",
        "wrangler",
        "dev",
        "--local",
        "--port",
        "18881",
        "--config",
        file,
        "--persist-to",
        join(dir, "state"),
      ],
      { stdout: "inherit", stderr: "inherit" },
    );
    for (let i = 0; i < 100; i++) {
      if (
        await fetch(origin).then(
          async (r) => r.ok && (await r.json()) === enabled,
          () => false,
        )
      )
        return;
      await Bun.sleep(200);
    }
    throw Error("Wrangler failed to restart");
  }
  const post = (path: string, body = "") => fetch(origin + path, { method: "POST", body });
  const inspect = async () => await (await fetch(`${origin}/inspect`)).json();
  async function alarm(path: string) {
    expect((await post(path)).ok).toBeTrue();
    for (let i = 0; i < 80; i++) {
      await Bun.sleep(100);
      const state = (await inspect()) as { invite: number } | null;
      if (!state?.invite) return state;
    }
    throw Error("Alarm not observed");
  }
  async function creation(enabled: boolean) {
    const request = async (value: unknown) => {
      const response = await fetch(origin + root, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      expect(response.headers.get("X-Charges")).toBe("1");
      return response;
    };
    const offer = {
      game: support.game,
      adapter: support.adapter,
      versions: ["party-3", "party-2"],
    };
    const result = await request(offer);
    expect(result.status).toBe(200);
    const { version, ...rest } = (await result.json()) as { version: string };
    expect(version).toBe(enabled ? "party-3" : "party-2");
    expect(credentials.parse(rest).invite).toBeDefined();
    expect(credentials.parse(await (await request(support)).json()).invite).toBeDefined();
    expect((await request({ ...offer, versions: ["party-3"] })).status).toBe(enabled ? 200 : 400);
  }
  const key = random();
  let ws: WebSocket | undefined;
  try {
    await Bun.write(join(dir, "index.ts"), entry);
    await start(true);
    await creation(true);
    const finish = await (await post("/seed", key)).json();
    await start(false);
    await creation(false);
    expect((await post("/parties", JSON.stringify(savedSupport))).status).toBe(400);
    expect(await alarm("/wake")).toMatchObject({ score: [0, 0] });
    const socket = new WebSocket(`${origin.replace("http", "ws")}/signal?version=party-3`);
    ws = socket;
    await new Promise<void>((resolve, reject) => {
      socket.onopen = () =>
        socket.send(
          JSON.stringify({
            ...savedSupport,
            type: "auth",
            secret: key,
            profile: { name: "Guest", color: "gold", avatar: "★" },
          }),
        );
      socket.onmessage = (e) => {
        const msg = savedEvent.parse(JSON.parse(e.data));
        if (msg.type === "receipt" && msg.status === "pending") socket.send(JSON.stringify(finish));
        if (msg.type === "receipt" && msg.status === "saved") resolve();
      };
      socket.onerror = reject;
      socket.onclose = () => reject(Error("Reconnect failed"));
    });
    socket.close();
    await start(true);
    expect((await post("/parties", JSON.stringify(savedSupport))).status).toBe(200);
    expect(await inspect()).toMatchObject({ score: [1, 0] });
    expect(await alarm("/damage")).toMatchObject({ score: [1, 0], phase: "lobby", isolated: true });
    expect(await alarm("/expire")).toBeNull();
  } finally {
    ws?.close();
    await stop();
    await rm(dir, { recursive: true, force: true });
  }
}, 90000);
