import crypto from "node:crypto";

export const LEASE_COOKIE_NAME = "multrivia_lease";
export const LEASE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

export interface LeaseCookiePayload {
  roomId: string;
  code: string;
  participantId: string;
  exp: number;
}

function getLeaseSecret(): string {
  const secret = process.env.LEASE_COOKIE_SECRET ?? process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("LEASE_COOKIE_SECRET (or AUTH_SECRET) must be set");
  }
  return secret;
}

export function deriveParticipantId(
  roomId: string,
  normalizedStudentId: string
): string {
  return crypto
    .createHash("sha256")
    .update(`${roomId}:${normalizedStudentId}`)
    .digest("hex")
    .slice(0, 24);
}

export function signLeaseToken(
  payload: Omit<LeaseCookiePayload, "exp"> & { exp?: number; nowMs?: number }
): string {
  const bodyPayload: LeaseCookiePayload = {
    roomId: payload.roomId,
    code: payload.code,
    participantId: payload.participantId,
    exp: payload.exp ?? (payload.nowMs ?? Date.now()) + LEASE_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(bodyPayload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getLeaseSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

export function verifyLeaseToken(
  token: string | undefined,
  nowMs: number = Date.now()
): LeaseCookiePayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expected = crypto
    .createHmac("sha256", getLeaseSecret())
    .update(body)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as LeaseCookiePayload;
    if (
      typeof parsed.exp !== "number" ||
      typeof parsed.roomId !== "string" ||
      typeof parsed.code !== "string" ||
      typeof parsed.participantId !== "string"
    ) {
      return null;
    }
    if (parsed.exp <= nowMs) return null;
    return parsed;
  } catch {
    return null;
  }
}
