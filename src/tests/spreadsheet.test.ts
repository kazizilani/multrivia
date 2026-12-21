import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  buildRoomWorkbookBuffer,
  sanitizeSpreadsheetCell,
} from "../domain/spreadsheet";

describe("spreadsheet helpers", () => {
  it("neutralizes spreadsheet formula injection prefixes", () => {
    expect(sanitizeSpreadsheetCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeSpreadsheetCell("+cmd|' /C calc'!A0")).toBe(
      "'+cmd|' /C calc'!A0"
    );
    expect(sanitizeSpreadsheetCell("  normal value  ")).toBe("normal value");
  });

  it("builds a readable xlsx workbook with all 4 sheets", async () => {
    const buf = await buildRoomWorkbookBuffer({
      roomCode: "brac-rahman-cs101",
      maxPoints: 10,
      participantCount: 1,
      telemetry: [
        {
          studentId: "=EVIL()",
          joinedLate: false,
          conflictCount: 0,
          forfeitedCount: 0,
          questionOrder: 1,
          topic: "Intro",
          status: "answered",
          responseMs: 900,
          earnedPoints: 2,
        },
      ],
      items: [
        {
          questionId: "q1",
          orderIndex: 1,
          kind: "single",
          topic: "Intro",
          attemptCount: 1,
          answeredCount: 1,
          passedCount: 0,
          forfeitedCount: 0,
          missedLateCount: 0,
          avgResponseMs: 900,
          avgEarnedPoints: 2,
        },
      ],
      audit: [
        {
          createdAtIso: "2026-12-21T00:00:00.000Z",
          eventType: "room_created",
          studentId: null,
          detail: "{}",
        },
      ],
    });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    expect(wb.worksheets.map((ws) => ws.name)).toEqual([
      "Summary",
      "Answers_Telemetry",
      "Item_Analysis",
      "Audit",
    ]);
    expect(wb.getWorksheet("Answers_Telemetry")?.getCell("A2").value).toBe(
      "'=EVIL()"
    );
  });
});
