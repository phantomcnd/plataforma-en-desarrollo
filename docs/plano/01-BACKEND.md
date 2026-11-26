# SITAP — Plano de BACKEND (v1, 18/11/2026)

Supabase (PostgreSQL 15+). Fuentes: `REGLAS-NEGOCIO.md` v2, `GUIA-DISENO.md`, `AUDITORIA.md` v4. Lo que las reglas no definen no se resolvió: va a §11.

## 0. Convenciones

- **Esquemas:** `public` (tablas, vistas `security_invoker`, envoltorios RPC) · `privado` (NO expuesto: funciones `SECURITY DEFINER`, ayudantes, triggers) · `respaldo` (NO expuesto, RLS activada, sin permisos a `anon`/`authenticated`). Extensiones en `extensions` (`btree_gist`, `pg_cron`). Toda función lleva `SET search_path = public, pg_temp`. Fecha de negocio: `privado.hoy()` en `America/Guayaquil`.
- **PK** `id uuid` salvo indicación. **Toda FK `ON DELETE RESTRICT`.** Ninguna tabla admite `DELETE` ni `TRUNCATE`: se desactiva (`activo=false`) o se anula.
- `es_ejemplo bool` en `empleados` y en todo lo que cuelga de una ficha (la hereda un trigger).
- **Errores:** `RAISE EXCEPTION '<CODIGO>' USING ERRCODE='P0001', DETAIL='<json>'`. El mensaje es solo el código; el `DETAIL` trae datos para la pantalla (con qué se cruza, cuánto saldo queda). Nunca texto técnico.
- **RPC = 2 funciones:** `privado.<n>` (definer, con la lógica) y `public.<n>` (`SECURITY INVOKER`, `LANGUAGE sql`, solo la llama), con `REVOKE EXECUTE FROM PUBLIC, anon` y `GRANT` a `authenticated`. Así el Security Advisor no marca definers expuestas. Las lecturas son invoker y dependen de la RLS (salvo las marcadas «definer»).
- Parámetros `p_*`. Cada RPC de escritura fija `set_config('sitap.rpc','1',true)` y `sitap.motivo`; los triggers de guardia e historial los leen.

## 1. Modelo de datos (20 tablas)

**Catálogos** (TH/Admin los editan; no se borran):

| Tabla | Columnas |
|---|---|
| `departamentos` | nombre único · `jefe_id`→empleados null · activo. Trigger: jefe = ficha activa con cuenta rol `jefe`, si no `FUERA_DE_CATALOGO` |
| `regimenes` | nombre único · `dias_vacaciones_mes` numeric > 0 · activo. Tasa inicial: Código de Trabajo 1,25; LOSEP/COESCOP 2,5 |
| `tipos_novedad` | nombre único · activo |
| `tipos_permiso` | ambito (`personal`/`institucional`) · nombre · descripcion · unidad (`horas`/`dias`) · maximo numeric null · requiere_respaldo · descuenta_vacaciones · activo · único(ambito,nombre) · **CHECK (ambito='personal' OR NOT descuenta_vacaciones)** |
| `feriados` | fecha único · nombre · activo |
| `horarios` | nombre único · clase (`semanal`/`rotativo`) · tolerancia_min · activo · requiere_revision. Semanal: dias_semana int[] (1=lun…7), hora_entrada, hora_salida, almuerzo_min. Rotativo: horas_turno, horas_descanso, hora_inicio, fecha_inicio_ciclo. CHECK de completitud por clase (salvo `requiere_revision`) |
| `parametros` | clave PK · valor numeric. Claves vigentes: `maximo_acumulable_dias`, `horas_por_dia` (8), `dias_alerta_planificacion`, `margen_alerta_maximo_dias` (las demás nacen NULL: [POR DEFINIR] 1). `dias_vacaciones_anio` queda como dato histórico; la tasa mensual se define en `regimenes`. `holgura_turno_horas` ya no se usa: no hay margen de horas (23/11/2026) |

**Personas y cuentas**

| Tabla | Columnas |
|---|---|
| `empleados` | codigo único `BCL-###` (trigger con `pg_advisory_xact_lock`, máx+1, sin huecos, no editable) · nombres · cargo · departamento_id · tipo_personal (`operativo`/`administrativo`) · regimen_id · horario_id · fecha_ingreso · activo · fecha_baja · motivo_baja · fecha_reactivacion · user_id único→auth.users null · es_ejemplo. CHECK (activo OR fecha_baja y motivo_baja presentes). **Obsoletas, sin `SELECT` para `authenticated`:** identificacion, correo, saldo_vacaciones, jefe_inmediato, departamento y regimen (texto) |
| `empleados_sensibles` | empleado_id PK · tipo_documento (`cedula`/`pasaporte`) · documento **único** · correo. Trigger: cédula con `privado.cedula_valida()` (10 dígitos, provincia 01–24 o 30, 3.er dígito <6, módulo 10 con 2,1,2,1,2,1,2,1,2) o `CEDULA_INVALIDA` |
| `user_roles` | user_id PK (**un rol por cuenta**) · role enum (`administrador`,`talento_humano`,`jefe`,`funcionario`) · asignado_por |
| `invitaciones` | correo · rol · empleado_id null · invitado_por · estado (`pendiente`/`aceptada`/`cancelada`/`fallida`) · único parcial (correo) si `pendiente` |

**Asistencia**

| Tabla | Columnas |
|---|---|
| `timbres` | empleado_id · momento timestamptz · fecha (local, la llena un trigger) · tipo (`entrada`/`salida_almuerzo`/`regreso_almuerzo`/`salida`) · origen (`manual`/`importacion`) · motivo (**obligatorio si manual**) · importacion_id · registrado_por · anulado · anulado_por/en · motivo_anulacion. Único parcial (empleado_id, momento, tipo) si no anulado. Índices (empleado_id,fecha), (fecha). Trigger: solo permite `anulado false→true` con sus 3 columnas |
| `importaciones` | tipo (`personal`/`timbres`) · archivo · filas recibidas/aplicadas/omitidas · resumen jsonb · creado_por (se escribe al confirmar) |

**Solicitudes, saldo, plan**

| Tabla | Columnas |
|---|---|
| `solicitudes` | tipo (`vacaciones`/`permiso_personal`/`permiso_institucional`/`justificacion`) · empleado_id · departamento_id (copia para la ruta; se actualiza en trámite) · tipo_permiso_id · fecha_desde/hasta · hora_desde/hasta · unidad (`dias`/`horas`) · cantidad numeric(10,4) (la calcula el servidor) · descuenta_vacaciones (copia del tipo) · dias_descuento numeric(10,4) · destino · motivo · reemplazo_id · justifica (`atraso`/`falta`/`salida_anticipada`) · adjunto_path · estado (los 5) · requiere_primera · sin_jefe · `aprobador_jefes_id` (persona con cuenta activa y rol distinto de Jefe, asignada para la primera aprobación cuando solicita alguien con rol Jefe) · registrado_por · motivo_resolucion · `rango` tsrange **generada** (días: [desde, hasta+1); horas: [fecha+hora_desde, fecha+hora_hasta)) · creado_en |
| | **CHECK por tipo:** vacaciones (sin tipo_permiso, días enteros, descuenta) · personal (ámbito personal) · institucional (ámbito institucional, destino y horas, `descuenta=false`) · justificación (justifica+motivo, desde=hasta). rechazada/anulada ⇒ motivo_resolucion. **EXCLUDE gist (empleado_id =, rango &&) donde tipo≠justificacion y estado en pendiente/aprobada_jefe/aprobada** = sin cruces en la base. Único parcial de justificación (empleado, fecha, justifica) en trámite o aprobada |
| `aprobador_solicitudes_jefes` | fila única de configuración · `empleado_id` de la persona que da la primera aprobación de solicitudes de personas con rol Jefe; debe tener ficha, cuenta activa y un rol distinto de Jefe · actualización registrada en historial. Empieza con BCL-028 si su ficha y cuenta cumplen los requisitos. |
| `solicitud_pasos` | solicitud_id · etapa (`primera`/`final`/`anulacion`) · decision (`aprobada`/`rechazada`/`anulada`) · decidido_por · empleado_id (ficha del decisor) · rol · como_suplente · motivo · decidido_en · **único (solicitud_id, etapa)**. Fuente de la línea de tiempo y de «quién aprobó primero/final» |
| `ajustes_saldo` | empleado_id · tipo (`inicial`/`correccion`) · dias (≠0; inicial ≥0) · fecha_corte · motivo **obligatorio** · solicitud_id · registrado_por. **Único parcial (empleado_id) si `inicial`** |
| `planificacion_vacaciones` | empleado_id · fecha_desde/hasta · nota · estado (`activa`/`anulada`) · motivo_anulacion · registrado_por · EXCLUDE sin cruce entre activas de la misma persona |

**Novedades, avisos, historial**

| Tabla | Columnas |
|---|---|
| `novedades` | empleado_id · tipo_novedad_id · fecha_desde · fecha_hasta null · descripcion · adjunto_path · corrige_a→novedades · registrado_por. Sin estado; trigger bloquea todo `UPDATE`. Obsoletas: estado, minutos, fecha, tipo (texto) |
| `avisos` | user_id (destino) · tipo (`reemplazo`/`planificacion_proxima`/`maximo_acumulable`) · solicitud_id · params jsonb · clave único (evita duplicados) · leido_en |
| `historial` | id bigint · tabla · registro_id · empleado_id (afectado) · accion · antes/despues jsonb (solo lo que cambia) · campos · motivo · user_id · rol · creado_en. Las 220 filas actuales se conservan |

**Obsoletas conservadas, sin acceso por API:** `asistencia_legado` (una fila por día) y `reemplazos`. **Índices:** solicitudes (empleado_id,estado), (departamento_id,estado), (estado,requiere_primera), (adjunto_path); historial (tabla,registro_id), (empleado_id,creado_en desc); empleados (departamento_id) si activo; avisos (user_id) si no leído; solicitud_pasos (solicitud_id).

## 2. Funciones auxiliares (`privado`, definer, `STABLE`; en políticas se llaman `(select privado.f())`)

`rol_actual()` · `es_administrador()` · `es_th_o_admin()` · `mi_ficha_id()` · **`cuenta_activa()`** (tiene rol y ficha activa, o es Administrador sin ficha; toda política y RPC la exigen) · **`es_jefe_de(funcionario_id)`** (rol jefe, objetivo activo en un departamento que dirijo, objetivo ≠ yo) · `ids_equipo()` (Jefe: activos de sus departamentos sin él; TH/Admin: todos; otros: vacío) · `ve_ejemplo(es_ejemplo)` (= no ejemplo, o Administrador) · `cedula_valida(text)` · `departamento_en(empleado_id, fecha)` · **Ruta de solicitudes:** solicitudes de personas con rol Jefe ⇒ primera aprobación del funcionario designado en `aprobador_solicitudes_jefes`; Administrador ⇒ sin primera; departamento sin jefe activo ⇒ el resto pasa directo a la final; si no, primera del jefe del departamento. `sin_aprobador` = no hay cuenta activa de TH/Administrador distinta del solicitante.

## 3. RLS por tabla y rol

S=SELECT, I=INSERT, U=UPDATE; **DELETE/TRUNCATE nunca**. Toda política exige `cuenta_activa()` y `ve_ejemplo()`. «RPC» = sin política de escritura, `REVOKE INSERT, UPDATE` y trigger de guardia que exige `sitap.rpc='1'`. `anon`: nada en ninguna tabla.

| Tabla | Funcionario | Jefe | TH | Admin |
|---|---|---|---|---|
| catálogos, `parametros` | S | S | S I U | S I U |
| `empleados` (columnas seguras) | S propia | S propia + equipo | S I U* | S I U* |
| `empleados_sensibles` | S propia | S propia | S I U | S I U |
| `user_roles` | S propia | S propia | S propia | S todas (RPC) |
| `invitaciones` | — | — | — | S (RPC) |
| `timbres`, `solicitudes`, `solicitud_pasos`, `planificacion_vacaciones` | S propias | S equipo + propias | S todas | S todas |
| `importaciones` | — | — | S | S |
| `ajustes_saldo` | S propios | S propios | S | S |
| `novedades` | S propias | **nada** | S | S |
| `avisos` | S propios | S propios | S propios | S propios |
| `historial` | S de su ficha (sin `user_roles`/`invitaciones`) | — | S salvo `user_roles`/`invitaciones` | S todo |

\* Solo columnas permitidas por `GRANT UPDATE (nombres,cargo,departamento_id,tipo_personal,regimen_id,horario_id,fecha_ingreso)`; `codigo`, `activo`, bajas, `user_id` y `es_ejemplo` solo por RPC. Todo lo marcado (RPC) se escribe únicamente con RPC.

**Lo que Jefe y Funcionario no leen directo, y de dónde lo obtienen:** identificación y correo ajenos están en `empleados_sensibles` (sin política para el Jefe) y las columnas obsoletas de `empleados` tienen el `SELECT` revocado (`permission denied`). Saldo: no es columna, lo da `saldo_vacaciones()` (al Jefe sobre su equipo responde `SIN_PERMISO`). Novedades del equipo: `equipo_novedades()` (definer, solo tipo y fechas). Equipo: vistas `equipo_personal` y `equipo_asistencia` (invoker, filtradas por `ids_equipo()`, sin columnas sensibles). Nombres de aprobadores y reemplazos: `linea_tiempo_solicitud()` y `candidatos_reemplazo()` (definer, solo código y nombres).

## 4. RPC de escritura

**Prólogo común (orden fijo):** sesión (`SIN_PERMISO`) → `cuenta_activa()` (`CUENTA_INACTIVA`) → rol permitido (`SIN_PERMISO`) → ficha propia si la acción la exige (`SIN_FICHA`) → validaciones propias. Un identificador ajeno fuera del alcance del actor responde `SIN_PERMISO`, nunca «no existe». Todo lo que escriben deja historial por trigger.

**Máquina de estados** (solo aquí; `solicitudes` no admite `UPDATE` directo):

| Desde | Acción | Quién | Hacia |
|---|---|---|---|
| pendiente con `requiere_primera` | aprobar | jefe de su departamento, o TH/Admin como suplente (`como_suplente`) | aprobada_jefe |
| solicitud de una persona con rol Jefe | primera aprobación | persona designada activa, con cuenta y rol distinto de Jefe | aprobada_jefe; después exige aprobación final de TH/Admin |
| pendiente sin primera, o aprobada_jefe | aprobar | TH/Admin ≠ solicitante | aprobada |
| pendiente / aprobada_jefe | rechazar (motivo) | quien aprueba esa etapa | rechazada |
| pendiente | anular (motivo) | solicitante o TH/Admin | anulada |
| aprobada_jefe / aprobada | anular (motivo) | TH/Admin | anulada |
| rechazada / anulada | cualquiera | nadie | `ESTADO_INVALIDO` |

**Nadie decide lo propio**: solicitante = ficha del actor ⇒ `AUTOAPROBACION` (al aprobar y al rechazar; el Administrador tampoco se exceptúa). Jefe de otro equipo ⇒ `SIN_PERMISO`. La fila se bloquea `FOR UPDATE`. El descuento ocurre **una sola vez** (depende del paso `final` único): reintentar o aprobar dos veces no descuenta dos veces.

1. **`crear_solicitud`**(p_tipo, p_empleado_id=null, p_tipo_permiso_id, p_fecha_desde, p_fecha_hasta, p_hora_desde, p_hora_hasta, p_destino, p_motivo, p_reemplazo_id, p_justifica, p_adjunto_path) → `{id, estado, requiere_primera, sin_jefe, sin_aprobador, dias_descuento}`. Los 4 roles para sí; `p_empleado_id` ajeno solo TH/Admin (queda `registrado_por`; otro ⇒ `SIN_PERMISO`). Orden: prólogo → ficha objetivo activa (`CUENTA_INACTIVA`) → tipo y tipo_permiso existentes, activos y del ámbito (`FUERA_DE_CATALOGO`) → campos del tipo (`CAMPO_REQUERIDO`) → fechas/horas coherentes, el mismo día vale (`FECHAS_INVALIDAS`) → cantidad ≤ máximo (`MAXIMO_EXCEDIDO`) → respaldo exigido por el tipo, existente en el bucket y en la carpeta del solicitante (`RESPALDO_REQUERIDO`) → reemplazo: activo, mismo departamento, ≠ solicitante (`REEMPLAZO_INVALIDO`) → cruce con pendiente/aprobada (`CRUCE_FECHAS`, detalle: id, tipo, fechas) → si descuenta, `dias_descuento` ≤ disponible (`SALDO_INSUFICIENTE`). Escribe la solicitud `pendiente` con ruta y `dias_descuento` (horas ÷ `horas_por_dia`, exacto). **No falla si no hay aprobador**: queda `pendiente` con `sin_aprobador=true`.
2. **`aprobar_solicitud`**(p_solicitud_id, p_comentario) · jefe, TH, Admin · prólogo → visible → estado aprobable (`ESTADO_INVALIDO`) → `AUTOAPROBACION` → permiso por etapa (`SIN_PERMISO`) → en la final, vuelve a validar saldo (`SALDO_INSUFICIENTE`). Escribe paso y estado; en la final de vacaciones con reemplazo, aviso `reemplazo`.
3. **`rechazar_solicitud`**(p_solicitud_id, p_motivo) · como aprobar; motivo vacío tras `trim` ⇒ `MOTIVO_REQUERIDO`. Libera lo comprometido.
4. **`anular_solicitud`**(p_solicitud_id, p_motivo) · motivo siempre obligatorio; el solicitante solo en `pendiente`; TH/Admin en cualquier estado no terminal. Si estaba aprobada, el saldo se recalcula (devuelve los días); una devolución parcial se registra como ajuste.
5. **`registrar_timbre_manual`**(p_empleado_id, p_momento, p_tipo, p_motivo) · TH/Admin · `MOTIVO_REQUERIDO` → ficha activa → tipo válido (`FUERA_DE_CATALOGO`) → momento no futuro (`FECHAS_INVALIDAS`) → `TIMBRE_DUPLICADO`.
6. **`anular_timbre`**(p_timbre_id, p_motivo) · TH/Admin · `MOTIVO_REQUERIDO` → ya anulado (`ESTADO_INVALIDO`). Solo cambia las columnas de anulación.
7. **`previsualizar_importacion_personal`**(p_filas jsonb, ≤2.000) · TH/Admin · **no escribe**. Por fila `correcta`/`error`/`existente` con código y campo: `CAMPO_REQUERIDO`, `CEDULA_INVALIDA`, `DOCUMENTO_DUPLICADO` (repetido en el archivo), `FUERA_DE_CATALOGO` (departamento, horario o régimen por nombre), saldo inicial sin fecha de corte o con ajuste inicial previo. «Existe» = coincide el documento; el código se ignora. Solo TH/Admin pueden saber si un documento existe.
8. **`confirmar_importacion_personal`**(p_filas, p_sobrescribir_existentes=false, p_solo_si_sin_errores=true) · TH/Admin · **revalida todo** (no confía en la vista previa); crea ficha + sensibles con código generado y ajuste inicial si viene saldo+fecha; los existentes se tocan solo con `p_sobrescribir_existentes=true` y nunca cambian documento, código, estado ni saldo. Una transacción; escribe `importaciones`.
9. **`previsualizar_importacion_timbres`**(p_filas, ≤5.000) · filas `{codigo, fecha, hora, tipo}`: persona inexistente/inactiva o tipo inválido ⇒ `FUERA_DE_CATALOGO`; fecha u hora ⇒ `FECHAS_INVALIDAS`; repetido en archivo o base ⇒ `duplicada` (se omite). **`confirmar_importacion_timbres`**(p_filas, p_archivo) · revalida, inserta por lotes `ON CONFLICT DO NOTHING`, origen `importacion`.
10. **`registrar_ajuste_saldo`**(p_empleado_id, p_tipo, p_dias, p_fecha_corte, p_motivo, p_solicitud_id) · TH/Admin · `MOTIVO_REQUERIDO` → ficha activa → `inicial` ya existente (`ESTADO_INVALIDO`) → días inválidos o corte futuro o anterior al ingreso (`FECHAS_INVALIDAS`).
11. **`dar_baja_funcionario`**(p_empleado_id, p_fecha_baja=hoy, p_motivo) · TH/Admin · `MOTIVO_REQUERIDO` → ya inactivo (`ESTADO_INVALIDO`) → fecha anterior al ingreso (`FECHAS_INVALIDAS`) → último Administrador (`ULTIMO_ADMINISTRADOR`). Inactiva con fecha y motivo; sus solicitudes `pendiente`/`aprobada_jefe` pasan a `anulada` con motivo «Baja del funcionario» (paso `anulacion`); sus departamentos quedan sin jefe y se re-rutan las solicitudes en trámite de esos equipos. La cuenta se bloquea por §8.
12. **`reactivar_funcionario`**(p_empleado_id, p_motivo) · TH/Admin · `MOTIVO_REQUERIDO`; ya activo ⇒ `ESTADO_INVALIDO`. Activa y fija `fecha_reactivacion`; no restaura solicitudes.
13. **`registrar_novedad`**(p_empleado_id, p_tipo_novedad_id, p_fecha_desde, p_fecha_hasta, p_descripcion, p_adjunto_path, p_corrige_a) · TH/Admin (otros ⇒ `SIN_PERMISO`) · tipo activo (`FUERA_DE_CATALOGO`) · descripción (`CAMPO_REQUERIDO`) · fechas (`FECHAS_INVALIDAS`) · `p_corrige_a` de la misma persona (`ESTADO_INVALIDO`). Solo informativa: no toca asistencia, saldo ni indicadores.
14. **`guardar_planificacion`**(p_id=null, p_empleado_id=null, p_fecha_desde, p_fecha_hasta, p_nota, p_anular=false, p_motivo) · cada persona la suya; TH/Admin cualquiera; el Jefe solo la suya · `FECHAS_INVALIDAS` · cruce con otra activa (`CRUCE_FECHAS`) · anular exige motivo. No descuenta saldo.
15. **`marcar_aviso_leido`**(p_aviso_id) · solo el destinatario (ajeno ⇒ `SIN_PERMISO`); idempotente.
16. **`invitar_cuenta`**(p_correo, p_rol, p_empleado_id=null) · solo Administrador · correo válido (`CAMPO_REQUERIDO`) · rol del catálogo (`FUERA_DE_CATALOGO`) · correo con cuenta o invitación pendiente, ficha inactiva o ya con cuenta (`ESTADO_INVALIDO`). Escribe `invitaciones`; el correo lo envía la Edge Function de §12.
17. **`asignar_rol`**(p_user_id, p_rol, p_motivo=null) · solo Administrador · `FUERA_DE_CATALOGO` · quitar el rol al último Administrador ⇒ `ULTIMO_ADMINISTRADOR`. Un solo rol por cuenta (reemplaza). Si deja de ser `jefe`, sus departamentos quedan sin jefe y se re-rutan las solicitudes en trámite.
18. **`vincular_cuenta_ficha`**(p_user_id, p_empleado_id, p_motivo=null) · solo Administrador · ficha activa sin cuenta y cuenta sin ficha (`ESTADO_INVALIDO`). **Única vía de vinculación**: ningún trigger, seeder ni deducción por ids o correos vincula cuentas, y no existen contraseñas por defecto.
19. **Triggers de integridad:** cambiar el `departamento_id` de una ficha o el `jefe_id` de un departamento ejecuta `privado.recalcular_ruta()` sobre las solicitudes `pendiente` (las `aprobada_jefe` no se tocan).

## 5. Cálculos en servidor

### 5.1 Saldo — `saldo_vacaciones(p_funcionario_id)` → `{estado, fecha_base, por_mes, ganados, tomados, saldo, maximo, en_maximo, comprometidos, disponible, parametros_configurados}`
La propia persona (Jefe incluido) y TH/Admin; el Jefe sobre su equipo ⇒ `SIN_PERMISO`.
- La tasa `por_mes` viene de `regimenes.dias_vacaciones_mes`: Código de Trabajo 1,25 días; LOSEP y COESCOP 2,5. Se acredita al terminar cada mes; base = el 1 de enero de 2026 o el primer día del mes de ingreso, lo que sea posterior.
- **Simulación por eventos:** créditos mensuales (limitados por `maximo_acumulable_dias`), correcciones, aprobaciones finales (−`dias_descuento`) y anulaciones de aprobadas (+), ordenados por fecha. El saldo no supera el máximo por los créditos; correcciones suman o restan con motivo.
- `comprometidos` = `dias_descuento` de solicitudes `pendiente` y `aprobada_jefe` (se liberan al rechazar/anular); `disponible = saldo − comprometidos`. Con parámetros en NULL: `ganados=0`, `parametros_configurados=false` y no se pide vacaciones (`SALDO_INSUFICIENTE`, detalle `parametros_no_configurados`). `en_maximo` genera alerta a TH.

### 5.2 Asistencia — `privado.asistencia_dia(desde, hasta)` (invoker; 93 días máx. en `asistencia_periodo`, 366 en indicadores)
Una fila por persona y día laborable programado, desde `max(fecha_ingreso, fecha_reactivacion)` y, si está inactiva, antes de `fecha_baja`. Horario `requiere_revision` ⇒ `horario_incompleto`, sin cálculo. Solo timbres no anulados.
- **Semanal:** laborable = día de `dias_semana` y no feriado activo. Atraso = primera `entrada` > `hora_entrada + tolerancia`. Salida anticipada = última `salida` < `hora_salida`. Exceso de almuerzo = (`regreso` − `salida_almuerzo`) − `almuerzo_min` si es positivo. Falta = laborable sin ninguna `entrada` y sin cobertura. No trabajados = atraso + salida anticipada + exceso.
- **Rotativo:** turno `k` inicia en `fecha_inicio_ciclo + hora_inicio + k·(horas_turno+horas_descanso)`, dura `horas_turno` y **pertenece al día en que inicia**. Los timbres se asignan por la ventana `[inicio, fin)` del turno, sin márgenes. Atraso = primera entrada > inicio + tolerancia; salida anticipada = última salida < fin; falta = turno sin entrada ni cobertura. **El feriado no cambia nada.** Sin exceso de almuerzo.
- Los minutos de atraso salen de una sola función (`minutos_atraso`) para cambiar el criterio sin tocar el resto ([POR DEFINIR] 2).
- **Cobertura (justificación automática):** solicitud `aprobada` de vacaciones o permiso cuyo `rango` contiene el intervalo del evento (atraso: [hora programada, llegada]; salida anticipada: [salida real, fin programado]; falta: jornada o turno completo). Con cobertura de falta no hay falta; con cobertura de atraso o salida anticipada el evento existe y queda `justificado`.
- **Justificación manual:** `justificacion` aprobada de (persona, fecha del evento, tipo) ⇒ `justificado=true`; el evento sigue contando. El exceso de almuerzo no se justifica.
- Devuelve: fecha, empleado, horario, laborable, timbres (jsonb), minutos de atraso / salida anticipada / exceso / no trabajados, `falta`, `justificado_*`, `cobertura`.

### 5.3 Indicadores, reportes y agenda
- `indicadores(p_desde, p_hasta, p_departamento_id)`: personal activo · atrasos {cantidad, minutos, justificados, sin_justificar} · salidas anticipadas y faltas (igual) · solicitudes pendientes (`pendiente`+`aprobada_jefe`), aprobadas, rechazadas · días de vacaciones aprobados dentro del rango (solape con `rango`) y los posteriores a `hoy()` como `programados`. Excluye ejemplos. Si supera ~1,5 s con 1.000 personas × 31 días, recién entonces se materializa `asistencia_dia`.
- Los 5 `reporte_*` devuelven las columnas de §9 de las reglas, paginados (≤5.000 por página; Excel/PDF los arma el cliente). `documento` y `descripcion` van `NULL` salvo TH/Admin; Funcionario ⇒ `SIN_PERMISO`; Jefe solo su equipo; `reporte_nomina` ignora las fechas.
- `agenda_mes` (definer): vacaciones y permisos `pendiente`/`aprobada_jefe` (como «pendiente») y `aprobada`, con reemplazo; al reemplazante solo le muestra «cubre a» con código y nombres.

## 6. Historial (único e inmutable)

- Trigger genérico `privado.t_historial()` `AFTER INSERT OR UPDATE` en: `empleados`, `empleados_sensibles`, `user_roles`, `invitaciones`, `departamentos`, `regimenes`, `horarios`, `feriados`, `tipos_permiso`, `tipos_novedad`, `parametros`, `timbres`, `importaciones`, `solicitudes`, `solicitud_pasos`, `ajustes_saldo`, `planificacion_vacaciones`, `novedades`. Las vinculaciones de cuenta son cambios de `empleados.user_id`.
- Registra tabla, registro, persona afectada, columnas que cambian (antes/después), `auth.uid()`, rol y `sitap.motivo` (lo pone el RPC). `departamento_en()` reconstruye el departamento por fecha.
- **Inmutable:** `REVOKE ALL` a `authenticated`/`anon`, sin políticas de escritura, trigger `BEFORE UPDATE OR DELETE OR TRUNCATE` que lanza error; solo lo escriben triggers definer. Lectura según §3. Los nombres de campo en español los pone la pantalla; `historial_expediente()` ya une nombres de personas. Más de ~5 millones de filas: particionar por mes.

## 7. Storage

Buckets **privados** `adjuntos-solicitudes` (incluye justificaciones) y `adjuntos-novedades`. Configurados en el bucket (no en el navegador): `file_size_limit=10485760`, `allowed_mime_types={application/pdf, image/jpeg, image/png}`. Ruta `{empleado_id}/{uuid}.{ext}`, con la extensión derivada del tipo permitido, no del nombre del cliente. URLs firmadas de 60 s sujetas a la política.

| Bucket | INSERT | SELECT | UPDATE/DELETE |
|---|---|---|---|
| adjuntos-solicitudes | su carpeta (`mi_ficha_id()`); TH/Admin cualquiera | dueño; TH/Admin todos; **Jefe** solo si existe una solicitud con ese `adjunto_path` y `es_jefe_de(su empleado)` | ninguno |
| adjuntos-novedades | solo TH/Admin | la persona sobre sí misma; TH/Admin todos; **Jefe nunca** | ninguno |

Los archivos nunca se borran; un informe lista los sin referencia.

## 8. Auth

- **Solo invitación:** registro público deshabilitado, confirmación de correo obligatoria, recuperación por correo. Google activo, pero entra solo quien ya tiene usuario creado por invitación (verificar en staging que el correo verificado enlaza con el usuario invitado).
- Trigger `BEFORE INSERT ON auth.users`: sin invitación pendiente para ese correo ⇒ error (red de seguridad). `AFTER INSERT`: crea `user_roles`, vincula la ficha si la invitación la trae, marca `aceptada`. `admin@admin.com` ya existe.
- **Cuenta inactiva bloqueada en servidor:** gancho de acceso (Custom Access Token) rechaza el token si no hay rol, la cuenta no está confirmada o su ficha está inactiva (impide iniciar y renovar sesión); además la RLS y cada RPC lo vuelven a decidir (`CUENTA_INACTIVA`).
- Contraseña mínima 10; protección contra contraseñas filtradas si el plan lo permite; OTP ≤ 1 h; URLs de redirección en lista cerrada.
- **SMTP propio** (dominio institucional, SPF/DKIM) **antes de invitar a todo el personal** (el de prueba admite pocos correos por hora). Plantillas en español, en usted. Solo el Administrador crea cuentas, asigna roles y vincula fichas.

## 9. Mapa de migración

Nombres «hoy» tomados de AUDITORIA; **M0 los confirma contra `information_schema`, `pg_policies` y grants antes de escribir SQL**. **A** = requiere aprobación del dueño. Respaldo de cada fila: `respaldo.<tabla>_0` (copia + `respaldo.manifiesto` con filas y md5), salvo M0.

| Hoy | Objetivo → acción | ¿Datos reales? | Reversa | A |
|---|---|---|---|---|
| Base y storage | M0: volcado completo fuera de Supabase (esquema, datos, políticas, grants, lista de objetos) + copias en `respaldo` | No | — | No |
| `historial` (220) | Columnas, trigger y bloqueo; engancha las tablas actuales **antes** de mover nada | No | Quitar triggers | No |
| `DELETE`, `TRUNCATE`, `CASCADE`, grants a `anon` | `REVOKE`; FKs a `RESTRICT` (sin soltar un índice que sostenga una FK) | No | Script de grants/FKs | **A** |
| `user_roles`, funciones `listar_usuarios_sitap`, `asignar_usuario_sitap`, `es_empleado_propio` | + `administrador`; único (user_id) tras verificar 0 cuentas con 2 roles; funciones viejas → `_obsoleta` sin `EXECUTE` | Sí (5) | Renombrar, devolver grants | **A** |
| Cuentas (1 sin confirmar, 3 Google) | Registro off, trigger y gancho; las existentes siguen | Sí | Reactivar registro | **A** |
| `empleados` (BCL-020 real; BCL-001..008 ejemplo) | + columnas; identificación y correo → `empleados_sensibles` (cédula válida ⇒ `cedula`; si no, se **lista para decisión**); `REVOKE SELECT` de obsoletas; código por trigger sobre el máximo real | Sí (1) | Devolver `SELECT` | **A** |
| `departamento` (texto, 6 valores) | Tabla «valor actual → departamento» aprobada por el dueño → catálogo y `departamento_id`; todos sin jefe (hoy 0 jefes) | Sí | `departamento_id`=NULL | **A** |
| BCL-001..008 y lo que cuelga | `es_ejemplo=true` por código y por `empleado_id`, con conteos antes/después | Solo ejemplo | `es_ejemplo=false` | **A** |
| `saldo_vacaciones` manual | Ajuste `inicial` **solo** de las fichas que TH confirme una por una | Sí | Anular el ajuste | **A** |
| `solicitudes` (7: 1 real; 2 «Cumplido») | «Cumplido»→`aprobada`; «Requiere corrección»→`rechazada` con motivo «Migración: requería corrección»; pasos reconstruidos; antes del `EXCLUDE`, consulta de solapes (si hay, se reporta, no se altera); `con_cargo_vacaciones` y `anticipo` obsoletas | Sí (1) | Estado desde respaldo | **A** |
| `asistencia` (168, ejemplo) | Genera hasta 4 `timbres` por fila; la vieja pasa a `asistencia_legado` | Solo ejemplo | Renombrar de vuelta | **A** |
| `horarios` | + columnas; existentes `semanal` con `requiere_revision` hasta que TH complete días; el 24 h pasa a rotativo cuando TH confirme el ciclo | Sí | Quitar columnas | No |
| `novedades` (3, ejemplo) | + columnas; `fecha`→`fecha_desde`; estado y minutos obsoletos; luego el bloqueo | Solo ejemplo | Quitar bloqueo | **A** |
| `planificacion_vacaciones`, `reemplazos` | Columnas y `EXCLUDE` (solapes antes); `reemplazos` obsoleta | Sí | Quitar columnas | No |
| Catálogos inexistentes | Crea tablas; siembra solo `horas_por_dia=8`; TH carga tipos (hoy están en el código) | No | — | No |
| Políticas actuales y bucket | RLS de §3 por tabla en transacción, ensayada en copia; 2 buckets nuevos y archivos **copiados**, no movidos | Sí | Dump de `pg_policies`; bucket viejo se conserva | **A** |
| Ejemplos en `0000_migration` | A un archivo aparte que no se ejecuta | No | — | No |

**Orden:** M0 respaldo completo → M1 rastro → M2 nada se borra → M3 roles, cuentas, helpers → M4 catálogos → M5 departamentos → M6 fichas y sensibles → M7 marca de ejemplos → M8 solicitudes y pasos → M9 timbres, importaciones, horarios → M10 novedades, plan, avisos → M11 saldo → M12 RPC, vistas, RLS, storage → M13 pruebas y Advisor.

**Ensayo:** migraciones aditivas (sin `DROP` de tablas o columnas con datos) con reversa probada, ensayadas en una **copia restaurada de producción** (confirmando antes a qué base apunta la conexión). Evidencia: `count(*)` y `md5` agregado por tabla antes y después de aplicar y tras revertir (idénticos al original). Todo `UNIQUE`/`EXCLUDE` nuevo corre antes la consulta de conflictos sobre datos reales. Nada escribe datos reales fuera de una transacción revertida.

## 10. Pruebas SQL obligatorias

**Plantilla:** todo en `BEGIN … ROLLBACK`, sin cuentas reales. Como `postgres`: invitaciones y usuarios de prueba con UUID fijos, roles y fichas `es_ejemplo`. Luego `SET LOCAL role authenticated; SELECT set_config('request.jwt.claims','{"sub":"<uuid>","role":"authenticated"}',true);`, la acción en `DO … EXCEPTION` comparando `SQLERRM` con el código y, con `RESET role`, comprobar que la fila afectada **no cambió** (valor y `md5`). `count(*)` y `md5` de las tablas reales idénticos al inicio y al final.

| # | Prueba | Esperado |
|---|---|---|
| P1 | `anon` → cualquier tabla y RPC. Todos los roles → `DELETE`/`TRUNCATE`, y `UPDATE` directo de `solicitudes`, `timbres`, `historial`, `novedades` | denegado; filas intactas |
| P2 | Matriz: 4 roles × cada tabla × S/I/U contra §3; deriva: `pg_policies` y grants = snapshot guardado | exacto |
| P3 | Jefe A → leer empleados, timbres, solicitudes, plan del equipo B; aprobar/rechazar/anular lo de B | 0 filas / `SIN_PERMISO`; estado de B intacto |
| P4 | Funcionario → ver, anular, aprobar lo de otro; ver saldo ajeno | `SIN_PERMISO`/0 filas; dato del otro intacto |
| P5 | Jefe → `empleados_sensibles`, columnas obsoletas, `novedades`, `ajustes_saldo` ajenos, `saldo_vacaciones` del equipo, `reporte_nomina` (documento nulo), `equipo_novedades` (solo tipo y fecha) | 0 filas / `permission denied` / `SIN_PERMISO` |
| P6 | Funcionario → `reporte_*`, `indicadores`; Jefe → `invitar_cuenta`, `asignar_rol`, `registrar_novedad`; TH → `invitar_cuenta`, `asignar_rol`, `vincular_cuenta_ficha` | `SIN_PERMISO` |
| P7 | Cuenta inactiva → leer y llamar RPC; cuenta sin ficha (no Admin) → crear solicitud | 0 filas / `CUENTA_INACTIVA`; `SIN_FICHA` |
| P8 | Estados: cada flecha de §4 y cada no permitida | válidas OK; resto `ESTADO_INVALIDO` |
| P9 | Autoaprobación con los 4 roles; único TH + Admin; sin aprobador; candidatos activos con cuenta de todos los roles salvo Jefe; solicitud de Jefe con persona designada y luego aprobación final por otra cuenta TH/Admin; si la persona designada es TH/Admin, no puede dar también la final; configuración vacía; `sin_jefe`; TH suplente (`como_suplente`); cambio de departamento o jefe re-rutea pendientes y no toca `aprobada_jefe` | `AUTOAPROBACION`; solicitud de Jefe sin encargado no se envía; `sin_aprobador=true` sin error; la aprobación final sigue pendiente tras la primera |
| P10 | Rechazar/anular con motivo vacío o solo espacios | `MOTIVO_REQUERIDO`; estado intacto |
| P11 | Aprobar dos veces, en dos sesiones a la vez, o aprobar y anular a la vez | un solo paso `final` y un solo descuento |
| P12 | Saldo: ajuste 10 al 01/01 con 15 días/año ⇒ al 01/07 (181 días) ganados ≈ 7,44, saldo ≈ 17,44; tras aprobar 5 ⇒ ≈ 12,44. Con tope: aprobar 10 **después** de llegar al máximo ⇒ tope − 10 + crecimiento posterior; anular devuelve; 3 h con 8 h/día = 0,375 exacto | exacto |
| P13 | Pedir más que `disponible` (cuenta pendientes); parámetros en NULL; rechazar libera | `SALDO_INSUFICIENTE`; libera |
| P14 | Semanal: dentro/fuera de tolerancia, salida anticipada, exceso de almuerzo, falta, feriado, día no marcado. Rotativo 24/48: turno que cruza medianoche pertenece al día de inicio, salida al día siguiente no es falta, feriado sin efecto, falta, atraso | valores exactos |
| P15 | Cobertura: vacación/permiso aprobado cubre falta y atraso; permiso parcial que no cubre; justificación aprobada marca `justificado` sin quitar el conteo | según §5.2 |
| P16 | Cruces: día/día, horas/día, horas solapadas, con `aprobada_jefe`; `rechazada`/`anulada` no cuentan; el `EXCLUDE` frena un `INSERT` forzado | `CRUCE_FECHAS` con detalle |
| P17 | Cédula `1710034065` válida; `1710034066`, 9 dígitos, provincia 99, letras ⇒ `CEDULA_INVALIDA`; repetido ⇒ `DOCUMENTO_DUPLICADO`; pasaporte aceptado | según regla |
| P18 | Importación de personal: la vista previa no escribe; catálogo inexistente = error; existente no se sobrescribe sin `p_sobrescribir_existentes`; **confirmar revalida aunque se altere la vista previa**; el código del archivo se ignora. De timbres: duplicados omitidos, inactivo, hora inválida, lote de 5.000 | existentes intactos |
| P19 | Timbre: `UPDATE` denegado; anular pide motivo; manual sin motivo ⇒ `MOTIVO_REQUERIDO`; el anulado no cuenta. Novedad: `UPDATE` denegado; Funcionario/Jefe no registran; `corrige_a` de otra persona rechazado | original intacto |
| P20 | Baja: motivo obligatorio; anula `pendiente`/`aprobada_jefe` con «Baja del funcionario»; las aprobadas quedan; último Administrador ⇒ `ULTIMO_ADMINISTRADOR`; reactivar con motivo. Roles: un rol por cuenta; vinculación solo por RPC | historial completo |
| P21 | Historial: cada escritura anterior deja fila con quién, rol, antes/después y motivo; `UPDATE`/`DELETE`/`TRUNCATE` sobre `historial` fallan; TH no ve `user_roles`. Ejemplos: solo el Administrador los ve; indicadores y reportes no los cuentan | — |
| P22 | Storage (rol simulado sobre `storage.objects`): Jefe abre adjunto de solicitud de su equipo y no el de otro equipo ni uno de novedades; Funcionario solo los suyos; subir en carpeta ajena denegado; tipo o tamaño fuera de límite rechazado | objeto intacto |
| P23 | Migración: `count(*)` y `md5` por tabla idénticos antes/después de revertir cada paso, en la copia de producción | idénticos |

**Security Advisor al cierre (M13):** correr los avisos de seguridad y de rendimiento; esperado **0 alertas**. Mirar: tablas sin RLS en `public`, vistas definer, funciones definer ejecutables por `anon`/`authenticated`, `search_path` mutable, extensiones en `public`, esquema `respaldo` expuesto, FKs sin índice, políticas con funciones sin `(select …)`. La protección de contraseñas filtradas depende del plan: si no está, se deja constancia. Toda excepción se documenta con su razón.

## 11. [POR DEFINIR]

1. Valores iniciales de `maximo_acumulable_dias`, `dias_alerta_planificacion`, `margen_alerta_maximo_dias` (qué es «cerca»).
2. Atraso: ¿minutos desde la hora de entrada o solo lo que pasa de la tolerancia?
3. Día con entrada sin salida (o al revés, o dos entradas seguidas): ¿incompleto, salida anticipada o nada? ¿Se valida la secuencia de timbres?
4. Un cambio de tasa mensual en un régimen o un cambio de régimen vuelve a calcular el saldo de ese régimen con su tasa actual.
5. Solo se recuerda el último ciclo baja/reactivación de una ficha.
6. Solicitudes aprobadas antes de la fecha de corte del ajuste inicial (o que empiezan antes): ¿descuentan otra vez o ya están en el saldo real? El plano no las descuenta; falta confirmarlo.
7. Las solicitudes de un Administrador siguen saltando la primera aprobación. Las de una persona con rol Jefe requieren la primera aprobación designada y luego la aprobación final de TH/Admin.
8. ¿Una misma cuenta TH puede dar la primera como suplente y también la final? ¿Quien registró a nombre de otro puede aprobarla?
9. ¿Los permisos institucionales también justifican automáticamente (se asumió que sí)? Los días de solicitudes cuentan días laborables; fines de semana y feriados activos no se descuentan.
10. Fechas pasadas: ¿quién puede crear solicitudes con fechas ya pasadas? ¿Se valida que el evento de una justificación exista y no esté ya cubierto?
11. Indicadores de solicitudes: ¿por fecha de envío o del evento? (se usó la de envío).
12. Importación: ¿se aplican las filas correctas y se omiten las erróneas, o todo-o-nada? (por defecto exige cero errores). Plantilla de timbres: ¿por código o por documento? (se asumió código).
13. Baja: ¿anula también `aprobada_jefe` (se asumió que sí)? ¿Y las aprobadas futuras?
14. Un jefe que pierde el rol, es dado de baja o se mueve de departamento deja sus departamentos sin jefe (se asumió).
15. ¿Puede TH/Administrador registrarse un ajuste de saldo sobre su propia ficha?
16. ¿Cómo se corrige un vínculo cuenta↔ficha equivocado (¿hay desvinculación?)?
17. ¿La descripción de una novedad es obligatoria (se asumió que sí)?
18. Expediente: ¿el Jefe ve el historial de su equipo (se negó) y el Funcionario el de su ficha (se permitió)? ¿Dónde ven sus novedades el Jefe y el Funcionario (la guía no les da menú)?
19. Horarios heredados: TH debe completar días y clase (incluido el turno de 24 h) antes de que se calculen faltas.
20. Retención de archivos sin referencia, ya que nada se borra.
21. Proveedor y dominio del SMTP; disponibilidad de `pg_cron` y de la protección de contraseñas filtradas según el plan de Supabase.
22. ¿Se avisa al reemplazo si una vacación aprobada se anula? (hoy solo hay aviso al aprobarse).

## 12. Ampliaciones al contrato

**Funciones y vistas nuevas**
- `previsualizar_solicitud` (mismos parámetros que `crear_solicitud`): días, descuento, saldo posterior, cruces y errores, sin escribir (alimenta «Se descontarán 3 días…»).
- `linea_tiempo_solicitud(p_solicitud_id)` · `candidatos_reemplazo(p_empleado_id=null)` · `equipo_novedades(p_desde, p_hasta)` · `historial_expediente(p_empleado_id, p_limite, p_desplazamiento)` · `documentos_expediente(p_empleado_id)` · `listar_cuentas(p_buscar, p_limite, p_desplazamiento)` (solo Administrador: correo, rol, ficha, estado, ficha sugerida por correo).
- Vista `solicitudes_lista` (invoker) con `ya_gozada`, nombre del tipo y etiqueta `sin_aprobador`.
- Edge Function `enviar_invitacion` (clave de servicio): comprueba que quien llama es Administrador, llama `invitar_cuenta` con su JWT, envía el correo y marca la invitación `fallida` si falla.
- `pg_cron` diario `privado.generar_alertas()` → `avisos` (`planificacion_proxima`, `maximo_acumulable`) con `clave` única.

**Parámetros añadidos a lecturas del contrato**
- `asistencia_periodo`, `bandeja_aprobacion` y `reporte_*`: `p_buscar`, `p_empleado_id`, `p_limite` (25), `p_desplazamiento`; devuelven `total`.
- `bandeja_aprobacion`: `p_tipo`, `p_incluir_suplencia` (TH/Admin ven por defecto la etapa final; la primera por suplencia, a pedido); devuelve etapa, `sin_jefe`, `sin_aprobador`, reemplazo.
- `indicadores`, `asistencia_periodo`, `reporte_*`: `p_mostrar_ejemplo` (solo surte efecto para el Administrador).
- `mi_resumen()` no lanza `SIN_FICHA`: devuelve `estado_cuenta` (`ok`/`sin_ficha`/`inactiva`), rol y los datos de las tarjetas de su rol. `avisos_pendientes()` devuelve `{no_leidos, por_aprobar, avisos[]}`.

**Códigos de error nuevos:** `MAXIMO_EXCEDIDO`, `FECHAS_INVALIDAS`, `CAMPO_REQUERIDO`, `REEMPLAZO_INVALIDO`, `TIMBRE_DUPLICADO`, `ULTIMO_ADMINISTRADOR`. `SIN_APROBADOR` no se lanza al crear (la regla dice que la solicitud se queda `pendiente` con etiqueta): se devuelve como `sin_aprobador=true` y como etiqueta en bandeja y listas.
