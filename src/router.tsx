import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  // Keep visited page data available across in-app navigation and refresh it in the background.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Keep successful feed responses in memory longer to avoid repeatedly
        // downloading the same catalog/feed data on every navigation.
        staleTime: 15 * 60_000,
        gcTime: 24 * 60 * 60_000,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        // Supabase Fair Use restrictions return HTTP 402. Retrying those
        // requests cannot help and only increases failed traffic.
        retry: (failureCount, error) => {
          const status = (error as { status?: number } | null)?.status;
          const message = error instanceof Error ? error.message : String(error ?? "");
          if (status === 402 || /\\b402\\b|service restriction|exceed_.*_quota/i.test(message)) {
            return false;
          }
          return failureCount < 1;
        },
        retryOnMount: false,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
