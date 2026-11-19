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
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center p-6">
      <p className="mb-6 text-3xl font-extrabold text-primary">{textos.marca}</p>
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
          <label className="block">
            {textos.campos.correo}
            <Input
              className="mt-2"
              type="email"
              required
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
            />
          </label>
        )}
        {modo !== "recuperar" && (
          <label className="block">
            {textos.acceso.contrasena}
            <Input
              className="mt-2"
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
        <Button className="w-full" disabled={busy}>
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
            <Button type="button" variant="outline" className="w-full" onClick={() => google()}>
              {textos.acceso.google}
            </Button>
            <Button variant="link" asChild>
              <a href="/recuperar">{textos.acceso.recuperar}</a>
            </Button>
          </>
        )}
      </form>
    </main>
  );
}
