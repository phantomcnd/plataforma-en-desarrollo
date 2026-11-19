import { createFileRoute, redirect } from "@tanstack/react-router";
import { sesionActual } from "@/compartido/datos/rpc";
import { Menu } from "@/compartido/componentes/Menu";
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await sesionActual();
    if (!data.user) throw redirect({ to: "/ingreso" });
    return { user: data.user };
  },
  component: Menu,
});
