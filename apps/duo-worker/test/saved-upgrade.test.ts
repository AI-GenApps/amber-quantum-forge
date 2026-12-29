import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { credentials, event, root, support } from "@repo/duo-protocol/party";
import { random } from "../src/http";

const harness = `
import {Party as Live} from "./live";
import {Party as Current} from "../../src/party";
import {Results} from "../../src/results";
import {createState,admit,participant} from "../../src/saved-state";
import {gameCommand} from "../../src/saved-game";
export class Party extends Current {
 async fetch(req) {
  const {pathname}=new URL(req.url);
  const storage=this.ctx.storage;
  if(pathname==="/rollback"){
   const db=new Results(storage.sql);

   const s=createState("a".repeat(64),"b".repeat(64),5,Date.now());
   db.init(s);
   const host=s.members[0];
   admit(s,host,"c".repeat(64),host.profile,Date.now());
   s.members.push(participant("d".repeat(64),2,host.profile,Date.now(),"e".repeat(64)));
   s.selected="tic-tac-toe";
   for(const member of s.members)gameCommand(s,member,{type:"pairReady",game:s.selected,revision:s.revision,afterMatchId:null},db,Date.now());
   storage.kv.put("savedParty",s);
   try {
    storage.transactionSync(()=>{
     const current=storage.kv.get("savedParty");
     const finish={type:"finish",game:current.selected,matchId:current.active.matchId,winnerId:host.id};
     for(const member of current.members)db.report(current,member.id,finish,Date.now());
     if(db.standings(current).headToHead.wins[0]!==1)throw Error("score failed");
     storage.kv.put("savedParty",current);
     if(storage.kv.get("savedParty").nextOrdinal!==2)throw Error("write failed");
     throw Error("interrupt");
    });
   }catch(error){if(error.message!=="interrupt")throw error}
   return Response.json([storage.kv.get("savedParty").nextOrdinal,...["results","totals"].map(t=>storage.sql.exec("SELECT COUNT(*) n FROM "+t).one().n)]);
  }
  if(pathname==="/inspect") return Response.json({alarm:await storage.getAlarm(),attachments:this.ctx.getWebSockets().map(ws=>ws.deserializeAttachment()),expires:storage.kv.get("party").expires});
  if(pathname.endsWith("/ice")||pathname.endsWith("/summary"))return super.fetch(req);
  return new Live(this.ctx,this.env).fetch(req);
 }
 webSocketMessage(ws,raw){
  if(!ws.deserializeAttachment().id)return new Live(this.ctx,this.env).webSocketMessage(ws,raw);
  return super.webSocketMessage(ws,raw);
 }
}
export default {fetch(req,env){
 const path=new URL(req.url).pathname;
 if(path==="/")return new Response("ok");
 const name=path==="/rollback"||path.endsWith("/ice")||path.startsWith("/missing")?path:"upgrade";
 const headers=new Headers(req.headers);
 headers.set("X-Room","a".repeat(64));
 return env.PARTIES.get(env.PARTIES.idFromName(name)).fetch(new Request(req,{headers}));
}};
`;
test("Wrangler rolls back KV with SQL and upgrades live party sockets and their alarm", async () => {
  await mkdir(join(import.meta.dir, "../.wrangler"), { recursive: true });
  const dir = await mkdtemp(join(import.meta.dir, "../.wrangler/upgrade-"));
  const origin = "http://127.0.0.1:8796";
  const sockets: WebSocket[] = [];
  let proc: ReturnType<typeof Bun.spawn> | undefined;
  try {
    const live = await Bun.file(join(import.meta.dir, "fixtures/party-33d3e360.ts.txt")).text();
    await Bun.write(join(dir, "live.ts"), live.replaceAll('from "./', 'from "../../src/'));
    await Bun.write(join(dir, "index.ts"), harness);
    await Bun.write(
      join(dir, "wrangler.json"),
      JSON.stringify({
        name: "party-upgrade",
        main: "index.ts",
        compatibility_date: "2026-07-01",
        durable_objects: { bindings: [{ name: "PARTIES", class_name: "Party" }] },
        migrations: [{ tag: "v1", new_sqlite_classes: ["Party"] }],
      }),
    );
    proc = Bun.spawn(
      [
        "bunx",
        "wrangler",
        "dev",
        "--local",
        "--port",
        "8796",
        "--config",
        join(dir, "wrangler.json"),
        "--persist-to",
        join(dir, "state"),
      ],
      { stdout: "inherit", stderr: "inherit" },
    );
    for (let i = 0; i < 100; i++) {
      if (
        await fetch(origin).then(
          (r) => r.ok,
          () => false,
        )
      )
        break;
      await Bun.sleep(200);
    }
    expect(await (await fetch(`${origin}/rollback`)).json()).toEqual([1, 0, 0]);
    expect(
      (await fetch(`${origin + root}/${random()}/ice`, { method: "POST", body: "{}" })).status,
    ).toBe(403);
    const session = credentials.parse(
      await (await fetch(origin + root, { method: "POST", body: JSON.stringify(support) })).json(),
    );
    expect(
      (await fetch(`${origin + root}/${session.room}/summary`, { method: "POST", body: "{}" }))
        .status,
    ).toBe(409);
    expect((await fetch(`${origin}/missing/summary`, { method: "POST", body: "{}" })).status).toBe(
      410,
    );
    const url = `${origin.replace("http", "ws") + root}/${session.room}/signal?lifecycle=1`;
    const ws = new WebSocket(url);
    sockets.push(ws);
    const next = () =>
      new Promise<unknown>((resolve, reject) => {
        ws.onmessage = (e) => resolve(event.parse(JSON.parse(e.data)));
        ws.onerror = reject;
      });
    const initial = next();
    ws.onopen = () => ws.send(JSON.stringify({ ...support, type: "auth", secret: session.secret }));
    expect(await initial).toMatchObject({ type: "roster", coordinated: true });
    const idle = new WebSocket(url);
    sockets.push(idle);
    const closed = new Promise<number>((resolve) => {
      idle.onclose = (e) => resolve(e.code);
    });
    await new Promise<void>((resolve, reject) => {
      idle.onopen = () => resolve();
      idle.onerror = reject;
    });
    const inspect = async () =>
      (await (await fetch(`${origin}/inspect`)).json()) as {
        alarm: number;
        expires: number;
        attachments: { id?: string; lifecycle: boolean; until: number }[];
      };
    const before = await inspect();
    expect(before.alarm).toBe(before.attachments.find((a) => !a.id)?.until ?? 0);
    const id = before.attachments.find((a) => a.id)?.id;
    expect(id).toHaveLength(64);
    const selected = next();
    ws.send(JSON.stringify({ type: "select", revision: 1, generation: 0, game: "snakes-ladders" }));
    expect(await selected).toMatchObject({
      selected: "snakes-ladders",
      you: id,
      coordinated: true,
      expires: before.expires,
    });
    expect(await closed).toBe(4008);
    const after = await inspect();
    expect(after.alarm).toBeGreaterThan(before.alarm);
    expect(after.attachments).toMatchObject([{ id, lifecycle: true }]);
  } finally {
    for (const ws of sockets) ws.close();
    proc?.kill();
    if (proc) await proc.exited;
    await rm(dir, { recursive: true, force: true });
  }
}, 60000);
