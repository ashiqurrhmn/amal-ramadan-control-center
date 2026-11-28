import { describe, expect, it } from "vitest";
import {
  parseContentSheet,
  parseContentSheetRows,
} from "@/features/ramadan-admin/logic/contentSheetImport";

describe("Google Sheet CSV content import", () => {
  it("maps a quoted multilingual row into item form values", () => {
    const rows = parseContentSheet(
      'type,title,body,title_bn,body_bn,source\r\ninfo,"A title, with comma","First line\nSecond line",Bangla title,Bangla body,Reference\r\n',
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].sheetRow).toBe(2);
    expect(rows[0].item).toMatchObject({
      type: "info",
      title: "A title, with comma",
      body: "First line\nSecond line",
      source: "Reference",
      reviewStatus: "needs_review",
      translations: { bn: { title: "Bangla title", body: "Bangla body" } },
    });
  });

  it("rejects incomplete item rows with a useful row number", () => {
    expect(() => parseContentSheet("type,title,arabic\ndua,Dua,")).toThrow(
      "Sheet row 2, arabic: A supplication needs Arabic text.",
    );
  });

  it("rejects unexpected columns and malformed CSV", () => {
    expect(() => parseContentSheet("type,title,secret\ndeed,Title,x")).toThrow(
      "Unknown sheet columns: secret.",
    );
    expect(() => parseContentSheet('type,title\ndeed,"unclosed')).toThrow(
      "CSV has an unclosed quoted cell.",
    );
  });

  it("maps typed XLSX cells, including numeric targets and empty trailing cells", () => {
    const rows = parseContentSheetRows([
      ["type", "title", "target", "title_bn"],
      ["counter", "Dhikr", 33, null],
    ]);
    expect(rows[0].item).toMatchObject({ type: "counter", title: "Dhikr", target: 33 });
  });
});
