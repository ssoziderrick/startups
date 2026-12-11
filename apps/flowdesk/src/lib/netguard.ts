import "server-only";
import dns from "node:dns/promises";
import net from "node:net";

/**
 * SSRF protection. Customers give us URLs and our server fetches them, so we must
 * never reach private networks, localhost or cloud metadata endpoints.
 * Every hop (including redirects) is resolved and checked before we connect.
 */

function ipv4Private(ip: string) {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function ipv6Private(ip: string) {
  const x = ip.toLowerCase();
  if (x === "::1" || x === "::") return true;
  if (x.startsWith("fc") || x.startsWith("fd") || x.startsWith("fe80")) return true;
  const mapped = x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  return mapped ? ipv4Private(mapped[1]) : false;
}

export function isPrivateIp(ip: string) {
  return net.isIPv4(ip) ? ipv4Private(ip) : ipv6Private(ip);
}

export class BlockedUrlError extends Error {}

/** Normalises user input to an https/http URL or throws a message fit for the user. */
export function normaliseUrl(input: string): URL {
  let raw = input.trim();
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new BlockedUrlError("That doesn't look like a valid web address.");
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new BlockedUrlError("Only http and https sites can be monitored.");
  if (url.username || url.password) throw new BlockedUrlError("Remove the username and password from the address.");
  if (url.port && !["80", "443"].includes(url.port)) throw new BlockedUrlError("Only standard ports (80 and 443) are supported.");
  const host = url.hostname;
  if (!host.includes(".") || host.endsWith(".local") || host.endsWith(".internal") || host === "localhost")
    throw new BlockedUrlError("Enter a public website address.");
  if (net.isIP(host.replace(/^\[|\]$/g, ""))) throw new BlockedUrlError("Enter a domain name rather than an IP address.");
  url.hash = "";
  return url;
}

/** Resolves the host and throws if any address is private. */
export async function assertPublicHost(hostname: string) {
  let addrs: { address: string }[];
  try {
    addrs = await dns.lookup(hostname, { all: true });
  } catch {
    throw new BlockedUrlError(`DNS lookup failed for ${hostname}`);
  }
  if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address)))
    throw new BlockedUrlError(`${hostname} resolves to a private address`);
}
