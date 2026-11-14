import { addDays, differenceInCalendarDays, format } from "date-fns";
import type {
  CalendarDate,
  MonthLength,
  PartKey,
  RamadanSchedule,
  ScheduleChange,
} from "../contracts";

export type RamadanState = "before" | "running" | "ended";

export const ODD_NIGHTS = [21, 23, 25, 27, 29] as const;
export type OddNightNumber = (typeof ODD_NIGHTS)[number];

export interface OddNightSchedule {
  night: OddNightNumber;
  eveningDate: CalendarDate;
}

export interface SchedulePreview {
  dayNumber: number;
  state: RamadanState;
  statusText: string;
  currentPart: PartKey | null;
  day29TwoPortions: boolean;
  oddNights: OddNightSchedule[];
  daysUntilStart: number | null;
}

export interface ScheduleFieldLocks {
  firstDayLocked: boolean;
  monthLengthLocked: boolean;
  firstDayLockReason?: string;
  monthLengthLockReason?: string;
}

export interface ScheduleValidationResult {
  valid: boolean;
  errors: Partial<Record<"firstDay" | "monthLength" | "reason" | "form", string>>;
}

/**
 * Formats a Date from Clock.now() into a local CalendarDate ("YYYY-MM-DD").
 */
export function toCalendarDate(date: Date): CalendarDate {
  return format(date, "yyyy-MM-dd");
}

/**
 * Parses a "YYYY-MM-DD" string and checks that it is a real calendar date.
 * Returns null if the format or calendar day is invalid (such as 2027-02-30).
 */
export function parseCalendarDate(value: CalendarDate): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

/**
 * Calculates dayNumber = (today - firstDay in whole days) + 1.
 */
export function calculateDayNumber(firstDay: CalendarDate, today: CalendarDate): number {
  const firstDate = parseCalendarDate(firstDay);
  const todayDate = parseCalendarDate(today);
  if (!firstDate || !todayDate) {
    return 0;
  }
  return differenceInCalendarDays(todayDate, firstDate) + 1;
}

/**
 * Determines the state of Ramadan from the day number and month length.
 */
export function getRamadanState(dayNumber: number, monthLength: MonthLength): RamadanState {
  if (dayNumber < 1) {
    return "before";
  }
  if (dayNumber <= monthLength) {
    return "running";
  }
  return "ended";
}

/**
 * Formats the human-readable status text for the given dayNumber and monthLength.
 */
export function formatRamadanStatusText(dayNumber: number, monthLength: MonthLength): string {
  const state = getRamadanState(dayNumber, monthLength);
  if (state === "before") {
    const daysUntilStart = 1 - dayNumber;
    return daysUntilStart === 1 ? "Starts in 1 day" : `Starts in ${daysUntilStart} days`;
  }
  if (state === "running") {
    return `Day ${dayNumber} of ${monthLength}`;
  }
  return "Ramadan has ended";
}

/**
 * Maps a Ramadan day number (1..monthLength) to its part:
 * - Rahmah: days 1 to 10
 * - Maghfirah: days 11 to 20
 * - Nijat: day 21 to monthLength
 */
export function getPartForDay(dayNumber: number, monthLength: MonthLength): PartKey | null {
  if (dayNumber < 1 || dayNumber > monthLength) {
    return null;
  }
  if (dayNumber <= 10) {
    return "rahmah";
  }
  if (dayNumber <= 20) {
    return "maghfirah";
  }
  return "nijat";
}

/**
 * Calculates the five odd nights (21, 23, 25, 27, 29) and the evening date each begins.
 * Rule: the night belongs to the Ramadan day that has just ended, so the evening date
 * of night N is firstDay + (N - 2) days.
 */
export function calculateOddNights(firstDay: CalendarDate): OddNightSchedule[] {
  const firstDate = parseCalendarDate(firstDay);
  if (!firstDate) {
    return [];
  }
  return ODD_NIGHTS.map((night) => ({
    night,
    eveningDate: format(addDays(firstDate, night - 2), "yyyy-MM-dd"),
  }));
}

/**
 * Determines which schedule form fields are locked based on the current saved schedule and today.
 */
export function getScheduleFieldLocks(
  current: Pick<RamadanSchedule, "firstDay" | "monthLength">,
  today: CalendarDate,
): ScheduleFieldLocks {
  const dayNumber = calculateDayNumber(current.firstDay, today);
  const state = getRamadanState(dayNumber, current.monthLength);

  if (state === "before") {
    return {
      firstDayLocked: false,
      monthLengthLocked: false,
    };
  }

  if (state === "running") {
    const canChangeLength = dayNumber >= 28;
    return {
      firstDayLocked: true,
      monthLengthLocked: !canChangeLength,
      firstDayLockReason: "The first day is locked while Ramadan is running.",
      monthLengthLockReason: canChangeLength
        ? undefined
        : "Month length can only be changed starting on Day 28.",
    };
  }

  return {
    firstDayLocked: true,
    monthLengthLocked: true,
    firstDayLockReason: "The schedule is locked because Ramadan has ended.",
    monthLengthLockReason: "The schedule is locked because Ramadan has ended.",
  };
}

/**
 * Validates a proposed schedule change against all rules in RULES.md section 2.
 */
export function validateScheduleChange(
  current: Pick<RamadanSchedule, "firstDay" | "monthLength">,
  change: ScheduleChange,
  today: CalendarDate,
): ScheduleValidationResult {
  const errors: ScheduleValidationResult["errors"] = {};

  const parsedToday = parseCalendarDate(today);
  const parsedNewFirstDay = parseCalendarDate(change.firstDay);

  if (!parsedNewFirstDay) {
    errors.firstDay = "Enter a valid calendar date (YYYY-MM-DD).";
  }

  if (change.monthLength !== 29 && change.monthLength !== 30) {
    errors.monthLength = "Month length must be 29 or 30 days.";
  }

  const trimmedReason = change.reason.trim();
  if (trimmedReason.length < 5 || trimmedReason.length > 200) {
    errors.reason = "Reason must be between 5 and 200 characters.";
  }

  const firstDayChanged = change.firstDay !== current.firstDay;
  const monthLengthChanged = change.monthLength !== current.monthLength;

  if (!firstDayChanged && !monthLengthChanged) {
    errors.form = "Change at least the first day or the month length before saving.";
  }

  if (parsedNewFirstDay && parsedToday) {
    const diffFromToday = differenceInCalendarDays(parsedNewFirstDay, parsedToday);
    if (diffFromToday < -35 || diffFromToday > 400) {
      errors.firstDay = "First day must be between 35 days before today and 400 days after today.";
    }
  }

  const dayNumber = calculateDayNumber(current.firstDay, today);
  const state = getRamadanState(dayNumber, current.monthLength);

  if (state === "running") {
    if (firstDayChanged) {
      errors.firstDay = "The first day cannot be changed while Ramadan is running.";
    }
    if (monthLengthChanged && dayNumber < 28) {
      errors.monthLength = "Month length can only be changed from Day 28 onwards.";
    }
  } else if (state === "ended") {
    errors.form = "Nothing may change after Ramadan has ended.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Computes "What the app will show today" from the values currently in the form.
 */
export function computeSchedulePreview(
  formValues: { firstDay: CalendarDate; monthLength: MonthLength },
  today: CalendarDate,
): SchedulePreview {
  const parsedFirst = parseCalendarDate(formValues.firstDay);
  const validLength: MonthLength = formValues.monthLength === 29 ? 29 : 30;

  if (!parsedFirst) {
    return {
      dayNumber: 0,
      state: "before",
      statusText: "Invalid start date",
      currentPart: null,
      day29TwoPortions: validLength === 29,
      oddNights: [],
      daysUntilStart: null,
    };
  }

  const dayNumber = calculateDayNumber(formValues.firstDay, today);
  const state = getRamadanState(dayNumber, validLength);
  const statusText = formatRamadanStatusText(dayNumber, validLength);
  const currentPart = getPartForDay(dayNumber, validLength);
  const oddNights = calculateOddNights(formValues.firstDay);

  return {
    dayNumber,
    state,
    statusText,
    currentPart,
    day29TwoPortions: validLength === 29,
    oddNights,
    daysUntilStart: state === "before" ? 1 - dayNumber : null,
  };
}
