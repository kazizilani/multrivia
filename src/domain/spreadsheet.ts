import ExcelJS from "exceljs";
import type { ItemSummary } from "./diagnostics";

const FORMULA_PREFIX = /^[=+\-@]/;

export function sanitizeSpreadsheetCell(value: string): string {
  const trimmed = value.trim();
  return FORMULA_PREFIX.test(trimmed) ? `'${trimmed}` : trimmed;
}

export interface TelemetryAnswerRecord {
  studentId: string;
  joinedLate: boolean;
  conflictCount: number;
  forfeitedCount: number;
  questionOrder: number;
  topic: string;
  status: string;
  responseMs: number | null;
  earnedPoints: number;
}

export interface AuditRecord {
  createdAtIso: string;
  eventType: string;
  studentId: string | null;
  detail: string;
}

export async function buildRoomWorkbookBuffer(input: {
  roomCode: string;
  maxPoints: number;
  participantCount: number;
  telemetry: TelemetryAnswerRecord[];
  items: ItemSummary[];
  audit: AuditRecord[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Multrivia";
  wb.created = new Date();

  const summary = wb.addWorksheet("Summary");
  summary.addRow(["Room Code", sanitizeSpreadsheetCell(input.roomCode)]);
  summary.addRow(["Max Points", input.maxPoints]);
  summary.addRow(["Participants", input.participantCount]);
  summary.addRow(["Total Answer Records", input.telemetry.length]);

  const answersSheet = wb.addWorksheet("Answers_Telemetry");
  answersSheet.addRow([
    "Student ID",
    "Joined Late",
    "Lease Conflicts",
    "Tab Forfeits",
    "Q#",
    "Topic",
    "Status",
    "Response (ms)",
    "Earned Points",
  ]);
  for (const row of input.telemetry) {
    answersSheet.addRow([
      sanitizeSpreadsheetCell(row.studentId),
      row.joinedLate ? "YES" : "NO",
      row.conflictCount,
      row.forfeitedCount,
      row.questionOrder,
      sanitizeSpreadsheetCell(row.topic),
      sanitizeSpreadsheetCell(row.status),
      row.responseMs ?? "",
      row.earnedPoints,
    ]);
  }

  const itemsSheet = wb.addWorksheet("Item_Analysis");
  itemsSheet.addRow([
    "Q#",
    "Kind",
    "Topic",
    "Attempts",
    "Answered",
    "Passed",
    "Forfeited",
    "Missed Late",
    "Avg Response (ms)",
    "Avg Points",
  ]);
  for (const item of input.items) {
    itemsSheet.addRow([
      item.orderIndex,
      item.kind,
      sanitizeSpreadsheetCell(item.topic),
      item.attemptCount,
      item.answeredCount,
      item.passedCount,
      item.forfeitedCount,
      item.missedLateCount,
      item.avgResponseMs ?? "",
      item.avgEarnedPoints,
    ]);
  }

  const auditSheet = wb.addWorksheet("Audit");
  auditSheet.addRow(["Timestamp (UTC)", "Event", "Student ID", "Detail"]);
  for (const ev of input.audit) {
    auditSheet.addRow([
      ev.createdAtIso,
      sanitizeSpreadsheetCell(ev.eventType),
      ev.studentId ? sanitizeSpreadsheetCell(ev.studentId) : "",
      sanitizeSpreadsheetCell(ev.detail),
    ]);
  }

  const raw = await wb.xlsx.writeBuffer();
  return Buffer.from(raw);
}