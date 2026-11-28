import { useLayoutEffect, useMemo, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster, toast } from "@/ui";
import {
  ClockProvider,
  ContentRepositoryProvider,
  DataSourceProvider,
  DemoClockRepositoryProvider,
  FlagsRepositoryProvider,
  InsightsSourceProvider,
  MushafCatalogRepositoryProvider,
  RamadanControlCenter,
  ScheduleRepositoryProvider,
  SessionProvider,
  UserInspectorRepositoryProvider,
  type AdminSession,
  type CalendarDate,
  type Clock,
} from "@/features/ramadan-admin";
import { DemoControlPanel, type DemoSessionRole } from "./DemoControlPanel";
import {
  DEMO_SESSIONS,
  DemoClock,
  INITIAL_CLOCK_ISO,
  INITIAL_FIRST_DAY,
  MockContentRepository,
  MockDemoClockRepository,
  MockFlagsRepository,
  MockMushafCatalogRepository,
  MockScheduleRepository,
  MockUserInspectorRepository,
  type NetworkMode,
} from "./mockRepositories";
import { SyntheticInsightsSource } from "./syntheticInsights";

interface DemoRuntime {
  clock: DemoClock;
  getRole: () => DemoSessionRole;
  setRoleValue: (r: DemoSessionRole) => void;
  getNetworkMode: () => NetworkMode;
  setNetworkModeValue: (m: NetworkMode) => void;
  getEmptyStats: () => boolean;
  setEmptyStatsValue: (e: boolean) => void;
  scheduleRepo: MockScheduleRepository;
  flagsRepo: MockFlagsRepository;
  demoClockRepo: MockDemoClockRepository;
  mushafCatalogRepo: MockMushafCatalogRepository;
  userInspectorRepo: MockUserInspectorRepository;
  contentRepo: MockContentRepository;
  insightsSource: SyntheticInsightsSource;
}

function createDemoRuntime(): DemoRuntime {
  const clock = new DemoClock(INITIAL_CLOCK_ISO);
  let currentRole: DemoSessionRole = "super_admin";
  let currentNetwork: NetworkMode = "normal";
  let currentEmptyStats = false;

  const controls = {
    getNetworkMode: () => currentNetwork,
    getSession: (): AdminSession | null =>
      currentRole === "signed_out" ? null : DEMO_SESSIONS[currentRole],
    getClock: (): Clock => clock,
    isEmptyStats: () => currentEmptyStats,
  };

  const flagsRepo = new MockFlagsRepository(controls);

  return {
    clock,
    getRole: () => currentRole,
    setRoleValue: (r) => {
      currentRole = r;
    },
    getNetworkMode: () => currentNetwork,
    setNetworkModeValue: (m) => {
      currentNetwork = m;
    },
    getEmptyStats: () => currentEmptyStats,
    setEmptyStatsValue: (e) => {
      currentEmptyStats = e;
    },
    scheduleRepo: new MockScheduleRepository(controls),
    flagsRepo,
    demoClockRepo: new MockDemoClockRepository(flagsRepo),
    mushafCatalogRepo: new MockMushafCatalogRepository(controls),
    userInspectorRepo: new MockUserInspectorRepository(controls),
    contentRepo: new MockContentRepository(controls),
    insightsSource: new SyntheticInsightsSource(controls),
  };
}

export function DemoApp() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      return window.localStorage.getItem("amal-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });
  const [runtime] = useState<DemoRuntime>(() => createDemoRuntime());
  const [role, setRole] = useState<DemoSessionRole>("super_admin");
  const [networkMode, setNetworkMode] = useState<NetworkMode>("normal");
  const [emptyStats, setEmptyStats] = useState(false);
  const [isSampleData, setIsSampleData] = useState(true);
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date(INITIAL_CLOCK_ISO));
  const [firstDay, setFirstDay] = useState<CalendarDate>(INITIAL_FIRST_DAY);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try {
      window.localStorage.setItem("amal-theme", theme);
    } catch {
      // The toggle still works when browser storage is unavailable.
    }
  }, [theme]);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const session: AdminSession | null = role === "signed_out" ? null : DEMO_SESSIONS[role];

  const handleChangeRole = (nextRole: DemoSessionRole) => {
    runtime.setRoleValue(nextRole);
    setRole(nextRole);
  };

  const handleSetDateAndTime = (calendarDate: CalendarDate, timeHHmm: string) => {
    runtime.clock.setCalendarDateAndTime(calendarDate, timeHHmm);
    setCurrentDate(runtime.clock.now());
    setFirstDay(runtime.scheduleRepo.peekSchedule().firstDay);
    void queryClient.invalidateQueries();
  };

  const handleJumpToRamadanDay = (dayNumber: number) => {
    const schedFirstDay = runtime.scheduleRepo.peekSchedule().firstDay;
    const newDate = runtime.clock.jumpToRamadanDay(schedFirstDay, dayNumber);
    setCurrentDate(runtime.clock.now());
    setFirstDay(schedFirstDay);
    void queryClient.invalidateQueries();
    toast.info(`Clock moved to ${newDate} (Day ${dayNumber} relative to ${schedFirstDay})`);
  };

  const handleChangeNetworkMode = (mode: NetworkMode) => {
    runtime.setNetworkModeValue(mode);
    setNetworkMode(mode);
    void queryClient.invalidateQueries();
  };

  const handleToggleEmptyStats = (empty: boolean) => {
    runtime.setEmptyStatsValue(empty);
    setEmptyStats(empty);
    void queryClient.invalidateQueries({ queryKey: ["ramadan", "insights"] });
  };

  const handleSimulateConflict = (target: "schedule" | "flags" | "content" | "all") => {
    if (target === "schedule" || target === "all") {
      runtime.scheduleRepo.simulateExternalEdit();
    }
    if (target === "flags" || target === "all") {
      runtime.flagsRepo.simulateExternalEdit();
    }
    if (target === "content" || target === "all") {
      runtime.contentRepo.simulateExternalEdit();
    }
    toast.warning(
      "Simulated an external edit in the mock repository. Your next save on screen will trigger a ConflictError.",
    );
  };

  const handleResetAll = () => {
    runtime.clock.setDate(new Date(INITIAL_CLOCK_ISO));
    runtime.scheduleRepo.reset();
    runtime.flagsRepo.reset();
    runtime.mushafCatalogRepo.reset();
    runtime.contentRepo.reset();
    runtime.setNetworkModeValue("normal");
    runtime.setEmptyStatsValue(false);
    runtime.setRoleValue("super_admin");
    setCurrentDate(runtime.clock.now());
    setFirstDay(INITIAL_FIRST_DAY);
    setNetworkMode("normal");
    setEmptyStats(false);
    setIsSampleData(true);
    setRole("super_admin");
    queryClient.clear();
    void queryClient.invalidateQueries();
    toast.success("All mock repositories and the demo clock were reset to sample data.");
  };

  const clockValue = useMemo<Clock>(
    () => ({
      now: () => new Date(currentDate.getTime()),
    }),
    [currentDate],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ClockProvider value={clockValue}>
        <SessionProvider value={session}>
          <DataSourceProvider value={{ isSample: isSampleData }}>
            <ScheduleRepositoryProvider value={runtime.scheduleRepo}>
              <FlagsRepositoryProvider value={runtime.flagsRepo}>
                <DemoClockRepositoryProvider value={runtime.demoClockRepo}>
                  <MushafCatalogRepositoryProvider value={runtime.mushafCatalogRepo}>
                    <UserInspectorRepositoryProvider value={runtime.userInspectorRepo}>
                      <ContentRepositoryProvider value={runtime.contentRepo}>
                        <InsightsSourceProvider value={runtime.insightsSource}>
                          <RamadanControlCenter
                            theme={theme}
                            onToggleTheme={() =>
                              setTheme((current) => (current === "light" ? "dark" : "light"))
                            }
                          />
                          <DemoControlPanel
                            role={role}
                            onChangeRole={handleChangeRole}
                            currentDate={currentDate}
                            firstDay={firstDay}
                            onSetDateAndTime={handleSetDateAndTime}
                            onJumpToRamadanDay={handleJumpToRamadanDay}
                            networkMode={networkMode}
                            onChangeNetworkMode={handleChangeNetworkMode}
                            emptyStats={emptyStats}
                            onToggleEmptyStats={handleToggleEmptyStats}
                            isSampleData={isSampleData}
                            onToggleSampleData={setIsSampleData}
                            onSimulateConflict={handleSimulateConflict}
                            onResetAll={handleResetAll}
                          />
                          <Toaster position="top-right" theme={theme} />
                        </InsightsSourceProvider>
                      </ContentRepositoryProvider>
                    </UserInspectorRepositoryProvider>
                  </MushafCatalogRepositoryProvider>
                </DemoClockRepositoryProvider>
              </FlagsRepositoryProvider>
            </ScheduleRepositoryProvider>
          </DataSourceProvider>
        </SessionProvider>
      </ClockProvider>
    </QueryClientProvider>
  );
}
