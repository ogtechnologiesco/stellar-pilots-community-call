import { createHmac, randomBytes, timingSafeEqual } from "crypto";

export interface Session {
  sub: string; // discord user id
  u: string; // discord username
  g?: string; // global name
  av?: string; // avatar hash
  m: boolean; // in required guild (true when no guild configured)
  r?: boolean; // has required role
  exp: number;
}

const secret = () => process.env.SESSION_SECRET ?? "";
const b64u = (s: string) => Buffer.from(s).toString("base64url");

export function signSession(
  s: Omit<Session, "exp">,
  ttlSec = 60 * 60 * 24 * 7,
): string {
  if (!secret()) throw new Error("SESSION_SECRET not set");
  const payload = b64u(
    JSON.stringify({ ...s, exp: Math.floor(Date.now() / 1000) + ttlSec }),
  );
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySession(token: string | undefined): Session | null {
  if (!token || !secret()) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", secret())
    .update(payload)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString());
    return s.exp > Date.now() / 1000 ? s : null;
  } catch {
    return null;
  }
}

export function getSession(req: Request): Session | null {
  const cookie = req.headers.get("cookie") ?? "";
  const token = cookie.match(/(?:^|;\s*)pcc_session=([^;]+)/)?.[1];
  return verifySession(token);
}

const suffix = (secure: boolean) => (secure ? "; Secure" : "");

export function sessionCookie(token: string, secure: boolean) {
  return `pcc_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800${suffix(secure)}`;
}

export function clearSessionCookie(secure: boolean) {
  return `pcc_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${suffix(secure)}`;
}

export function shortCookie(name: string, value: string, secure: boolean) {
  return `${name}=${value}; HttpOnly; Path=/; SameSite=Lax; Max-Age=600${suffix(secure)}`;
}

export function isAuthorized(s: Session | null): boolean {
  if (!s || s.m === false) return false;
  if (process.env.DISCORD_ROLE_ID && s.r !== true) return false;
  return true;
}

export const randomToken = () => randomBytes(16).toString("hex");

export const safeReturn = (p: string | null, origin: string) => {
  try {
    const u = new URL(p ?? "/", origin);
    return u.origin === origin ? u.pathname + u.search : "/";
  } catch {
    return "/";
  }
};
