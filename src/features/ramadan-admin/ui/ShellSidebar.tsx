import { useState, type ReactNode } from "react";
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Calendar,
  FileText,
  LayoutDashboard,
  Moon,
  Search,
  Sun,
  ToggleLeft,
  UserSearch,
  X,
} from "lucide-react";
import { cn, Input, Switch } from "@/ui";
import { MESSAGES } from "../messages";

export type RamadanPageId =
  | "overview"
  | "schedule"
  | "flags"
  | "quran-plan"
  | "suhoor-iftar"
  | "content"
  | "mushaf-catalog"
  | "user-inspector";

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
  {
    id: "mushaf-catalog",
    label: MESSAGES.pages.mushafCatalog.label,
    icon: <BookMarked className="size-4 shrink-0" aria-hidden />,
  },
  {
    id: "user-inspector",
    label: MESSAGES.pages.userInspector.label,
    icon: <UserSearch className="size-4 shrink-0" aria-hidden />,
  },
];

export interface ShellSidebarProps {
  activePage: RamadanPageId;
  onSelectPage: (page: RamadanPageId) => void;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
}

export function ShellSidebar({
  activePage,
  onSelectPage,
  drawerOpen,
  onCloseDrawer,
  theme,
  onToggleTheme,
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
      </nav>

      {theme && onToggleTheme ? (
        <div className="border-t border-navy-active px-4 py-4">
          <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg bg-navy-active/60 px-3">
            <div className="flex items-center gap-2 text-sm font-medium text-navy-fg">
              {theme === "dark" ? (
                <Moon className="size-4 text-teal" aria-hidden />
              ) : (
                <Sun className="size-4 text-gold" aria-hidden />
              )}
              <span>{theme === "dark" ? MESSAGES.theme.darkMode : MESSAGES.theme.lightMode}</span>
            </div>
            <Switch
              checked={theme === "dark"}
              onCheckedChange={onToggleTheme}
              aria-label={
                theme === "dark" ? MESSAGES.theme.switchToLight : MESSAGES.theme.switchToDark
              }
              className="border-navy-muted bg-navy data-[state=checked]:border-teal data-[state=checked]:bg-teal"
            />
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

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
