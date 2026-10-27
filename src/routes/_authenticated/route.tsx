import { createFileRoute, redirect, Outlet, Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard, Users, Clock, Palmtree, UserRoundCheck, Building2, ClipboardList, CheckCheck, BarChart3, FileDown, Settings, LogOut, Flame,
} from "lucide-react";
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
  { t: "Usuarios y configuración", to: "/configuracion", i: Settings },
] as const;

function Layout() {
  const { user } = Route.useRouteContext();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const qc = useQueryClient();
  const navigate = useNavigate();
  const salir = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
  const fecha = new Date().toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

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
                <p className="font-display text-xl font-bold text-sidebar-accent-foreground">SITAP</p>
                <p className="text-[11px] text-sidebar-foreground/70">Talento Humano</p>
              </div>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {menu.map((m) => (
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
          <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b-2 border-accent bg-primary px-3 text-primary-foreground">
            <SidebarTrigger className="hover:bg-sidebar-accent hover:text-primary-foreground" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-lg font-semibold uppercase">Cuerpo de Bomberos del Cantón Latacunga</p>
            </div>
            <p className="hidden text-sm capitalize opacity-80 md:block">{fecha}</p>
            <div className="hidden text-right text-xs sm:block">
              <p className="font-semibold">{user.email}</p>
              <p className="opacity-70">Talento Humano</p>
            </div>
          </header>
          <main className="flex-1 p-4 md:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
