# SITAP — Reglas de negocio (versión 2, 18/11/2026; actualizada el 21/11/2026 con las decisiones del dueño)

Sistema Integral de Talento Humano, Asistencia y Permisos — Cuerpo de Bomberos del Cantón Latacunga.
Es la **única referencia** para auditar SITAP y redactar instrucciones para Lovable. Reemplaza a la versión 1.
Las respuestas que la originaron están en `PREGUNTAS-REGLAS.md`. Los cambios del 20 y 21/11/2026 son decisiones del dueño (ver `CLAUDE.md` y `TRASPASO-RAIZ.md`). Lo marcado **[POR DEFINIR]** se pregunta al dueño.

## Principios

1. **Simple primero.** Si una regla no es indispensable, no entra.
2. **Nada fijo en el código.** Días, límites, horarios, tipos y feriados se configuran en pantalla. La normativa vigente la aplica Talento Humano al configurar.
3. **Nada se borra.** Los registros se desactivan, se anulan o se marcan, nunca se eliminan (única excepción: eliminar a una persona creada por error, ver §1).
4. **Los permisos se controlan en el servidor** (reglas de acceso de la base de datos). Ocultar un botón o un campo no basta: si un rol no puede ver un dato, el servidor no se lo entrega.
5. **Todo cambio deja rastro:** quién, cuándo, qué cambió y el motivo cuando corresponde.
6. **Textos para cualquier persona:** en usted, sin tecnicismos. Cada botón dice lo que hace y cada aviso dice qué pasó y qué hacer.

## Roles (4)

| Rol | Qué hace |
|---|---|
| **Administrador** | Tiene **a la vez todos los permisos** de Funcionario, Jefe y Talento Humano. Además es el único que asigna roles, vincula cuentas con fichas y elimina a una persona creada por error. No suplanta a nadie: todo lo que hace queda registrado con su nombre. |
| **Talento Humano** | Gestiona al personal, administra «Ajustes del sistema» (horarios, feriados, departamentos, tipos de permiso y de novedad, parámetros de vacaciones), registra novedades y timbres manuales, da la aprobación final y saca reportes de toda la institución. **Crea a la persona y su acceso** (siempre con rol Funcionario, ver «Cuentas y acceso»); **no** asigna otros roles. |
| **Jefe** | Ve a su equipo y da la primera revisión de las solicitudes de su equipo. Este rol no da el visto bueno final. |
| **Funcionario** | Ve sus propios datos y crea sus propias solicitudes. No ve datos de otras personas. |

- Cada cuenta tiene **un solo rol**. Puede haber más de un Administrador (se recomienda un máximo de 2). **[POR DEFINIR]** Qué cuenta será el Administrador.
- **Nadie aprueba sus propias solicitudes** salvo una persona que dirige un departamento y además tiene el rol Talento Humano: después de la revisión de la persona designada, puede dar su visto bueno final. El cargo o departamento por sí solos nunca dan permisos de aprobación final.

### Cuentas y acceso

- **Talento Humano crea a la persona y su acceso en el mismo paso** («Nueva persona»; también al guardar «Editar ficha» de una persona activa que aún no tiene cuenta): correo **obligatorio**, rol siempre **Funcionario** y contraseña inicial igual al **número de documento** (provisional: la persona la cambia con «Cambiar mi contraseña»). La persona no crea su propia ficha. Solo el Administrador asigna otros roles. **No existe el registro libre.**
- Se entra con correo y contraseña o con Google, pero solo con una cuenta creada por Talento Humano o el Administrador.
- Hay recuperación de contraseña por correo. Una cuenta sin confirmar no entra.
- El Administrador **vincula cada cuenta con su ficha**; el correo de la ficha sirve para sugerir cuál es. Talento Humano y Administrador también pueden tener ficha y hacer sus propias solicitudes.
- Solo el Administrador puede existir sin ficha. Cualquier otra cuenta sin ficha ve: «Su cuenta todavía no está vinculada a su ficha. Comuníquese con Talento Humano o con el Administrador del sistema.»
- **Qué se cambia y dónde** (decisión del dueño, 23/11/2026; tres cosas distintas que no se mezclan):
  - **Cargo:** el puesto escrito en la ficha. Solo describe el trabajo: **no da permisos**. Se elige de una lista que amplían Talento Humano y el Administrador («Ajustes del sistema»).
  - **Departamento:** el área de la persona. Se cambia en «Flujo de aprobación» («Mover») o en «Editar ficha». «Talento Humano» puede ser el nombre de un departamento y también el de un rol: estar en el departamento **no** da el rol.
  - **Rol:** lo que la cuenta puede hacer. **Jefe** se da solo al nombrar jefe de un departamento en «Flujo de aprobación» (y se quita solo cuando deja de serlo). Una persona con rol **Talento Humano** puede ser jefa de departamento y conserva su rol y permisos de Talento Humano; no se le cambia a Jefe. La relación departamento-jefatura es dinámica y se muestra junto al rol en «Cuentas y roles». **Talento Humano** y **Administrador** los da únicamente el Administrador en «Cuentas y roles» → «Cambiar rol», con motivo. **El rol Jefe no se asigna en «Cuentas y roles».** Los roles del sistema tienen permisos definidos; no se crean nombres de rol sin configurar también sus permisos.
- **Reglas de «Cuentas y roles»** (el servidor las exige, no solo la pantalla):
  - Solo se cambia el rol de una cuenta que **ya ingresó** al sistema por primera vez.
  - Para dar **Talento Humano** la cuenta debe estar **activa y vinculada a una ficha activa**: una cuenta sin ficha no puede usar el sistema ni recibe avisos. Para dar Administrador basta con que esté activa.
  - Siempre debe quedar **al menos una cuenta de Talento Humano y una de Administrador**.
  - La lista muestra el **estado real** de cada cuenta: activa, aún no ingresa, inactiva o fallida; y si es una cuenta antigua (existía antes del sistema) o fue creada en el sistema. Las invitaciones **canceladas** (por ejemplo, por un correo corregido) no se muestran. Nada se borra.
  - Se puede buscar por correo o por nombre, y filtrar por rol o por «sin ficha» (cuentas que ingresan pero no pueden usar el sistema).

### Qué ve cada rol

| Pantalla | Administrador | Talento Humano | Jefe | Funcionario |
|---|---|---|---|---|
| Panel principal | Todo | Todo | Su equipo | Lo suyo |
| Gestión del personal | Ver y editar | Ver y editar | Su equipo (lectura) | Su ficha (lectura) |
| Asistencia y timbres | Todos | Todos | Su equipo | Lo suyo |
| Vacaciones (incluye planificación) | Todos | Todos | Su equipo | Lo suyo |
| Permisos personales | Todos | Todos | Su equipo | Lo suyo |
| Permisos institucionales | Todos | Todos | Su equipo | Lo suyo |
| Agenda mensual | Todos | Todos | Su equipo | Lo suyo |
| Registro de novedades | Ver y registrar | Ver y registrar | Su equipo (solo tipo y fecha) | Lo suyo (lectura) |
| Justificaciones y aprobaciones | Cualquier paso | Aprobación final | Primera aprobación de su equipo | Ver estado de lo suyo; la persona designada también da la primera revisión de solicitudes de jefaturas |
| Indicadores de TH | Todos | Todos | Su equipo | No |
| Reportes y exportaciones | Todos | Todos | Su equipo | No |
| Catálogos | Sí | Sí | No | No |
| Cuentas y roles | Sí | No | No | No |

### Datos sensibles

- Son sensibles: **identificación, correo, saldo de vacaciones, descripción y adjuntos de las novedades, y adjuntos de las solicitudes**.
- **Jefe (de su equipo):** ve código, nombres, cargo, departamento, tipo, horario, estado, asistencia, solicitudes (tipo, fechas, estado y sus adjuntos para poder aprobar) y novedades (solo tipo y fecha). **No** ve identificación, correo, saldo, ni la descripción ni los adjuntos de las novedades.
- **Funcionario:** ve todo lo suyo.
- **Talento Humano y Administrador:** ven todo.
- **Adjuntos:** cada persona abre los suyos; Talento Humano y el Administrador abren todos; el Jefe abre solo los de las **solicitudes** de su equipo.

## Departamentos y jefes

- Los departamentos son un **catálogo cerrado** que administran Talento Humano y el Administrador.
- En cada departamento se elige **un jefe**: una persona activa con cuenta activa y rol Funcionario, Jefe o Talento Humano. Talento Humano conserva su rol y permisos al asumir la jefatura. Una persona puede ser jefe de más de un departamento.
- **Su equipo** = las personas activas de los departamentos que dirige, sin contarse a sí mismo.
- **Solicitud de quien dirige un departamento:** primero revisa la persona designada para solicitudes de jefaturas; después pasa al visto bueno final de cualquier cuenta activa con rol Talento Humano o Administrador. Si quien solicita dirige un departamento y tiene rol Talento Humano, tras la revisión designada puede dar su propio visto bueno final, como en el flujo de Latacunga. Cualquier otra cuenta activa con rol Talento Humano o Administrador también puede darlo. El cargo o el departamento no otorgan ese permiso.
- **Departamento sin jefe:** las solicitudes del personal pasan directo a Talento Humano o Administración, marcadas «Sin jefe asignado». La solicitud de quien dirige un departamento sigue pasando primero por la persona designada para las jefaturas.
- **Jefe que no puede aprobar:** Talento Humano o el Administrador pueden dar la primera aprobación, y queda registrado quién lo hizo.
- **Cambio de departamento:** las solicitudes pendientes pasan al jefe del departamento nuevo. El historial muestra en qué departamento estaba la persona en cada fecha.
- **Paso único de datos:** los valores de departamento que hoy son texto libre se pasan al catálogo una sola vez, con una tabla «valor actual → departamento» que aprueba el dueño antes de aplicarla.

## 1. Gestión del personal

- Datos de la ficha: código, **apellidos y nombres (un solo campo: solo letras, espacios y ' . -)**, tipo y número de documento, correo (único por persona; es de solo lectura cuando la persona ya tiene cuenta), cargo (**catálogo** que amplían Talento Humano y el Administrador), departamento, tipo de personal (operativo / administrativo), régimen laboral (catálogo), horario, fecha de ingreso y estado (activo / inactivo).
- **Código:** lo genera el sistema (formato BCL-###), es consecutivo y no se edita. Los códigos actuales se conservan.
- **Documento:** cédula o pasaporte, y **único**. Por ahora, la cédula solo debe tener **10 dígitos** (sin validar provincia ni dígito verificador); el pasaporte lleva de **8 a 13** letras o números. Al escribir el documento de una persona nueva, el sistema avisa si **ya existe** y lleva a su ficha. La lista de personal se busca por nombre, código o documento (el documento solo lo buscan Talento Humano y el Administrador).
- El jefe **no** es un campo de la ficha: sale del departamento.
- El saldo de vacaciones **no** es un campo editable: se calcula (§3).
- Solo Talento Humano y el Administrador crean y editan fichas.
- **Baja:** se pasa a inactivo con fecha (la escribe Talento Humano; por defecto, la del día) y motivo obligatorio. Las solicitudes pendientes de la persona y las aprobadas que aún no empiezan pasan a «Anulada» con el motivo «Baja del funcionario». Un inactivo no inicia sesión ni crea solicitudes, y su historial se conserva.
- **Reactivación:** la hacen Talento Humano o el Administrador, con motivo.
- **Eliminar a una persona creada por error** (excepción a «Nada se borra», decisión del dueño 20/11/2026): solo el Administrador, con motivo de 10 o más caracteres, y solo si la persona nunca ingresó ni tiene movimientos (solicitudes, timbres, asistencias, novedades, saldos, planificación, pasos de aprobación, reemplazos o jefatura). Si los tiene, se usa «Dar de baja». Queda una fila en el historial.
- **Expediente digital:** cada ficha muestra su historial de cambios y sus documentos. Los «documentos» son los adjuntos de sus solicitudes y de sus novedades. Subir otros documentos sueltos (contratos, títulos) queda fuera de la versión 1.
- **Carga masiva (solo con la plantilla de Excel, decisión del dueño 21/11/2026):**
  1. Se descarga la **plantilla** (.xlsx): hoja «Datos» con listas desplegables, hoja «Instrucciones» y hoja «Listas» (cargos, departamentos, regímenes, horarios).
  2. Se valida **columna por columna**. Un archivo que no es la plantilla (otra hoja, columnas distintas o en otro orden, o que no es .xlsx) se **rechaza completo** y se dice por qué. Máximo 10 MB y 5.000 filas.
  3. Al subirlo se ve la **vista previa**: filas listas, filas que ya existen y filas con error, y de cada error la columna y qué corregir. Se pueden descargar las filas con error ya listas para corregir y volver a subir.
  4. Una persona **ya existe** si coincide su documento. El código no se carga. Cargo, departamento, régimen y horario deben existir y estar activos en sus catálogos.
  5. La vista previa y el guardado usan **la misma validación**: lo que sale «listo» se guarda.
  6. No se guarda nada hasta que el usuario confirma, y las personas existentes no se sobrescriben sin una confirmación aparte.
  7. **El Excel solo sube datos: no crea cuentas de acceso** (el acceso lo da Talento Humano desde «Editar ficha»). El saldo no se carga: se calcula solo (ver «Saldo», en §3).

## 2. Asistencia y timbres

### Horarios (catálogo de Talento Humano)

Cada horario es de una de dos clases:
1. **Semanal:** días de la semana marcados, hora de entrada, salida y regreso del almuerzo, y hora de salida (decisión del dueño, 23/11/2026: **sin tolerancia**; el horario administrativo es 08:00 · 13:00 · 14:00 · 17:00).
2. **Turno rotativo:** horas de turno (por ejemplo 24), horas de descanso (por ejemplo 48), hora de inicio y fecha de inicio del ciclo. Un turno que termina al día siguiente pertenece al día en que empieza.

- Un **día laborable** es un día que el horario marca como de trabajo.
- **Feriados:** catálogo de Talento Humano. En los horarios semanales, un feriado no es laborable. En los turnos rotativos el feriado **no cambia nada**: el turno se trabaja igual, sin recargo ni día compensatorio en la versión 1.

### Timbres

- **Marcar en el sistema** (decisión del dueño, 21/11/2026; igual que el panel de Latacunga, pero simple): cada persona con ficha, **administrativa u operativa**, marca su propio ingreso y salida desde la tarjeta «Asistencia» de Inicio. Hay cuatro marcas al día: mañana ingreso, tarde salida (almuerzo), tarde ingreso (regreso del almuerzo) y final salida. **El servidor pone la hora y decide cuál toca** (la persona no elige); una sola de cada tipo por día; un segundo clic en menos de 1 minuto se rechaza. **Sin lista de IP y sin foto.** La marca es un timbre normal que Talento Humano puede anular con motivo.
- **Sin márgenes y sin marcas antes de hora** (decisión del dueño, 24/11/2026): para el personal administrativo con horario semanal completo, cada marca solo se habilita desde su hora programada y dentro de su tramo: ingreso desde la entrada hasta el almuerzo; salida al almuerzo desde su hora hasta el regreso; regreso desde su hora hasta la salida final; y salida final desde su hora hasta el fin del día. La tarjeta muestra la hora del servidor. Si falta una hora de almuerzo en el horario, no se habilitan la salida ni el regreso hasta que Talento Humano complete el horario; en días libres y feriados no se pueden registrar marcas desde la tarjeta. Los horarios semanales incompletos o aún no vigentes también se bloquean con una explicación. **Los horarios semanales que cruzan medianoche todavía no se pueden registrar desde la tarjeta**; Talento Humano debe gestionar sus marcas hasta que el cálculo de turnos nocturnos esté soportado. No hay tolerancia antes ni después. La marca que no se hizo en su tramo se salta: queda **«Sin marca»** y la tarjeta ofrece la siguiente que corresponda a la hora actual; nunca se ofrece una marca anterior a una ya registrada. Lo que falte lo regulariza Talento Humano con «Timbre manual» o una justificación. El atraso se calcula con la hora real de la marca contra la programada, por eso una marca tarde **nunca** sale con visto verde. El personal operativo y quien no tiene horario semanal asignado conservan el registro sin evaluación horaria.
- Los atrasos, salidas anticipadas, excesos de almuerzo y faltas se calculan **solo** para el personal administrativo (decisión del dueño, 21/11/2026); para el personal operativo los reportes dicen «No aplica», aunque también marque.
- Cada timbre registra persona, fecha, hora y tipo: **entrada, salida al almuerzo, regreso del almuerzo o salida**.
- Entran por:
  - **marca de la propia persona** en el sistema (arriba);
  - **registro manual** de Talento Humano o del Administrador, para cualquier persona (administrativa u operativa), con motivo obligatorio y marcado como manual;
  - **importación desde la plantilla de Excel** (columnas Código, Fecha, Hora y Tipo), con vista previa y confirmación, igual que la carga del personal; solo acepta códigos de personal administrativo activo.
- Los timbres no se editan: uno equivocado lo anulan Talento Humano o el Administrador, con motivo.

### Cálculos

- **Atraso:** la primera entrada del día o del turno es posterior a la hora de entrada, **sin tolerancia** (08:00 es a tiempo; 08:01 es atraso de 1 minuto; se cuenta en minutos enteros). Un horario cuenta desde el día en que rige («vigente desde»).
- **Marcar en el sistema (decisión del dueño, 23/11/2026):** el ingreso y el regreso del almuerzo se pueden marcar tarde, pero quedan como atraso (en rojo, con los minutos). La salida al almuerzo y la salida no se pueden marcar antes de su hora, salvo que un permiso o vacación aprobada cubra el resto de la jornada.
- **Exceso de almuerzo:** lo que pasa de la duración del almuerzo o, si el horario dice a qué hora se sale, lo que pasa de la hora de regreso (lo mayor).
- **Salida anticipada:** la última salida es anterior a la hora de salida.
- **Falta:** día laborable sin ninguna entrada y sin un permiso o una vacación aprobada que lo cubra. **Solo se cuenta cuando la jornada del día ya terminó** (decisión del dueño, 21/11/2026); mientras la jornada sigue, el día no tiene falta.
- **Qué timbres se leen:** todos los del día de trabajo, sin márgenes (en un horario semanal que pasa de medianoche, hasta el fin de la jornada; en un turno rotativo, desde que empieza hasta que termina). «No marcó la salida» solo sale cuando el día ya pasó, porque la salida se puede marcar hasta el final del día.
- **Minutos no trabajados** = atraso + salida anticipada + exceso de almuerzo.
- Un permiso o una vacación **aprobada** que cubre el horario **justifica automáticamente** los atrasos y faltas de ese horario. Para lo demás se usa una Justificación (§7).

## 3. Vacaciones

### Saldo

- **Cálculo automático por régimen:** Código de Trabajo acumula **1,25 días** por mes terminado; LOSEP y COESCOP, **2,5 días**. Talento Humano configura la tasa en «Ajustes del sistema» → «Regímenes laborales». El personal que ya trabajaba empieza el **1 de enero de 2026** con 0; quien entra después, desde el primer día de su mes de ingreso (ese mes cuenta completo; no se dan días por adelantado). Ya no existe el «saldo inicial» ni su carga por Excel: lo que la persona traía de años anteriores se suma con **«Corregir saldo»** (suma o resta, con motivo).
- **Saldo** = días ganados + correcciones − días aprobados.
- Hay un **máximo acumulable**: al llegar a él el saldo deja de crecer y Talento Humano ve una alerta.
- Talento Humano configura la tasa mensual en cada régimen laboral y el máximo acumulable en «Ajustes del sistema».
- Cualquier corrección posterior se hace con otro **ajuste con motivo**, que queda en el historial.

### Solicitud

- **Días de solicitudes:** se cuentan de lunes a viernes; sábados, domingos y feriados activos del catálogo no se cuentan ni descuentan del saldo. Si el rango solo incluye días no laborables, no se puede enviar.
- **Personal administrativo:** se indica fecha de inicio y de fin; el sistema cuenta los días laborables, incluidos el primer y el último si corresponden. Para fracciones se usa un permiso en horas dentro de un día laborable (§4).
- **Personal operativo:** toda solicitud se pide con **«Sale (día y hora)» y «Regresa (día y hora)»**. Se cuentan las horas que caen en días laborables; por días, las horas laborables ÷ 24. El rango completo se conserva para detectar cruces y cubrir asistencia. Salir justo cuando regresa la anterior no es cruce.
- **No se puede pedir más días que el saldo.** No existe el anticipo de vacaciones.
- Los días se descuentan **solo cuando la solicitud queda aprobada** y se devuelven si la solicitud queda anulada por la baja de la persona.
- **Disponible para pedir** = saldo − días de solicitudes en trámite (Pendiente o Aprobada por jefe). Así dos solicitudes en trámite no pueden pasar del saldo. Lo reservado se libera si se rechaza o si la solicitud queda anulada por la baja de la persona.
- Una vacación aprobada cuyas fechas ya pasaron muestra la etiqueta «Ya gozada» (el estado sigue siendo «Aprobada»).
- Sigue el flujo de aprobación (§7).

### 3.1 Planificación de vacaciones

- Cada persona registra en qué periodos del año piensa tomar sus vacaciones. Talento Humano también puede registrarlo por ella.
- La planificación **no descuenta saldo ni reemplaza a la solicitud**: es solo un plan.
- **Alertas** para la persona, su jefe y Talento Humano:
  - un periodo planificado se acerca (los días de anticipación los configura Talento Humano) y todavía no tiene solicitud;
  - la persona supera el máximo acumulable o está cerca de superarlo.

### 3.2 Reemplazos — ELIMINADO (decisión del dueño, 21/11/2026)

- Ya no se indica un reemplazo al pedir vacaciones: el dueño lo consideró innecesario (Latacunga tampoco lo tiene). Ni el formulario ni el detalle ni la agenda lo muestran. Lo que ya está en la base (la columna y la función de candidatos) queda sin uso: quitarlo exigiría `DROP`, prohibido por la REGLA CERO.

## 4. Permisos personales

- Los tipos son un **catálogo** de Talento Humano. Cada tipo define:
  - nombre y descripción;
  - unidad (horas o días);
  - máximo por solicitud;
  - si requiere documento de respaldo;
  - si descuenta de vacaciones (sí / no).
- Para los permisos en horas que descuentan de vacaciones, un día equivale a un número de horas configurable (valor inicial **8**), el mismo para todos los horarios.
- Si el tipo requiere respaldo, la solicitud no se puede enviar sin el adjunto.
- Sigue el flujo de aprobación (§7).

## 5. Permisos institucionales

- Son salidas por trabajo. Sus tipos son un **catálogo** de Talento Humano (por ejemplo comisión, capacitación o diligencia), con los mismos campos que los personales, salvo que **nunca descuentan de vacaciones**. Pueden exigir respaldo.
- Datos: tipo, fecha, hora de salida y de retorno, destino y motivo.
- Sigue el flujo de aprobación (§7).

## 6. Registro de novedades

- Hechos que Talento Humano o el Administrador registran sobre una persona (por ejemplo, una licencia médica o una observación).
- Datos: persona, fecha desde, fecha hasta (opcional), tipo (catálogo de Talento Humano), descripción y adjunto opcional.
- **Son solo informativas:** no cambian atrasos, faltas, saldos ni indicadores, y no tienen estado.
- No se editan: una corrección se registra como una novedad nueva que hace referencia a la anterior.
- La persona ve sus novedades; el Jefe ve solo el tipo y la fecha de las de su equipo.

## 7. Justificaciones y aprobaciones (flujo único)

Todas las solicitudes siguen el mismo flujo: vacaciones, permisos personales, permisos institucionales y justificaciones.

```
Pendiente ──(Jefe aprueba)──> Aprobada por jefe ──(TH aprueba)──> Aprobada
    │                               │
    └──(Jefe rechaza)──> Rechazada  └──(TH rechaza)──> Rechazada

Pendiente / Aprobada por jefe / Aprobada ──(«Dar de baja» a la persona, por sistema)──> Anulada
```

- Solo existen estos **5 estados**: Pendiente, Aprobada por jefe, Aprobada, Rechazada y Anulada (esta última solo por la baja de la persona). Desaparecen «Cumplido» y «Requiere corrección»: los registros en «Cumplido» pasan a «Aprobada», y lo que hoy sería «Requiere corrección» se rechaza con motivo y la persona crea una solicitud nueva.
- Para rechazar, el **motivo es obligatorio** y la persona lo ve.
- **Nadie anula a mano** (decisión del dueño, 22/11/2026): la solicitud cumple su ciclo. La que se pidió por error la **rechaza** quien la revisa, con motivo, y la persona crea otra. Si ya estaba aprobada y los días no se tomaron, se devuelven con una **«Corrección» de saldo**, con motivo. Solo «Dar de baja» a una persona anula por sistema lo pendiente y lo que aún no empieza.
- **Regla de autoaprobación:** por regla general, otra persona aprueba la solicitud. **Excepción para jefaturas (flujo Latacunga):** si la persona solicitante dirige un departamento y su cuenta tiene rol Talento Humano, la persona designada revisa primero; después, su solicitud vuelve a la bandeja final de Talento Humano y esa misma persona puede dar el visto bueno. Una jefatura con rol Jefe o Funcionario no puede dar ese visto bueno final por sí sola. El cargo o el departamento no otorgan permiso de aprobación final.
- **Solicitud de quien dirige un departamento:** la primera revisión la da la persona designada en «Flujo de aprobación», que debe tener ficha y cuenta activa, no tener rol Jefe ni dirigir un departamento. Después decide una cuenta con rol Talento Humano o Administrador. El cambio de persona designada rige para solicitudes nuevas; las que ya están en trámite conservan su asignación. Si quien solicita dirige un departamento y tiene rol Talento Humano, después de la revisión designada la solicitud vuelve a la bandeja final de Talento Humano y puede dar su propio visto bueno, como en el flujo de Latacunga. Una jefatura con otro rol conserva los permisos de esa cuenta; el cargo por sí solo no concede aprobación final.
- **Solicitud a nombre de otra persona:** solo Talento Humano y el Administrador pueden hacerlo. Queda registrado «Registrado por: …» y sigue el mismo flujo.
- **Sin cruces:** no se puede crear una solicitud cuyas fechas u horas se crucen con otra **pendiente o aprobada** de la misma persona. El aviso dice con cuál se cruza.
- **Justificación:** sus datos son fecha (un día), qué justifica (atraso, falta o salida anticipada), motivo obligatorio y adjunto opcional. Al aprobarse, el evento queda **justificado**: sigue contando, pero los indicadores lo muestran como justificado.
- Cada paso queda registrado: quién, cuándo y qué decidió.
- **Número de solicitud:** cada solicitud recibe un número consecutivo (SOL-00001…) que aparece en las listas, la bandeja, el detalle, la agenda, los reportes y los avisos de cruce.
- **Sin edición:** una solicitud no se edita; si hay un error, quien la revisa la rechaza con motivo y la persona crea otra.
- La **bandeja** muestra a cada aprobador solo lo que le toca decidir. La **campana de avisos** muestra cuántos pendientes tiene.

### 7.1 Agenda mensual

- Es un calendario del mes con las vacaciones y los permisos **pendientes y aprobados** (los pendientes se señalan como tales). No incluye justificaciones.
- Es **solo lectura**: cada rol ve lo que le permite «Qué ve cada rol».

## 8. Indicadores de TH

Son conteos simples, filtrables por departamento y por rango de fechas:
- personal activo;
- atrasos (cantidad y minutos), salidas anticipadas y faltas, separados en **justificados** y **sin justificar**;
- **quién no ha marcado su ingreso ahora** (en vivo, decisión del dueño, 23/11/2026): personas con la jornada de hoy ya empezada y sin terminar, sin ingreso marcado y sin un permiso o vacación aprobada que la cubra. Es solo informativo: **no cambia la regla de la falta**, que se cuenta cuando la jornada termina (entonces dejan de salir aquí y pasan a «faltas»). Se lee al abrir la pantalla y al volver a la ventana (el sondeo en segundo plano es solo de los avisos);
- **a quién no se evalúa:** las personas administrativas sin un horario completo no tienen atrasos ni faltas; un aviso dice cuántas son y lleva a «Ajustes del sistema» para asignarles el horario, para que un «0» no engañe;
- solicitudes pendientes, aprobadas y rechazadas;
- días de vacaciones: cuentan los días de solicitudes aprobadas que caen **dentro del rango**, y los posteriores a hoy se muestran aparte como «programados».

## 9. Reportes y exportaciones

Los listados se exportan a **Excel y PDF**. Cada rol exporta solo lo que puede ver, y la identificación y la descripción de las novedades solo salen para Talento Humano y el Administrador.

| Reporte | Columnas |
|---|---|
| Asistencia detallada | fecha, código, nombres, departamento, horario, timbres del día, minutos de atraso, minutos de salida anticipada, falta (sí/no), justificado (sí/no); solo personal administrativo |
| Indicadores por funcionario | código, nombres, departamento, atrasos (cantidad y minutos), faltas, salidas anticipadas, permisos (días y horas), vacaciones (días); «No aplica» en atrasos, faltas y salidas del personal operativo |
| Vacaciones y permisos | número, código, nombres, departamento, tipo, permiso, desde y hasta (con la hora si la solicitud la tiene), duración, estado, quién aprobó primero, quién dio la aprobación final |
| Novedades | fecha, código, nombres, tipo, registrado por (descripción solo para TH y Administrador) |
| Nómina de personal | código, nombres, cargo, departamento, tipo, régimen, horario, ingreso, estado (identificación solo para TH y Administrador) |

## Fuera de la versión 1

- Más de dos pasos de aprobación y firmas electrónicas.
- Anticipo de vacaciones.
- Nómina, pagos y liquidaciones.
- Estructura organizacional en árbol (los departamentos son planos).
- Reloj biométrico e integraciones con sistemas externos.
- Importación de saldos históricos (el saldo se calcula solo; lo de años anteriores se suma con «Corregir saldo»).

## Datos reales y datos de ejemplo

- **La base ya tiene datos reales** del personal y el QA se hace en producción. Por eso las correcciones de seguridad y permisos (pasos 1 a 8 del plan) van **antes** que todo lo demás.
- Los datos reales no se copian a ninguna otra parte (archivos sueltos, mensajes, capturas compartidas).
- Las fichas de ejemplo **BCL-001 a BCL-008**, con sus timbres, solicitudes y novedades, se **marcan como ficticias**: quedan fuera de indicadores, reportes, bandejas y la agenda, y solo el Administrador las ve con el filtro «Mostrar datos de ejemplo». **No se borran** (decisión del dueño, 18/11/2026).
- Las pruebas de QA en producción usan datos marcados como ficticios y se anulan o marcan al terminar, nunca se borran.
