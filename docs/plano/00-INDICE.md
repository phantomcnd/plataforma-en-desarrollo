# SITAP — Plano completo: índice, contrato unificado y decisiones de cierre

## 0. Versión 1: alcance y correcciones del plano (19/11/2026, decisión del dueño)

**Regla maestra: arquitectura simple.** Ante una duda gana lo que ya existe en el código o lo más simple. No se agregan tablas, funciones ni pantallas que no sean imprescindibles.

**Fuera de la versión 1** (no se hace ni se propone): B4 (valor «desde la fecha del cambio» de horarios y parámetros), topes de `p_limite`, historial por columnas, normalizar finales de línea a LF, `ALTER DEFAULT PRIVILEGES`, pruebas SQL que requieran tocar `auth`, pulido visual extra.

**Correcciones del plano** (donde este bloque y otro texto del plano difieran, manda este bloque y lo implementado):
- Códigos de error: los nombres de 03-UX y del código (`ERROR_DESCONOCIDO`, `SESION_VENCIDA`, `ARCHIVO_INVALIDO`). `TIEMPO_AGOTADO` pasa a `ERROR_CONEXION`; `SESION_TERMINADA` es `SESION_VENCIDA`. Son 27 códigos, no 28 (13 + 12 + 2).
- Invitaciones: sin gancho ni trigger en `auth` (§8 y §4.16 de 01-BACKEND quedan sin efecto). Se hacen con `invitar_cuenta` (solo Administrador), `activar_cuenta` (se ejecuta dentro de `mi_resumen` y solo lee el JWT) y una función de servidor TanStack que llama a `inviteUserByEmail`. No hay Edge Function.
- Contraseña mínima: 8 caracteres.
- Registro: **no existe el registro libre** (decisión del dueño, 20/11/2026: vale lo de 02-FRONTEND y REGLAS). Las cuentas las crea Talento Humano al crear a la persona (rol Funcionario, correo obligatorio, contraseña inicial = documento).
- Prettier a 100 columnas (como el repo). Foco visible de 2 px. El botón de enviar se desactiva mientras envía.
- `mi_resumen()` no lanza `CUENTA_INACTIVA` ni `SIN_FICHA`: devuelve `estado_cuenta` (`ok`, `sin_ficha`, `inactiva`). Solo el Administrador puede existir sin ficha.
- Rutas, cifras y conteos: manda lo implementado (`/panel` es Inicio; `permiso_personal` y `permiso_institucional` son los tipos de solicitud; `_authenticated` es el grupo de rutas con sesión; 5 departamentos, 4 cuentas de Google, 589 filas de historial; `rango` es columna normal).
- Los permisos de «Cuentas» y la lectura del historial siguen 01-BACKEND §3, con las migraciones 0038 y 0039 (`drizzle/migrations`).


### Correcciones del 21/11/2026 (decisiones del dueño; mandan sobre el resto del plano)

- **Excel solo con plantilla** (.xlsx): ya no se acepta CSV en la carga de personal ni de timbres. Texto y reglas en `REGLAS-NEGOCIO.md` §1 y §2.
- **Operativos:** toda solicitud con «Sale (día y hora)» y «Regresa (día y hora)». **Solo el personal administrativo timbra** y se le calculan atrasos y faltas.
- **Número de solicitud** (SOL-00001…) y **sin edición** de solicitudes.
- **Nombre:** un solo campo, «Apellidos y nombres». Pasaporte de 8 a 13 caracteres.
- Funciones nuevas en la base: `asistencia_detalle`, `reporte_indicadores`, `persona_por_documento` (además de las reescritas de las migraciones 0047–0052).

## 1. Documentos y precedencia

| Orden | Documento | Manda sobre |
|---|---|---|
| 1 | `REGLAS-NEGOCIO.md` (v2) | Comportamiento del sistema |
| 2 | Este archivo (§3 Decisiones de cierre) | Todo lo marcado [POR DEFINIR] en los planos |
| 3 | `plano/01-BACKEND.md` | Tablas, RLS, nombres y firmas de funciones, cálculos, migración, pruebas SQL |
| 4 | `plano/02-FRONTEND.md` | Carpetas, rutas, capa de datos, componentes, qué se elimina |
| 5 | `plano/03-UX.md` | Pantallas, recorridos, formularios y **todos los textos** |
| 6 | `GUIA-DISENO.md` | Lo que no esté en los anteriores |

Si dos documentos chocan, manda el de menor número de orden. Si algo no está en ninguno: no se implementa, se pregunta.

## 2. Contrato unificado

**Nombres de las funciones:** los fija `01-BACKEND.md`. Cuando `02-FRONTEND.md` §11.B pide algo que el backend no define, se crea con el **mismo patrón del backend**: función definer en el esquema `privado` + envoltorio invoker en `public`, validación del rol adentro, solo los campos que el rol puede ver, paginación con `p_limite`/`p_desplazamiento` y `total`.

| El frontend pide | Se resuelve con |
|---|---|
| `listar_solicitudes`, `detalle_solicitud` | vista `solicitudes_lista` + `linea_tiempo_solicitud` (backend). El detalle agrega `acciones[]` calculadas en el servidor |
| `previsualizar_solicitud`, `candidatos_reemplazo`, `listar_cuentas` | Ya definidos en el backend §12 |
| `historial_registro`, `documentos_ficha` | `historial_expediente`, `documentos_expediente` (backend) |
| `listar_personal`, `ficha_personal`, `guardar_funcionario`, `buscar_personas` | **Nuevos**, con el patrón. `guardar_funcionario` escribe `empleados` + `empleados_sensibles` y valida `CEDULA_INVALIDA` y `DOCUMENTO_DUPLICADO` |
| `listar_planificacion`, `listar_timbres`, `listar_novedades` | **Nuevos**, con el patrón (Jefe: solo su equipo y sin campos sensibles) |
| `listar_catalogo`, `guardar_catalogo`, `catalogo_opciones` | **Nuevos**, con el patrón (solo TH y Administrador escriben) |
| `url_adjunto` | **Nuevo**: URL firmada de corta duración, tras validar con las mismas reglas de Storage |
| `mi_resumen`, `avisos_pendientes`, importaciones, `incluir_ficticios` | Forma del backend §12 (`estado_cuenta`, `{no_leidos, por_aprobar, avisos[]}`, `lote_id`, `p_mostrar_ejemplo`) |

**Códigos de error, lista final (28):**
- **Contrato original:** SIN_PERMISO, SIN_FICHA, CUENTA_INACTIVA, SALDO_INSUFICIENTE, CRUCE_FECHAS, AUTOAPROBACION, ESTADO_INVALIDO, MOTIVO_REQUERIDO, RESPALDO_REQUERIDO, DOCUMENTO_DUPLICADO, CEDULA_INVALIDA, FUERA_DE_CATALOGO, SIN_APROBADOR.
- **Nuevos:** MAXIMO_EXCEDIDO, FECHAS_INVALIDAS, CAMPO_REQUERIDO, REEMPLAZO_INVALIDO, TIMBRE_DUPLICADO, ULTIMO_ADMINISTRADOR, CORREO_DUPLICADO, ARCHIVO_INVALIDO, SESION_VENCIDA, SALDO_NO_CONFIGURADO, FECHA_PASADA, HORARIO_INCOMPLETO.
- **Solo de pantalla:** ERROR_CONEXION, ERROR_DESCONOCIDO.

Los textos están en `03-UX.md` §6. Los que faltan allí:

| Código | Texto |
|---|---|
| MAXIMO_EXCEDIDO | «Este tipo de permiso permite como máximo {max} {unidad} por solicitud. Reduzca las fechas o elija otro tipo.» |
| FECHAS_INVALIDAS | «La fecha de fin es anterior a la de inicio. Revise las fechas.» |
| CAMPO_REQUERIDO | «Falta completar «{campo}». Complételo para continuar.» |
| REEMPLAZO_INVALIDO | «{nombre} no puede ser su reemplazo en esas fechas. Elija a otra persona de su departamento.» |
| TIMBRE_DUPLICADO | «Ya existe un timbre de {tipo} para {nombre} a las {hora}. Revise el registro antes de agregar otro.» |
| SALDO_NO_CONFIGURADO | «Su saldo de vacaciones todavía no está registrado. Talento Humano debe registrar su saldo inicial.» |
| FECHA_PASADA | «No puede pedir {tipo} con fechas que ya pasaron. Si necesita justificar un día, use «Justificar» desde Mi asistencia.» |
| HORARIO_INCOMPLETO | «El horario «{horario}» no tiene definidos sus días de trabajo. Talento Humano debe completarlo en Catálogos.» |

**`SIN_APROBADOR`** no se lanza al crear la solicitud: se devuelve `sin_aprobador=true` y se muestra como etiqueta (backend §12).

## 3. Decisiones de cierre (resuelven todos los [POR DEFINIR])

Abreviaturas: **B** = `01-BACKEND.md` §11, **F** = `02-FRONTEND.md` §11.A, **U** = `03-UX.md` §10.
**★** = valor inicial que el dueño o Talento Humano debe confirmar. Se puede cambiar después en Catálogos, sin tocar código.

**Saldo y vacaciones**
- **B1★:** Código de Trabajo = 1,25 días de vacaciones por mes; LOSEP/COESCOP = 2,5; máximo acumulable = 60; alerta de planificación = 15 días antes; «cerca del máximo» = a 10 días o menos. (No hay margen de horas en los timbres: decisión del dueño, 23/11/2026.)
- **F14 / reserva:** **disponible = saldo − días de solicitudes pendientes o aprobadas por el jefe**. El descuento definitivo se hace al aprobar. Si se rechaza o se anula, lo reservado se libera. «Le quedarán M» usa el disponible.
- **B6:** las solicitudes aprobadas, o que empiezan, antes de la fecha de corte del ajuste inicial **no descuentan**: ya están en el saldo real.
- **U4:** un ajuste de saldo es **días a sumar o restar** (+/−), con motivo. Para devolver solo una parte al anular, se hace un ajuste.
- **F15:** sin ajuste inicial ni fecha de ingreso, el saldo se muestra como «No registrado» y pedir vacaciones lanza SALDO_NO_CONFIGURADO.
- **B15:** nadie se registra un ajuste a sí mismo. Lo hace otra cuenta de TH o el Administrador.

**Asistencia**
- **B2★:** atraso = minutos desde la hora de entrada, **solo si se pasó la tolerancia**. Ejemplo: entrada 08:00, tolerancia 10 min; llega 08:12 → 12 min de atraso; llega 08:09 → sin atraso.
- **B3:** un día con entrada y sin salida, o con dos entradas seguidas, queda como **«Incompleto»**. Es una incidencia que se justifica igual que un atraso; no es salida anticipada.
- **B4 — FUERA DE LA VERSIÓN 1** (decisión del dueño, 19/11/2026, por simplicidad): cambiar un parámetro o el horario de una persona se aplica con el valor actual, también al calcular el pasado. No se agregan tablas de historial. Se retomará en una versión posterior (idea: guardar la fecha «vigente desde» del horario y de los parámetros).
- **B19:** mientras un horario no tenga sus días completos, no se calculan faltas para él y TH ve HORARIO_INCOMPLETO.
- **B9:** los permisos institucionales también justifican automáticamente. Los permisos en días cuentan solo de lunes a viernes, sin feriados activos.

**Aprobaciones**
- **B7:** las solicitudes de un Administrador se saltan la primera aprobación; las de una persona con rol Jefe pasan por la persona designada y luego por la aprobación final de TH/Admin.
- **B8:** **una misma cuenta no da las dos aprobaciones** de una solicitud, y quien la registró a nombre de otro no puede aprobarla.
- **B13:** la baja anula también las solicitudes en «Aprobada por jefe» y las aprobadas con fechas futuras, y devuelve los días.
- **B14:** si un jefe pierde el rol, se da de baja o cambia de departamento, sus departamentos quedan «Sin jefe» y TH recibe un aviso.
- **U6:** no hay «Editar» una solicitud: se anula y se crea otra.
- **U1 / F9:** el motivo de rechazo o anulación tiene como mínimo 10 caracteres. Lo valida el servidor.

**Fechas pasadas**
- **B10 / U3:** el Funcionario no puede pedir vacaciones ni permisos con fechas pasadas (FECHA_PASADA). Puede justificar eventos de hasta **5 días atrás ★**. TH y el Administrador pueden registrar con fechas pasadas, con motivo. Una justificación solo se acepta si el evento existe y no está ya cubierto. No hay anticipación mínima.
- **B11:** los indicadores de solicitudes se cuentan por la fecha de envío.

**Importación**
- **B12:** se aplican las filas correctas y las que tienen error se descargan con su motivo para corregirlas. Antes de confirmar, la pantalla dice «Se guardarán N filas; M tienen errores y no se guardarán». La plantilla de timbres identifica a la persona por **código**.
- **F6 / U9:** máximo 10 MB y 5.000 filas por archivo. Adjuntos: PDF, JPG o PNG, de hasta 10 MB.

**Visibilidad y pantallas**
- **B18 / F1 / F2 / U7:** el Funcionario ve sus novedades en una pestaña de «Mi ficha». El Jefe ve las de su equipo (solo tipo y fecha) en una pestaña de «Mi equipo». El Jefe **no** ve el historial de cambios de su equipo; el Funcionario sí ve el de su propia ficha.
- **F3 / U7:** el Jefe tiene «Indicadores y reportes» de su equipo, con las dos pestañas.
- **F4:** el Jefe ve la planificación de su equipo en una pestaña de «Mi equipo».
- **F5:** un Administrador sin ficha no ve el grupo «Lo mío».
- **U10:** Indicadores **sin gráficos** en la versión 1, solo conteos. Se quita `recharts`.
- **F10:** ningún botón es rojo. «Rechazar», «Anular» y «Dar de baja» son botones secundarios con contorno. El rojo se usa solo en mensajes de error y en la etiqueta «Rechazada».
- **F7:** los colores, radios y espacios se toman del CSS vigente; no se inventan.
- **F8:** los textos van por módulo (`textos/<modulo>.ts`) y se reexportan desde un único `textos.ts`. Así se respetan las 300 líneas.
- **F11:** Excel y PDF se generan en el navegador (exceljs y jsPDF) a partir de las filas de `reporte_*`.

**Cuentas, correo y avisos**
- **B16:** el Administrador puede **desvincular** una cuenta de su ficha, con motivo.
- **F12:** a quien entra con Google sin invitación se le muestra: «Este correo no tiene una cuenta en SITAP. Pida a Talento Humano o al Administrador que le envíe una invitación.»
- **U12:** el aviso de cuenta sin ficha queda como dicen las reglas v2.
- **U2 / B22:** el solicitante recibe un aviso en la campana cuando su solicitud se aprueba, se rechaza o se anula. El reemplazo recibe un aviso cuando la vacación se aprueba y cuando se anula. Las alertas de planificación y de máximo van a la campana y al Inicio. No se envían correos.
- **U13:** solo hay dos correos:
  - **Invitación:** «Talento Humano del Cuerpo de Bomberos le dio acceso a SITAP. Presione el botón para crear su contraseña.»
  - **Recuperación:** «Recibimos un pedido para cambiar su contraseña de SITAP. Si no lo pidió usted, ignore este correo.»
- **U8:** contraseña de mínimo 8 caracteres. La sesión dura lo que trae la plataforma por defecto y, al vencer, se muestra SESION_VENCIDA.
- **B21:** si la plataforma no tiene `pg_cron`, las alertas se calculan al abrir el Inicio. Antes de invitar a todo el personal hay que configurar un SMTP propio.

**Otros**
- **B5:** se guarda el historial completo de bajas y reactivaciones de cada ficha, en `historial`.
- **B17:** la descripción de una novedad es obligatoria.
- **B20 / F13:** los adjuntos huérfanos se conservan; limpiarlos queda fuera de la versión 1.
- **U11:** el contenido inicial de los catálogos lo carga TH desde Catálogos. Las columnas de las plantillas son las de la tabla correspondiente del backend.
- **U14:** cuenta del Administrador: la del paso 1. Hay que cambiar la contraseña temporal antes del QA.

## 4. Datos y orden de ejecución

- Real: 1 ficha (BCL-020). De ejemplo: BCL-001 a BCL-008, que se marcan y no se borran. No se carga más personal real hasta terminar.
- Orden: M0 confirmar nombres reales contra `information_schema` → respaldo completo (esquema `respaldo`, no expuesto) → historial → «nada se borra» → modelo, RLS y RPC → migración de datos → frontend → textos y limpieza → pruebas → Security Advisor.
