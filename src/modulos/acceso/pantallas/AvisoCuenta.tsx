import { useNavigate } from "@tanstack/react-router";
import { Pagina } from "@/compartido/componentes/Pagina";
import { Button } from "@/components/ui/button";
import { salir } from "@/compartido/datos/rpc";
import { textos } from "@/compartido/textos/textos";
export function AvisoCuenta({ inactiva = false }: { inactiva?: boolean }) {
  const navegar = useNavigate();
  return (
    <Pagina
      titulo={inactiva ? textos.tandaFinal.inactiva : textos.comun.sinFicha}
      subtitulo={inactiva ? textos.errores.CUENTA_INACTIVA : textos.errores.SIN_FICHA}
    >
      <Button
        variant="outline"
        onClick={async () => {
          await salir();
          await navegar({ to: "/ingreso" });
        }}
      >
        {textos.comun.salir}
      </Button>
    </Pagina>
  );
}
