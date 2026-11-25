import { Eye, EyeOff, Flame } from "lucide-react";
import { isAuthWeakPasswordError, type AuthError } from "@supabase/supabase-js";
import { useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ingresar, recuperar, definir } from "@/compartido/datos/rpc";
import { lovable } from "@/integrations/lovable/index";
import { textos } from "@/compartido/textos/textos";
type Modo = "ingreso" | "recuperar" | "definir";
const titulos: Record<Modo, string> = {
  ingreso: textos.acceso.titulo,
  recuperar: textos.acceso.recuperacion,
  definir: textos.acceso.definir,
};
const botones: Record<Modo, string> = { ...titulos, definir: textos.acceso.guardar };
/** Por qué el sistema no aceptó la contraseña nueva (no es «correo o contraseña incorrectos»). */
function motivoClave(error: AuthError): string {
  const motivos: string[] = isAuthWeakPasswordError(error) ? error.reasons : [];
  if (motivos.includes("pwned")) return textos.acceso.claveFiltrada;
  if (motivos.includes("length")) return textos.acceso.claveCorta;
  if (motivos.includes("characters")) return textos.acceso.claveCaracteres;
  if (error.code === "same_password") return textos.acceso.claveIgual;
  return textos.acceso.claveNoGuardada;
}
export function Ingreso({ modo = "ingreso" }: { modo?: Modo }) {
  const [correo, setCorreo] = useState("");
  const [pass, setPass] = useState("");
  const [verPass, setVerPass] = useState(false);
  const navegar = useNavigate();
  const vencida = useSearch({ strict: false })["vencida"] === "1";
  const [error, setError] = useState(vencida ? textos.errores.SESION_VENCIDA : "");
  const [aviso, setAviso] = useState("");
  const [busy, setBusy] = useState(false);
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setAviso("");
    try {
      const llamadas = {
        ingreso: () => ingresar(correo, pass),
        recuperar: () => recuperar(correo),
        definir: () => definir(pass),
      };
      const r = await llamadas[modo]();
      if (r.error) setError(modo === "definir" ? motivoClave(r.error) : textos.acceso.fallo);
      else if (modo === "recuperar") setAviso(textos.acceso.recuperada);
      else await navegar({ to: "/panel" });
    } catch {
      setError(textos.errores.ERROR_CONEXION);
    } finally {
      setBusy(false);
    }
  };
  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (r.error) setError(textos.acceso.googleFallo);
    else if (!r.redirected) await navegar({ to: "/panel" });
  };
  return (
    <main className="grid min-h-screen bg-background md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-hero p-10 text-primary-foreground md:flex">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded bg-accent">
            <Flame aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold">{textos.marca}</p>
        </div>
        <div>
          <p className="font-display text-4xl font-bold leading-tight">{textos.institucion}</p>
          <div className="mt-4 h-1 w-20 bg-accent" />
        </div>
        <div />
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-lg border border-border bg-card p-6 shadow-panel">
          <div className="mb-6 flex items-center gap-3">
            <Flame aria-hidden="true" className="size-7 text-primary" />
            <p className="text-3xl font-extrabold text-primary">{textos.marca}</p>
          </div>

          <h1 className="text-2xl font-bold">{titulos[modo]}</h1>
          {modo === "ingreso" && (
            <p className="my-4 text-muted-foreground">{textos.acceso.aviso}</p>
          )}
          <form onSubmit={enviar} className="space-y-5">
            {modo !== "definir" && (
              <label className="grid gap-1.5 text-base font-medium">
                {textos.campos.correo}
                <Input
                  className="min-h-11 text-base"
                  type="email"
                  autoComplete="email"
                  required
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                />
              </label>
            )}
            {modo !== "recuperar" && (
              <label className="grid gap-1.5 text-base font-medium">
                {textos.acceso.contrasena}
                <span className="relative">
                  <Input
                    className="min-h-11 pr-12 text-base"
                    type={verPass ? "text" : "password"}
                    autoComplete={modo === "ingreso" ? "current-password" : "new-password"}
                    required
                    minLength={modo === "ingreso" ? undefined : 8}
                    value={pass}
                    onChange={(e) => setPass(e.target.value)}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
                    aria-label={
                      verPass ? textos.acceso.ocultarContrasena : textos.acceso.mostrarContrasena
                    }
                    aria-pressed={verPass}
                    onClick={() => setVerPass((v) => !v)}
                  >
                    {verPass ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  </button>
                </span>
              </label>
            )}
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            {aviso && <p role="status">{aviso}</p>}
            <Button className="min-h-11 w-full text-base" disabled={busy}>
              {busy ? textos.comun.enviando : botones[modo]}
            </Button>
            {modo === "ingreso" && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full text-base"
                  onClick={() => google()}
                >
                  {textos.acceso.google}
                </Button>
                <Button variant="link" asChild>
                  <Link to="/recuperar">{textos.acceso.recuperar}</Link>
                </Button>
              </>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}
