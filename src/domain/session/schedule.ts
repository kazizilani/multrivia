export type TextSpan = {
  start: number;
  end: number;
  kind: "date" | "time" | "duration" | "relative";
};

export type ScheduleValidation =
  | { ok: true; message?: string }
  | { ok: false; message: string };

export type ParsedSessionSchedule =
  | {
      ok: true;
      startDate: Date;
      durationMinutes: number;
      highlights: TextSpan[];
      startDisplay: string;
      durationDisplay: string;
      validation: ScheduleValidation;
    }
  | {
      ok: false;
      reason: "empty" | "missing_time" | "missing_duration" | "invalid";
      highlights: TextSpan[];
      validation: ScheduleValidation;
    };

const MONTH3: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

const MONTH3_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const DAY3: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

const DAY3_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function addOneMonth(date: Date): Date {
  const next = new Date(date);
  const targetDay = next.getDate();
  next.setMonth(next.getMonth() + 1);
  // Clamp end-of-month overflow (e.g. Jan 31 -> Feb 28/29 instead of Mar 3)
  if (next.getDate() < targetDay) {
    next.setDate(0);
  }
  return next;
}

export function toDatetimeLocalValue(date: Date): string {
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate()
  )}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function toTimeInputValue(date: Date): string {
  if (Number.isNaN(date.getTime())) return "";
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatDurationWords(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;

  const hPart = h > 0 ? `${h} ${h === 1 ? "Hour" : "Hours"}` : "";
  const mPart = m > 0 ? `${m} ${m === 1 ? "Minute" : "Minutes"}` : "";

  if (hPart && mPart) return `${hPart} ${mPart}`;
  if (hPart) return hPart;
  return mPart || "0 Minutes";
}

export function formatStartDisplay(date: Date): string {
  const dayName = DAY3_NAMES[date.getDay()];
  const dayNum = date.getDate();
  const monthName = MONTH3_NAMES[date.getMonth()];
  const year = date.getFullYear();

  const hours24 = date.getHours();
  const minutes = date.getMinutes();
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;

  return `${dayName}, ${dayNum} ${monthName} ${year}, ${hours12}:${pad2(minutes)} ${period}`;
}

export function formatCountdown(targetDate: Date, now: Date): string {
  const diffMs = targetDate.getTime() - now.getTime();
  if (diffMs <= 0) return "Started / Live";

  const totalSec = Math.floor(diffMs / 1000);
  const d = Math.floor(totalSec / 86_400);
  const h = Math.floor((totalSec % 86_400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;

  if (d > 0) return `${d}d ${h}h ${m}m ${s}s`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function combineDateAndTime(date: Date, timeHHmm: string): Date {
  const [h, m] = timeHHmm.split(":").map((v) => Number(v) || 0);
  const next = new Date(date);
  next.setHours(h, m, 0, 0);
  return next;
}

export function computeExamWindow(params: {
  startDate: Date | undefined;
  startTime: string;
  durationMinutes: number;
}): {
  startIso: string;
  endIso: string;
  startLocal: string;
  endLocal: string;
} {
  if (!params.startDate || Number.isNaN(params.startDate.getTime())) {
    return { startIso: "", endIso: "", startLocal: "", endLocal: "" };
  }
  const safeMin = Math.max(1, Math.min(24 * 60, params.durationMinutes));
  const start = combineDateAndTime(params.startDate, params.startTime);
  const end = new Date(start.getTime() + safeMin * 60_000);
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    startLocal: toDatetimeLocalValue(start),
    endLocal: toDatetimeLocalValue(end),
  };
}

function parseAmPmTime(raw: string): { hours24: number; minutes: number } | null {
  const cleaned = raw.trim().toLowerCase().replace(/^@/, "");
  const m = cleaned.match(/^(\d{1,2})(?::?([0-5]\d))?\s*(am|pm)$/);
  if (!m) return null;

  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (h < 1 || h > 12 || min > 59) return null;

  if (m[3] === "pm" && h !== 12) h += 12;
  if (m[3] === "am" && h === 12) h = 0;
  return { hours24: h, minutes: min };
}

function parseDurationMinutesToken(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase();
  const hMatch = cleaned.match(/(\d+)\s*h/);
  const mMatch = cleaned.match(/(\d+)\s*m/);

  if (!hMatch && !mMatch) return null;

  const hours = hMatch ? Number(hMatch[1]) : 0;
  const minutes = mMatch ? Number(mMatch[1]) : 0;
  if (mMatch && minutes > 59) return null;

  const total = hours * 60 + minutes;
  return total >= 1 && total <= 24 * 60 ? total : null;
}

function resolveNextDay3(dayKey: string, now: Date): Date {
  const target = DAY3[dayKey.toLowerCase()];
  const base = new Date(now);
  base.setHours(0, 0, 0, 0);
  const diff = (target - base.getDay() + 7) % 7;
  base.setDate(base.getDate() + (diff === 0 ? 7 : diff));
  return base;
}

function resolveNextMonth3(monthKey: string, now: Date): Date {
  const targetMonth = MONTH3[monthKey.toLowerCase()];
  let year = now.getFullYear();
  if (targetMonth <= now.getMonth()) year += 1;
  return new Date(year, targetMonth, 1, 0, 0, 0, 0);
}

function resolveMonthDayCandidate(
  monthIndex: number,
  day: number,
  now: Date
): Date | null {
  let year = now.getFullYear();
  if (monthIndex < now.getMonth()) {
    year += 1;
  }

  let candidate = new Date(year, monthIndex, day, 0, 0, 0, 0);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (
    monthIndex === now.getMonth() &&
    candidate.getTime() < todayStart.getTime()
  ) {
    candidate = new Date(year + 1, monthIndex, day, 0, 0, 0, 0);
  }

  if (candidate.getMonth() !== monthIndex || candidate.getDate() !== day) {
    return null;
  }
  return candidate;
}

/**
 * Strict 3-char NLP parser:
 * - Date: tod, tom, now, sun-sat, next <sun-sat>, next <jan-dec>, <mon> <day>, <day> <mon>
 * - Time: 1020pm, 10:20pm, 10pm (plus 24h fallback)
 * - Duration: 30m, 1h, 1h30m, 0h30m
 * - Constraints: no past times, no more than 1 month ahead, past months roll to next year
 */
export function parseSessionScheduleStrict(
  input: string,
  now: Date = new Date()
): ParsedSessionSchedule {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      ok: false,
      reason: "empty",
      highlights: [],
      validation: {
        ok: false,
        message: "Leave blank to open immediately, or enter a schedule.",
      },
    };
  }

  const highlights: TextSpan[] = [];
  const monthPat = Object.keys(MONTH3).join("|");
  const dayPat = Object.keys(DAY3).join("|");

  // 1. Duration (1h30m, 0h30m, 1h, 30m)
  let durationMinutes: number | null = null;
  const durMatch = input.match(/\b(?:\d+\s*h(?:\s*\d{1,2}\s*m)?|\d+\s*m)\b/i);
  if (durMatch && durMatch.index !== undefined) {
    durationMinutes = parseDurationMinutesToken(durMatch[0]);
    if (durationMinutes !== null) {
      highlights.push({
        start: durMatch.index,
        end: durMatch.index + durMatch[0].length,
        kind: "duration",
      });
    }
  }

  // 2. Time (am/pm required for primary spec, e.g. 1020pm / 10:20pm)
  let clock: { hours24: number; minutes: number } | null = null;
  const amPmMatch = input.match(/(?:@)?\b(\d{1,2}(?::?[0-5]\d)?\s*(?:am|pm))\b/i);
  if (amPmMatch && amPmMatch.index !== undefined) {
    clock = parseAmPmTime(amPmMatch[1]);
    if (clock) {
      const start =
        amPmMatch.index +
        amPmMatch[0].toLowerCase().indexOf(amPmMatch[1].toLowerCase());
      highlights.push({
        start,
        end: start + amPmMatch[1].length,
        kind: "time",
      });
    }
  } else {
    const t24 = input.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (t24 && t24.index !== undefined) {
      clock = { hours24: Number(t24[1]), minutes: Number(t24[2]) };
      highlights.push({
        start: t24.index,
        end: t24.index + t24[0].length,
        kind: "time",
      });
    }
  }

  // 3. Date (mon dd, dd mon, next month, next day, day, tod, tom, now)
  let baseDate: Date | null = null;

  const monDay = input.match(
    new RegExp(`\\b(${monthPat})\\s+(\\d{1,2})\\b`, "i")
  );
  const dayMon = input.match(
    new RegExp(`\\b(\\d{1,2})\\s+(${monthPat})\\b`, "i")
  );

  if (monDay && monDay.index !== undefined) {
    const mIdx = MONTH3[monDay[1].toLowerCase()];
    const day = Number(monDay[2]);
    const candidate = resolveMonthDayCandidate(mIdx, day, now);
    if (candidate) {
      baseDate = candidate;
      highlights.push({
        start: monDay.index,
        end: monDay.index + monDay[0].length,
        kind: "date",
      });
    }
  } else if (dayMon && dayMon.index !== undefined) {
    const day = Number(dayMon[1]);
    const mIdx = MONTH3[dayMon[2].toLowerCase()];
    const candidate = resolveMonthDayCandidate(mIdx, day, now);
    if (candidate) {
      baseDate = candidate;
      highlights.push({
        start: dayMon.index,
        end: dayMon.index + dayMon[0].length,
        kind: "date",
      });
    }
  }

  if (!baseDate) {
    const nextMonth = input.match(
      new RegExp(`\\bnext\\s+(${monthPat})\\b`, "i")
    );
    if (nextMonth && nextMonth.index !== undefined) {
      baseDate = resolveNextMonth3(nextMonth[1], now);
      highlights.push({
        start: nextMonth.index,
        end: nextMonth.index + nextMonth[0].length,
        kind: "date",
      });
    }
  }

  if (!baseDate) {
    const nextDay = input.match(new RegExp(`\\bnext\\s+(${dayPat})\\b`, "i"));
    if (nextDay && nextDay.index !== undefined) {
      baseDate = resolveNextDay3(nextDay[1], now);
      highlights.push({
        start: nextDay.index,
        end: nextDay.index + nextDay[0].length,
        kind: "date",
      });
    }
  }

  if (!baseDate) {
    const dayOnly = input.match(new RegExp(`\\b(${dayPat})\\b`, "i"));
    if (dayOnly && dayOnly.index !== undefined) {
      const target = DAY3[dayOnly[1].toLowerCase()];
      const base = new Date(now);
      base.setHours(0, 0, 0, 0);
      const diff = (target - base.getDay() + 7) % 7;
      base.setDate(base.getDate() + diff);
      baseDate = base;
      highlights.push({
        start: dayOnly.index,
        end: dayOnly.index + dayOnly[0].length,
        kind: "date",
      });
    }
  }

  if (!baseDate) {
    const tom = input.match(/\btom\b/i);
    const tod = input.match(/\btod\b/i);
    const nowTok = input.match(/\bnow\b/i);

    if (tom && tom.index !== undefined) {
      baseDate = new Date(now);
      baseDate.setDate(baseDate.getDate() + 1);
      baseDate.setHours(0, 0, 0, 0);
      highlights.push({ start: tom.index, end: tom.index + 3, kind: "date" });
    } else if (tod && tod.index !== undefined) {
      baseDate = new Date(now);
      baseDate.setHours(0, 0, 0, 0);
      highlights.push({ start: tod.index, end: tod.index + 3, kind: "date" });
    } else if (nowTok && nowTok.index !== undefined) {
      baseDate = new Date(now);
      highlights.push({
        start: nowTok.index,
        end: nowTok.index + 3,
        kind: "relative",
      });
    }
  }

  const sortedHighlights = highlights.sort((a, b) => a.start - b.start);

  if (!baseDate) {
    return {
      ok: false,
      reason: "invalid",
      highlights: sortedHighlights,
      validation: {
        ok: false,
        message: "Missing date (use tod, tom, fri, next fri, jun 20, or 20 jun).",
      },
    };
  }

  if (!clock) {
    return {
      ok: false,
      reason: "missing_time",
      highlights: sortedHighlights,
      validation: {
        ok: false,
        message: "Missing time (use am/pm like 1020pm or 10:30PM).",
      },
    };
  }

  if (durationMinutes === null) {
    return {
      ok: false,
      reason: "missing_duration",
      highlights: sortedHighlights,
      validation: {
        ok: false,
        message: "Missing duration (use 30m, 1h, or 1h30m).",
      },
    };
  }

  const startDate = new Date(baseDate);
  startDate.setHours(clock.hours24, clock.minutes, 0, 0);

  if (startDate.getTime() < now.getTime()) {
    return {
      ok: false,
      reason: "invalid",
      highlights: sortedHighlights,
      validation: {
        ok: false,
        message: "Start time cannot be in the past.",
      },
    };
  }

  const maxAllowedDate = addOneMonth(now);
  if (startDate.getTime() > maxAllowedDate.getTime()) {
    return {
      ok: false,
      reason: "invalid",
      highlights: sortedHighlights,
      validation: {
        ok: false,
        message: "Cannot schedule more than 1 month ahead.",
      },
    };
  }

  return {
    ok: true,
    startDate,
    durationMinutes,
    highlights: sortedHighlights,
    startDisplay: formatStartDisplay(startDate),
    durationDisplay: formatDurationWords(durationMinutes),
    validation: { ok: true },
  };
}