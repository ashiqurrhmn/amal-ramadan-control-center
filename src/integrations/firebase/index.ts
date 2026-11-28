export { getFirebaseServices, type FirebaseServices } from "./client";
export {
  createAdminSession,
  observeAdminSession,
  signInToDashboard,
  signOutOfDashboard,
} from "./auth";
export { FirebaseDemoClockRepository, FirebaseFlagsRepository } from "./flagsRepository";
export { FirebaseMushafCatalogRepository } from "./mushafCatalogRepository";
export { FirebaseScheduleRepository } from "./scheduleRepository";
export { FirebaseUserInspectorRepository } from "./userInspectorRepository";
export type { FirebaseRepositoryContext } from "./repositorySupport";
