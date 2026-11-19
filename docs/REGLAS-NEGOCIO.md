# SITAP — Reglas de negocio (versión 2, 18/11/2026)

Sistema Integral de Talento Humano, Asistencia y Permisos — Cuerpo de Bomberos del Cantón Latacunga.
Es la **única referencia** para auditar SITAP y redactar instrucciones para Lovable. Reemplaza a la versión 1.
Las respuestas que la originaron están en `PREGUNTAS-REGLAS.md`. Lo marcado **[POR DEFINIR]** se pregunta al dueño.

## Principios

1. **Simple primero.** Si una regla no es indispensable, no entra.
2. **Nada fijo en el código.** Días, límites, horarios, tipos y feriados se configuran en pantalla. La normativa vigente la aplica Talento Humano al configurar.
3. **Nada se borra.** Los registros se desactivan, se anulan o se marcan, nunca se eliminan.
4. **Los permisos se controlan en el servidor** (reglas de acceso de la base de datos). Ocultar un botón o un campo no basta: si un rol no puede ver un dato, el servidor no se lo entrega.
5. **Todo cambio deja rastro:** quién, cuándo, qué cambió y el motivo cuando corresponde.
6. **Textos para cualquier persona:** en usted, sin tecnicismos. Cada botón dice lo que hace y cada aviso dice qué pasó y qué hacer.

## Roles (4)

| Rol | Qué hace |
|---|---|
| **Administrador** | Tiene **a la vez todos los permisos** de Funcionario, Jefe y Talento Humano. Además es el único que crea cuentas, asigna roles y vincula cuentas con fichas. No suplanta a nadie: todo lo que hace queda registrado con su nombre. |
| **Talento Humano** | Gestiona al personal, administra los catálogos (horarios, tolerancias, feriados, departamentos, tipos de permiso y de novedad, parámetros de vacaciones), registra novedades y timbres manuales, da la aprobación final y saca reportes de toda la institución. **No** crea cuentas ni asigna roles. |
| **Jefe** | Ve a su equipo y da la primera aprobación de las solicitudes de su equipo. |
| **Funcionario** | Ve sus propios datos y crea sus propias solicitudes. No ve datos de otras personas. |

- Cada cuenta tiene **un solo rol**. Puede haber más de un Administrador (se recomienda un máximo de 2). **[POR DEFINIR]** Qué cuenta será el Administrador.
- **Nadie aprueba sus propias solicitudes**, tampoco el Administrador.

### Cuentas y acceso

- Solo el Administrador crea cuentas, por **invitación al correo**; la persona define su contraseña. **No existe el registro libre.**
- Se entra con correo y contraseña o con Google, pero solo con una cuenta creada por el Administrador.
- Hay recuperación de contraseña por correo. Una cuenta sin confirmar no entra.
- El Administrador **vincula cada cuenta con su ficha**; el correo de la ficha sirve para sugerir cuál es. Talento Humano y Administrador también pueden tener ficha y hacer sus propias solicitudes.
- Solo el Administrador puede existir sin ficha. Cualquier otra cuenta sin ficha ve: «Su cuenta todavía no está vinculada a su ficha. Comuníquese con Talento Humano o con el Administrador del sistema.»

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
| Justificaciones y aprobaciones | Cualquier paso | Aprobación final | Primera aprobación | Ver estado de lo suyo |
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
- En cada departamento se elige **un jefe**: una persona activa con cuenta de rol Jefe. Una persona puede ser jefe de más de un departamento.
- **Su equipo** = las personas activas de los departamentos que dirige, sin contarse a sí mismo.
- **Solicitudes de un Jefe:** se salta la primera aprobación y van directo a la aprobación final de Talento Humano o del Administrador.
- **Departamento sin jefe:** la primera aprobación se salta y la solicitud llega directo a Talento Humano, marcada «Sin jefe asignado».
- **Jefe que no puede aprobar:** Talento Humano o el Administrador pueden dar la primera aprobación, y queda registrado quién lo hizo.
- **Cambio de departamento:** las solicitudes pendientes pasan al jefe del departamento nuevo. El historial muestra en qué departamento estaba la persona en cada fecha.
- **Paso único de datos:** los valores de departamento que hoy son texto libre se pasan al catálogo una sola vez, con una tabla «valor actual → departamento» que aprueba el dueño antes de aplicarla.

## 1. Gestión del personal

- Datos de la ficha: código, nombres, tipo y número de documento, correo, cargo, departamento, tipo de personal (operativo / administrativo), régimen laboral (catálogo), horario, fecha de ingreso y estado (activo / inactivo).
- **Código:** lo genera el sistema (formato BCL-###), es consecutivo y no se edita. Los códigos actuales se conservan.
- **Documento:** cédula o pasaporte, y **único**. La cédula se valida con sus 10 dígitos y el dígito verificador.
- El jefe **no** es un campo de la ficha: sale del departamento.
- El saldo de vacaciones **no** es un campo editable: se calcula (§3).
- Solo Talento Humano y el Administrador crean y editan fichas.
- **Baja:** se pasa a inactivo con fecha (la escribe Talento Humano; por defecto, la del día) y motivo obligatorio. Las solicitudes pendientes de la persona pasan a «Anulada» con el motivo «Baja del funcionario». Un inactivo no inicia sesión ni crea solicitudes, y su historial se conserva.
- **Reactivación:** la hacen Talento Humano o el Administrador, con motivo.
- **Expediente digital:** cada ficha muestra su historial de cambios y sus documentos. Los «documentos» son los adjuntos de sus solicitudes y de sus novedades. Subir otros documentos sueltos (contratos, títulos) queda fuera de la versión 1.
- **Carga masiva (Excel o CSV):**
  1. Se descarga una plantilla.
  2. Al subir el archivo se ve una **vista previa**: filas correctas, filas con error (con el motivo de cada una) y personas que ya existen.
  3. Una persona **ya existe** si coincide su documento. El código no se carga.
  4. Departamento, horario y régimen deben existir en sus catálogos; si no existen, la fila tiene error y no se crean.
  5. Se puede cargar el **saldo inicial con su fecha de corte**, que crea el ajuste inicial (§3).
  6. No se guarda nada hasta que el usuario confirma, y las personas existentes no se sobrescriben sin una confirmación aparte.

## 2. Asistencia y timbres

### Horarios (catálogo de Talento Humano)

Cada horario es de una de dos clases:
1. **Semanal:** días de la semana marcados, hora de entrada y de salida, tolerancia y duración del almuerzo.
2. **Turno rotativo:** horas de turno (por ejemplo 24), horas de descanso (por ejemplo 48), hora de inicio, fecha de inicio del ciclo y tolerancia. Un turno que termina al día siguiente pertenece al día en que empieza.

- Un **día laborable** es un día que el horario marca como de trabajo.
- **Feriados:** catálogo de Talento Humano. En los horarios semanales, un feriado no es laborable. En los turnos rotativos el feriado **no cambia nada**: el turno se trabaja igual, sin recargo ni día compensatorio en la versión 1.

### Timbres

- Cada timbre registra persona, fecha, hora y tipo: **entrada, salida al almuerzo, regreso del almuerzo o salida**.
- Entran por:
  - **registro manual** de Talento Humano o del Administrador, con motivo obligatorio y marcado como manual;
  - **importación CSV**, con plantilla, vista previa y confirmación, igual que la carga del personal.
- Los timbres no se editan: uno equivocado lo anulan Talento Humano o el Administrador, con motivo.

### Cálculos

- **Atraso:** la primera entrada del día o del turno es posterior a la hora de entrada más la tolerancia.
- **Salida anticipada:** la última salida es anterior a la hora de salida.
- **Exceso de almuerzo:** el almuerzo dura más que lo que permite el horario.
- **Falta:** día laborable sin ninguna entrada y sin un permiso o una vacación aprobada que lo cubra.
- **Minutos no trabajados** = atraso + salida anticipada + exceso de almuerzo.
- Un permiso o una vacación **aprobada** que cubre el horario **justifica automáticamente** los atrasos y faltas de ese horario. Para lo demás se usa una Justificación (§7).

## 3. Vacaciones

### Saldo

- **Ajuste inicial:** Talento Humano registra **una vez por persona** su saldo real, con fecha de corte y motivo. El valor que hoy está escrito a mano en la ficha solo se usa como ajuste inicial si Talento Humano lo confirma.
- Desde la fecha de corte (o desde la fecha de ingreso si no hay ajuste), el saldo **gana días en proporción diaria**: días por año ÷ 365.
- **Saldo** = ajuste inicial + días ganados − días aprobados.
- Hay un **máximo acumulable**: al llegar a él el saldo deja de crecer y Talento Humano ve una alerta.
- Talento Humano configura los días por año y el máximo acumulable.
- Cualquier corrección posterior se hace con otro **ajuste con motivo**, que queda en el historial.

### Solicitud

- Se indica fecha de inicio y de fin; el sistema cuenta los días **calendario**, incluidos el primero y el último. Solo días enteros; para fracciones se usa un permiso en horas que descuenta de vacaciones (§4).
- **No se puede pedir más días que el saldo.** No existe el anticipo de vacaciones.
- Los días se descuentan **solo cuando la solicitud queda aprobada** y se devuelven si se anula.
- **Disponible para pedir** = saldo − días de solicitudes en trámite (Pendiente o Aprobada por jefe). Así dos solicitudes en trámite no pueden pasar del saldo. Lo reservado se libera si se rechaza o se anula.
- Una vacación aprobada cuyas fechas ya pasaron muestra la etiqueta «Ya gozada» (el estado sigue siendo «Aprobada»).
- Sigue el flujo de aprobación (§7).

### 3.1 Planificación de vacaciones

- Cada persona registra en qué periodos del año piensa tomar sus vacaciones. Talento Humano también puede registrarlo por ella.
- La planificación **no descuenta saldo ni reemplaza a la solicitud**: es solo un plan.
- **Alertas** para la persona, su jefe y Talento Humano:
  - un periodo planificado se acerca (los días de anticipación los configura Talento Humano) y todavía no tiene solicitud;
  - la persona supera el máximo acumulable o está cerca de superarlo.

### 3.2 Reemplazos

- Al pedir vacaciones se puede indicar un **reemplazo**: una persona activa del mismo departamento.
- El reemplazo es **solo informativo**: aparece en la solicitud y en la agenda, y el reemplazo recibe un aviso en la **campana** de la aplicación cuando la solicitud queda aprobada (sin correo en la versión 1). **No recibe ningún permiso** de la persona reemplazada.
- El jefe ve el reemplazo al aprobar.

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

Pendiente ──(Funcionario anula)──> Anulada
Aprobada  ──(TH anula, con motivo)──> Anulada
```

- Solo existen estos **5 estados**: Pendiente, Aprobada por jefe, Aprobada, Rechazada y Anulada. Desaparecen «Cumplido» y «Requiere corrección»: los registros en «Cumplido» pasan a «Aprobada», y lo que hoy sería «Requiere corrección» se rechaza con motivo y la persona crea una solicitud nueva.
- Para rechazar, el **motivo es obligatorio** y la persona lo ve.
- El funcionario solo anula mientras la solicitud está **Pendiente**.
- Una solicitud **aprobada** solo la anulan Talento Humano o el Administrador, con motivo, aunque las fechas ya hayan pasado. Se devuelven todos los días; si correspondía devolver solo una parte, se registra un ajuste de saldo con motivo.
- **Nadie aprueba sus propias solicitudes.** La primera aprobación de una persona de Talento Humano la da su jefe de departamento, y la final la da **otra** cuenta de Talento Humano o el Administrador. Si el único aprobador posible es la propia persona, la solicitud pasa al Administrador. Las solicitudes de un Administrador las aprueba Talento Humano o **otro** Administrador. **Nunca hay autoaprobación:** si no queda ningún aprobador distinto del solicitante, la solicitud se queda en «Pendiente» con la etiqueta «Sin aprobador disponible», visible para Talento Humano y los Administradores.
- **Solicitud a nombre de otra persona:** solo Talento Humano y el Administrador pueden hacerlo. Queda registrado «Registrado por: …» y sigue el mismo flujo.
- **Sin cruces:** no se puede crear una solicitud cuyas fechas u horas se crucen con otra **pendiente o aprobada** de la misma persona. El aviso dice con cuál se cruza.
- **Justificación:** sus datos son fecha (un día), qué justifica (atraso, falta o salida anticipada), motivo obligatorio y adjunto opcional. Al aprobarse, el evento queda **justificado**: sigue contando, pero los indicadores lo muestran como justificado.
- Cada paso queda registrado: quién, cuándo y qué decidió.
- La **bandeja** muestra a cada aprobador solo lo que le toca decidir. La **campana de avisos** muestra cuántos pendientes tiene.

### 7.1 Agenda mensual

- Es un calendario del mes con las vacaciones y los permisos **pendientes y aprobados** (con colores distintos) y los reemplazos.
- Es **solo lectura**: cada rol ve lo que le permite «Qué ve cada rol».

## 8. Indicadores de TH

Son conteos simples, filtrables por departamento y por rango de fechas:
- personal activo;
- atrasos (cantidad y minutos), salidas anticipadas y faltas, separados en **justificados** y **sin justificar**;
- solicitudes pendientes, aprobadas y rechazadas;
- días de vacaciones: cuentan los días de solicitudes aprobadas que caen **dentro del rango**, y los posteriores a hoy se muestran aparte como «programados».

## 9. Reportes y exportaciones

Los listados se exportan a **Excel y PDF**. Cada rol exporta solo lo que puede ver, y la identificación y la descripción de las novedades solo salen para Talento Humano y el Administrador.

| Reporte | Columnas |
|---|---|
| Asistencia detallada | fecha, código, nombres, departamento, horario, timbres del día, minutos de atraso, minutos de salida anticipada, falta (sí/no), justificado (sí/no) |
| Indicadores por funcionario | código, nombres, departamento, atrasos (cantidad y minutos), faltas, salidas anticipadas, permisos (días y horas), vacaciones (días) |
| Vacaciones y permisos | código, nombres, departamento, tipo, desde, hasta, días u horas, estado, quién aprobó primero, quién dio la aprobación final |
| Novedades | fecha, código, nombres, tipo, registrado por (descripción solo para TH y Administrador) |
| Nómina de personal | código, nombres, cargo, departamento, tipo, régimen, horario, ingreso, estado (identificación solo para TH y Administrador) |

## Fuera de la versión 1

- Más de dos pasos de aprobación y firmas electrónicas.
- Anticipo de vacaciones.
- Nómina, pagos y liquidaciones.
- Estructura organizacional en árbol (los departamentos son planos).
- Reloj biométrico e integraciones con sistemas externos.
- Importación de saldos históricos (solo existe el ajuste inicial).

## Datos reales y datos de ejemplo

- **La base ya tiene datos reales** del personal y el QA se hace en producción. Por eso las correcciones de seguridad y permisos (pasos 1 a 8 del plan) van **antes** que todo lo demás.
- Los datos reales no se copian a ninguna otra parte (archivos sueltos, mensajes, capturas compartidas).
- Las fichas de ejemplo **BCL-001 a BCL-008**, con sus timbres, solicitudes y novedades, se **marcan como ficticias**: quedan fuera de indicadores, reportes, bandejas y la agenda, y solo el Administrador las ve con el filtro «Mostrar datos de ejemplo». **No se borran** (decisión del dueño, 18/11/2026).
- Las pruebas de QA en producción usan datos marcados como ficticios y se anulan o marcan al terminar, nunca se borran.
