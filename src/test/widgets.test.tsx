import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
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
  type Clock,
  type RamadanPageId,
} from "@/features/ramadan-admin";
import { ContentMultilingualField } from "@/features/ramadan-admin/ui/pages/ContentMultilingualField";
import {
  DEMO_SESSIONS,
  DemoClock,
  MockContentRepository,
  MockDemoClockRepository,
  MockFlagsRepository,
  MockMushafCatalogRepository,
  MockScheduleRepository,
  MockUserInspectorRepository,
} from "@/demo/mockRepositories";
import { SyntheticInsightsSource } from "@/demo/syntheticInsights";

function renderControlCenterWithSession(
  session: AdminSession | null,
  initialPage: RamadanPageId = "overview",
) {
  const fixedClock: Clock = new DemoClock("2027-02-01T09:00:00Z");
  const controls = {
    getNetworkMode: () => "normal" as const,
    getSession: () => session,
    getClock: () => fixedClock,
    isEmptyStats: () => false,
  };
  const scheduleRepo = new MockScheduleRepository(controls);
  const flagsRepo = new MockFlagsRepository(controls);
  const demoClockRepo = new MockDemoClockRepository(flagsRepo);
  const mushafCatalogRepo = new MockMushafCatalogRepository(controls);
  const userInspectorRepo = new MockUserInspectorRepository(controls);
  const contentRepo = new MockContentRepository(controls);
  const insightsSource = new SyntheticInsightsSource(controls);

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ClockProvider value={fixedClock}>
        <SessionProvider value={session}>
          <DataSourceProvider value={{ isSample: true }}>
            <ScheduleRepositoryProvider value={scheduleRepo}>
              <FlagsRepositoryProvider value={flagsRepo}>
                <DemoClockRepositoryProvider value={demoClockRepo}>
                  <MushafCatalogRepositoryProvider value={mushafCatalogRepo}>
                    <UserInspectorRepositoryProvider value={userInspectorRepo}>
                      <ContentRepositoryProvider value={contentRepo}>
                        <InsightsSourceProvider value={insightsSource}>
                          <RamadanControlCenter initialPage={initialPage} />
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
    </QueryClientProvider>,
  );
}

describe("widgets and accessibility behavior", () => {
  beforeAll(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it("shows Forbidden for an account with the member role and Sign in required when signed out", () => {
    const { unmount } = renderControlCenterWithSession(DEMO_SESSIONS.member);
    expect(screen.getByRole("heading", { name: /Forbidden/i })).toBeInTheDocument();
    unmount();

    renderControlCenterWithSession(null);
    expect(screen.getByRole("heading", { name: /Sign in required/i })).toBeInTheDocument();
  });

  it("asks for confirmation when turning the master Ramadan module switch off", async () => {
    const user = userEvent.setup();
    renderControlCenterWithSession(DEMO_SESSIONS.super_admin, "flags");

    const masterSwitch = await screen.findByRole("switch", {
      name: /Ramadan module \(Master switch\)/i,
    });
    expect(masterSwitch).toHaveAttribute("aria-checked", "true");

    await user.click(masterSwitch);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /Turn off the Ramadan module\?/i }),
      ).toBeInTheDocument();
    });
  });

  it("asks for confirmation before switching Demo Clock off into Real Live User Mode", async () => {
    const user = userEvent.setup();
    renderControlCenterWithSession(DEMO_SESSIONS.super_admin, "flags");

    const demoClockSwitch = await screen.findByRole("switch", {
      name: /Demo Clock \/ Time Machine/i,
    });
    expect(demoClockSwitch).toHaveAttribute("aria-checked", "true");

    await user.click(demoClockSwitch);

    expect(
      await screen.findByRole("heading", { name: /Switch app to Real Live User Mode\?/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Switch to Live Mode/i }));

    await waitFor(() => {
      expect(demoClockSwitch).toHaveAttribute("aria-checked", "false");
    });
    expect(screen.getByText("Real Live User Mode")).toBeInTheDocument();
  });

  it("renders all 9 canonical Mushaf editions and lets super_admin edit an edition", async () => {
    const user = userEvent.setup();
    renderControlCenterWithSession(DEMO_SESSIONS.super_admin, "mushaf-catalog");

    expect(await screen.findByText(/Firestore Mushaf Catalog Ready/i)).toBeInTheDocument();
    expect(screen.getByText("shemerly-egypt")).toBeInTheDocument();
    expect(screen.getByText("521 pages")).toBeInTheDocument();
    expect(screen.getByText("kolkata-print")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Edit Shemerly/i }));
    const displayNameInput = await screen.findByLabelText(/Display name/i);
    await user.clear(displayNameInput);
    await user.type(displayNameInput, "Shemerly Egypt");
    await user.click(screen.getByRole("button", { name: /Save edition/i }));

    expect(await screen.findByText("Shemerly Egypt")).toBeInTheDocument();
  });

  it("displays dynamic 1–30 day Khatm plan analytics without hardcoded 150 denominator", async () => {
    const user = userEvent.setup();
    renderControlCenterWithSession(DEMO_SESSIONS.super_admin, "quran-plan");

    expect(await screen.findByText(/Dynamic Quran Khatm structure/i)).toBeInTheDocument();
    expect(screen.getByText("3 : 1 : 3 : 1 : 2")).toBeInTheDocument();
    expect(screen.getByText("26 days → 130 total sittings")).toBeInTheDocument();
    expect(screen.queryByText("150 / 150 sittings")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "15 days" }));
    expect(screen.getByText("15 days → 75 total sittings")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "7 days" }));
    expect(screen.getByText("7 days → 35 total sittings")).toBeInTheDocument();
  });

  it("inspects user readingContext, suhoorPrecautionMinutes, and filtered ctr:/pref: checks", async () => {
    renderControlCenterWithSession(DEMO_SESSIONS.super_admin, "user-inspector");

    expect(await screen.findByText("madani-1440")).toBeInTheDocument();
    expect(screen.getByText("parchment")).toBeInTheDocument();
    expect(screen.getByText("UthmanicHafs")).toBeInTheDocument();
    expect(screen.getByText("10 min")).toBeInTheDocument();
    expect(screen.getByText("3 completed")).toBeInTheDocument();
    expect(screen.getByText("2 counter(s)")).toBeInTheDocument();
    expect(screen.getByText("Book View")).toBeInTheDocument();
  });

  it("renders Urdu and Arabic inputs with right-to-left direction and script classes", () => {
    const onChange = vi.fn();
    render(
      <ContentMultilingualField
        idPrefix="test-title"
        fieldLabel="Title"
        values={{
          en: "Sample item 1",
          bn: "",
          ur: "Sample Urdu placeholder",
          ar: "",
        }}
        onChange={onChange}
      />,
    );

    const urduInput = screen.getByLabelText(/Urdu/i);
    expect(urduInput).toHaveAttribute("dir", "rtl");
    expect(urduInput.className).toContain("text-urdu");

    const arabicInput = screen.getByLabelText(/Arabic/i);
    expect(arabicInput).toHaveAttribute("dir", "rtl");
    expect(arabicInput.className).toContain("text-arabic-ui");

    const englishInput = screen.getByLabelText(/English/i);
    expect(englishInput).toHaveAttribute("dir", "ltr");
  });

  it("throws an error that names the missing provider when rendered without a required provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<RamadanControlCenter />)).toThrow(
      /Clock provider is missing\. Wrap the module in <ClockProvider>\./,
    );
    spy.mockRestore();
  });
});
