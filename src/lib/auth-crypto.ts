import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const params = { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };
let activeHashes = 0;
async function derive(password: string, salt: string): Promise<Buffer> {
  // Bound memory use even when concurrent requests pass the persistent limiter.
  if (activeHashes >= 2) throw new Error("AUTH_BUSY");
  activeHashes++;
  try {
    return await new Promise<Buffer>((resolve, reject) => {
      scrypt(password, salt, 64, params, (error, key) => error ? reject(error) : resolve(key));
    });
  } finally { activeHashes--; }
}
export function validPassword(value: unknown): value is string {
  return typeof value === "string" && [...value].length >= 12 && [...value].length <= 128 && Buffer.byteLength(value, "utf8") <= 512;
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await derive(password, salt);
  return `scrypt$131072$8$1$${salt}$${key.toString("hex")}`;
}
export async function verifyPassword(password: string, stored: string | null) {
  const match = stored?.match(/^scrypt\$131072\$8\$1\$([a-f0-9]{32})\$([a-f0-9]{128})$/);
  // Unknown users and legacy accounts still pay the same password hashing cost.
  const actual = await derive(password, match?.[1] ?? "0".repeat(32));
  const expected = Buffer.from(match?.[2] ?? "0".repeat(128), "hex");
  return timingSafeEqual(actual, expected) && Boolean(match);
}
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const newSessionToken = () => randomBytes(32).toString("base64url");
