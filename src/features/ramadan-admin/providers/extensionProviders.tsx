import { createContext, useContext, type ReactNode } from "react";
import type {
  DemoClockRepository,
  MushafCatalogRepository,
  UserInspectorRepository,
} from "../extensionContracts";

function createOptionalContext<T>() {
  const Context = createContext<T | null>(null);

  function Provider({ value, children }: { value: T | null; children: ReactNode }) {
    return <Context.Provider value={value}>{children}</Context.Provider>;
  }

  function useOptionalValue(): T | null {
    return useContext(Context);
  }

  return [Provider, useOptionalValue] as const;
}

/**
 * Optional extension providers. Hosts that only mount the 7 required providers
 * from `providers.tsx` continue working unchanged; when supplied, these enable
 * live Demo Clock flag control, Mushaf Catalog management, and User Inspection.
 */
export const [DemoClockRepositoryProvider, useDemoClockRepository] =
  createOptionalContext<DemoClockRepository>();

export const [MushafCatalogRepositoryProvider, useMushafCatalogRepository] =
  createOptionalContext<MushafCatalogRepository>();

export const [UserInspectorRepositoryProvider, useUserInspectorRepository] =
  createOptionalContext<UserInspectorRepository>();
