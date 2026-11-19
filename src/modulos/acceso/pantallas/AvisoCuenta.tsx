import { Pagina } from "@/compartido/componentes/Pagina";
import { Button } from "@/components/ui/button";
import { salir } from "@/compartido/datos/rpc";
import { textos } from "@/compartido/textos/textos";
export function AvisoCuenta({ inactiva = false }: { inactiva?: boolean }) {
  return (
    <Pagina
      titulo={inactiva ? textos.tandaFinal.inactiva : textos.comun.sinFicha}
      subtitulo={inactiva ? textos.errores.CUENTA_INACTIVA : textos.errores.SIN_FICHA}
    >
      <Button
        variant="outline"
        onClick={async () => {
          await salir();
          window.location.href = "/ingreso";
        }}
      >
        {textos.comun.salir}
      </Button>
    </Pagina>
  );
}
