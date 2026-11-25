import { QueryCache, QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

function alFallar(error: Error) {
  if (typeof window === "undefined") return;
  if (/CUENTA_INACTIVA/.test(error.message)) window.location.assign("/cuenta-inactiva");
  else if (/SIN_FICHA/.test(error.message)) window.location.assign("/sin-ficha");
  else if (/SESION_VENCIDA|JWT/i.test(error.message)) window.location.assign("/ingreso?vencida=1");
}

// Tras una nueva versión, las pestañas abiertas piden archivos que ya no existen: recarga una vez.
if (typeof window !== "undefined") {
  const recargar = () => {
    const clave = "sitap-recarga-version";
    const ultima = Number(sessionStorage.getItem(clave) ?? 0);
    if (Date.now() - ultima < 10000) return;
    sessionStorage.setItem(clave, String(Date.now()));
    window.location.reload();
  };
  window.addEventListener("vite:preloadError", (e) => {
    e.preventDefault();
    recargar();
  });
  window.addEventListener("unhandledrejection", (e) => {
    const m = String((e.reason as Error | undefined)?.message ?? "");
    if (/dynamically imported module|Importing a module script failed/i.test(m)) recargar();
  });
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
