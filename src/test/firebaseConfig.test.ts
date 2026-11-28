import { describe, expect, it } from "vitest";
import { FirebaseConfigurationError, getFirebaseOptions } from "@/integrations/firebase/config";

const fixture = (name: string) => `fixture-${name}`;

const completeEnvironment = {
  VITE_FIREBASE_API_KEY: fixture("api-key"),
  VITE_FIREBASE_AUTH_DOMAIN: "sandbox.example.test",
  VITE_FIREBASE_PROJECT_ID: "sandbox-project",
  VITE_FIREBASE_STORAGE_BUCKET: "sandbox-project.example.test",
  VITE_FIREBASE_MESSAGING_SENDER_ID: "123456",
  VITE_FIREBASE_APP_ID: "local-app-id",
};

describe("Firebase configuration", () => {
  it("maps all required local environment variables", () => {
    expect(getFirebaseOptions(completeEnvironment)).toEqual({
      apiKey: fixture("api-key"),
      authDomain: "sandbox.example.test",
      projectId: "sandbox-project",
      storageBucket: "sandbox-project.example.test",
      messagingSenderId: "123456",
      appId: "local-app-id",
    });
  });

  it("adds the optional Analytics measurement id when present", () => {
    expect(
      getFirebaseOptions({
        ...completeEnvironment,
        VITE_FIREBASE_MEASUREMENT_ID: "measurement-id",
      }).measurementId,
    ).toBe("measurement-id");
  });

  it("reports every missing required variable without revealing configured values", () => {
    try {
      getFirebaseOptions({ VITE_FIREBASE_PROJECT_ID: "sandbox-project" });
      throw new Error("Expected Firebase configuration to be rejected.");
    } catch (error) {
      expect(error).toBeInstanceOf(FirebaseConfigurationError);
      expect((error as FirebaseConfigurationError).missingVariables).toEqual([
        "VITE_FIREBASE_API_KEY",
        "VITE_FIREBASE_AUTH_DOMAIN",
        "VITE_FIREBASE_STORAGE_BUCKET",
        "VITE_FIREBASE_MESSAGING_SENDER_ID",
        "VITE_FIREBASE_APP_ID",
      ]);
      expect((error as Error).message).not.toContain("sandbox-project");
    }
  });
});
