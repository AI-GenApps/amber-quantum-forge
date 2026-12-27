import { expect, it } from "bun:test";
import { ice } from "../src/ice";

it("returns only short lived ICE credentials", async () => {
  const env = { ICE: "turn", TURN_KEY_ID: "example", TURN_KEY_API_TOKEN: "private" };
  const servers = [
    {
      urls: ["turn:turn.cloudflare.com:3478?transport=udp"],
      username: "temporary",
      credential: "temporary",
    },
  ];
  const result = await ice(env, async (url, init) => {
    expect(String(url)).toEndWith("/example/credentials/generate-ice-servers");
    expect(JSON.parse(String(init?.body))).toEqual({ ttl: 7800 });
    return Response.json({ iceServers: servers, extra: "private" });
  });
  expect(await result.json()).toEqual({ iceServers: servers });
  for (const response of [
    new Response("private", { status: 500 }),
    Response.json({ iceServers: [{ urls: ["https://invalid"] }] }),
  ]) {
    const error = await ice(env, async () => response);
    expect(error.status).toBe(503);
    expect(await error.text()).not.toContain("private");
  }
});
it("disables TURN issuance while keeping public STUN available", async () => {
  const response = await ice({ ICE: "stun" }, async () => {
    throw new Error("Must not issue credentials");
  });
  expect(await response.json()).toEqual({
    iceServers: [{ urls: ["stun:stun.cloudflare.com:3478"] }],
  });
});
