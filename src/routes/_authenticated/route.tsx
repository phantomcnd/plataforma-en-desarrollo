import { createFileRoute, redirect } from "@tanstack/react-router";
import { ErrorServidor, llamarRpc, salir, sesionActual } from "@/compartido/datos/rpc";
import type { Resumen } from "@/compartido/datos/consultas";
import { Menu } from "@/compartido/componentes/Menu";
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const { data } = await sesionActual();
    if (!data.user) throw redirect({ to: "/ingreso" });
    let resumen: Resumen;
    try {
      resumen = await context.queryClient.fetchQuery({
        queryKey: ["mi_resumen", {}],
        queryFn: () => llamarRpc<Resumen>("mi_resumen"),
        staleTime: 30000,
      });
    } catch (e) {
      if (e instanceof ErrorServidor && /SIN_PERMISO|JWT/i.test(e.codigo)) {
        await salir();
        throw redirect({ to: "/ingreso", search: { vencida: "1" } });
      }
      throw e;
    }
    if (resumen.estado_cuenta === "inactiva") {
      await salir();
      throw redirect({ to: "/cuenta-inactiva" });
    }
    if (resumen.estado_cuenta === "sin_ficha") throw redirect({ to: "/sin-ficha" });
    return { user: data.user };
  },
  component: Menu,
});
