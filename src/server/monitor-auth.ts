// src/server/monitor-auth.ts
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { rooms } from "@/db/schema";

const MONITOR_COOKIE_PREFIX = "multrivia_monitor_";
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

interface MonitorTokenPayload {
  roomId: string;
  code: string;
  hashFp: string;
  exp: number;
}

function getSigningSecret(): string {
  const secret = process.env.MONITOR_COOKIE_SECRET ?? process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("MONITOR_COOKIE_SECRET (or AUTH_SECRET) must be set");
  }
  return secret;
}

/**
 * Fingerprint binds the cookie to the exact current monitorPasscodeHash.
 * When a room is recycled with a new passcode (or salt), old cookies stop matching.
 */
export function fingerprintPasscodeHash(monitorPasscodeHash: string): string {
  return crypto
    .createHash("sha256")
    .update(monitorPasscodeHash)
    .digest("hex")
    .slice(0, 24);
}

/**
 * Verifies a plaintext passcode against a `salt:derivedHex` scrypt hash
 * using constant-time comparison.
 */
export function verifyPasscodeHash(
  passcode: string,
  storedHash: string | null | undefined
): boolean {
  if (!passcode || !storedHash) return false;
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;

  const derived = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;

  return crypto.timingSafeEqual(derived, expected);
}

export function monitorCookieName(roomId: string): string {
  return `${MONITOR_COOKIE_PREFIX}${roomId}`;
}

export function signMonitorSessionToken(params: {
  roomId: string;
  code: string;
  monitorPasscodeHash: string;
  nowMs?: number;
}): string {
  const payload: MonitorTokenPayload = {
    roomId: params.roomId,
    code: params.code,
    hashFp: fingerprintPasscodeHash(params.monitorPasscodeHash),
    exp: (params.nowMs ?? Date.now()) + TOKEN_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

export function verifyMonitorSessionToken(
  token: string | undefined,
  expectedRoom: { id: string; code: string; monitorPasscodeHash: string }
): boolean {
  if (!token) return false;
  const [body, sig] = token.split(".");
  if (!body || !sig) return false;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(body)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  let payload: MonitorTokenPayload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return false;
  }

  if (payload.exp <= Date.now()) return false;
  if (payload.roomId !== expectedRoom.id) return false;
  if (payload.code !== expectedRoom.code) return false;
  if (payload.hashFp !== fingerprintPasscodeHash(expectedRoom.monitorPasscodeHash)) {
    return false;
  }
  return true;
}

export async function authorizeMonitorByCode(
  code: string,
  passcode?: string
): Promise<
  | { ok: true; room: { id: string; code: string; status: string } }
  | { ok: false; status: 401 | 404; reason: string; clearRoomId?: string }
> {
  const normalized = code.trim().toLowerCase();
  const [room] = await db
    .select({
      id: rooms.id,
      code: rooms.code,
      status: rooms.status,
      monitorPasscodeHash: rooms.monitorPasscodeHash,
    })
    .from(rooms)
    .where(eq(rooms.code, normalized))
    .limit(1);

  if (!room) {
    return { ok: false, status: 404, reason: "Lobby not found." };
  }

  if (passcode !== undefined) {
    if (!verifyPasscodeHash(passcode, room.monitorPasscodeHash)) {
      return { ok: false, status: 401, reason: "Invalid dashboard passcode." };
    }
    return { ok: true, room: { id: room.id, code: room.code, status: room.status } };
  }

  const jar = await cookies();
  const cookieToken = jar.get(monitorCookieName(room.id))?.value;
  if (!verifyMonitorSessionToken(cookieToken, room)) {
    return {
      ok: false,
      status: 401,
      reason: "Dashboard session expired or invalidated after lobby recycle.",
      clearRoomId: room.id,
    };
  }

  return { ok: true, room: { id: room.id, code: room.code, status: room.status } };
}