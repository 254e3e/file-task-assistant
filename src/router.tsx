import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { AdminRoutePending } from './components/admin/route-pending';

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();
  // Reuse section reads during short back-and-forth navigation. Mutations still
  // invalidate their existing keys; authorization remains checked on the server.
  queryClient.setQueryDefaults(['admin'], { staleTime: 30_000 });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    defaultPendingComponent: AdminRoutePending,
  });

  return router;
};
