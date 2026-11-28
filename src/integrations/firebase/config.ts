import type { FirebaseOptions } from "firebase/app";

type FirebaseEnvironment = Record<string, string | boolean | undefined>;

const requiredVariables = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET",
  "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID",
] as const;

export class FirebaseConfigurationError extends Error {
  constructor(readonly missingVariables: readonly string[]) {
    super(`Missing Firebase configuration: ${missingVariables.join(", ")}`);
    this.name = "FirebaseConfigurationError";
  }
}

function readValue(environment: FirebaseEnvironment, name: string): string | undefined {
  const value = environment[name];
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

/** Reads the local Vite configuration without logging or embedding Firebase values. */
export function getFirebaseOptions(
  environment: FirebaseEnvironment = import.meta.env,
): FirebaseOptions {
  const missingVariables = requiredVariables.filter((name) => !readValue(environment, name));
  if (missingVariables.length > 0) {
    throw new FirebaseConfigurationError(missingVariables);
  }

  const measurementId = readValue(environment, "VITE_FIREBASE_MEASUREMENT_ID");
  return {
    apiKey: readValue(environment, "VITE_FIREBASE_API_KEY")!,
    authDomain: readValue(environment, "VITE_FIREBASE_AUTH_DOMAIN")!,
    projectId: readValue(environment, "VITE_FIREBASE_PROJECT_ID")!,
    storageBucket: readValue(environment, "VITE_FIREBASE_STORAGE_BUCKET")!,
    messagingSenderId: readValue(environment, "VITE_FIREBASE_MESSAGING_SENDER_ID")!,
    appId: readValue(environment, "VITE_FIREBASE_APP_ID")!,
    ...(measurementId ? { measurementId } : {}),
  };
}
