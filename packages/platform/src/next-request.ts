import "server-only";
import { headers } from "next/headers";
import { clientIp, hashIp } from "./security";

/** Salted hash of the caller's IP, for rate limits and security events in server actions. */
export async function callerKey(): Promise<string> {
  return hashIp(clientIp(await headers()));
}
