import type { ContentItem, ItemType, TranslatedLocale } from "../contracts";
import { contentItemSchema } from "./contentSchema";

export const SHEET_COLUMNS = [
  "type",
  "title",
  "body",
  "arabic",
  "transliteration",
  "translation",
  "target",
  "source",
  "title_bn",
  "body_bn",
  "translation_bn",
  "title_ur",
  "body_ur",
  "translation_ur",
  "title_ar",
  "body_ar",
  "translation_ar",
] as const;

export interface SheetItemRow {
  sheetRow: number;
  item: Omit<ContentItem, "id">;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (char === '"') {
      if (quoted && input[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (quoted || cell.length === 0) {
        quoted = !quoted;
      } else {
        throw new Error(`Invalid quote in CSV row ${rows.length + 1}.`);
      }
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && input[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (quoted) throw new Error("CSV has an unclosed quoted cell.");
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function parseContentSheet(text: string): SheetItemRow[] {
  return parseContentSheetRows(parseCsv(text));
}

/** Accepts the first worksheet returned by the host's XLSX reader. */
export function parseContentSheetRows(sheetRows: readonly (readonly unknown[])[]): SheetItemRow[] {
  const rows = sheetRows.map((row) =>
    row.map((value) => (value === null || value === undefined ? "" : String(value))),
  );
  if (rows.length < 2) throw new Error("The sheet needs a header and at least one item row.");

  const headers = rows[0].map((header) => header.trim().toLowerCase());
  if (new Set(headers).size !== headers.length) throw new Error("The sheet has duplicate columns.");
  if (!headers.includes("type") || !headers.includes("title")) {
    throw new Error("The sheet must have type and title columns.");
  }
  const unknown = headers.filter(
    (header) => !SHEET_COLUMNS.includes(header as (typeof SHEET_COLUMNS)[number]),
  );
  if (unknown.length > 0) throw new Error(`Unknown sheet columns: ${unknown.join(", ")}.`);

  const result: SheetItemRow[] = [];
  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const cells = rows[rowIndex];
    if (cells.every((cell) => cell.trim() === "")) continue;
    if (cells.length > headers.length && cells.slice(headers.length).some((cell) => cell.trim())) {
      throw new Error(
        `Sheet row ${rowIndex + 1} has ${cells.length} cells; expected ${headers.length}.`,
      );
    }
    const values = Object.fromEntries(
      headers.map((header, index) => [header, cells[index].trim()]),
    );
    const type = values.type as ItemType;
    const item: ContentItem = {
      id: "import-preview",
      type,
      title: values.title,
      reviewStatus: "needs_review",
    };
    for (const field of ["body", "arabic", "transliteration", "translation", "source"] as const) {
      if (values[field]) item[field] = values[field];
    }
    if (values.target) {
      if (!/^\d+$/.test(values.target))
        throw new Error(`Sheet row ${rowIndex + 1}: target must be a whole number.`);
      item.target = Number(values.target);
    }
    for (const locale of ["bn", "ur", "ar"] as const satisfies readonly TranslatedLocale[]) {
      for (const field of ["title", "body", "translation"] as const) {
        const value = values[`${field}_${locale}`];
        if (!value) continue;
        item.translations ??= {};
        item.translations[locale] ??= {};
        item.translations[locale][field] = value;
      }
    }
    const parsed = contentItemSchema.safeParse(item);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new Error(`Sheet row ${rowIndex + 1}, ${issue.path.join(".")}: ${issue.message}`);
    }
    const { id: _id, ...importedItem } = parsed.data;
    void _id;
    result.push({ sheetRow: rowIndex + 1, item: importedItem });
  }
  if (result.length === 0) throw new Error("The sheet has no item rows.");
  return result;
}
