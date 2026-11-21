import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { recuperar, sesionActual } from "@/compartido/datos/rpc";
import { textos } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";

/** «Cambiar mi contraseña»: envía al correo de la persona el enlace para crear una nueva. */
export function CambiarClave() {
  const [enviando, setEnviando] = useState(false);
  const enviar = async () => {
    setEnviando(true);
    try {
      const { data } = await sesionActual();
      const correo = data.user?.email;
      if (!correo) throw new Error("sin correo");
      const { error } = await recuperar(correo);
      if (error) throw error;
      toast.success(textos.panel.claveEnviada);
    } catch (e) {
      toast.error(errorAmigable(e));
    } finally {
      setEnviando(false);
    }
  };
  return (
    <Button
      variant="outline"
      disabled={enviando}
      onClick={enviar}
      title={textos.panel.cambiarClaveAyuda}
    >
      {textos.panel.cambiarClave}
    </Button>
  );
}
