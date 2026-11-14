import { createContext, useContext, type ReactNode } from "react";

/**
 * Creates a Provider and a hook for something the host must supply.
 * If the hook is used without a Provider, it throws an error that names the
 * missing provider, so that the host developer knows exactly what to add.
 */
export function createRequiredContext<T>(name: string) {
  const Context = createContext<T | undefined>(undefined);

  function Provider({ value, children }: { value: T; children: ReactNode }) {
    return <Context.Provider value={value}>{children}</Context.Provider>;
  }
  Provider.displayName = `${name}Provider`;

  function useRequired(): T {
    const value = useContext(Context);
    if (value === undefined) {
      throw new Error(`${name} provider is missing. Wrap the module in <${name}Provider>.`);
    }
    return value;
  }

  return [Provider, useRequired] as const;
}
