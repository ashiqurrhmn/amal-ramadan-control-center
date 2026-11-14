import { useState, type ReactNode } from "react";
import {
  BarChart3,
  BookOpen,
  Calendar,
  FileText,
  LayoutDashboard,
  Lock,
  Search,
  ToggleLeft,
  X,
} from "lucide-react";
import { cn, Input } from "@/ui";
import { MESSAGES } from "../messages";

export type RamadanPageId =
  "overview" | "schedule" | "flags" | "quran-plan" | "suhoor-iftar" | "content";

export interface NavItemConfig {
  id: RamadanPageId;
  label: string;
  icon: ReactNode;
}

const RAMADAN_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: "overview",
    label: MESSAGES.pages.overview.label,
    icon: <LayoutDashboard className="size-4 shrink-0" aria-hidden />,
  },
  {
    id: "schedule",
    label: MESSAGES.pages.schedule.label,
    icon: <Calendar className="size-4 shrink-0" aria-hidden />,
  },
  {
    id: "flags",
    label: MESSAGES.pages.flags.label,
    icon: <ToggleLeft className="size-4 shrink-0" aria-hidden />,
  },
  {
    id: "quran-plan",
    label: MESSAGES.pages.quranPlan.label,
    icon: <BookOpen className="size-4 shrink-0" aria-hidden />,
  },
  {
    id: "suhoor-iftar",
    label: MESSAGES.pages.suhoorIftar.label,
    icon: <BarChart3 className="size-4 shrink-0" aria-hidden />,
  },
  {
    id: "content",
    label: MESSAGES.pages.content.label,
    icon: <FileText className="size-4 shrink-0" aria-hidden />,
  },
];

const OLD_GROUPS: readonly {
  groupLabel: string;
  items: readonly string[];
}[] = [
  {
    groupLabel: MESSAGES.navGroups.overview,
    items: [MESSAGES.disabledNavItems.mainOverview],
  },
  {
    groupLabel: MESSAGES.navGroups.appAndProduct,
    items: [
      MESSAGES.disabledNavItems.appHealth,
      MESSAGES.disabledNavItems.soulStack,
      MESSAGES.disabledNavItems.amalGallery,
    ],
  },
  {
    groupLabel: MESSAGES.navGroups.fellowship,
    items: [
      MESSAGES.disabledNavItems.fellowshipOverview,
      MESSAGES.disabledNavItems.gRoute,
      MESSAGES.disabledNavItems.creatorRoute,
      MESSAGES.disabledNavItems.allMembers,
    ],
  },
];

export interface ShellSidebarProps {
  activePage: RamadanPageId;
  onSelectPage: (page: RamadanPageId) => void;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
}

export function ShellSidebar({
  activePage,
  onSelectPage,
  drawerOpen,
  onCloseDrawer,
}: ShellSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const query = searchQuery.trim().toLowerCase();

  const filteredRamadanItems = RAMADAN_NAV_ITEMS.filter(
    (item) => !query || item.label.toLowerCase().includes(query),
  );

  const sidebarContent = (
    <div className="flex h-full w-64 flex-col bg-navy text-navy-fg">
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-navy-active px-5 py-4">
        <div>
          <p className="font-display text-2xl leading-none font-semibold text-navy-fg">
            {MESSAGES.brand.title}
          </p>
          <p className="mt-1 text-xs text-navy-muted">{MESSAGES.brand.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onCloseDrawer}
          aria-label={MESSAGES.brand.closeMenuLabel}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-navy-fg hover:bg-navy-active lg:hidden"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>

      {/* Search input */}
      <div className="px-4 pt-3 pb-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-navy-muted"
            aria-hidden
          />
          <Input
            type="search"
            aria-label={MESSAGES.brand.searchPlaceholder}
            placeholder={MESSAGES.brand.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 border-navy-active bg-navy-active/60 pl-9 text-sm text-navy-fg placeholder:text-navy-muted"
          />
        </div>
      </div>

      {/* Navigation groups */}
      <nav
        aria-label={MESSAGES.brand.subtitle}
        className="flex-1 space-y-5 overflow-y-auto px-3 py-3"
      >
        {/* Active RAMADAN group */}
        <div>
          <p className="px-2 text-xs font-semibold tracking-wider text-navy-muted uppercase">
            {MESSAGES.navGroups.ramadan}
          </p>
          <ul className="mt-1.5 space-y-1">
            {filteredRamadanItems.map((item) => {
              const isActive = item.id === activePage;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => {
                      onSelectPage(item.id);
                      onCloseDrawer();
                    }}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-2.5 rounded-md border-l-4 px-3 py-2 text-left text-sm font-medium transition-colors",
                      isActive
                        ? "border-teal bg-navy-active text-navy-fg"
                        : "border-transparent text-navy-fg/85 hover:bg-navy-active/60 hover:text-navy-fg",
                    )}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Disabled existing Amal Admin groups */}
        {OLD_GROUPS.map((group) => {
          const matching = group.items.filter(
            (name) => !query || name.toLowerCase().includes(query),
          );
          if (matching.length === 0) return null;

          return (
            <div key={group.groupLabel}>
              <div className="flex items-center justify-between px-2">
                <p className="text-xs font-semibold tracking-wider text-navy-muted uppercase">
                  {group.groupLabel}
                </p>
                <span className="text-[11px] text-navy-muted">
                  {MESSAGES.brand.disabledGroupHint}
                </span>
              </div>
              <ul className="mt-1.5 space-y-1">
                {matching.map((label) => (
                  <li key={`${group.groupLabel}-${label}`}>
                    <button
                      type="button"
                      disabled
                      title={MESSAGES.brand.disabledGroupHint}
                      className="flex min-h-11 w-full cursor-not-allowed items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm text-navy-muted/75 opacity-70"
                    >
                      <span className="truncate">{label}</span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-navy-muted">
                        <Lock className="size-3" aria-hidden />
                        <span>{MESSAGES.brand.disabledGroupHint}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile / tablet drawer (< 1024px) */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-foreground/50" onClick={onCloseDrawer} aria-hidden />
          <div className="relative z-10 flex h-full">{sidebarContent}</div>
        </div>
      ) : null}
    </>
  );
}
