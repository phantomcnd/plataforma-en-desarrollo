# SITAP — Plano de FRONTEND (02)

Fuentes: `REGLAS-NEGOCIO.md` v2, `GUIA-DISENO.md`, `AUDITORIA.md` v4. Stack: React + TanStack Start + TanStack Query + Tailwind + shadcn/ui + Supabase. Lo no definido va a §11 `[POR DEFINIR]`.

**Principios**
1. La pantalla solo consulta y muestra. Todo cálculo y regla vive en el servidor: saldo, días de una solicitud, «Ya gozada», quién puede aprobar, qué acciones se ofrecen, justificado o no.
2. Nada fuera de `**/datos/**` llama a `supabase.*`.
3. Ocultar es solo UX; el servidor decide y la pantalla muestra su respuesta.
4. Roles: `administrador | talento_humano | jefe | funcionario`. Estados: `pendiente | aprobada_jefe | aprobada | rechazada | anulada`.

---

## 1. Árbol de carpetas objetivo

Máximo 300 líneas por archivo (excepciones en P8). Nombres en español: PascalCase en componentes, camelCase en el resto, kebab-case en carpetas y rutas.

```
src/
  styles.css                      # tokens (§7), Manrope
  routes/                         # rutas FINAS (<=40 líneas): path, guarda, validateSearch, montan la pantalla
    __root.tsx                    # providers, Toaster, 404 y error global en español
    ingreso.tsx recuperar.tsx definir-contrasena.tsx sin-ficha.tsx cuenta-inactiva.tsx
    _app.tsx                      # layout con sesión: Menu, CampanaAvisos, errorComponent = PantallaSinPermiso
    _app.index.tsx  _app.por-aprobar.tsx  _app.solicitud.$id.tsx
    _app.mis-solicitudes.tsx (pestañas) + .index.tsx + .planificacion.tsx + .nueva.$tipo.tsx
    _app.mi-asistencia.tsx  _app.agenda.tsx  _app.mi-ficha.tsx
    _app.mi-equipo.tsx (pestañas) + .index.tsx + .asistencia.tsx
    _app.personal.index.tsx  _app.personal.$id.tsx  _app.personal.importar.tsx
    _app.asistencia.index.tsx  _app.asistencia.importar.tsx
    _app.solicitudes.tsx  _app.novedades.tsx  _app.indicadores-reportes.tsx
    _app.catalogos.index.tsx  _app.catalogos.$catalogo.tsx  _app.cuentas.tsx
  modulos/
    <modulo>/datos/{claves,servicio,consultas,acciones}.ts    # misma forma en todos (§3)
    <modulo>/componentes/   <modulo>/pantallas/
    acceso/       Ingreso, RecuperarContrasena, DefinirContrasena, SinFicha, CuentaInactiva
    inicio/       Inicio, AccionesRapidas
    personal/     ListaPersonal, ExpedientePersonal, MiFicha, MiEquipoPersonal, ImportarPersonal;
                  FormularioFicha, BajaReactivacion, AjusteSaldo, HistorialCambios, DocumentosFicha, SaldoVacaciones
    asistencia/   AsistenciaPeriodo, MiAsistencia, MiEquipoAsistencia, ImportarTimbres;
                  TablaIncidencias, RegistrarTimbreManual, AnularTimbre, ListaTimbres
    solicitudes/  MisSolicitudes, TodasLasSolicitudes, DetalleSolicitud, NuevaSolicitud, PlanificacionVacaciones;
                  FormVacaciones, FormPermisoPersonal, FormPermisoInstitucional, FormJustificacion,
                  VistaPreviaDescuento, AvisoCruce, SelectorReemplazo, FormPlanificacion, AccionesSolicitud
    aprobaciones/ PorAprobar; FilaBandeja
    novedades/    Novedades; FormNovedad
    agenda/       Agenda; CalendarioMes, LeyendaAgenda
    indicadores-reportes/  IndicadoresReportes; FiltrosPeriodo, TarjetasIndicadores, ListadoReporte; datos/exportar.ts
    catalogos/    IndiceCatalogos, Catalogo; un Form por catálogo (departamento, horario semanal, horario rotativo,
                  feriado, tipo de permiso, tipo de novedad, régimen, parámetros)
    cuentas/      Cuentas; FormInvitar, CambiarRol, VincularFicha
  compartido/
    componentes/  TablaDatos Formulario Campo EstadoPantalla ConfirmarConMotivo ConfirmarSimple EtiquetaEstado
                  EtiquetaAdicional LineaTiempoSolicitud SelectorFechas SelectorPersona CargaArchivoConVistaPrevia
                  CampanaAvisos Menu Pagina TarjetaResumen AdjuntoCampo VisorAdjunto PantallaSinPermiso ErrorAplicacion
    componentes/ui/   # shadcn conservados (§8)
    datos/        clienteSupabase.ts (ÚNICO createClient)  rpc.ts  clienteConsultas.ts  invalidaciones.ts
                  useAccion.ts  sesion.ts  adjuntos.ts  tipos.generados.ts
    textos/       textos.ts (ÚNICO)  plantilla.ts
    utilidades/   permisos.ts guardas.ts errorAmigable.ts fechas.ts formato.ts useEstadoTabla.ts useEsCelular.ts
                  archivoTabular.ts columnasATarjeta.ts
  pruebas/        preparar.ts, fabricas.ts   # las pruebas viven junto a cada archivo (*.test.ts[x])
```

---

## 2. Mapa de rutas (27: 5 públicas + 22 con sesión)

**A** administrador, **T** talento_humano, **J** jefe, **F** funcionario. «Lo mío» = Mis solicitudes, Mi asistencia, Mi ficha.

| Ruta | Pantalla | Roles | Consume |
|---|---|---|---|
| `/ingreso` | Correo y contraseña o Google; **sin registro** | público | `auth.signInWithPassword/OAuth` |
| `/recuperar` | Recuperar contraseña | público | `auth.resetPasswordForEmail` |
| `/definir-contrasena` | Invitación y recuperación | enlace | `auth.updateUser` |
| `/sin-ficha`, `/cuenta-inactiva` | Avisos | con/sin sesión | — |
| `/` | Inicio, ≤4 tarjetas, sin gráficos | F J T A | `mi_resumen()` |
| `/por-aprobar` | Bandeja | J T A | `bandeja_aprobacion()`, `aprobar_/rechazar_solicitud` |
| `/solicitud/$id` | Detalle y línea de tiempo | F J T A | `detalle_solicitud`*, `aprobar/rechazar/anular_solicitud` |
| `/mis-solicitudes` | Pestaña Solicitudes | F J T A | `listar_solicitudes(propias)`*, `saldo_vacaciones` |
| `/mis-solicitudes/planificacion` | Pestaña Planificación | F J T A | `listar_planificacion`*, `guardar_planificacion` |
| `/mis-solicitudes/nueva/$tipo` | `vacaciones`, `permiso`, `institucional`, `justificacion` | F J T A | `previsualizar_solicitud`*, `candidatos_reemplazo`*, `catalogo_opciones`*, `crear_solicitud` |
| `/mi-asistencia` | Mi asistencia; «Justificar» sobre cada evento | F J T A | `asistencia_periodo`(propia)* |
| `/agenda` | Calendario del mes, solo lectura | F J T A | `agenda_mes` |
| `/mi-ficha` | Ficha propia, lectura | F J T A | `ficha_personal(propia)*`, `saldo_vacaciones` |
| `/mi-equipo`, `/mi-equipo/asistencia` | Personal y asistencia del equipo | J | `equipo_personal`, `equipo_asistencia` |
| `/personal` | Lista; alta/edición en ventana | T A | `listar_personal`*, `guardar_funcionario`*, `dar_baja_funcionario`, `reactivar_funcionario` |
| `/personal/$id` | Expediente: ficha, saldo, historial, documentos | T A | `ficha_personal`*, `saldo_vacaciones`, `historial_registro`*, `documentos_ficha`*, `registrar_ajuste_saldo` |
| `/personal/importar` | Carga masiva | T A | `previsualizar_/confirmar_importacion_personal` |
| `/asistencia` | `?vista=resumen\|timbres` | T A | `asistencia_periodo`, `listar_timbres`*, `registrar_timbre_manual`, `anular_timbre` |
| `/asistencia/importar` | Importar timbres | T A | `previsualizar_/confirmar_importacion_timbres` |
| `/solicitudes` | `?vista=solicitudes\|planificacion` | T A | `listar_solicitudes`*, `listar_planificacion`* |
| `/novedades` | Lista; registrar en ventana | T A | `listar_novedades`*, `registrar_novedad` |
| `/indicadores-reportes` | `?pestana=indicadores\|reportes` | J T A | `indicadores`, `reporte_*` |
| `/catalogos`, `/catalogos/$catalogo` | `departamentos, horarios, feriados, tipos-permiso, tipos-institucional, tipos-novedad, regimen, parametros` | T A | `listar_catalogo`*, `guardar_catalogo`* |
| `/cuentas` | Cuentas y roles | A | `listar_cuentas`*, `invitar_cuenta`, `asignar_rol`, `vincular_cuenta_ficha` |

\* no está en el contrato; ver §11-B. **Redirecciones de rutas viejas** (nombres según AUDITORIA; confirmar contra `src/routes`): `/aprobaciones`→`/por-aprobar`, `/configuracion`→`/catalogos`, `/reportes`→`/indicadores-reportes?pestana=reportes`, `/personal_/$id`→`/personal/$id`, `/auth`→`/ingreso`.

### Guardas (solo UX)
- **Una sola tabla** `permisos.ts`: `SECCIONES[{ clave, ruta, roles, grupo: principal|lo_mio, requiereFicha, etiquetaPorRol? }]`. La usan `Menu`, las guardas y las pruebas: menú y guarda no pueden diferir. El Jefe ve la etiqueta «Reportes»; el Administrador sin ficha no ve «Lo mío».
- `_app.tsx` `beforeLoad`: sin sesión → `/ingreso?volver=`; `ensureQueryData(sesion)` con `mi_resumen()`; `CUENTA_INACTIVA` → cerrar sesión y `/cuenta-inactiva`; `SIN_FICHA` → `/sin-ficha`.
- Cada ruta hija: `exigirRol([...])`. Si no corresponde, lanza `ErrorSinPermiso` y `_app` muestra `PantallaSinPermiso` **sin cambiar la URL**: «Esta sección es solo para {seccionPara}…» + «Ir al inicio».
- **Parámetros de URL** (`?vista`, `?pestana`, filtros, página) se validan con zod con valor por defecto: un valor desconocido cae al predeterminado, nunca rompe la pantalla ni la deja vacía.
- Menú: solo lo que `SECCIONES` permite; en celular, botón «Menú» que abre un `Sheet`. Orden según GUIA §3. Una opción prohibida no aparece.

---

## 3. Capa de datos

- **Un solo cliente** (`clienteSupabase.ts`). Prueba de arquitectura + ESLint `no-restricted-imports` fallan si aparece `createClient` o `supabase.*` fuera de `datos/`.
- `servicio.ts` llama `llamarRpc(nombre, args)` / `leerVista`; devuelve datos o lanza `ErrorServidor { codigo, datos }`. Convención con backend: `MESSAGE = '<CODIGO>'`, `DETAIL = json` (ej. `{ con, saldo, campo }`). Un código ajeno a los 13 → `ERROR_GENERICO`. Tipos de `tipos.generados.ts`; sin `any`.
- **Claves** por dominio para invalidar por prefijo: `sesion, inicio, solicitudes, planificacion, bandeja, saldo, personal, asistencia, novedades, agenda, indicadores, reportes, catalogos, cuentas, avisos, buscar-personas`.
- **Defaults:** sin `refetchInterval`, `refetchOnWindowFocus: false`, `staleTime: 0` (carga al abrir la pantalla), `placeholderData: keepPreviousData` en listas, `retry` 1 solo ante fallo de red (los códigos de negocio no se reintentan). `catalogos`: `staleTime` 10 min (se invalida al guardar). `sesion`: `Infinity` (se invalida al ingresar, salir o cambiar rol).
- **Único sondeo:** `avisos_pendientes()` cada 60 s, solo con la pestaña visible.
- **Error global** (`QueryCache.onError`): `CUENTA_INACTIVA`, `SIN_FICHA`, sesión vencida (un intento de renovar; si falla, `/ingreso` con «Su sesión terminó. Ingrese de nuevo.»). Al cerrar sesión se **vacía toda la caché**.
- **Listas:** el servidor recibe `{ pagina, tamano: 25, busqueda, filtros, orden }` y devuelve `{ filas, total }`. Filtros y página viven en la URL (`useEstadoTabla`); cambiar uno vuelve a la página 1 (A21). Búsqueda con debounce de 400 ms, **enviada tal cual** (el cliente no adivina si es nombre o código). Solo el Administrador ve «Mostrar datos de ejemplo» (`incluir_ficticios`).
- **Las bandejas, contadores y acciones permitidas las decide el servidor** (`acciones[]` en el detalle, `tarjetas[]` en el resumen); la pantalla no las deduce. Las pestañas con contador no se muestran hasta tener la primera respuesta.
- **Escrituras: `useAccion(rpc, opciones)`** envuelve `useMutation`: bloquea el botón («Enviando…») para no duplicar, muestra el éxito desde `textos`, traduce el error con `errorAmigable` (si trae `datos.campo`, bajo ese campo) e invalida solo lo de `invalidaciones.ts`. **Lo que se envía es solo lo que el formulario declara** (esquema zod `strict`/`pick`); nunca se manda de vuelta el objeto completo recibido del servidor.
- **Manejadores:** siempre `onClick={() => accion()}`; nunca pasar la función de la acción directamente, para que el evento no entre como argumento.

| Escritura | Invalida |
|---|---|
| `crear_solicitud` | solicitudes, bandeja, saldo, inicio, agenda, avisos, asistencia |
| `aprobar_solicitud`, `anular_solicitud` | solicitudes, bandeja, saldo, inicio, agenda, avisos, asistencia, indicadores |
| `rechazar_solicitud` | solicitudes, bandeja, inicio, agenda, avisos |
| `registrar_timbre_manual`, `anular_timbre`, `confirmar_importacion_timbres` | asistencia, indicadores, inicio |
| `confirmar_importacion_personal`, `guardar_funcionario`* | personal, saldo, inicio, indicadores, buscar-personas |
| `registrar_ajuste_saldo` | saldo, personal, inicio |
| `dar_baja_funcionario`, `reactivar_funcionario` | personal, solicitudes, bandeja, saldo, inicio, indicadores, agenda, cuentas, buscar-personas |
| `registrar_novedad` | novedades, personal |
| `guardar_planificacion` | planificacion, agenda, inicio, avisos |
| `marcar_aviso_leido` | avisos |
| `invitar_cuenta`, `asignar_rol`, `vincular_cuenta_ficha` | cuentas, personal (+ `sesion` si es la propia cuenta) |
| `guardar_catalogo`* | catalogos[nombre] (+ personal y buscar-personas si es departamentos o régimen) |

Una prueba recorre los 19 RPC de escritura del contrato y falla si falta alguno aquí.

**Hooks** (en `consultas.ts` / `acciones.ts`, un `use…` por RPC): inicio `useResumen`; solicitudes `useMisSolicitudes, useTodasSolicitudes, useDetalleSolicitud, useSaldo, useVistaPreviaSolicitud (debounce 500 ms, solo con formulario válido), useCandidatosReemplazo, usePlanificacion` + `useCrearSolicitud, useAnularSolicitud, useGuardarPlanificacion`; aprobaciones `useBandeja, useAprobar, useRechazar`; personal `useListaPersonal, useFicha, useEquipoPersonal, useHistorial, useDocumentos` + `useGuardarFuncionario, useDarBaja, useReactivar, useAjusteSaldo, usePrevisualizarPersonal, useConfirmarPersonal`; asistencia `useAsistenciaPeriodo, useMiAsistencia, useEquipoAsistencia, useTimbres` + `useTimbreManual, useAnularTimbre, usePrevisualizarTimbres, useConfirmarTimbres`; novedades `useNovedades, useRegistrarNovedad`; agenda `useAgendaMes`; indicadores-reportes `useIndicadores, useReporte`; catalogos `useCatalogo, useGuardarCatalogo`; cuentas `useCuentas, useInvitar, useAsignarRol, useVincularFicha`; compartido `useSesion, useAvisos, useBuscarPersonas, useUrlAdjunto, useMarcarAvisoLeido, useSubirAdjunto`.

**Sesión:** `onAuthStateChange` (`SIGNED_OUT` → vaciar caché y `/ingreso`). Las rutas bajo `_app` no usan SSR. **No existe `signUp`** y Google solo inicia sesión: si la cuenta no fue creada por el Administrador, se muestra un aviso en español (P12). **Adjuntos:** `adjuntos.ts` valida PDF/JPG/PNG de 10 MB (solo ayuda), sube a Storage y entrega la ruta al RPC; se abren solo con `url_adjunto` (URL firmada).

---

## 4. Errores

- `errorAmigable(error, contexto?) → { codigo, texto, ayuda? }` es la **única** función. Orden: (1) `ErrorServidor` del contrato → `textos.errores[codigo]` con `error.datos` interpolado (`{con}`, `{saldo}`); (2) fallo de red → `ERROR_CONEXION`; (3) 15 s → `TIEMPO_AGOTADO`; (4) sesión vencida → `SESION_TERMINADA`; (5) otro → `ERROR_GENERICO`. Si falta un dato de la plantilla se usa la variante sin dato; nunca aparece `{con}` crudo.
- **Nunca** se muestra `error.message`, SQL ni códigos de la base. `console.error` solo con `import.meta.env.DEV`.
- **Todo error visible deja la pantalla utilizable:** el mensaje va junto a un «Reintentar» y ningún indicador de carga queda activo. Aplica a listas, tablas, formularios y ventanas (un `SIN_PERMISO` o `SIN_FICHA` en una tabla no la deja «Cargando…»).
- `textos.errores`: los 13 códigos del servidor (`SIN_PERMISO, SIN_FICHA, CUENTA_INACTIVA, SALDO_INSUFICIENTE, CRUCE_FECHAS, AUTOAPROBACION, ESTADO_INVALIDO, MOTIVO_REQUERIDO, RESPALDO_REQUERIDO, DOCUMENTO_DUPLICADO, CEDULA_INVALIDA, FUERA_DE_CATALOGO, SIN_APROBADOR`) + `ERROR_CONEXION, TIEMPO_AGOTADO, SESION_TERMINADA, ERROR_GENERICO, ARCHIVO_NO_VALIDO`. Cada uno: qué pasó + qué hacer, con el dato concreto cuando el servidor lo manda.

---

## 5. Componentes compartidos (contrato)

Sin texto propio: todo viene de `textos.ts`. Solo `CampanaAvisos` y `SelectorPersona` usan hooks de datos. **Antes de cambiar props de un componente compartido, buscar todos sus usos** (`rg`) y actualizarlos en la misma entrega.

- **TablaDatos<Fila>**: `columnas[{clave, titulo, render?, ordenable?, principalEnTarjeta?, ocultarEnTarjeta?}]`, `consulta` (`{filas,total}`), `estado {pagina, busqueda, filtros, orden}` + `alCambiar`, `filtros[{clave, tipo: select|rango_fechas|casilla, etiqueta, opciones}]`, `busqueda?`, `accionesFila[{etiqueta, alHacerClic, visible?}]`, `vacio {titulo, texto, accion?}`, `tarjeta?(fila)`. 25 por página; cambiar filtro o búsqueda → página 1; «Mostrando 1–25 de 340»; la página anterior queda atenuada mientras carga la siguiente; envuelve `EstadoPantalla`. Bajo 768 px = **tarjetas** (`columnasATarjeta`: título = `principalEnTarjeta`, el resto «Etiqueta: valor», acciones al pie). Cada acción es un botón visible de 44 px. Los datos comparables entre sí van en tabla en escritorio, no en tarjetas de adorno. **La acción de crear vive en el encabezado de la página y sigue visible con datos**; el estado vacío solo la repite.
- **Formulario + Campo** (react-hook-form + zod): `Formulario{esquema, valoresIniciales, alEnviar, etiquetaEnviar, deshabilitado}`; botón principal fijo al pie en celular; error de servidor traducido, bajo su campo si trae `campo`. `Campo{nombre, etiqueta, tipo: texto|correo|numero|fecha|hora|area|select|persona|adjunto|casilla|interruptor, opciones?, obligatorio, ayuda?}`: etiqueta siempre visible encima; si no es obligatorio dice «(opcional)»; error debajo (`role="alert"`, `aria-describedby`) en texto. **Un campo numérico vacío es `undefined`, nunca 0** (no usar `z.coerce.number()` sobre `''`): borrar un valor no lo convierte en cero. Cuando el propietario de un formulario hijo viene fijado (p. ej. el funcionario de una ficha), se oculta **solo** el selector del propietario; el resto de campos se conserva.
- **EstadoPantalla**: `consulta`, `esVacio`, `vacio`, `esqueleto?`. Cargando = `Skeleton`; a los 15 s sin respuesta → `TIEMPO_AGOTADO` con «Reintentar» (si la respuesta llega después, se muestra); error → texto de `errorAmigable` + «Reintentar»; vacío → explicación y acción sugerida.
- **ConfirmarConMotivo**: `abierto, titulo, descripcion, etiquetaConfirmar, campos?` (p. ej. fecha de baja), `alConfirmar({motivo,...})`. Motivo obligatorio (el servidor responde `MOTIVO_REQUERIDO`); error dentro de la ventana; no se cierra mientras envía. Se usa en rechazar, anular solicitud, anular timbre, baja, reactivación y ajuste. **ConfirmarSimple**: sin motivo (Aprobar).
- **EtiquetaEstado**: icono + texto siempre (Pendiente ámbar reloj, Aprobada por jefe azul, Aprobada verde, Rechazada rojo, Anulada gris). **EtiquetaAdicional**: `ya_gozada` (booleano del servidor), `sin_jefe`, `sin_aprobador`, `manual`, `justificado`, `ficticio`.
- **LineaTiempoSolicitud**: `pasos[{etapa: enviada|jefe|talento_humano|resultado, situacion: hecho|actual|pendiente|omitido, quien, cuando, decision, motivo?, registradoPor?, suplencia?}]` del servidor. Vertical en celular, horizontal desde 768 px; muestra el motivo si Rechazada o Anulada.
- **SelectorFechas**: `modo` `dia|rango`; valor texto `AAAA-MM-DD` (nunca `Date` UTC), zona fija America/Guayaquil; campo `dd/mm/aaaa` + calendario en español (lunes primero). `minimo/maximo` solo de ayuda; no cuenta días (eso lo da `previsualizar_solicitud`).
- **SelectorPersona**: `valor, alCambiar, ambito (todas|equipo|mismo_departamento|jefes), excluir?`. Combobox accesible, búsqueda en servidor (300 ms, 20 resultados), lista con altura máxima y desplazamiento; muestra código, nombres y departamento, **nunca documento ni correo**; solo activas.
- **CargaArchivoConVistaPrevia**: `tipo (personal|timbres)`, `columnasPlantilla`, `previsualizar(filas)`, `confirmar(opciones)`, `permiteActualizarExistentes`. Pasos: 1) descargar plantilla (generada local); 2) elegir `.xlsx`/`.csv`, leído en el navegador con **exceljs** (`import()` dinámico; celdas como texto, fórmulas sin evaluar, `.xlsm` rechazado; **nunca el paquete npm «xlsx»**); 3) vista previa del servidor: «Correctas / Con error / Ya existen» y el motivo de cada fila con error; 4) «Guardar N filas correctas». Las personas existentes **no** se actualizan salvo casilla aparte, apagada por defecto, con su propia confirmación. Nada se guarda antes del clic.
- **CampanaAvisos**: único sondeo de 60 s; muestra el conteo real (con 0, **sin punto ni número**); lista con enlace; `marcar_aviso_leido` al tocar; `aria-live="polite"`. Cada aviso llega como `tipo` + `datos` y el texto se arma desde `textos`.
- **Menu**: lee `SECCIONES` y el rol; grupos principal y «Lo mío»; barra lateral desde 1024 px; botón «Menú» + `Sheet` en celular; pie con nombre, rol y «Cerrar sesión».
- **Otros**: `Pagina` (título + **una sola** prop `accionPrincipal` ⇒ un botón principal por pantalla), `TarjetaResumen` (con enlace solo si lleva a algún lado), `AdjuntoCampo`, `VisorAdjunto`, `PantallaSinPermiso`, `ErrorAplicacion`.

---

## 6. Archivo único de textos

`compartido/textos/textos.ts`, objeto `as const` con tipos inferidos (`textos.modulos.solicitudes.titulo`; claves dinámicas con `texto(clave, params)` y `{marcador}`). UX escribe el contenido; la forma es:

```
textos = { comun{acciones, opcional, cargando, enviando, mostrando, paginador, menu}, estados{5}, etiquetas{ya_gozada, sin_jefe,
  sin_aprobador, manual, justificado, ficticio}, glosario{solicitud, primera_aprobacion, aprobacion_final, ajuste_saldo,
  justificacion, novedad, reemplazo}, roles{4}, errores{13 códigos + ERROR_CONEXION, TIEMPO_AGOTADO, SESION_TERMINADA,
  ERROR_GENERICO, ARCHIVO_NO_VALIDO}, validacion{...}, exito{...}, vacios{...}, sinPermiso{plantilla, seccionPara{...}},
  modulos{acceso, inicio, personal, asistencia, solicitudes, aprobaciones, novedades, agenda, indicadoresReportes, catalogos, cuentas} }
```
Todo en «usted»; una palabra por concepto (glosario GUIA §3); ningún texto visible (incluidos `aria-label`, `placeholder`, `title` y encabezados de Excel/PDF) fuera de este archivo; una prueba lo verifica.

---

## 7. Sistema visual

En `src/styles.css`, mapeado a Tailwind. **Los valores actuales de azul oscuro, turquesa y neutros se leen del CSS vigente y se conservan** (P7); aquí solo se nombran.

| Grupo | Tokens |
|---|---|
| Marca | `--color-primario`, `--color-acento`, `--color-fondo`, `--color-superficie`, `--color-borde`, `--color-texto`, `--color-texto-suave` |
| Estados (fondo / texto / borde claro; siempre con texto e icono) | pendiente ámbar `#FEF3C7/#78350F`; aprobada por jefe azul `#DBEAFE/#1E3A8A`; aprobada verde `#DCFCE7/#14532D`; rechazada rojo `#FEE2E2/#7F1D1D`; anulada gris `#F1F5F9/#334155` (todos ≥4,5:1) |
| Error | `--color-error`: solo errores y Rechazada |
| Tipografía | Manrope 400–800. Base **16 px**; títulos 20/24/30. Prohibido `text-xs` y `text-sm`: nada visible bajo 16 px |
| Espacios y radios | escala de 4 px (1, 2, 3, 4, 6, 8, 12, 16); margen de página 16 px / 24 px desde 768; radios `--radio-campo`, `--radio-tarjeta`, `--radio-pastilla` (valores actuales; si no existen, 10 / 14 / 9999 px) |
| Táctil y foco | `min-h-11` (44 px) en botones, campos, filas con acción, ítems de menú, casillas; anillo de foco de 2 px visible (≥3:1) |
| Botones | `principal`, `secundario`, `enlace`. **Sin botón rojo** (P10); acciones destructivas = `secundario` + confirmación |
| Quiebres | `<768`: tarjetas, menú con botón, una columna; `≥768`: tablas; `≥1024`: barra lateral fija |

Contraste AA (texto 4,5:1; componentes 3:1). Estados y tipos de la Agenda se distinguen por icono y texto, no solo por color (leyenda visible).

---

## 8. Por módulo: corregir o rehacer, y qué se elimina

**Rehacer** = se escribe de cero con los componentes compartidos y se borra el archivo viejo. **Corregir** = se conserva el flujo y el diseño que funciona, pero se mueve al módulo, se parte en archivos ≤300 líneas, pasa a la capa de datos y a los componentes compartidos, y se corrige lo señalado. Lo viejo no queda coexistiendo. **Un archivo desactivado se borra; no se deja comentado.**

| Módulo (GUIA §2) | Decisión | Se elimina o reemplaza (según AUDITORIA) |
|---|---|---|
| Personal y carga masiva | Corregir | `personal.tsx`, `personal_.$id.tsx` se parten (baja con motivo; sin `jefe_inmediato` ni saldo editable; código solo lectura; expediente con timbres paginados). `CargaPersonal.tsx` («actualizar» marcado por defecto, líneas gigantes) y `lib/importar-personal.ts` (usa `xlsx`) → `CargaArchivoConVistaPrevia` + `archivoTabular.ts` |
| Asistencia, timbres, horarios | Rehacer | `asistencia.tsx`. Los horarios pasan a Catálogos (semanal y rotativo) |
| Solicitudes | Rehacer | `Solicitudes.tsx` (3 componentes mezclados, casilla «anticipo», «Con cargo a vacaciones»), `lib/vacaciones.ts` (saldo, 480 min, `estadoPlan` por frases), `lib/access.ts` (quién aprueba) |
| Novedades | Rehacer | `novedades.tsx` (funcionario con «Nueva novedad», estados editables, `TIPOS` fijos, lista de inactivos) |
| Bandeja y campana | Rehacer | `aprobaciones.tsx`; campana de `route.tsx` (punto siempre, descarga todo); `estadoSolicitudLabel` |
| Planificación y reemplazos | Corregir | `PlanificacionVacaciones.tsx` y `ReemplazosVacaciones.tsx` se parten; el reemplazo pasa a la solicitud de vacaciones; `lib/reemplazos.ts` se elimina; alerta de 7 días fija fuera |
| Panel e indicadores | Rehacer, simplificado | `Tablero.tsx` (Panel e Indicadores en uno; 8 tarjetas, 5 gráficos, ranking), `lib/indicadores.ts`, `lib/dashboard.ts`, `Kpi` de `ui.tsx` |
| Reportes | Corregir | `reportes.tsx`: 5 listados con sus columnas, solo Excel y PDF (fuera CSV e «Imprimir»), sin cálculo local |
| Agenda | Corregir | `Agenda.tsx`: pendiente y aprobada distinguibles, con reemplazos |
| Catálogos | Ampliar | `configuracion.tsx` se divide: horarios y tolerancias → `catalogos` (con botón Guardar, no al salir del campo); cuentas → `cuentas` |
| Cuentas y roles | Ampliar | solo Administrador: invitar, rol, vincular ficha |
| Acceso | Rehacer | `auth.tsx`: fuera «Regístrate», todo en «usted», fuera «Acceso del personal de Talento Humano» |
| Transversal | Rehacer | `lib/sitap.ts` (`refetchInterval: 60000`, `useInvalidate()` global) → datos por módulo; `__root.tsx` en inglés → 404 y error en español; importaciones repetidas y títulos en MAYÚSCULAS fuera |

**shadcn:** AUDITORIA lista ~32 sin uso. Se **eliminan** los que sigan sin importarse tras reconstruir (26): accordion, alert, aspect-ratio, avatar, badge, breadcrumb, card, carousel, chart, collapsible, command, context-menu, drawer, dropdown-menu, form, hover-card, input-otp, menubar, navigation-menu, pagination, progress, resizable, scroll-area, slider, toggle, toggle-group. Se **conservan** porque las nuevas piezas los usan: alert-dialog, calendar, label, popover, radio-group, select, switch, más button, checkbox, dialog, input, sheet, skeleton, sonner, table, tabs, textarea, tooltip.

**Dependencias:** quitar `xlsx`, `embla-carousel-react`, `cmdk`, `input-otp`, `react-resizable-panels`, `vaul`, `recharts` (si solo lo usaban `chart.tsx` y `Tablero.tsx`; confirmar compilando). Se conservan `react-hook-form`, `@hookform/resolvers`, `react-day-picker`, `date-fns` (las nuevas piezas los usan). Agregar `zod`, `exceljs`, `jspdf` + `jspdf-autotable` (P11) y, de desarrollo, `vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`, `msw`, `jest-axe`, `eslint-plugin-jsx-a11y`, `knip`, `prettier`. Antes de borrar un archivo se verifica con `rg` que nadie lo importa.

---

## 9. Reglas de orden (con herramienta)

| Regla | Verificación |
|---|---|
| ≤300 líneas por archivo; rutas ≤40 | ESLint `max-lines` (sin `textos.ts` ni `tipos.generados.ts`) |
| Prettier ancho 120 en todo el proyecto | `prettier --check .` |
| Sin archivos ni dependencias sin uso; sin archivos enteros comentados | `knip` + prueba de arquitectura |
| Sin texto visible fuera de `textos.ts` | `react/jsx-no-literals` + prueba sobre `placeholder`, `title`, `aria-label`, `alt` |
| Sin `supabase.*`/`createClient` fuera de `datos/`; sin `signUp`; `refetchInterval` solo en `useAvisos`; sin `confirm()`/`alert()` | prueba de arquitectura |
| Sin `text-xs/text-sm`, sin colores hex fuera de `styles.css` | prueba de arquitectura |
| Sin cálculos de negocio en `pantallas/` ni `componentes/` (saldo, días, atrasos) | revisión + prueba |
| Un módulo no importa a otro; solo a `compartido` | `import/no-restricted-paths` |
| Listas ordenadas: arreglos con `orden` explícito, no objetos indexados por id numérico | revisión |
| Nombres en español (salvo `use*` y palabras del framework) | revisión |

`npm run verificar` = `prettier --check` + `eslint` + `tsc --noEmit` + `knip` + `vitest run` + `build`. Un build verde **no** prueba que la pantalla funcione: cada fase se cierra también con la lista manual de §10.

---

## 10. Pruebas (vitest) y verificación manual

1. **Traducción de errores:** los 13 códigos devuelven su texto; interpola `{con}`/`{saldo}`; sin dato usa la variante sin marcador; red → `ERROR_CONEXION`; desconocido → `ERROR_GENERICO` sin el mensaje original; `console.error` solo en DEV.
2. **Guardas y menú:** matriz rol × sección = REGLAS; menú de cada rol = GUIA §3 (con «Reportes» del Jefe); Administrador sin ficha sin «Lo mío»; sin sesión → `/ingreso`; `CUENTA_INACTIVA` → `/cuenta-inactiva`; `SIN_FICHA` → `/sin-ficha`; rol no permitido → `ErrorSinPermiso`; parámetros de URL inválidos caen al valor por defecto.
3. **Formularios:** cédula (10 dígitos, verificador; solo ayuda); Hasta ≥ Desde; permiso en horas pide fecha y horas, en días pide Desde/Hasta; respaldo obligatorio si el tipo lo exige; motivo obligatorio; etiqueta visible y error bajo el campo; **numérico vacío = `undefined`**; **el RPC recibe solo los campos declarados** (se verifica el objeto enviado); `campo` del servidor aparece bajo su campo.
4. **Tabla → tarjetas** (`columnasATarjeta`, `TablaDatos`): bajo 768 px tarjetas; filtro y búsqueda → página 1; 25 por página; cargando, error y vacío; **un 403 en la consulta muestra el mensaje y «Reintentar», sin carga infinita**; «crear» sigue visible con datos.
5. **EstadoPantalla:** a los 15 s (reloj falso) error con «Reintentar»; reintentar vuelve a consultar.
6. **Capa de datos:** cada RPC de escritura tiene su invalidación; solo `useAvisos` sondea; la caché se vacía al salir; `onClick` no recibe el evento en la acción.
7. **Arquitectura** (§9).
8. **Archivo:** `archivoTabular` rechaza `.xlsm`, lee fórmulas como texto, respeta el límite; la carga no llama `confirmar` sin clic y trata «actualizar existentes» aparte.
9. **Accesibilidad básica** (`jest-axe`): `EtiquetaEstado`, `Campo`, `TablaDatos`, `ConfirmarConMotivo`.

**Verificación manual por rol** (celular de 375 px y escritorio; solo datos marcados como ficticios, nada se borra; con la red real y mirando la petición que sale, no solo los tests):
- **Funcionario:** menú de 5 opciones; Inicio con ≤4 tarjetas; pide vacaciones y ve «Se descontarán N días… Le quedarán M»; cruce o falta de saldo bloquean el envío con el motivo concreto; justifica desde «Mi asistencia»; anula solo en Pendiente; línea de tiempo con el motivo de rechazo; la URL de Personal muestra «solo para…»; sin Indicadores.
- **Jefe:** Por aprobar solo con su equipo; Rechazar exige motivo; ninguna identificación ni correo en pantalla; ve el reemplazo al aprobar; sus solicitudes no están en su bandeja; campana sin punto si hay 0.
- **Talento Humano:** solicitud a nombre de otra persona (primer campo «Funcionario», «Registrado por»); baja con fecha y motivo; importar personal y timbres (vista previa, errores por fila, existentes aparte); anular timbre con motivo; catálogos; exportar los 5 reportes a Excel y PDF; sin «Cuentas y roles».
- **Administrador:** todo lo anterior + Cuentas y roles; «Mostrar datos de ejemplo» solo aquí; `AUTOAPROBACION` al intentar aprobar lo propio.
- **Todos:** sin «Cargando…» eterno (cortar la red → error a los 15 s); ningún texto en inglés ni técnico; Tab con foco visible; zonas de 44 px; cuenta inactiva no entra; sin «Regístrate»; error 403 no deja la tabla colgada.

---

## 11. [POR DEFINIR] y ampliaciones al contrato

### A. [POR DEFINIR] (no se implementa hasta resolverlo; entre paréntesis, la propuesta)
- **P1.** Dónde ve el Funcionario sus novedades (REGLAS: «lo suyo»; el menú no tiene «Novedades»). *(Pestaña en Mi ficha.)*
- **P2.** Dónde ve el Jefe las novedades de su equipo (tipo y fecha). *(Pestaña en Mi equipo.)*
- **P3.** Si el Jefe ve Indicadores (REGLAS sí; el menú dice «Reportes»). *(Misma pantalla, ambas pestañas.)*
- **P4.** Dónde ve el Jefe la planificación de su equipo. *(Pestaña en Mi equipo.)*
- **P5.** Qué ve un Administrador sin ficha en «Lo mío». *(No se muestra ese grupo.)*
- **P6.** Límite de tamaño y de filas por archivo importado. *(10 MB y 5.000 filas.)*
- **P7.** Valores exactos de colores, radios y espacios actuales (se leen del CSS vigente).
- **P8.** Exención de las 300 líneas para `textos.ts` y `tipos.generados.ts`. *(Alternativa: textos por módulo reexportados por un único `textos.ts`.)*
- **P9.** Largo mínimo del motivo. *(Solo no vacío; decide el servidor.)*
- **P10.** Botones sin rojo, también «Rechazar», «Anular» y «Dar de baja». *(Confirmar.)*
- **P11.** Dónde se generan Excel y PDF y el diseño del PDF. *(Navegador con exceljs y jsPDF desde las filas de `reporte_*`; al servidor si son muy grandes.)*
- **P12.** Texto del ingreso con Google para una cuenta no invitada.
- **P13.** Adjuntos subidos cuando `crear_solicitud` falla («nada se borra»); lo resuelve el plano de backend.
- **P14.** Si una solicitud pendiente reserva saldo al validar una nueva (REGLAS: los días se descuentan solo al aprobar). Define qué dice «Le quedarán M».
- **P15.** Qué se muestra a una persona sin ajuste inicial ni fecha de ingreso (saldo no calculable); hoy no hay código de error para ese caso.

### B. Ampliaciones al contrato (RPC o vistas nuevas)

| Nuevo | Para qué |
|---|---|
| `mi_resumen()` ampliado | `perfil{rol, funcionario_id\|null, nombre, activo}` y `tarjetas[]` ya armadas por rol |
| `listar_personal`, `ficha_personal(id\|propia)`, `guardar_funcionario` | El contrato no tiene alta/edición ni lista de fichas |
| `listar_solicitudes(ambito, filtros, pagina)`, `detalle_solicitud(id)` | Lista y detalle con `linea_tiempo`, `acciones[]`, `ya_gozada`, cruces, reemplazo, saldo (solo T/A), adjuntos |
| `previsualizar_solicitud(tipo, datos)` | «Se descontarán N días… Le quedarán M», cruce y saldo sin calcular en el navegador |
| `candidatos_reemplazo`, `buscar_personas(texto, ambito)` | Reemplazo (mismo departamento) y `SelectorPersona` |
| `listar_planificacion`, `listar_timbres`, `listar_novedades`, `listar_cuentas` | Listas paginadas con recorte de campos por rol |
| `asistencia_periodo(..., funcionario_id?)` | «Mi asistencia» propia para J, T y A |
| `listar_catalogo(nombre)`, `guardar_catalogo(nombre, datos)`, `catalogo_opciones(nombres[])` | 8 catálogos, incluidos jefe por departamento, horarios de 2 clases y `parametros` |
| `historial_registro(tabla, id)`, `documentos_ficha(id)`, `url_adjunto(ruta)` | Expediente en español y adjuntos con URL firmada |
| `avisos_pendientes()` → `[{id, tipo, datos, enlace, creado}]` + conteo | Campana sin texto libre |
| `previsualizar_importacion_*` → `{lote_id, resumen, filas}`; `confirmar_importacion_*(lote_id, {actualizar_existentes})` | Vista previa con error por fila; guarda el servidor |
| `incluir_ficticios` (solo A) en listas, indicadores y reportes | «Mostrar datos de ejemplo» |

Argumentos y formas exactas: las fija el plano de backend; el frontend consume `tipos.generados.ts`.
