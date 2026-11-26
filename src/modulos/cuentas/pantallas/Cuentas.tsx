import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BarraFiltros } from "@/compartido/componentes/BarraFiltros";
import { AlertTriangle, Ban, Link2, Trash2, Unlink, UserCog, UserRoundX } from "lucide-react";
import { useConsulta } from "@/compartido/datos/consultas";
import { TODAS, type Fila, type Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { Buscador } from "@/compartido/componentes/Buscador";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Button } from "@/components/ui/button";
import { Formulario } from "@/compartido/componentes/Formulario";
import { EliminarPersona } from "@/modulos/personal/componentes/EliminarPersona";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { textos } from "@/compartido/textos/textos";
import { cuentas as t } from "@/compartido/textos/cuentas";
import { POR_PAGINA } from "@/compartido/datos/rpc";
import { rolesDe } from "@/compartido/utilidades/permisos";
import {
  aCuenta,
  contarPorRol,
  fichasParaVincular,
  filtrar,
  puedeCambiarRol,
  puedeDesvincular,
  puedeDarDeBaja,
  puedeEliminarAlta,
  puedeCancelarInvitacion,
  puedeVincular,
  sinFicha,
  type Cuenta,
  type Filtro,
} from "../datos/cuentas";
import { AvisoSinFicha, ResumenRoles } from "../componentes/ResumenRoles";
import { CambiosCuenta, type Accion } from "../componentes/CambiosCuenta";

type AccionCuenta = Accion | "eliminar" | "cancelar" | "baja";

/** Lo que se pinta en cada celda de la lista: la persona (o por qué no puede usar el sistema) y de dónde viene la cuenta. */
function celda(columna: string, f: Fila) {
  const c = aCuenta(f);
  if (columna === "persona")
    return c.ficha ? (
      <span className="block min-w-0">
        <span className="block font-medium">{c.ficha}</span>
        <span className="block text-sm text-muted-foreground">{c.fichaCodigo}</span>
      </span>
    ) : sinFicha(c) ? (
      <span className="flex items-start gap-1.5 text-destructive">
        <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>
          <span className="block font-medium">{t.sinFicha}</span>
          <span className="block text-sm">{t.sinFichaFila}</span>
        </span>
      </span>
    ) : (
      <span className="text-muted-foreground">{t.sinFicha}</span>
    );
  if (columna === "origen_cuenta")
    return (
      <span className={c.existente ? "text-muted-foreground" : undefined}>
        {c.existente ? t.origen.antigua : t.origen.sistema}
      </span>
    );
  if (columna === "rol" && c.departamentoJefatura)
    return (
      <span>
        {textos.roles[c.rol]}
        {` · Jefe de ${c.departamentoJefatura}`}
      </span>
    );
  return undefined;
}

/** «Cuentas y roles»: quién puede entrar, con qué rol y con qué ficha. Solo el Administrador. */
export function Cuentas() {
  const [pagina, setPagina] = useState(1);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [buscar, setBuscar] = useState("");
  const [cambio, setCambio] = useState<{ accion: AccionCuenta; cuenta: Cuenta }>();
  const q = useConsulta<Lista>("listar_cuentas", { p_limite: TODAS });
  const personas = useConsulta<Lista>(
    "listar_personal",
    { p_limite: TODAS },
    cambio?.accion === "ficha",
  );
  const todas = (q.data?.filas ?? []).map(aCuenta);
  const vistas = filtrar(todas, filtro, buscar);
  const filas = vistas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((c) => {
    const original = q.data?.filas.find((f) => String(f["id"]) === c.id) ?? {};
    return {
      ...original,
      persona: c.ficha ?? "",
      origen_cuenta: c.existente ? "antigua" : "sistema",
    };
  });
  const cambiarFiltro = (f: Filtro) => {
    setFiltro(f);
    setPagina(1);
  };
  const abrir = (accion: AccionCuenta, cuenta: Cuenta) => setCambio({ accion, cuenta });

  return (
    <Pagina
      titulo={textos.titulos.cuentas}
      subtitulo={textos.subtitulos.cuentas}
      roles={rolesDe("/cuentas")}
    >
      {q.data && (
        <>
          <ResumenRoles
            cantidades={contarPorRol(todas)}
            filtro={filtro}
            alFiltrar={cambiarFiltro}
          />
          <AvisoSinFicha
            cantidad={todas.filter(sinFicha).length}
            filtro={filtro}
            alFiltrar={cambiarFiltro}
          />
          <BarraFiltros>
            <Buscador
              etiqueta={t.buscar}
              ayuda={t.buscarAyuda}
              valor={buscar}
              alCambiar={(v) => {
                setBuscar(v);
                setPagina(1);
              }}
            />
          </BarraFiltros>
        </>
      )}
      <TablaDatos
        consulta={{ ...q, data: q.data && { filas, total: vistas.length } }}
        columnas={["persona", "correo", "origen_cuenta", "rol", "estado"]}
        pagina={pagina}
        alPagina={setPagina}
        vacio={t.vacio}
        celda={celda}
        accion={(f) => {
          const c = aCuenta(f);
          if (c.estado === "fallida")
            return <p className="max-w-xs text-sm text-muted-foreground">{t.fallida}</p>;
          return (
            <div className="flex flex-wrap gap-3">
              {puedeCambiarRol(c) ? (
                <>
                  <Button variant="outline" onClick={() => abrir("rol", c)}>
                    <UserCog aria-hidden="true" />
                    {t.cambiar}
                  </Button>
                  {puedeVincular(c) && (
                    <Button variant="suave" onClick={() => abrir("ficha", c)}>
                      <Link2 aria-hidden="true" />
                      {t.vincular}
                    </Button>
                  )}
                  {puedeDesvincular(c) && (
                    <Button variant="peligro" onClick={() => abrir("desvincular", c)}>
                      <Unlink aria-hidden="true" />
                      {t.desvincular}
                    </Button>
                  )}
                  {c.empleadoId && c.estado === "activa" && c.rol !== "administrador" && (
                    <Button asChild variant="suave">
                      <Link to="/flujo-aprobacion">{t.configurarJefatura}</Link>
                    </Button>
                  )}
                </>
              ) : (
                <p className="max-w-xs self-center text-sm text-muted-foreground">{t.sinIngreso}</p>
              )}
              {puedeEliminarAlta(c) && (
                <Button variant="peligro" onClick={() => abrir("eliminar", c)}>
                  <Trash2 aria-hidden="true" />
                  {t.eliminarAlta}
                </Button>
              )}
              {puedeCancelarInvitacion(c) && (
                <Button variant="peligro" onClick={() => abrir("cancelar", c)}>
                  <Ban aria-hidden="true" />
                  {t.cancelarInvitacion}
                </Button>
              )}
              {puedeDarDeBaja(c) && (
                <Button variant="peligro" onClick={() => abrir("baja", c)}>
                  <UserRoundX aria-hidden="true" />
                  {textos.comun.baja}
                </Button>
              )}
            </div>
          );
        }}
      />
      {cambio &&
        (cambio.accion === "rol" ||
          cambio.accion === "ficha" ||
          cambio.accion === "desvincular") && (
          <CambiosCuenta
            key={`${cambio.cuenta.id}-${cambio.accion}`}
            accion={cambio.accion}
            cuenta={cambio.cuenta}
            fichas={fichasParaVincular(personas.data?.filas ?? [], todas, t.yaTieneCuenta)}
            alCerrar={() => setCambio(undefined)}
            alVerCuenta={(correo) => {
              setCambio(undefined);
              setFiltro("todas");
              setBuscar(correo);
              setPagina(1);
            }}
          />
        )}
      {cambio?.accion === "eliminar" && cambio.cuenta.invitacionEmpleadoId && (
        <EliminarPersona
          key={cambio.cuenta.id}
          ficha={{ id: cambio.cuenta.invitacionEmpleadoId, nombres: cambio.cuenta.ficha }}
          alCerrar={() => setCambio(undefined)}
          alEliminar={() => setCambio(undefined)}
        />
      )}
      {cambio?.accion === "cancelar" && (
        <Formulario
          titulo={interpolar(t.cancelarInvitacionTitulo, { nombre: cambio.cuenta.correo })}
          campos={[{ clave: "motivo", tipo: "area" }]}
          nombre="cancelar_invitacion"
          convertir={(v) => ({ p_invitacion_id: cambio.cuenta.id, p_motivo: v["motivo"] })}
          exito={t.cancelarInvitacionHecho}
          alCerrar={() => setCambio(undefined)}
        />
      )}
      {cambio?.accion === "baja" && (
        <Formulario
          titulo={interpolar(t.bajaTitulo, { nombre: cambio.cuenta.ficha ?? cambio.cuenta.correo })}
          campos={[
            { clave: "fecha", tipo: "date" },
            { clave: "motivo", tipo: "area" },
          ]}
          nombre="dar_baja_funcionario"
          convertir={(v) => ({
            p_empleado_id: cambio.cuenta.empleadoId ?? cambio.cuenta.invitacionEmpleadoId,
            p_fecha_baja: v["fecha"],
            p_motivo: v["motivo"],
          })}
          exito={interpolar(t.bajaHecho, { nombre: cambio.cuenta.ficha ?? cambio.cuenta.correo })}
          alCerrar={() => setCambio(undefined)}
        />
      )}
    </Pagina>
  );
}
