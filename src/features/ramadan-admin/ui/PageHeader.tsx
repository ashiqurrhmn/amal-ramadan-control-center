import type { ReactNode } from "react";
import { Menu } from "lucide-react";
import { SampleDataBadge } from "@/ui";
import { MESSAGES } from "../messages";
import { useClock, useDataSource, useSession } from "../providers/providers";
import { toCalendarDate } from "../logic/scheduleLogic";

export interface PageHeaderProps {
  title: string;
  meta: string;
  onOpenDrawer: () => void;
  actions?: ReactNode;
}

export function PageHeader({ title, meta, onOpenDrawer, actions }: PageHeaderProps) {
  const clock = useClock();
  const dataSource = useDataSource();
  const session = useSession();
  const todayStr = toCalendarDate(clock.now());

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b bg-card/95 px-4 py-4 shadow-sm backdrop-blur sm:px-6">
      <div className="flex w-full flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onOpenDrawer}
            aria-label={MESSAGES.brand.openMenuLabel}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border bg-background text-foreground hover:bg-muted lg:hidden"
          >
            <Menu className="size-5" aria-hidden />
          </button>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {MESSAGES.navGroups.ramadan}
              </span>
              <span className="text-xs text-muted-foreground">·</span>
              <span className="text-xs text-muted-foreground">{todayStr}</span>
              {dataSource.isSample ? <SampleDataBadge /> : null}
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{meta}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {actions}
          {session ? (
            <div className="rounded-lg border bg-muted/60 px-3 py-1.5 text-xs">
              <p className="font-medium text-foreground">{session.displayName}</p>
              <p className="text-muted-foreground">
                {session.email} · {session.role}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
