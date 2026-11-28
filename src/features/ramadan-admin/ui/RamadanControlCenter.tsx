import { useState } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui";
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
import { ContentPage } from "./pages/ContentPage";
import { FeatureFlagsPage } from "./pages/FeatureFlagsPage";
import { MushafCatalogPage } from "./pages/MushafCatalogPage";
import { OverviewPage } from "./pages/OverviewPage";
import { QuranPlanPage } from "./pages/QuranPlanPage";
import { SchedulePage } from "./pages/SchedulePage";
import { SuhoorIftarPage } from "./pages/SuhoorIftarPage";
import { UserInspectorPage } from "./pages/UserInspectorPage";

export interface RamadanControlCenterProps {
  initialPage?: RamadanPageId;
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
}

export function RamadanControlCenter({
  initialPage = "overview",
  theme,
  onToggleTheme,
}: RamadanControlCenterProps) {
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
  const [hasUnsavedContent, setHasUnsavedContent] = useState(false);
  const [pendingPage, setPendingPage] = useState<RamadanPageId | null>(null);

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
    "mushaf-catalog": MESSAGES.pages.mushafCatalog,
    "user-inspector": MESSAGES.pages.userInspector,
  }[activePage];

  const handleRequestSelectPage = (nextPage: RamadanPageId) => {
    if (nextPage === activePage) return;
    if (activePage === "content" && hasUnsavedContent) {
      setPendingPage(nextPage);
      return;
    }
    setActivePage(nextPage);
  };

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      <ShellSidebar
        activePage={activePage}
        onSelectPage={handleRequestSelectPage}
        drawerOpen={drawerOpen}
        onCloseDrawer={() => setDrawerOpen(false)}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <PageHeader
          title={pageMeta.title}
          meta={pageMeta.meta}
          onOpenDrawer={() => setDrawerOpen(true)}
        />

        <main className="w-full flex-1 px-4 py-6 sm:px-6">
          {activePage === "overview" ? (
            <OverviewPage onNavigate={handleRequestSelectPage} />
          ) : activePage === "schedule" ? (
            <SchedulePage />
          ) : activePage === "flags" ? (
            <FeatureFlagsPage />
          ) : activePage === "quran-plan" ? (
            <QuranPlanPage />
          ) : activePage === "suhoor-iftar" ? (
            <SuhoorIftarPage />
          ) : activePage === "mushaf-catalog" ? (
            <MushafCatalogPage />
          ) : activePage === "user-inspector" ? (
            <UserInspectorPage />
          ) : (
            <ContentPage onUnsavedChange={setHasUnsavedContent} />
          )}
        </main>
      </div>

      {/* Warning dialog when leaving Content page with unsaved changes */}
      <Dialog
        open={pendingPage !== null}
        onOpenChange={(open) => {
          if (!open) setPendingPage(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unsaved changes</DialogTitle>
            <DialogDescription>{MESSAGES.content.unsavedChangesWarning}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPendingPage(null)}>
              {MESSAGES.states.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (pendingPage) {
                  setHasUnsavedContent(false);
                  setActivePage(pendingPage);
                }
                setPendingPage(null);
              }}
            >
              {MESSAGES.states.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
