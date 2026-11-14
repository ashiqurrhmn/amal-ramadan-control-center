import { createRandom, randomInt } from "./seededRandom";
import {
  NetworkError,
  type AlertStats,
  type InsightsPeriod,
  type InsightsSource,
  type OverviewStats,
  type PartsStats,
  type QuranPlanStats,
} from "@/features/ramadan-admin/contracts";
import type { SimulationControls } from "./mockRepositories";

const PERIOD_SEED: Record<InsightsPeriod, number> = {
  "7d": 144807,
  "30d": 144830,
  "12m": 144812,
};

const MONTH_LABELS = [
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
  "Jan",
  "Feb",
  "Mar",
];

export interface InsightsSimulationControls extends SimulationControls {
  isEmptyStats(): boolean;
}

async function applyInsightsDelayAndErrors(controls: InsightsSimulationControls): Promise<void> {
  const mode = controls.getNetworkMode();
  if (mode === "slow") {
    await new Promise((resolve) => setTimeout(resolve, 750));
  } else if (mode === "failing") {
    await new Promise((resolve) => setTimeout(resolve, 200));
    throw new NetworkError("Statistics could not be loaded from the service.");
  } else if (mode === "offline") {
    throw new NetworkError("You are offline. Reconnect and retry loading statistics.");
  }
}

/**
 * Deterministic synthetic InsightsSource built with createRandom(seed).
 * Produces the exact same aggregated numbers on every run.
 */
export class SyntheticInsightsSource implements InsightsSource {
  private readonly controls: InsightsSimulationControls;

  constructor(controls: InsightsSimulationControls) {
    this.controls = controls;
  }

  async overview(period: InsightsPeriod): Promise<OverviewStats> {
    await applyInsightsDelayAndErrors(this.controls);

    if (this.controls.isEmptyStats()) {
      return {
        period,
        activeUsers: { value: 0, previous: 0 },
        sittingsCompleted: { value: 0, previous: 0 },
        daysCompleted: { value: 0, previous: 0 },
        khatmsCompleted: { value: 0, previous: 0 },
        alertsOnShare: { value: 0, previous: 0 },
        series: [],
      };
    }

    const rng = createRandom(PERIOD_SEED[period]);
    const scale = period === "7d" ? 1 : period === "30d" ? 4 : 14;

    const activeValue = randomInt(rng, 4200, 5600) * scale;
    const activePrev = randomInt(rng, 3900, 5100) * scale;

    const sittingsValue = randomInt(rng, 18500, 24000) * scale;
    const sittingsPrev = randomInt(rng, 16800, 22000) * scale;

    const daysValue = randomInt(rng, 3400, 4800) * scale;
    const daysPrev = randomInt(rng, 3100, 4500) * scale;

    const khatmsValue = randomInt(rng, 320, 620) * scale;
    const khatmsPrev = randomInt(rng, 290, 580) * scale;

    const alertsShareVal = Number((0.68 + rng() * 0.14).toFixed(2));
    const alertsSharePrev = Number((0.64 + rng() * 0.12).toFixed(2));

    const pointsCount = period === "7d" ? 7 : period === "30d" ? 15 : 12;
    const series = Array.from({ length: pointsCount }, (_, idx) => {
      const label =
        period === "12m"
          ? MONTH_LABELS[idx % MONTH_LABELS.length]
          : period === "30d"
            ? `D${idx * 2 + 1}`
            : `Day ${idx + 1}`;
      return {
        label,
        sittings: randomInt(rng, 2100, 3800) * (period === "12m" ? 8 : 1),
        alertsOn: randomInt(rng, 1400, 2600) * (period === "12m" ? 8 : 1),
      };
    });

    return {
      period,
      activeUsers: { value: activeValue, previous: activePrev },
      sittingsCompleted: { value: sittingsValue, previous: sittingsPrev },
      daysCompleted: { value: daysValue, previous: daysPrev },
      khatmsCompleted: { value: khatmsValue, previous: khatmsPrev },
      alertsOnShare: { value: alertsShareVal, previous: alertsSharePrev },
      series,
    };
  }

  async quranPlan(): Promise<QuranPlanStats> {
    await applyInsightsDelayAndErrors(this.controls);

    if (this.controls.isEmptyStats()) {
      return {
        byDay: [],
        bySlot: [],
        catchUpShare: 0,
        onTrackUsers: 0,
        khatmCompletedUsers: 0,
      };
    }

    const rng = createRandom(144899);
    const byDay = Array.from({ length: 30 }, (_, idx) => {
      const day = idx + 1;
      // Gradual tapering with odd-night recovery spikes
      const base = Math.max(0.38, 0.88 - idx * 0.015 + (day >= 21 && day % 2 === 1 ? 0.08 : 0));
      const jitter = (rng() - 0.5) * 0.06;
      const completedShare = Number(Math.min(0.95, Math.max(0.25, base + jitter)).toFixed(2));
      return { day, completedShare };
    });

    const slots = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
    const slotBase = [0.84, 0.72, 0.68, 0.61, 0.79];
    const bySlot = slots.map((slot, idx) => ({
      slot,
      completedShare: Number((slotBase[idx] + (rng() - 0.5) * 0.04).toFixed(2)),
    }));

    return {
      byDay,
      bySlot,
      catchUpShare: 0.19,
      onTrackUsers: 3840,
      khatmCompletedUsers: 1290,
    };
  }

  async alerts(): Promise<AlertStats> {
    await applyInsightsDelayAndErrors(this.controls);

    if (this.controls.isEmptyStats()) {
      return {
        leadMinutes: [],
        suhoorOnShare: 0,
        iftarOnShare: 0,
        precaution: [],
      };
    }

    const rng = createRandom(144877);
    return {
      leadMinutes: [
        { minutes: 15, users: randomInt(rng, 1450, 1650) },
        { minutes: 30, users: randomInt(rng, 2300, 2600) },
        { minutes: 45, users: randomInt(rng, 980, 1180) },
        { minutes: 60, users: randomInt(rng, 620, 780) },
      ],
      suhoorOnShare: 0.76,
      iftarOnShare: 0.84,
      precaution: [
        { bucket: "0", users: randomInt(rng, 820, 960) },
        { bucket: "1-5", users: randomInt(rng, 2100, 2400) },
        { bucket: "6-10", users: randomInt(rng, 1540, 1780) },
        { bucket: "11-15", users: randomInt(rng, 490, 640) },
      ],
    };
  }

  async parts(): Promise<PartsStats> {
    await applyInsightsDelayAndErrors(this.controls);

    if (this.controls.isEmptyStats()) {
      return {
        rahmah: { checklistCompletionShare: 0 },
        maghfirah: { averageCounterReachedShare: 0, resetShare: 0 },
        nijat: { oddNightEngagement: [] },
      };
    }

    return {
      rahmah: {
        checklistCompletionShare: 0.78,
      },
      maghfirah: {
        averageCounterReachedShare: 0.69,
        resetShare: 0.24,
      },
      nijat: {
        oddNightEngagement: [
          { night: 21, share: 0.71 },
          { night: 23, share: 0.68 },
          { night: 25, share: 0.75 },
          { night: 27, share: 0.89 },
          { night: 29, share: 0.73 },
        ],
      },
    };
  }
}
