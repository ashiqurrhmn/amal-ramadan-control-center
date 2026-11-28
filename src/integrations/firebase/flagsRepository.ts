import { doc, getDoc, runTransaction } from "firebase/firestore";
import {
  ConflictError,
  NetworkError,
  type DemoClockFlagState,
  type DemoClockRepository,
  type FeatureFlags,
  type FlagsRepository,
  type FlagValues,
} from "@/features/ramadan-admin";
import {
  parseDemoClockFlag,
  parseFeatureFlags,
  requireSuperAdmin,
  toRepositoryError,
  type FirebaseRepositoryContext,
} from "./repositorySupport";

export class FirebaseFlagsRepository implements FlagsRepository {
  constructor(private readonly context: FirebaseRepositoryContext) {}

  async get(): Promise<FeatureFlags> {
    requireSuperAdmin(this.context.session);
    try {
      const snapshot = await getDoc(doc(this.context.db, "ramadan_config", "flags"));
      if (!snapshot.exists()) {
        throw new NetworkError("The Ramadan feature flags have not been initialized.");
      }
      return parseFeatureFlags(snapshot.data());
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async update(values: FlagValues, expectedVersion: number): Promise<FeatureFlags> {
    const actor = requireSuperAdmin(this.context.session);
    const flagsReference = doc(this.context.db, "ramadan_config", "flags");

    try {
      return await runTransaction(this.context.db, async (transaction) => {
        const snapshot = await transaction.get(flagsReference);
        if (!snapshot.exists()) {
          throw new NetworkError("The Ramadan feature flags have not been initialized.");
        }

        const rawData = snapshot.data();
        const current = parseFeatureFlags(rawData);
        const currentDemoClock = parseDemoClockFlag(rawData);
        if (current.version !== expectedVersion) {
          throw new ConflictError(current.version);
        }

        const next: FeatureFlags = {
          ...values,
          version: current.version + 1,
          updatedAt: this.context.clock.now().toISOString(),
          updatedByName: actor.displayName,
        };
        transaction.set(flagsReference, {
          ...next,
          demoClockEnabled: currentDemoClock.demoClockEnabled,
        });
        return next;
      });
    } catch (error) {
      throw toRepositoryError(error);
    }
  }
}

export class FirebaseDemoClockRepository implements DemoClockRepository {
  constructor(private readonly context: FirebaseRepositoryContext) {}

  async get(): Promise<DemoClockFlagState> {
    requireSuperAdmin(this.context.session);
    try {
      const snapshot = await getDoc(doc(this.context.db, "ramadan_config", "flags"));
      if (!snapshot.exists()) {
        throw new NetworkError("The Ramadan feature flags have not been initialized.");
      }
      return parseDemoClockFlag(snapshot.data());
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async update(demoClockEnabled: boolean, expectedVersion: number): Promise<DemoClockFlagState> {
    const actor = requireSuperAdmin(this.context.session);
    const flagsReference = doc(this.context.db, "ramadan_config", "flags");

    try {
      return await runTransaction(this.context.db, async (transaction) => {
        const snapshot = await transaction.get(flagsReference);
        if (!snapshot.exists()) {
          throw new NetworkError("The Ramadan feature flags have not been initialized.");
        }

        const current = parseFeatureFlags(snapshot.data());
        if (current.version !== expectedVersion) {
          throw new ConflictError(current.version);
        }

        const updatedAt = this.context.clock.now().toISOString();
        const nextVersion = current.version + 1;
        transaction.set(flagsReference, {
          moduleEnabled: current.moduleEnabled,
          demoClockEnabled,
          khatmEnabled: current.khatmEnabled,
          timesEnabled: current.timesEnabled,
          partsEnabled: current.partsEnabled,
          version: nextVersion,
          updatedAt,
          updatedByName: actor.displayName,
        });

        return {
          demoClockEnabled,
          version: nextVersion,
          updatedAt,
          updatedByName: actor.displayName,
        };
      });
    } catch (error) {
      throw toRepositoryError(error);
    }
  }
}
