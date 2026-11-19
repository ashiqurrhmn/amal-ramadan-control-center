export { getFirebaseServices, type FirebaseServices } from "./client";
export {
  createAdminSession,
  observeAdminSession,
  signInToDashboard,
  signOutOfDashboard,
} from "./auth";
export { FirebaseFlagsRepository } from "./flagsRepository";
export { FirebaseScheduleRepository } from "./scheduleRepository";
export type { FirebaseRepositoryContext } from "./repositorySupport";
