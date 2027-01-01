import { useEffect, useRef, useState, type ReactNode } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { useAuthContext } from "@/shared/context/AuthContext";
import { createQueryClient } from "@/shared/utils/queryClient";

interface PersonCache {
  /** Whose data the client holds: a user id, null for nobody, undefined until auth has answered. */
  person: string | null | undefined;
  client: QueryClient;
  /** Counts the changes of person; as the React key it remounts everything that read the cache. */
  generation: number;
}

/**
 * Empties the previous person's cache. Clearing cancels queries in flight, but not mutations: a
 * late one can still write its result here, so nothing may stay without a view that uses it.
 */
const retire = (client: QueryClient): void => {
  client.setDefaultOptions({ queries: { gcTime: 0 } });
  client.clear();
};

/** The cache of the person now signed in; any change of person, also to nobody, starts a new one. */
const usePersonCache = (): PersonCache => {
  const { user, loading } = useAuthContext();
  const [cache, setCache] = useState<PersonCache>(() => ({
    person: undefined,
    client: createQueryClient(),
    generation: 0,
  }));

  const person = user?.id ?? null;
  const authAnswered = cache.person !== undefined || !loading;
  if (authAnswered && person !== cache.person) {
    // Set while rendering, so nothing below is ever drawn for the new person from the old cache.
    setCache(
      cache.person === undefined
        ? { ...cache, person }
        : { person, client: createQueryClient(), generation: cache.generation + 1 }
    );
  }

  const previous = useRef(cache.client);
  useEffect(() => {
    if (previous.current !== cache.client) retire(previous.current);
    previous.current = cache.client;
  }, [cache.client]);

  return cache;
};

/**
 * Provides TanStack Query with one cache per signed-in person. Reads carry the person's session, so
 * any answer may hold private rows; whoever comes next starts empty, however the session ended.
 * A new client and a remount, not `clear()`: mounted views keep drawing rows that were cleared.
 * Devtools mount inside the router — see `QueryDevtoolsGate` in App.tsx.
 */
export const QueryProvider = ({ children }: { children: ReactNode }) => {
  const { client, generation } = usePersonCache();
  return (
    <QueryClientProvider key={generation} client={client}>
      {children}
    </QueryClientProvider>
  );
};
