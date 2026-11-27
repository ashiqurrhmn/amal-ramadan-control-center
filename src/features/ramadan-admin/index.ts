/**
 * Public entry of the Ramadan Control Center module.
 * The host imports from this file only.
 */
export * from "./contracts";
export * from "./extensionContracts";
export {
  ClockProvider,
  SessionProvider,
  DataSourceProvider,
  ScheduleRepositoryProvider,
  FlagsRepositoryProvider,
  ContentRepositoryProvider,
  InsightsSourceProvider,
  REQUIRED_PROVIDERS,
} from "./providers/providers";
export {
  DemoClockRepositoryProvider,
  MushafCatalogRepositoryProvider,
  UserInspectorRepositoryProvider,
} from "./providers/extensionProviders";
export { RamadanControlCenter } from "./ui/RamadanControlCenter";
export type { RamadanPageId } from "./ui/ShellSidebar";
