import { AlertTriangle, Inbox, Lock, LogIn, RefreshCw, ShieldAlert } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@/ui";
import { MESSAGES } from "../messages";

export function PageSkeleton() {
  return (
    <div role="status" aria-label={MESSAGES.states.loading} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Card key={n}>
            <CardContent className="space-y-3 pt-5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-9 w-32" />
              <Skeleton className="h-3 w-40" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="space-y-4 pt-6">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}

export function ErrorStateCard({ message, onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <Card role="alert" className="border-bad/40 bg-bad-soft/40">
      <CardHeader>
        <div className="flex items-center gap-2 text-bad">
          <AlertTriangle className="size-5 shrink-0" aria-hidden />
          <CardTitle className="text-lg">{MESSAGES.states.errorTitle}</CardTitle>
        </div>
        <CardDescription className="text-foreground">
          {message || MESSAGES.states.errorDefault}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button type="button" onClick={onRetry} className="min-h-11 gap-2">
          <RefreshCw className="size-4" aria-hidden />
          {MESSAGES.states.retry}
        </Button>
      </CardContent>
    </Card>
  );
}

export function EmptyStateCard({
  title = MESSAGES.states.emptyTitle,
  body = MESSAGES.states.emptyBody,
}: {
  title?: string;
  body?: string;
}) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center py-10 text-center">
        <Inbox className="size-8 text-muted-foreground" aria-hidden />
        <h3 className="mt-3 font-display text-lg">{title}</h3>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">{body}</p>
      </CardContent>
    </Card>
  );
}

export function ConflictBanner({ onReload }: { onReload: () => void }) {
  return (
    <Alert
      role="alert"
      className="flex flex-wrap items-center justify-between gap-4 border-bad bg-bad-soft text-foreground"
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-bad" aria-hidden />
        <div>
          <p className="font-semibold text-bad">{MESSAGES.states.conflictTitle}</p>
          <p className="text-sm">{MESSAGES.states.conflictMessage}</p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={onReload}
        className="min-h-11 gap-1.5 border-bad text-bad hover:bg-card"
      >
        <RefreshCw className="size-4" aria-hidden />
        {MESSAGES.states.reloadButton}
      </Button>
    </Alert>
  );
}

export function SignInRequiredScreen() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl items-center justify-center p-6">
      <Card className="w-full">
        <CardHeader>
          <div className="flex items-center gap-2 text-teal">
            <LogIn className="size-5 shrink-0" aria-hidden />
            <CardTitle className="text-2xl">{MESSAGES.guards.signInRequiredTitle}</CardTitle>
          </div>
          <CardDescription className="mt-2 text-sm text-foreground">
            {MESSAGES.guards.signInRequiredBody}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">{MESSAGES.guards.securityNote}</p>
        </CardContent>
      </Card>
    </main>
  );
}

export function ForbiddenScreen() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl items-center justify-center p-6">
      <Card className="w-full border-bad/40">
        <CardHeader>
          <div className="flex items-center gap-2 text-bad">
            <Lock className="size-5 shrink-0" aria-hidden />
            <CardTitle className="text-2xl">{MESSAGES.guards.forbiddenTitle}</CardTitle>
          </div>
          <CardDescription className="mt-2 text-sm text-foreground">
            {MESSAGES.guards.forbiddenBody}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">{MESSAGES.guards.securityNote}</p>
        </CardContent>
      </Card>
    </main>
  );
}
