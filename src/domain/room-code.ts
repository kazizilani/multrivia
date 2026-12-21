export interface ParsedRoomCode {
  org: string;
  teacher: string;
  subject: string;
  code: string;
  normalized: string;
}

const SEGMENT_RE = /^[a-z0-9]{2,20}$/;

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, "-");
}

/**
 * Sanitizes live input for a lobby code field without altering valid hyphenation.
 */
export function normalizeLobbyCodeInput(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 64);
}

export function parseRoomCode(
  raw: string
): { ok: true; value: ParsedRoomCode } | { ok: false; reason: string } {
  const normalized = normalizeRoomCode(raw);
  const parts = normalized.split("-");

  if (parts.length !== 3) {
    return {
      ok: false,
      reason: "Room code must follow [org-teach-sub-code] with 3 hyphen-separated segments",
    };
  }

  const [org, teacher, subject] = parts;
  if (!SEGMENT_RE.test(org) || !SEGMENT_RE.test(teacher) || !SEGMENT_RE.test(subject)) {
    return {
      ok: false,
      reason: "Each segment must be 2-20 lowercase alphanumeric characters",
    };
  }

  return {
    ok: true,
    value: {
      org,
      teacher,
      subject,
      code: normalized,
      normalized,
    },
  };
}

/**
 * Deterministic Fisher-Yates permutation for shuffling answer option indices
 * per attempt without mutating the canonical question order or option IDs.
 */
export function shuffleOptionIndices(optionCount: number, seedHex: string): number[] {
  const indices = Array.from({ length: optionCount }, (_, i) => i);
  let state = 0;
  for (let i = 0; i < seedHex.length; i += 2) {
    const byte = Number.parseInt(seedHex.slice(i, i + 2), 16);
    if (!Number.isNaN(byte)) {
      state = (state * 131 + byte + 17) >>> 0;
    }
  }

  for (let i = indices.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  return indices;
}