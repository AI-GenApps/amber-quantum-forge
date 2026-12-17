import { utf8 } from "./encoding";

// Uses the global Web Crypto API (`crypto.subtle`, `crypto.getRandomValues`),
// available on Bun and Node >= 20 (and edge runtimes). Node 18 needs a
// `--experimental-global-webcrypto` flag, so treat Node >= 20 as the floor.

type HmacKey = Awaited<ReturnType<typeof crypto.subtle.importKey>>;
/** The byte-source type `crypto.subtle` accepts, whichever TypeScript lib the consumer compiles with. */
type CryptoBytes = Parameters<typeof crypto.subtle.sign>[2];

/** Web Crypto HMAC-SHA256 key usable for both signing and verifying. */
async function importHmacKey(secret: string): Promise<HmacKey> {
  if (secret.length === 0) throw new RangeError("HMAC secret must not be empty");
  return crypto.subtle.importKey(
    "raw",
    utf8(secret) as CryptoBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function hmacSign(secret: string, message: string): Promise<Uint8Array> {
  const key = await importHmacKey(secret);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, utf8(message) as CryptoBytes));
}

/** Constant-time verification (delegated to `crypto.subtle.verify`). */
export async function hmacVerify(
  secret: string,
  message: string,
  signature: Uint8Array,
): Promise<boolean> {
  const key = await importHmacKey(secret);
  return crypto.subtle.verify("HMAC", key, signature as CryptoBytes, utf8(message) as CryptoBytes);
}
