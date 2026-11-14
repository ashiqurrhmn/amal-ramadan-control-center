import { useState } from "react";
import { format } from "date-fns";
import {
  Clock as ClockIcon,
  RotateCcw,
  Settings2,
  ShieldAlert,
  UserCheck,
  Wifi,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button, Badge, Input, Label } from "@/ui";
import type { CalendarDate } from "@/features/ramadan-admin/contracts";
import type { NetworkMode } from "./mockRepositories";

export type DemoSessionRole = "super_admin" | "member" | "signed_out";

export interface DemoControlPanelProps {
  role: DemoSessionRole;
  onChangeRole: (role: DemoSessionRole) => void;
  currentDate: Date;
  firstDay: CalendarDate;
  onSetDateAndTime: (calendarDate: CalendarDate, timeHHmm: string) => void;
  onJumpToRamadanDay: (dayNumber: number) => void;
  networkMode: NetworkMode;
  onChangeNetworkMode: (mode: NetworkMode) => void;
  emptyStats: boolean;
  onToggleEmptyStats: (empty: boolean) => void;
  isSampleData: boolean;
  onToggleSampleData: (isSample: boolean) => void;
  onSimulateConflict: (target: "schedule" | "flags" | "content" | "all") => void;
  onResetAll: () => void;
}

const JUMP_PRESETS: { label: string; day: number }[] = [
  { label: "Before (-7d)", day: -6 },
  { label: "Day 1", day: 1 },
  { label: "Day 5", day: 5 },
  { label: "Day 15", day: 15 },
  { label: "Day 27", day: 27 },
  { label: "Day 28", day: 28 },
  { label: "Day 29", day: 29 },
  { label: "Ended (Day 32)", day: 32 },
];

export function DemoControlPanel({
  role,
  onChangeRole,
  currentDate,
  firstDay,
  onSetDateAndTime,
  onJumpToRamadanDay,
  networkMode,
  onChangeNetworkMode,
  emptyStats,
  onToggleEmptyStats,
  isSampleData,
  onToggleSampleData,
  onSimulateConflict,
  onResetAll,
}: DemoControlPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [customDay, setCustomDay] = useState("1");

  if (import.meta.env.PROD) {
    return null;
  }

  const dateInputVal = format(currentDate, "yyyy-MM-dd");
  const timeInputVal = format(currentDate, "HH:mm");

  return (
    <aside
      aria-label="Demo control panel"
      className="fixed bottom-4 right-4 z-50 w-[min(24rem,calc(100vw-2rem))] rounded-xl border bg-card text-card-foreground shadow-lg"
    >
      <div className="flex items-center justify-between gap-2 border-b bg-navy px-4 py-2.5 text-navy-fg rounded-t-xl">
        <div className="flex items-center gap-2">
          <Settings2 className="size-4 text-teal-soft" aria-hidden />
          <span className="font-display text-sm font-semibold">Demo Control Panel</span>
          <Badge tone="neutral" className="border-gold bg-navy-active text-xs text-navy-fg">
            {dateInputVal}
          </Badge>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-controls="demo-control-panel-body"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-xs text-navy-fg hover:bg-navy-active"
        >
          {expanded ? (
            <>
              <span className="mr-1">Hide</span>
              <ChevronDown className="size-4" aria-hidden />
            </>
          ) : (
            <>
              <span className="mr-1">Open</span>
              <ChevronUp className="size-4" aria-hidden />
            </>
          )}
        </button>
      </div>

      {expanded ? (
        <div
          id="demo-control-panel-body"
          className="max-h-[78vh] space-y-4 overflow-y-auto p-4 text-xs"
        >
          {/* 1. Account / Role switcher */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 font-medium text-foreground">
              <UserCheck className="size-3.5 text-teal" aria-hidden />
              <span>Signed-in account</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Account role">
              {(
                [
                  { id: "super_admin", label: "super_admin" },
                  { id: "member", label: "member" },
                  { id: "signed_out", label: "Signed out" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={role === item.id}
                  onClick={() => onChangeRole(item.id)}
                  className={`min-h-11 rounded-md border px-2 py-1.5 font-medium transition-colors ${
                    role === item.id
                      ? "border-teal bg-teal text-primary-foreground"
                      : "bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Clock & Jump to Ramadan Day */}
          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <ClockIcon className="size-3.5 text-teal" aria-hidden />
                <span>Demo Clock (Start: {firstDay})</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="demo-clock-date" className="text-xs">
                  Date
                </Label>
                <Input
                  id="demo-clock-date"
                  type="date"
                  value={dateInputVal}
                  onChange={(e) => {
                    if (e.target.value) {
                      onSetDateAndTime(e.target.value, timeInputVal);
                    }
                  }}
                  className="mt-1 h-9 text-xs"
                />
              </div>
              <div>
                <Label htmlFor="demo-clock-time" className="text-xs">
                  Time
                </Label>
                <Input
                  id="demo-clock-time"
                  type="time"
                  value={timeInputVal}
                  onChange={(e) => {
                    if (e.target.value) {
                      onSetDateAndTime(dateInputVal, e.target.value);
                    }
                  }}
                  className="mt-1 h-9 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-muted-foreground">Jump to day of Ramadan:</span>
              <div className="flex flex-wrap gap-1">
                {JUMP_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onJumpToRamadanDay(preset.day)}
                    className="min-h-9 rounded border bg-muted/60 px-2 py-1 text-xs text-foreground hover:bg-teal-soft"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <Label htmlFor="demo-custom-day" className="sr-only">
                  Custom day number
                </Label>
                <Input
                  id="demo-custom-day"
                  type="number"
                  min={-30}
                  max={60}
                  value={customDay}
                  onChange={(e) => setCustomDay(e.target.value)}
                  className="h-9 w-20 text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const n = Number(customDay);
                    if (!Number.isNaN(n)) {
                      onJumpToRamadanDay(n);
                    }
                  }}
                  className="min-h-9 text-xs"
                >
                  Jump to day {customDay || "1"}
                </Button>
              </div>
            </div>
          </div>

          {/* 3. Network & State Simulation */}
          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center gap-1.5 font-medium text-foreground">
              <Wifi className="size-3.5 text-teal" aria-hidden />
              <span>Repository speed & failures</span>
            </div>
            <div className="grid grid-cols-4 gap-1" role="group" aria-label="Network mode">
              {(["normal", "slow", "failing", "offline"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={networkMode === mode}
                  onClick={() => onChangeNetworkMode(mode)}
                  className={`min-h-11 rounded border px-1.5 py-1 capitalize transition-colors ${
                    networkMode === mode
                      ? "border-teal bg-teal text-primary-foreground"
                      : "bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <label className="flex items-center gap-2 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={emptyStats}
                  onChange={(e) => onToggleEmptyStats(e.target.checked)}
                  className="size-4 accent-teal"
                />
                <span>Empty statistics state</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={isSampleData}
                  onChange={(e) => onToggleSampleData(e.target.checked)}
                  className="size-4 accent-teal"
                />
                <span>Sample data tag</span>
              </label>
            </div>
          </div>

          {/* 4. Conflict simulation */}
          <div className="space-y-1.5 border-t pt-3">
            <div className="flex items-center gap-1.5 font-medium text-foreground">
              <ShieldAlert className="size-3.5 text-warn" aria-hidden />
              <span>Simulate &ldquo;someone else edited this&rdquo; (Conflict)</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSimulateConflict("all")}
                className="min-h-11 text-xs"
              >
                Trigger conflict on all
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSimulateConflict("schedule")}
                className="min-h-11 text-xs"
              >
                Schedule conflict
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSimulateConflict("flags")}
                className="min-h-11 text-xs"
              >
                Flags conflict
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSimulateConflict("content")}
                className="min-h-11 text-xs"
              >
                Content conflict
              </Button>
            </div>
          </div>

          {/* 5. Reset all data */}
          <div className="border-t pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={onResetAll}
              className="min-h-11 w-full gap-1.5 border-bad/40 text-xs text-bad hover:bg-bad-soft"
            >
              <RotateCcw className="size-3.5" aria-hidden />
              Reset all mock data to sample
            </Button>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
