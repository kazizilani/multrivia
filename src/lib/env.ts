/**
 * Environment access. Single place to read + validate env vars.
 *
 * Reads lazily (function calls) rather than at module load, so tests can
 * set env after import — and so `next build` (which may not have runtime env)
 * doesn't crash at build time just because a var is missing.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(
      `Missing required environment variable ${name}. Add it to .env.local and restart the dev server.`
    );
  }
  return value;
}

export const env = {
  get databaseUrl(): string {
    return required("DATABASE_URL");
  },
  get authSecret(): string {
    return required("AUTH_SECRET");
  },
  get monitorCookieSecret(): string {
    return process.env.MONITOR_COOKIE_SECRET ?? required("AUTH_SECRET");
  },
  get leaseCookieSecret(): string {
    return process.env.LEASE_COOKIE_SECRET ?? required("AUTH_SECRET");
  },
  get geminiApiKey(): string | undefined {
    return process.env.GEMINI_API_KEY?.trim() || undefined;
  },
  get geminiModel(): string {
    return process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  },
};