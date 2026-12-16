import { utf8 } from "./encoding";

type HmacKey = Awaited<ReturnType<typeof crypto.subtle.importKey>>;

/** Web Crypto HMAC-SHA256 key usable for both signing and verifying. */
async function importHmacKey(secret: string): Promise<HmacKey> {
  if (secret.length === 0) throw new RangeError("HMAC secret must not be empty");
  return crypto.subtle.importKey("raw", utf8(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

export async function hmacSign(secret: string, message: string): Promise<Uint8Array> {
  const key = await importHmacKey(secret);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, utf8(message)));
}

/** Constant-time verification (delegated to `crypto.subtle.verify`). */
export async function hmacVerify(
  secret: string,
  message: string,
  signature: Uint8Array,
): Promise<boolean> {
  const key = await importHmacKey(secret);
  return crypto.subtle.verify("HMAC", key, signature, utf8(message));
}
