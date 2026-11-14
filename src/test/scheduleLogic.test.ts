import { describe, expect, it } from "vitest";
import {
  calculateDayNumber,
  calculateOddNights,
  computeSchedulePreview,
  formatRamadanStatusText,
  getPartForDay,
  getRamadanState,
  getScheduleFieldLocks,
  validateScheduleChange,
} from "@/features/ramadan-admin/logic/scheduleLogic";

describe("schedule rules", () => {
  it("calculates day number and state before, during, and after Ramadan", () => {
    const firstDay = "2027-02-08";

    const dayBefore = calculateDayNumber(firstDay, "2027-02-05");
    expect(dayBefore).toBe(-2);
    expect(getRamadanState(dayBefore, 30)).toBe("before");
    expect(formatRamadanStatusText(dayBefore, 30)).toBe("Starts in 3 days");

    const dayOne = calculateDayNumber(firstDay, "2027-02-08");
    expect(dayOne).toBe(1);
    expect(getRamadanState(dayOne, 30)).toBe("running");
    expect(formatRamadanStatusText(dayOne, 30)).toBe("Day 1 of 30");

    const dayAfter = calculateDayNumber(firstDay, "2027-03-11");
    expect(dayAfter).toBe(32);
    expect(getRamadanState(dayAfter, 30)).toBe("ended");
    expect(formatRamadanStatusText(dayAfter, 30)).toBe("Ramadan has ended");
  });

  it("validates schedule changes and refuses short reasons, no changes, or out-of-range dates", () => {
    const current = { firstDay: "2027-02-08", monthLength: 30 as const };
    const today = "2027-01-20";

    const validResult = validateScheduleChange(
      current,
      { firstDay: "2027-02-09", monthLength: 30, reason: "Moon sighting adjustment" },
      today,
    );
    expect(validResult.valid).toBe(true);

    const shortReason = validateScheduleChange(
      current,
      { firstDay: "2027-02-09", monthLength: 30, reason: "abc" },
      today,
    );
    expect(shortReason.valid).toBe(false);
    expect(shortReason.errors.reason).toBeDefined();

    const noChange = validateScheduleChange(
      current,
      { firstDay: "2027-02-08", monthLength: 30, reason: "Valid reason text" },
      today,
    );
    expect(noChange.valid).toBe(false);
    expect(noChange.errors.form).toBeDefined();

    const outOfRange = validateScheduleChange(
      current,
      { firstDay: "2029-05-01", monthLength: 30, reason: "Too far in the future" },
      today,
    );
    expect(outOfRange.valid).toBe(false);
    expect(outOfRange.errors.firstDay).toBeDefined();
  });

  it("locks firstDay while Ramadan is running and allows monthLength change only from day 28", () => {
    const current = { firstDay: "2027-02-08", monthLength: 30 as const };

    // Day 5 of Ramadan (2027-02-12)
    const day5Today = "2027-02-12";
    const day5Locks = getScheduleFieldLocks(current, day5Today);
    expect(day5Locks.firstDayLocked).toBe(true);
    expect(day5Locks.monthLengthLocked).toBe(true);

    const refusedFirstDayOnDay5 = validateScheduleChange(
      current,
      { firstDay: "2027-02-09", monthLength: 30, reason: "Attempt to shift start date" },
      day5Today,
    );
    expect(refusedFirstDayOnDay5.valid).toBe(false);
    expect(refusedFirstDayOnDay5.errors.firstDay).toBeDefined();

    const refusedLengthOnDay27 = validateScheduleChange(
      current,
      { firstDay: "2027-02-08", monthLength: 29, reason: "Too early for moon sighting" },
      "2027-03-06", // Day 27
    );
    expect(refusedLengthOnDay27.valid).toBe(false);
    expect(refusedLengthOnDay27.errors.monthLength).toBeDefined();

    // Day 28 of Ramadan (2027-03-07)
    const day28Today = "2027-03-07";
    const day28Locks = getScheduleFieldLocks(current, day28Today);
    expect(day28Locks.firstDayLocked).toBe(true);
    expect(day28Locks.monthLengthLocked).toBe(false);

    const allowedLengthOnDay28 = validateScheduleChange(
      current,
      { firstDay: "2027-02-08", monthLength: 29, reason: "Shawwal crescent sighted" },
      day28Today,
    );
    expect(allowedLengthOnDay28.valid).toBe(true);
  });
});

describe("parts and odd nights", () => {
  it("maps days to Rahmah, Maghfirah, and Nijat for 29 and 30 day months", () => {
    expect(getPartForDay(0, 30)).toBeNull();
    expect(getPartForDay(1, 30)).toBe("rahmah");
    expect(getPartForDay(10, 30)).toBe("rahmah");
    expect(getPartForDay(11, 30)).toBe("maghfirah");
    expect(getPartForDay(20, 30)).toBe("maghfirah");
    expect(getPartForDay(21, 30)).toBe("nijat");
    expect(getPartForDay(29, 29)).toBe("nijat");
    expect(getPartForDay(30, 29)).toBeNull();
    expect(getPartForDay(30, 30)).toBe("nijat");
  });

  it("calculates the evening date of each odd night as firstDay + (N - 2) days", () => {
    const nights = calculateOddNights("2027-02-08");
    expect(nights).toEqual([
      { night: 21, eveningDate: "2027-02-27" },
      { night: 23, eveningDate: "2027-03-01" },
      { night: 25, eveningDate: "2027-03-03" },
      { night: 27, eveningDate: "2027-03-05" },
      { night: 29, eveningDate: "2027-03-07" },
    ]);

    const preview29 = computeSchedulePreview(
      { firstDay: "2027-02-08", monthLength: 29 },
      "2027-03-07",
    );
    expect(preview29.dayNumber).toBe(28);
    expect(preview29.day29TwoPortions).toBe(true);
    expect(preview29.currentPart).toBe("nijat");
  });
});
