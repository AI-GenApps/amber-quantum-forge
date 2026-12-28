import { changeAccount, seedAccount } from "@repo/duo-protocol/identity";
import {
  type AuthenticationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  type RegistrationResponseJSON,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { type Ceremony, lifetime } from "./account";
import { digest, type Env, fail, json, random } from "./http";

function cookie(req: Request, key: string) {
  return (
    req.headers
      .get("cookie")
      ?.split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith(key + "="))
      ?.slice(key.length + 1) ?? ""
  );
}
function set(res: Response, key: string, value: string, age: number, privateCookie = true) {
  res.headers.append(
    "Set-Cookie",
    key +
      "=" +
      value +
      "; Path=/; Secure; SameSite=Strict; Max-Age=" +
      age +
      (privateCookie ? "; HttpOnly" : ""),
  );
  return res;
}
const sid = "__Host-duo-session";
const pending = "__Host-duo-challenge";
function session(res: Response, value: string) {
  set(res, "__Host-duo-member", value ? "1" : "", value ? lifetime : 0, false);
  return set(res, sid, value, value ? lifetime : 0);
}
const idPattern = /^[a-f0-9]{64}$/;
function handle(value: string | undefined) {
  if (typeof value !== "string" || !/^[\w-]{86}$/.test(value)) return "";
  return atob(value.replaceAll("-", "+").replaceAll("_", "/") + "==");
}
export async function identity(req: Request, env: Env, url: URL) {
  const ns = env.PLAYERS;
  const allowed = (env.IDENTITY_ORIGIN ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (!ns || !allowed.includes(url.origin) || req.headers.get("Origin") !== url.origin)
    return fail("forbidden", 403);
  if (
    req.method !== "POST" ||
    req.headers.get("Content-Type")?.split(";")[0] !== "application/json"
  )
    return fail("invalid", 405);
  if (Number(req.headers.get("Content-Length") ?? Infinity) > 32768) return fail("invalid", 413);
  const action = url.pathname.slice("/api/duo/account/".length);
  const key = "identity:" + (req.headers.get("CF-Connecting-IP") ?? "local");
  if (!(await env.BUDGET.limit({ key })).success) return fail("limited", 429);
  const body = await req.json<Record<string, unknown>>().catch(() => null);
  if (!body || typeof body !== "object") return fail("invalid");
  const raw = cookie(req, sid);
  const match = /^([a-f0-9]{64})\.([a-f0-9]{64})$/.exec(raw);
  const owner = match?.[1] ?? "";
  const hash = await digest(raw);
  const player = (id: string) => ns.getByName("account:" + id);
  if (action === "logout") {
    if (owner) await player(owner).access(hash, "logout");
    return session(json({ ok: true }), "");
  }
  if (action === "me" || action === "change") {
    if (!owner) return session(fail("forbidden", 401), "");
    const op = action === "me" ? "me" : changeAccount.safeParse(body.change).data;
    if (!op) return fail("invalid");
    if (op !== "me" && body.id !== owner) return fail("forbidden", 409);
    const result = await player(owner).access(hash, op);
    if (!result) return session(fail("forbidden", 401), "");
    return result === "conflict" ? fail("invalid", 409) : json(result);
  }
  const rpID = url.hostname;
  if (action === "begin") {
    const kind = body.kind;
    if (kind !== "signin" && kind !== "register" && kind !== "delete") return fail("invalid");
    if (
      kind === "delete" &&
      (!owner || body.id !== owner || !(await player(owner).access(hash, "me")))
    )
      return fail("forbidden", 401);
    const id = kind === "register" ? random() : owner;
    const options =
      kind === "register"
        ? await generateRegistrationOptions({
            rpName: "Thumbfoolery",
            rpID,
            userID: Uint8Array.from(new TextEncoder().encode(id)),
            userName: "Player " + id.slice(0, 8),
            userDisplayName: "Thumbfoolery player",
            authenticatorSelection: { residentKey: "required", userVerification: "required" },
            supportedAlgorithmIDs: [-7, -257],
          })
        : await generateAuthenticationOptions({ rpID, userVerification: "required" });
    const nonce = random();
    const flow: Ceremony = {
      kind,
      challenge: options.challenge,
      id,
      binding: hash,
      expires: Date.now() + 120000,
    };
    await ns.getByName("flow:" + (await digest(nonce))).issue(flow);
    return set(json(options), pending, nonce, 120);
  }
  const nonce = cookie(req, pending);
  if (action !== "finish" || !idPattern.test(nonce)) return fail("invalid");
  const flow = await ns.getByName("flow:" + (await digest(nonce))).consume();
  if (!flow || flow.binding !== hash || flow.kind !== body.kind) return fail("forbidden", 403);
  const expected = {
    expectedChallenge: flow.challenge,
    expectedOrigin: url.origin,
    expectedRPID: rpID,
    requireUserVerification: true,
  };
  const secret = random();
  if (flow.kind === "register") {
    const seed = seedAccount.safeParse(body.seed);
    if (!seed.success) return fail("invalid");
    const result = await verifyRegistrationResponse({
      ...expected,
      response: body.response as RegistrationResponseJSON,
      supportedAlgorithmIDs: [-7, -257],
    }).catch(() => null);
    if (!result?.verified) return fail("forbidden", 403);
    const view = await player(flow.id).register(
      { ...seed.data, id: flow.id, recent: [], revision: 0 },
      result.registrationInfo.credential,
      await digest(flow.id + "." + secret),
    );
    if (!view) return fail("invalid", 409);
    return session(json(view), flow.id + "." + secret);
  }
  const response = body.response as AuthenticationResponseJSON;
  const id = handle(response?.response?.userHandle);
  const remove = flow.kind === "delete";
  if (!idPattern.test(id) || (remove && id !== owner)) return fail("forbidden", 403);
  const account = player(id);
  const credential = await account.credential();
  if (!credential || credential.id !== response.id) return fail("forbidden", 403);
  const result = await verifyAuthenticationResponse({ ...expected, response, credential }).catch(
    () => null,
  );
  if (!result?.verified) return fail("forbidden", 403);
  const value = await account.verified(
    credential.id,
    credential.counter,
    result.authenticationInfo.newCounter,
    remove ? hash : await digest(id + "." + secret),
    remove,
  );
  if (!value) return fail("forbidden", 403);
  return session(json(value), remove ? "" : id + "." + secret);
}
