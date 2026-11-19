import {
  getIdTokenResult,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import type { AdminSession } from "@/features/ramadan-admin";

function fallbackDisplayName(user: User): string {
  const emailName = user.email?.split("@")[0]?.trim();
  return user.displayName?.trim() || emailName || "Firebase user";
}

/** Maps a verified Firebase ID-token claim to the dashboard session contract. */
export async function createAdminSession(user: User): Promise<AdminSession> {
  const token = await getIdTokenResult(user);
  return {
    uid: user.uid,
    displayName: fallbackDisplayName(user),
    email: user.email ?? "unavailable@example.test",
    role: token.claims.role === "super_admin" ? "super_admin" : "member",
  };
}

export interface FirebaseSessionObserver {
  next(session: AdminSession | null): void;
  error(error: Error): void;
}

/** Re-runs whenever sign-in state or custom claims change. */
export function observeAdminSession(auth: Auth, observer: FirebaseSessionObserver): () => void {
  return onIdTokenChanged(
    auth,
    (user) => {
      if (!user) {
        observer.next(null);
        return;
      }
      void createAdminSession(user)
        .then(observer.next)
        .catch((error: unknown) => {
          observer.error(
            error instanceof Error ? error : new Error("Could not read the user session."),
          );
        });
    },
    (error) => observer.error(error),
  );
}

export async function signInToDashboard(
  auth: Auth,
  email: string,
  password: string,
): Promise<void> {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signOutOfDashboard(auth: Auth): Promise<void> {
  await signOut(auth);
}
