import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
} from "firebase/firestore";
import {
  ConflictError,
  NetworkError,
  type RamadanSchedule,
  type ScheduleChange,
  type ScheduleHistoryEntry,
  type ScheduleRepository,
} from "@/features/ramadan-admin";
import {
  parseSchedule,
  parseScheduleHistoryEntry,
  requireSuperAdmin,
  toRepositoryError,
  type FirebaseRepositoryContext,
} from "./repositorySupport";

export class FirebaseScheduleRepository implements ScheduleRepository {
  constructor(private readonly context: FirebaseRepositoryContext) {}

  async get(): Promise<RamadanSchedule> {
    requireSuperAdmin(this.context.session);
    try {
      const snapshot = await getDoc(doc(this.context.db, "ramadan_config", "schedule"));
      if (!snapshot.exists()) {
        throw new NetworkError("The Ramadan schedule has not been initialized.");
      }
      return parseSchedule(snapshot.data());
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async update(change: ScheduleChange, expectedVersion: number): Promise<RamadanSchedule> {
    const actor = requireSuperAdmin(this.context.session);
    const scheduleReference = doc(this.context.db, "ramadan_config", "schedule");
    const historyReference = doc(collection(this.context.db, "ramadan_schedule_history"));

    try {
      return await runTransaction(this.context.db, async (transaction) => {
        const snapshot = await transaction.get(scheduleReference);
        if (!snapshot.exists()) {
          throw new NetworkError("The Ramadan schedule has not been initialized.");
        }

        const current = parseSchedule(snapshot.data());
        if (current.version !== expectedVersion) {
          throw new ConflictError(current.version);
        }

        const updatedAt = this.context.clock.now().toISOString();
        const next: RamadanSchedule = {
          firstDay: change.firstDay,
          monthLength: change.monthLength,
          version: current.version + 1,
          updatedAt,
          updatedByName: actor.displayName,
        };
        const history: Omit<ScheduleHistoryEntry, "id"> = {
          at: updatedAt,
          byName: actor.displayName,
          from: { firstDay: current.firstDay, monthLength: current.monthLength },
          to: { firstDay: next.firstDay, monthLength: next.monthLength },
          reason: change.reason.trim(),
          resultingVersion: next.version,
        };

        transaction.set(scheduleReference, next);
        transaction.set(historyReference, history);
        return next;
      });
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async history(): Promise<ScheduleHistoryEntry[]> {
    requireSuperAdmin(this.context.session);
    try {
      const historyQuery = query(
        collection(this.context.db, "ramadan_schedule_history"),
        orderBy("at", "desc"),
      );
      const snapshot = await getDocs(historyQuery);
      return snapshot.docs.map((entry) => parseScheduleHistoryEntry(entry.id, entry.data()));
    } catch (error) {
      throw toRepositoryError(error);
    }
  }
}
