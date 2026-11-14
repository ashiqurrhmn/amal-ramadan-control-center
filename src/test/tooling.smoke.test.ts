import { describe, expect, it } from "vitest";
import sample from "@/demo/data/ramadan_content_sample.json";
import { ramadanContentSchema } from "@/features/ramadan-admin/logic/contentSchema";
import { REQUIRED_PROVIDERS } from "@/features/ramadan-admin/providers/providers";

/**
 * Smoke tests: they only prove that the tools work and that the sample file
 * matches the schema. They do NOT count towards your 10 tests.
 */
describe("starter smoke tests", () => {
  it("runs the test tool", () => {
    expect(1 + 1).toBe(2);
  });

  it("accepts the sample content file with the content schema", () => {
    const result = ramadanContentSchema.safeParse(sample);
    expect(result.success).toBe(true);
  });

  it("lists the seven providers the host must supply", () => {
    expect(REQUIRED_PROVIDERS).toHaveLength(7);
  });
});
