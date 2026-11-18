import { createFileRoute, redirect, Outlet, Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard, Users, Clock, Palmtree, UserRoundCheck, Building2, ClipboardList, CheckCheck, BarChart3, FileDown, Settings, KeyRound, LogOut, Flame, Bell,
} from "lucide-react";
import { useAccess, rolLabel } from "@/lib/access";
import { Button } from "@/components/ui/button";
import { useSolicitudes } from "@/lib/sitap";
import { supabase } from "@/integrations/supabase/client";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarProvider, SidebarTrigger, SidebarHeader, SidebarFooter,
} from "@/components/ui/sidebar";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: Layout,
});

const menu = [
  { t: "Panel principal", to: "/panel", i: LayoutDashboard },
  { t: "Gestión del personal", to: "/personal", i: Users },
  { t: "Asistencia y timbres", to: "/asistencia", i: Clock },
  { t: "Vacaciones", to: "/vacaciones", i: Palmtree },
  { t: "Permisos personales", to: "/permisos-personales", i: UserRoundCheck },
  { t: "Permisos institucionales", to: "/permisos-institucionales", i: Building2 },
  { t: "Registro de novedades", to: "/novedades", i: ClipboardList },
  { t: "Justificaciones y aprobaciones", to: "/aprobaciones", i: CheckCheck },
  { t: "Indicadores de TH", to: "/indicadores", i: BarChart3 },
  { t: "Reportes y exportaciones", to: "/reportes", i: FileDown },
  { t: "Cuentas y roles", to: "/cuentas", i: KeyRound },
  { t: "Catálogos", to: "/catalogos", i: Settings },
] as const;

function Layout() {
  const { user } = Route.useRouteContext();
  const { data: access } = useAccess();
  const { data: solicitudes = [] } = useSolicitudes();
  const pendientes = solicitudes.filter(s => ["pendiente", "aprobado_jefe", "correccion"].includes(s.estado)).length;
  const path = useRouterState({ select: (s) => s.location.pathname });
  const qc = useQueryClient();
  const navigate = useNavigate();
  const salir = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <Sidebar collapsible="icon">
          <SidebarHeader className="border-b border-sidebar-border">
            <div className="flex items-center gap-2 px-1 py-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-sidebar-primary text-sidebar-primary-foreground">
                <Flame className="h-5 w-5" />
              </div>
              <div className="leading-tight group-data-[collapsible=icon]:hidden">
                <p className="font-display text-2xl font-extrabold text-sidebar-accent-foreground">SITAP</p>
                <p className="text-[11px] text-sidebar-foreground/70">Gestión institucional</p>
              </div>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <p className="px-5 pt-5 pb-2 text-[10px] font-bold uppercase text-sidebar-foreground/50 group-data-[collapsible=icon]:hidden">Espacio de trabajo</p>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {menu.filter(m => (m.to !== "/cuentas" || access?.esAdmin) && (m.to !== "/catalogos" || access?.esTH)).map((m) => (
                    <SidebarMenuItem key={m.to}>
                      <SidebarMenuButton asChild isActive={path.startsWith(m.to)} tooltip={m.t}>
                        <Link to={m.to}>
                          <m.i className="h-4 w-4" />
                          <span>{m.t}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton onClick={salir} tooltip="Cerrar sesión">
                  <LogOut className="h-4 w-4" />
                  <span>Cerrar sesión</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-border bg-card px-4 text-foreground">
            <SidebarTrigger className="text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">Cuerpo de Bomberos del Cantón Latacunga</p>
            </div>
            <Button asChild variant="ghost" size="icon" title={`${pendientes} solicitudes pendientes`}><Link to="/aprobaciones" className="relative"><Bell /><span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-orange" /></Link></Button>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground text-xs font-bold">{user.email?.slice(0,2).toUpperCase()}</div>
            <div className="hidden text-right text-xs sm:block">
              <p className="max-w-40 truncate font-semibold">{user.email}</p>
              <p className="text-muted-foreground">{access ? rolLabel[access.rol] : "Cargando…"}</p>
            </div>
          </header>
          <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 md:p-6 lg:p-8">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
