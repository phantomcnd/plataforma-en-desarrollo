import { QueryCache, QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

function alFallar(error: Error) {
  if (typeof window === "undefined") return;
  if (/CUENTA_INACTIVA/.test(error.message)) window.location.assign("/cuenta-inactiva");
  else if (/SIN_FICHA/.test(error.message)) window.location.assign("/sin-ficha");
  else if (/SESION_VENCIDA|JWT/i.test(error.message)) window.location.assign("/ingreso?vencida=1");
}

export const getRouter = () => {
  const queryClient = new QueryClient({ queryCache: new QueryCache({ onError: alFallar }) });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
