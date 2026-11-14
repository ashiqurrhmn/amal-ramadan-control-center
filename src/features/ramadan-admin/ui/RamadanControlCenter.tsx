import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui";
import { MESSAGES } from "../messages";
import {
  useClock,
  useContentRepository,
  useDataSource,
  useFlagsRepository,
  useInsightsSource,
  useScheduleRepository,
  useSession,
} from "../providers/providers";
import { PageHeader } from "./PageHeader";
import { ShellSidebar, type RamadanPageId } from "./ShellSidebar";
import { ForbiddenScreen, SignInRequiredScreen } from "./StateViews";
import { FeatureFlagsPage } from "./pages/FeatureFlagsPage";
import { OverviewPage } from "./pages/OverviewPage";
import { SchedulePage } from "./pages/SchedulePage";

export interface RamadanControlCenterProps {
  initialPage?: RamadanPageId;
}

export function RamadanControlCenter({ initialPage = "overview" }: RamadanControlCenterProps) {
  // Verify all 7 required host providers immediately so a missing provider throws an error naming it
  useClock();
  const session = useSession();
  useDataSource();
  useScheduleRepository();
  useFlagsRepository();
  useContentRepository();
  useInsightsSource();

  const [activePage, setActivePage] = useState<RamadanPageId>(initialPage);
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (!session) {
    return <SignInRequiredScreen />;
  }

  if (session.role !== "super_admin") {
    return <ForbiddenScreen />;
  }

  const pageMeta = {
    overview: MESSAGES.pages.overview,
    schedule: MESSAGES.pages.schedule,
    flags: MESSAGES.pages.flags,
    "quran-plan": MESSAGES.pages.quranPlan,
    "suhoor-iftar": MESSAGES.pages.suhoorIftar,
    content: MESSAGES.pages.content,
  }[activePage];

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      <ShellSidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        drawerOpen={drawerOpen}
        onCloseDrawer={() => setDrawerOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <PageHeader
          title={pageMeta.title}
          meta={pageMeta.meta}
          onOpenDrawer={() => setDrawerOpen(true)}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activePage === "overview" ? (
            <OverviewPage onNavigate={setActivePage} />
          ) : activePage === "schedule" ? (
            <SchedulePage />
          ) : activePage === "flags" ? (
            <FeatureFlagsPage />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>{pageMeta.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{pageMeta.meta}</p>
              </CardContent>
            </Card>
          )}
        </main>
      </div>
    </div>
  );
}
