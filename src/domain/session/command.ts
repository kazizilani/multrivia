export interface SessionScheduleSpec {
  dateLabel: string;
  timeLabel: string;
  durationMinutes: number | null;
  isoDate?: string;
}

export interface SessionQuotaSpec {
  requiredCount: number | null;
  bankCount: number | null;
  isQuotaSet: boolean;
}

export interface ParsedSessionCommand {
  email: string;
  monitorPasscode: string;
  studentPasscode: string;
  schedule: SessionScheduleSpec;
  quota: SessionQuotaSpec;
  totalPoints: number;
  allowExtraQuestions: boolean;
  warnings: string[];
  errors: string[];
}

export const DEFAULT_SESSION_COMMAND =
  "-e host@inst.edu -mp monitor-passcode -sp session-passcode -d jun20,2026;1020pm;30m -q 5/8 -s 10";

function tokenizeCommand(input: string): string[] {
  const matches = input.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? [];
  return matches.map((t) => t.replace(/^["']|["']$/g, ""));
}

function parseScheduleToken(raw: string): {
  spec: SessionScheduleSpec;
  warning?: string;
} {
  const [datePart = "", timePart = "", durPart = ""] = raw
    .split(";")
    .map((s) => s.trim());

  const durMatch = durPart.match(/^(\d+)\s*m?$/i);
  const durationMinutes = durMatch ? Number(durMatch[1]) : null;

  let isoDate: string | undefined;
  const parsedDate = Date.parse(datePart);
  if (!Number.isNaN(parsedDate)) {
    isoDate = new Date(parsedDate).toISOString().slice(0, 10);
  }

  const warning =
    !datePart || !timePart
      ? "Schedule expects date;time;duration (e.g. jun20,2026;1020pm;30m)."
      : undefined;

  return {
    spec: {
      dateLabel: datePart || "Unset",
      timeLabel: timePart || "Unset",
      durationMinutes,
      isoDate,
    },
    warning,
  };
}

export function parseSessionCommand(input: string): ParsedSessionCommand {
  const tokens = tokenizeCommand(input);
  const warnings: string[] = [];
  const errors: string[] = [];

  let email = "";
  let monitorPasscode = "";
  let studentPasscode = "";
  let schedule: SessionScheduleSpec = {
    dateLabel: "Unset",
    timeLabel: "Unset",
    durationMinutes: null,
  };
  let quota: SessionQuotaSpec = {
    requiredCount: null,
    bankCount: null,
    isQuotaSet: false,
  };
  let totalPoints = 10;
  let allowExtraQuestions = false;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const next = tokens[i + 1];

    if (token === "-e" && next) {
      email = next;
      i += 1;
    } else if ((token === "-mp" || token === "-p") && next) {
      monitorPasscode = next;
      i += 1;
    } else if (token === "-sp" && next) {
      studentPasscode = next;
      i += 1;
    } else if (token === "-d" && next) {
      const res = parseScheduleToken(next);
      schedule = res.spec;
      if (res.warning) warnings.push(res.warning);
      i += 1;
    } else if (token === "-q" && next) {
      const match = next.match(/^(\d+)\s*\/\s*(\d+)$/);
      if (match) {
        const req = Number(match[1]);
        const bank = Number(match[2]);
        quota = {
          requiredCount: req,
          bankCount: bank,
          isQuotaSet: bank > req && req > 0,
        };
        if (req > bank) {
          errors.push(`Quota ${req}/${bank} cannot require more than bank size.`);
        }
      } else {
        warnings.push(`Unrecognized -q value "${next}" (use 5/8).`);
      }
      i += 1;
    } else if (token === "-s" && next) {
      const pts = Number(next);
      if (Number.isFinite(pts) && pts > 0) {
        totalPoints = pts;
      } else {
        errors.push("Total points (-s) must be > 0.");
      }
      i += 1;
    } else if (token === "-m/n" || token === "-m") {
      allowExtraQuestions = true;
    }
  }

  if (allowExtraQuestions && !quota.isQuotaSet) {
    warnings.push("Extra-question mode (-m/n) applies only when -q sets a quota.");
  }

  return {
    email,
    monitorPasscode,
    studentPasscode,
    schedule,
    quota,
    totalPoints,
    allowExtraQuestions,
    warnings,
    errors,
  };
}

export function setExtraFlagInCommand(
  input: string,
  enabled: boolean
): string {
  const withoutFlags = input
    .replace(/\s+-m\/n(?=\s|$)/g, "")
    .replace(/\s+-m(?=\s|$)/g, "")
    .trim();
  return enabled ? `${withoutFlags} -m/n` : withoutFlags;
}