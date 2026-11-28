import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
} from "firebase/firestore";
import type {
  RecentUserSummary,
  UserInspectorRepository,
  UserInspectorSnapshot,
} from "@/features/ramadan-admin";
import {
  normalizeReadingContext,
  normalizeUserProgress,
} from "@/features/ramadan-admin/logic/userProgressLogic";
import {
  requireSuperAdmin,
  toRepositoryError,
  type FirebaseRepositoryContext,
} from "./repositorySupport";

function parseTimestampToIso(value: unknown): string | undefined {
  if (typeof value === "string" && value.length > 0) return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: unknown }).toDate === "function"
  ) {
    const date = (value as { toDate(): Date }).toDate();
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
  }
  return undefined;
}

export class FirebaseUserInspectorRepository implements UserInspectorRepository {
  constructor(private readonly context: FirebaseRepositoryContext) {}

  async listRecentUsers(): Promise<RecentUserSummary[]> {
    requireSuperAdmin(this.context.session);
    try {
      const eventsQuery = query(
        collection(this.context.db, "ramadan_events"),
        orderBy("timestamp", "desc"),
        limit(50),
      );
      const snapshot = await getDocs(eventsQuery);
      const seen = new Map<string, RecentUserSummary>();

      for (const entry of snapshot.docs) {
        const data = entry.data();
        const uid = typeof data.uid === "string" ? data.uid.trim() : "";
        if (!uid || seen.has(uid)) continue;
        seen.set(uid, {
          uid,
          lastEventType: typeof data.type === "string" ? data.type : undefined,
          lastSeenAt: parseTimestampToIso(data.timestamp),
        });
      }

      return Array.from(seen.values());
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async getUser(uid: string): Promise<UserInspectorSnapshot> {
    requireSuperAdmin(this.context.session);
    const trimmedUid = uid.trim();
    if (!trimmedUid) {
      return { uid: "", readingContext: null, progress: null };
    }

    try {
      const readingContextRef = doc(
        this.context.db,
        "users",
        trimmedUid,
        "ramadan",
        "readingContext",
      );
      const progressRef = doc(this.context.db, "users", trimmedUid, "ramadan", "progress");

      const [contextSnap, progressSnap] = await Promise.all([
        getDoc(readingContextRef),
        getDoc(progressRef),
      ]);

      const contextData = contextSnap.exists() ? contextSnap.data() : null;
      const progressData = progressSnap.exists() ? progressSnap.data() : null;

      return {
        uid: trimmedUid,
        readingContext: contextData
          ? normalizeReadingContext(contextData, parseTimestampToIso(contextData.updatedAt))
          : null,
        progress: progressData
          ? normalizeUserProgress(progressData, parseTimestampToIso(progressData.updatedAt))
          : null,
      };
    } catch (error) {
      throw toRepositoryError(error);
    }
  }
}
