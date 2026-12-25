export interface RosterParseResult {
  studentIds: string[];
  rawCount: number;
  duplicateCount: number;
  invalidCount: number;
}

const STUDENT_ID_RE = /^[A-Za-z0-9._-]{2,64}$/;

export function parseStudentIdCsv(csvText: string): RosterParseResult {
  const tokens = csvText
    .split(/[\r\n,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (
    tokens.length > 0 &&
    ["student_id", "studentid", "id", "roll", "roll_no"].includes(
      tokens[0].toLowerCase()
    )
  ) {
    tokens.shift();
  }

  const seen = new Set<string>();
  const studentIds: string[] = [];
  let duplicateCount = 0;
  let invalidCount = 0;

  for (const token of tokens) {
    const cleaned = token.replace(/^["']|["']$/g, "").trim();
    if (!cleaned) continue;

    if (!STUDENT_ID_RE.test(cleaned)) {
      invalidCount += 1;
      continue;
    }

    const key = cleaned.toLowerCase();
    if (seen.has(key)) {
      duplicateCount += 1;
      continue;
    }

    seen.add(key);
    studentIds.push(cleaned);
  }

  return {
    studentIds,
    rawCount: tokens.length,
    duplicateCount,
    invalidCount,
  };
}