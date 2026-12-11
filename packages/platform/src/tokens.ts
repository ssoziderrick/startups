import { createHash, randomBytes } from "node:crypto";

/** A random URL-safe token and the SHA-256 hash we store instead of it. */
export function newToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const validTokenShape = (t: string) => /^[A-Za-z0-9_-]{40,50}$/.test(t);
