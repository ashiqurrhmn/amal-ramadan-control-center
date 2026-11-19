type HostEnvironment = Record<string, string | boolean | undefined>;

/** Firebase host mode is opt-in so the standalone demo remains usable. */
export function isFirebaseHostEnabled(environment: HostEnvironment = import.meta.env): boolean {
  const value = environment.VITE_USE_FIREBASE;
  return typeof value === "string" && value.trim().toLowerCase() === "true";
}
