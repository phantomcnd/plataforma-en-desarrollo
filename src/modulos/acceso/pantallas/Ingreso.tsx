import { Flame } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ingresar, recuperar, definir } from "@/compartido/datos/rpc";
import { lovable } from "@/integrations/lovable/index";
import { textos } from "@/compartido/textos/textos";
export function Ingreso({ modo = "ingreso" }: { modo?: "ingreso" | "recuperar" | "definir" }) {
  const [correo, setCorreo] = useState("");
  const [pass, setPass] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r =
        modo === "recuperar"
          ? await recuperar(correo)
          : modo === "definir"
            ? await definir(pass)
            : await ingresar(correo, pass);
      if (r.error) setError(textos.acceso.fallo);
      else if (modo === "recuperar") setError(textos.acceso.recuperada);
      else window.location.href = "/panel";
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
    else if (!r.redirected) window.location.href = "/panel";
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

          <h1 className="text-2xl font-bold">
            {modo === "recuperar"
              ? textos.acceso.recuperacion
              : modo === "definir"
                ? textos.acceso.definir
                : textos.acceso.titulo}
          </h1>
          <p className="my-4 text-muted-foreground">{textos.acceso.aviso}</p>
          <form onSubmit={enviar} className="space-y-5">
            {modo !== "definir" && (
              <label className="grid gap-1.5 text-base font-medium">
                {textos.campos.correo}
                <Input
                  className="min-h-11 text-base"
                  type="email"
                  required
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                />
              </label>
            )}
            {modo !== "recuperar" && (
              <label className="grid gap-1.5 text-base font-medium">
                {textos.acceso.contrasena}
                <Input
                  className="min-h-11 text-base"
                  type="password"
                  required
                  minLength={modo === "definir" ? 8 : undefined}
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                />
              </label>
            )}
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <Button className="min-h-11 w-full text-base" disabled={busy}>
              {busy
                ? textos.comun.enviando
                : modo === "definir"
                  ? textos.acceso.guardar
                  : modo === "recuperar"
                    ? textos.acceso.recuperacion
                    : textos.acceso.titulo}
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
                  <a href="/recuperar">{textos.acceso.recuperar}</a>
                </Button>
              </>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}
