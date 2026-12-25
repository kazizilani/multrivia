export const PASSCODE_MIN_LENGTH = 4;
export const PASSCODE_MAX_LENGTH = 32;

export type PasscodeState = "empty" | "invalid" | "valid";

export type PasscodeValidation = {
  state: PasscodeState;
  valid: boolean;
  message: string;
  length: number;
};

/**
 * Normalizes a passcode by trimming outer whitespace.
 */
export function normalizePasscode(raw: string): string {
  return raw.trim();
}

/**
 * Validates an optional lobby passcode for /workspace/prepare.
 * Blank is valid (open lobby); non-blank must be 4-32 chars with no control chars.
 */
export function validatePasscode(raw: string): PasscodeValidation {
  const normalized = normalizePasscode(raw);
  const length = normalized.length;

  if (length === 0) {
    return {
      state: "empty",
      valid: true,
      message: "Open lobby (no passcode required).",
      length: 0,
    };
  }

  if (/[\u0000-\u001F\u007F]/.test(normalized)) {
    return {
      state: "invalid",
      valid: false,
      message: "Passcode cannot contain control characters.",
      length,
    };
  }

  if (length < PASSCODE_MIN_LENGTH) {
    return {
      state: "invalid",
      valid: false,
      message: `Use at least ${PASSCODE_MIN_LENGTH} characters (${length}/${PASSCODE_MIN_LENGTH}).`,
      length,
    };
  }

  if (length > PASSCODE_MAX_LENGTH) {
    return {
      state: "invalid",
      valid: false,
      message: `Keep passcode at or under ${PASSCODE_MAX_LENGTH} characters.`,
      length,
    };
  }

  return {
    state: "valid",
    valid: true,
    message: "Lobby protected with passcode.",
    length,
  };
}