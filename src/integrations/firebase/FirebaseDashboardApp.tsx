import { useEffect, useLayoutEffect, useMemo, useState, type FormEvent } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Auth } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Toaster,
} from "@/ui";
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
} from "@/features/ramadan-admin";
import { MockContentRepository } from "@/demo/mockRepositories";
import { SyntheticInsightsSource } from "@/demo/syntheticInsights";
import { observeAdminSession, signInToDashboard, signOutOfDashboard } from "./auth";
import { getFirebaseServices } from "./client";
import { FirebaseConfigurationError } from "./config";
import { FirebaseDemoClockRepository, FirebaseFlagsRepository } from "./flagsRepository";
import { FirebaseMushafCatalogRepository } from "./mushafCatalogRepository";
import { FirebaseScheduleRepository } from "./scheduleRepository";
import { FirebaseUserInspectorRepository } from "./userInspectorRepository";

type Theme = "light" | "dark";

interface SessionState {
  status: "loading" | "ready" | "error";
  session: AdminSession | null;
  errorMessage?: string;
}

interface FirebaseSignInScreenProps {
  onSignIn(email: string, password: string): Promise<void>;
}

export function FirebaseSignInScreen({ onSignIn }: FirebaseSignInScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await onSignIn(email.trim(), password);
    } catch {
      setErrorMessage("Sign-in failed. Check your email, password, and Firebase access.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Ramadan Control Center</CardTitle>
          <CardDescription>
            Sign in with the Firebase account approved for this dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="firebase-email">Email</Label>
              <Input
                id="firebase-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="firebase-password">Password</Label>
              <Input
                id="firebase-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            {errorMessage ? <Alert tone="bad">{errorMessage}</Alert> : null}
            <Button className="w-full" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

function FullPageMessage({ title, message }: { title: string; message: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{message}</CardDescription>
        </CardHeader>
      </Card>
    </main>
  );
}

function useDashboardTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return window.localStorage.getItem("amal-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try {
      window.localStorage.setItem("amal-theme", theme);
    } catch {
      // Theme switching still works when storage is unavailable.
    }
  }, [theme]);

  return [theme, () => setTheme((current) => (current === "light" ? "dark" : "light"))];
}

function useFirebaseSession(auth: Auth): SessionState {
  const [state, setState] = useState<SessionState>({ status: "loading", session: null });

  useEffect(
    () =>
      observeAdminSession(auth, {
        next: (session) => setState({ status: "ready", session }),
        error: () =>
          setState({
            status: "error",
            session: null,
            errorMessage: "The Firebase session could not be verified. Refresh and try again.",
          }),
      }),
    [auth],
  );

  return state;
}

function FirebaseDashboardRuntime({
  auth,
  db,
  session,
}: {
  auth: Auth;
  db: Firestore;
  session: AdminSession;
}) {
  const [theme, toggleTheme] = useDashboardTheme();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false },
        },
      }),
  );
  const clock = useMemo<Clock>(() => ({ now: () => new Date() }), []);
  const repositories = useMemo(() => {
    const context = { db, clock, session };
    const sampleControls = {
      getNetworkMode: () => "normal" as const,
      getSession: () => session,
      getClock: () => clock,
      isEmptyStats: () => false,
    };
    return {
      schedule: new FirebaseScheduleRepository(context),
      flags: new FirebaseFlagsRepository(context),
      demoClock: new FirebaseDemoClockRepository(context),
      mushafCatalog: new FirebaseMushafCatalogRepository(context),
      userInspector: new FirebaseUserInspectorRepository(context),
      content: new MockContentRepository(sampleControls),
      insights: new SyntheticInsightsSource(sampleControls),
    };
  }, [clock, db, session]);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      queryClient.clear();
      await signOutOfDashboard(auth);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <QueryClientProvider client={queryClient}>
      <ClockProvider value={clock}>
        <SessionProvider value={session}>
          <DataSourceProvider value={{ isSample: false }}>
            <ScheduleRepositoryProvider value={repositories.schedule}>
              <FlagsRepositoryProvider value={repositories.flags}>
                <DemoClockRepositoryProvider value={repositories.demoClock}>
                  <MushafCatalogRepositoryProvider value={repositories.mushafCatalog}>
                    <UserInspectorRepositoryProvider value={repositories.userInspector}>
                      <ContentRepositoryProvider value={repositories.content}>
                        <InsightsSourceProvider value={repositories.insights}>
                          <RamadanControlCenter theme={theme} onToggleTheme={toggleTheme} />
                          <aside className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2 rounded-xl border bg-card p-3 text-xs text-card-foreground shadow-lg sm:flex-row sm:items-center">
                            <p>
                              Schedule, flags, Mushaf catalog, and User Inspector use Firebase.
                              Content and overview charts are sample data.
                            </p>
                            <Button
                              className="shrink-0"
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isSigningOut}
                              onClick={() => void handleSignOut()}
                            >
                              {isSigningOut ? "Signing out..." : "Sign out"}
                            </Button>
                          </aside>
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

function FirebaseSessionHost({ auth, db }: { auth: Auth; db: Firestore }) {
  const state = useFirebaseSession(auth);

  if (state.status === "loading") {
    return <FullPageMessage title="Connecting to Firebase" message="Checking your session..." />;
  }
  if (state.status === "error") {
    return (
      <FullPageMessage title="Session unavailable" message={state.errorMessage ?? "Try again."} />
    );
  }
  if (!state.session) {
    return (
      <FirebaseSignInScreen
        onSignIn={(email, password) => signInToDashboard(auth, email, password)}
      />
    );
  }

  return (
    <FirebaseDashboardRuntime key={state.session.uid} auth={auth} db={db} session={state.session} />
  );
}

export function FirebaseDashboardApp() {
  try {
    const { auth, db } = getFirebaseServices();
    return <FirebaseSessionHost auth={auth} db={db} />;
  } catch (error) {
    const message =
      error instanceof FirebaseConfigurationError
        ? `Add these variables to .env.local: ${error.missingVariables.join(", ")}`
        : "Firebase could not be initialized. Check the local configuration.";
    return <FullPageMessage title="Firebase configuration required" message={message} />;
  }
}

export default FirebaseDashboardApp;
