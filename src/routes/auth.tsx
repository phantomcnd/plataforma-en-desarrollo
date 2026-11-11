import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Flame } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Campo } from "@/components/sitap/ui";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Ingresar – SITAP" },
      { name: "description", content: "Acceso del personal de Talento Humano a SITAP." },
      { property: "og:title", content: "Ingresar – SITAP" },
      { property: "og:description", content: "Acceso del personal de Talento Humano a SITAP." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const [modo, setModo] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [cargando, setCargando] = useState(false);
  const navigate = useNavigate();

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);
    if (modo === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password: pass });
      setCargando(false);
      if (error) return void toast.error("Credenciales incorrectas o correo sin confirmar");
      navigate({ to: "/panel" });
    } else {
      const { error } = await supabase.auth.signUp({ email, password: pass, options: { emailRedirectTo: window.location.origin + "/panel" } });
      setCargando(false);
      if (error) return void toast.error(error.message);
      toast.success("Revisa tu correo para confirmar la cuenta.");
      setModo("in");
    }
  };

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) return void toast.error("No se pudo ingresar con Google");
    if (r.redirected) return;
    navigate({ to: "/panel" });
  };

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-hero p-10 text-primary-foreground md:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded bg-accent"><Flame /></div>
          <p className="font-display text-2xl font-bold">SITAP</p>
        </div>
        <div>
          <h1 className="font-display text-5xl font-bold uppercase leading-none">Sistema Integral de Talento Humano, Asistencia y Permisos</h1>
          <div className="mt-4 h-1 w-20 bg-accent" />
          <p className="mt-4 max-w-md opacity-80">Cuerpo de Bomberos del Cantón Latacunga</p>
        </div>
        <p className="text-xs opacity-60">Uso exclusivo institucional</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <form onSubmit={enviar} className="w-full max-w-sm space-y-4">
          <h2 className="text-3xl font-bold uppercase text-primary">{modo === "in" ? "Ingresar" : "Crear cuenta"}</h2>
          <Campo label="Correo institucional"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Campo>
          <Campo label="Contraseña"><Input type="password" required minLength={8} value={pass} onChange={(e) => setPass(e.target.value)} /></Campo>
          <Button className="w-full" disabled={cargando}>{modo === "in" ? "Ingresar" : "Registrarme"}</Button>
          <Button type="button" variant="outline" className="w-full" onClick={google}>Continuar con Google</Button>
          <button type="button" className="w-full text-sm text-muted-foreground underline" onClick={() => setModo(modo === "in" ? "up" : "in")}>
            {modo === "in" ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Ingresa"}
          </button>
        </form>
      </div>
    </div>
  );
}
