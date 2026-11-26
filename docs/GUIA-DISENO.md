# SITAP — Guía de diseño para Lovable

Siga esta guía junto con `REGLAS-NEGOCIO.md` (versión 2). Si algo no está definido en ninguna de las dos, **no lo implemente: pregúntelo** en su respuesta. No decida por su cuenta cómo se ve ni cómo se organiza el sistema.

## 1. Backend (Supabase)

**Dónde viven las reglas**
- Haga en la base de datos (funciones, vistas, disparadores y reglas de acceso) **todos** los cálculos y reglas: saldo de vacaciones, atrasos, salidas anticipadas, faltas, estados de solicitud, cruces de fechas, «nadie aprueba lo propio», indicadores y reportes.
- La pantalla **solo consulta y muestra**. Puede anticipar validaciones para ayudar al usuario (formato de la cédula, campos obligatorios, días de la solicitud), pero el servidor siempre vuelve a validar y es el que decide.
- No duplique un cálculo en la pantalla y en el servidor.

**Datos según el rol**
- Use reglas de acceso por fila para decidir **qué registros** ve cada rol.
- Use vistas o funciones por rol para decidir **qué campos** recibe. El Jefe y el Funcionario no leen directamente las tablas con datos sensibles: al Jefe nunca le llegan la identificación, el correo, el saldo ni la descripción o los adjuntos de las novedades de su equipo.
- Pruebe cada regla desde el servidor, no desde la pantalla.

**Migraciones con datos reales**
- No borre tablas, columnas ni filas con datos. Lo que quede sin uso, márquelo como obsoleto.
- Antes de cualquier migración que modifique o mueva datos existentes, diga **qué filas toca, cómo se revierte**, y guarde copia de esas filas en una tabla de respaldo.
- **Espere la aprobación del dueño** antes de aplicar:
  - el paso de «Cumplido» y «Requiere corrección» a los 5 estados;
  - el paso de los departamentos de texto libre al catálogo;
  - el ajuste inicial de saldo a partir del valor escrito a mano;
  - la marca de los datos ficticios BCL-001 a BCL-008;
  - el cambio del modelo de timbres (de una fila por día a un timbre por evento);
  - la nueva estructura de las novedades;
  - cualquier cambio en las reglas de acceso de una tabla con datos reales.
- No publique nada sin orden del dueño.

**Rastro**
- Haga **un solo historial** para todas las tablas: personal, timbres, solicitudes, novedades, horarios, catálogos, roles, vinculaciones de cuenta, planificación y ajustes de saldo.
- Que lo escriba la base de datos (disparadores), con tabla, registro, acción, valores antes y después, quién, cuándo y motivo.
- Nadie lo edita ni lo borra. Muéstrelo en español, con los nombres de los campos que ve el usuario.

**Tamaño y carga**
- Diseñe para hasta 1.000 personas y 5.000 timbres por día.
- Pagine y filtre **en el servidor**. No descargue tablas completas al navegador.
- Quite la recarga completa cada 60 segundos. Cargue los datos al abrir la pantalla y después de cada acción. Solo la campana consulta su conteo cada 60 segundos.

## 2. Frontend

**Carpetas por módulo**
- `inicio`, `personal`, `asistencia`, `solicitudes` (vacaciones, permisos, justificaciones, planificación y reemplazos), `aprobaciones`, `novedades`, `agenda`, `indicadores-reportes`, `catalogos` y `cuentas`.
- `compartido`, para los componentes comunes y el **archivo único de textos**.

**Componentes compartidos (úselos siempre, no haga variantes por pantalla)**
- Tabla con búsqueda, filtros y paginación en el servidor. En el celular se muestra como tarjetas.
- Formulario con validación y mensajes debajo de cada campo.
- Los tres estados de pantalla:
  - **Cargando:** un esqueleto; si pasan 15 segundos, se convierte en error.
  - **Error:** qué pasó y botón «Reintentar».
  - **Vacío:** explicación y acción sugerida.
- Ventana de confirmación con motivo obligatorio.
- Etiqueta de estado.
- Línea de tiempo de la solicitud.
- Selector de fechas.
- Selector de persona.
- Carga de archivo con vista previa (para personal y timbres).

**Orden del código**
- Máximo 300 líneas por archivo. Aplique Prettier a todo el proyecto (ancho 120).
- Elimine los componentes, archivos y dependencias sin uso.
- Ningún texto visible va escrito dentro de un componente: todos van en el archivo de textos.

**Pruebas automáticas obligatorias**
- Permisos por rol, incluida una prueba de servidor que demuestre que al Jefe no le llegan los datos sensibles.
- Flujo de aprobación con sus 5 estados.
- La regla general de no autoaprobar y la excepción para jefaturas con rol Talento Humano después de la revisión designada.
- Saldo de vacaciones (tasa mensual por régimen, máximo acumulable).
- Atrasos, salidas anticipadas y faltas, en horario semanal y en turno rotativo.
- Cruce de fechas.
- Validación de la cédula.
- Carga masiva (vista previa, errores por fila y que no sobrescriba sin confirmar).

**Corregir o rehacer**
- **Rehacer** = rehacer las pantallas y la lógica. **Nunca** recrear las tablas que tienen datos reales: esas se migran según las reglas de migración.

| Módulo | Decisión |
|---|---|
| Gestión del personal y carga masiva | Corregir |
| Asistencia, timbres y horarios | Rehacer |
| Solicitudes (vacaciones, permisos, justificaciones) | Rehacer |
| Registro de novedades | Rehacer |
| Bandeja de aprobación y campana | Rehacer |
| Planificación y reemplazos | Corregir |
| Panel e indicadores | Rehacer, simplificado |
| Reportes | Corregir (columnas de las reglas; solo Excel y PDF) |
| Agenda mensual | Corregir |
| Catálogos, y Cuentas y roles | Ampliar los catálogos que faltan |

## 3. UI/UX: simple para cualquier persona

**Menú por rol.** Muestre solo lo que el rol puede usar; una opción que el rol no puede usar no aparece en su menú.
- **Funcionario:** Inicio · Mis solicitudes · Mi asistencia · Agenda · Mi ficha.
- **Jefe:** Inicio · Por aprobar · Mi equipo · Agenda · Reportes · *Lo mío:* Mis solicitudes, Mi asistencia, Mi ficha.
- **Talento Humano:** Inicio · Por aprobar · Personal · Asistencia · Solicitudes · Novedades · Agenda · Indicadores y reportes · Catálogos · *Lo mío:* Mis solicitudes, Mi asistencia, Mi ficha.
- **Administrador:** lo mismo que Talento Humano, más Cuentas y roles.
- «Mis solicitudes» tiene dos pestañas: **Solicitudes** y **Planificación de vacaciones**. «Mi equipo» reúne el personal y la asistencia del equipo del Jefe.

**Inicio por rol.** Como máximo 4 tarjetas y ningún gráfico en el Inicio; los gráficos van en Indicadores.
- **Funcionario:**
  - días de vacaciones disponibles;
  - sus solicitudes en trámite, con su estado;
  - botones «Pedir vacaciones», «Pedir permiso» y «Justificar».
- **Jefe:**
  - solicitudes de su equipo por aprobar, con botón directo;
  - quién está ausente hoy (vacaciones, permiso o falta);
  - sus propios días disponibles.
- **Talento Humano y Administrador:**
  - pendientes de aprobación final;
  - personal activo;
  - atrasos y faltas de hoy sin justificar;
  - alertas de saldo y de planificación.

**Formularios de solicitud.** Un formulario corto por tipo, no uno para todo. Si quien registra es Talento Humano o el Administrador, el primer campo es «Funcionario».
- **Vacaciones:** Desde · Hasta · Reemplazo (opcional) · Observación (opcional).
  - Antes de enviar, muestre: «Se descontarán **3 días** cuando se apruebe. Le quedarán **12**.»
- **Permiso personal:** Tipo · (si el tipo es en horas: Fecha, Hora desde, Hora hasta; si es en días: Desde, Hasta) · Motivo · Respaldo (solo si el tipo lo exige).
  - Si descuenta de vacaciones, dígalo antes de enviar, con la cantidad.
- **Permiso institucional:** Tipo · Fecha · Hora de salida · Hora de retorno · Destino · Motivo · Respaldo (solo si el tipo lo exige).
- **Justificación:** se abre desde «Mi asistencia», tocando el atraso, la falta o la salida anticipada, y ya viene con la fecha y el evento puestos. El usuario solo escribe el Motivo y agrega un Adjunto (opcional).
- Si hay un cruce de fechas o falta saldo, impida enviar y diga con qué se cruza o cuánto saldo tiene.

**Bandeja «Por aprobar»**
- Columnas: Funcionario · Tipo · Fechas · Días u horas · Estado · Enviada el. Si corresponde, agregue la etiqueta «Sin jefe asignado».
- Acciones: **Ver**, **Aprobar** (confirmación simple) y **Rechazar** (ventana con motivo obligatorio). Anular siempre pide el motivo con la misma ventana.
- El detalle muestra: datos, adjuntos, reemplazo, cruces y el saldo (este último solo para Talento Humano y el Administrador).
- El solicitante ve una **línea de tiempo**: Enviada → Primera revisión → Aprobación final → Resultado, con fecha y nombre en cada paso, y el motivo si fue rechazada. Si dirige un departamento, la primera revisión la da la persona designada en «Flujo de aprobación»; el visto bueno final depende del rol Talento Humano o Administrador.

**Glosario (un solo nombre para cada cosa)**
- Solicitud · Primera aprobación · Aprobación final · Ajuste de saldo · Justificación · Novedad · Reemplazo · Ya gozada.
- Estados, siempre con texto y no solo con color:

| Estado | Color |
|---|---|
| Pendiente | ámbar |
| Aprobada por jefe | azul |
| Aprobada | verde |
| Rechazada | rojo |
| Anulada | gris |

- «Ya gozada» es una etiqueta extra, gris, sobre una solicitud Aprobada.

**Textos.** Use siempre **usted**, en español, sin tecnicismos ni errores en inglés. Nunca muestre un error técnico al usuario: regístrelo y muestre la plantilla.
- **Confirmación:** «Su solicitud de vacaciones fue enviada. Su jefe la revisará.»
- **Error:** qué pasó + qué hacer. Ejemplo: «No se pudo guardar porque las fechas se cruzan con su permiso del 12/12. Cambie las fechas o anule ese permiso.»
- **Error de conexión:** «No se pudo cargar la información. Revise su conexión y presione Reintentar.»
- **Vacío:** «Todavía no tiene solicitudes. Use “Pedir vacaciones” o “Pedir permiso” para crear la primera.»
- **Sin permiso:** «Esta sección es solo para Talento Humano. Si cree que debería verla, comuníquese con el Administrador del sistema.»

**Tablas**
- 25 filas por página, búsqueda por nombre o código, y filtros mínimos:
  - **Personal:** departamento y estado.
  - **Asistencia:** fechas, departamento y «solo con atraso o falta».
  - **Solicitudes:** tipo, estado y fechas.
  - **Novedades:** tipo y fechas.
- La exportación (Excel y PDF) está solo en Reportes.

**Celular y accesibilidad**
- Todas las pantallas se usan desde el celular. En el celular, el menú se abre con un botón y las tablas se ven como tarjetas.
- Letra mínima de 16 px en el texto, botones y zonas táctiles de 44 px como mínimo, contraste AA, y etiquetas visibles en todos los campos (no solo un texto de ayuda dentro del campo).

**Identidad visual.** Mantenga la actual: azul oscuro, turquesa y la letra Manrope. No la rediseñe: ordénela.
- Los mismos tamaños, espacios, bordes y botones en todas las pantallas.
- Un solo botón principal por pantalla.
- Use el rojo solo para errores y para el estado Rechazada.
