import { FirebaseError } from "firebase/app";
import { describe, expect, it } from "vitest";
import {
  ConflictError,
  ForbiddenError,
  NetworkError,
  type AdminSession,
} from "@/features/ramadan-admin";
import {
  parseDemoClockFlag,
  parseFeatureFlags,
  parseSchedule,
  parseScheduleHistoryEntry,
  requireSuperAdmin,
  toRepositoryError,
} from "@/integrations/firebase/repositorySupport";

const superAdmin: AdminSession = {
  uid: "admin-1",
  displayName: "Admin Example",
  email: "admin@example.test",
  role: "super_admin",
};

describe("Firebase repository support", () => {
  it("parses the shared schedule document shape", () => {
    expect(
      parseSchedule({
        firstDay: "2027-02-08",
        monthLength: 30,
        version: 1,
        updatedAt: "2026-11-19T10:00:00Z",
        updatedByName: "Admin Example",
      }),
    ).toMatchObject({ firstDay: "2027-02-08", monthLength: 30, version: 1 });
  });

  it("rejects an invalid schedule before the dashboard uses it", () => {
    expect(() =>
      parseSchedule({
        firstDay: "2027-02-08",
        monthLength: 31,
        version: 1,
        updatedAt: "2026-11-19T10:00:00Z",
        updatedByName: "Admin Example",
      }),
    ).toThrow(NetworkError);
  });

  it("parses flags and history using the agreed field names", () => {
    expect(
      parseFeatureFlags({
        moduleEnabled: true,
        khatmEnabled: true,
        timesEnabled: false,
        partsEnabled: true,
        version: 2,
        updatedAt: "2026-11-19T10:00:00Z",
        updatedByName: "Admin Example",
      }).timesEnabled,
    ).toBe(false);

    expect(
      parseScheduleHistoryEntry("history-1", {
        at: "2026-11-19T10:00:00Z",
        byName: "Admin Example",
        from: { firstDay: "2027-02-08", monthLength: 30 },
        to: { firstDay: "2027-02-08", monthLength: 29 },
        reason: "Moon sighting update",
        resultingVersion: 2,
      }).id,
    ).toBe("history-1");
  });

  it("parses demoClockEnabled and defaults legacy flag documents to true", () => {
    const withLiveMode = {
      moduleEnabled: true,
      demoClockEnabled: false,
      khatmEnabled: true,
      timesEnabled: true,
      partsEnabled: true,
      version: 3,
      updatedAt: "2026-11-28T02:15:00Z",
      updatedByName: "Admin Example",
    };

    expect(parseFeatureFlags(withLiveMode).version).toBe(3);
    expect(parseDemoClockFlag(withLiveMode)).toMatchObject({
      demoClockEnabled: false,
      version: 3,
    });

    const legacyDoc = {
      moduleEnabled: true,
      khatmEnabled: true,
      timesEnabled: true,
      partsEnabled: true,
      version: 1,
      updatedAt: "2026-11-19T10:00:00Z",
      updatedByName: "Admin Example",
    };
    expect(parseDemoClockFlag(legacyDoc).demoClockEnabled).toBe(true);
  });

  it("requires the super admin role before repository access", () => {
    expect(requireSuperAdmin(superAdmin)).toBe(superAdmin);
    expect(() => requireSuperAdmin({ ...superAdmin, role: "member" })).toThrow(ForbiddenError);
    expect(() => requireSuperAdmin(null)).toThrow(ForbiddenError);
  });

  it("preserves contract errors and maps Firebase permission failures", () => {
    const conflict = new ConflictError(4);
    expect(toRepositoryError(conflict)).toBe(conflict);
    expect(toRepositoryError(new FirebaseError("permission-denied", "Denied"))).toBeInstanceOf(
      ForbiddenError,
    );
    expect(toRepositoryError(new Error("Unexpected"))).toBeInstanceOf(NetworkError);
  });
});
