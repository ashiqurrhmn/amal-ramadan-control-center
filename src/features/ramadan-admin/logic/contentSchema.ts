import { z } from "zod";

/**
 * The structure of ramadan_content.json (schemaVersion 1), shared with the
 * App intern. This file checks the SHAPE only. Rules such as "every item has
 * English text" or "a counter needs a target" are in the schema below too,
 * but the workflow rules (who may do what) belong in your own logic folder.
 * Do not change the shape: the app reads the same file.
 */

const text = (max: number) =>
  z.string().trim().min(1, "This field is required.").max(max, `Use at most ${max} characters.`);
const optionalText = (max: number) =>
  z.string().trim().max(max, `Use at most ${max} characters.`).optional();

const itemTranslation = z
  .object({
    title: optionalText(120),
    body: optionalText(600),
    translation: optionalText(400),
  })
  .strict();

const translations = z
  .object({
    bn: itemTranslation.optional(),
    ur: itemTranslation.optional(),
    ar: itemTranslation.optional(),
  })
  .strict();

export const contentItemSchema = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9_-]{0,19}$/, "Use lower case letters, digits, - or _."),
    type: z.enum(["deed", "counter", "nightDeed", "dua", "info"]),
    title: text(120),
    body: optionalText(600),
    arabic: optionalText(600),
    transliteration: optionalText(400),
    translation: optionalText(400),
    target: z.number().int().min(1).max(10000).optional(),
    source: optionalText(200),
    reviewStatus: z.enum(["sample_not_reviewed", "needs_review", "reviewed"]),
    translations: translations.optional(),
  })
  .strict()
  .superRefine((item, ctx) => {
    if (item.type === "counter" && item.target === undefined) {
      ctx.addIssue({ code: "custom", path: ["target"], message: "A counter needs a target." });
    }
    if (item.type !== "counter" && item.target !== undefined) {
      ctx.addIssue({ code: "custom", path: ["target"], message: "Only a counter has a target." });
    }
    if (item.type === "dua" && !item.arabic) {
      ctx.addIssue({
        code: "custom",
        path: ["arabic"],
        message: "A supplication needs Arabic text.",
      });
    }
    if (item.type === "info" && !item.body) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message: "An information card needs a body.",
      });
    }
  });

const partTranslation = z
  .object({
    title: optionalText(60),
    meaning: optionalText(120),
    days: optionalText(60),
    summary: optionalText(300),
  })
  .strict();

export const contentPartSchema = z
  .object({
    title: text(60),
    meaning: text(120),
    days: text(60),
    summary: text(300),
    oddNights: z.array(z.number().int().min(1).max(30)).optional(),
    items: z.array(contentItemSchema),
    translations: z
      .object({
        bn: partTranslation.optional(),
        ur: partTranslation.optional(),
        ar: partTranslation.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .superRefine((part, ctx) => {
    const seen = new Set<string>();
    part.items.forEach((item, index) => {
      if (seen.has(item.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "id"],
          message: "This id is used twice in this part.",
        });
      }
      seen.add(item.id);
    });
  });

export const ramadanContentSchema = z
  .object({
    _readme: z.string().optional(),
    schemaVersion: z.literal(1),
    parts: z
      .object({ rahmah: contentPartSchema, maghfirah: contentPartSchema, nijat: contentPartSchema })
      .strict(),
  })
  .strict();

export type RamadanContentInput = z.input<typeof ramadanContentSchema>;
