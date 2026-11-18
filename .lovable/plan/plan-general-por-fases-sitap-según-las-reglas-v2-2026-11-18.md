# Plan general por fases: SITAP según las reglas v2

## Datos reales revisados hoy
- Hay 9 fichas: BCL-001 a BCL-008 (ejemplo) y **BCL-020** (la única que no es de ejemplo).
- Hay 168 filas de asistencia, 3 novedades, 1 planificación y 220 filas de historial.
- Hay 7 solicitudes: 3 aprobadas, 2 cumplidas, 1 aprobada por jefe y 1 pendiente.
- Departamentos de texto libre: Administración, ADMINISTRATIVO, Talento Humano, Operaciones, Financiero y Servicios Generales.
- Hoy, si se borra una ficha, también se borran sus timbres, solicitudes y novedades.

Reglas para todas las fases:
- Cada migración que cambie datos guarda antes una copia en una tabla de respaldo (`respaldo_<fase>_<tabla>`) e indica cómo se revierte.
- Nada se borra: lo que deje de usarse se marca como obsoleto.
- Los puntos de la sección 6 se le presentan antes de aplicarlos.

## Fase 0: documentos
- Guardo `docs/REGLAS-NEGOCIO.md` y `docs/GUIA-DISENO.md` con el texto exacto, sin tocar la aplicación ni la base.
- QA: comparo los archivos con el texto enviado y le entrego el resultado.

## Fase 1: seguridad y permisos
Se divide en subpasos. Cada uno se le muestra antes de aplicar cambios en las reglas de acceso o en los datos.

**1a. Ajustes pendientes del paso 1:** el historial de roles solo lo lee el Administrador, y se quita la frase indicada en «Cuentas y roles».

**1b. Cuentas por invitación**
- Se desactiva el registro libre y se activa la confirmación de correo.
- Google solo deja entrar a correos ya invitados.
- Se agregan «¿Olvidó su contraseña?» y la página para definir una nueva.
- En «Cuentas y roles», el Administrador tiene el botón «Invitar» (correo y rol). La invitación la envía el servidor, con una comprobación de Administrador.
- La base bloquea a las fichas inactivas en todas sus solicitudes. Al iniciar sesión, la aplicación cierra la sesión de un inactivo y muestra un aviso.
- Una cuenta sin ficha (que no sea Administrador) ve solo el mensaje indicado.

**1c. Departamentos**
- Nueva tabla de departamentos, cada uno con un jefe (una persona activa con cuenta de rol Jefe).
- Nueva columna en la ficha para el departamento del catálogo. El texto actual queda como obsoleto.
- Le presento una tabla «valor actual → departamento». Mi propuesta: unir «ADMINISTRATIVO» con «Administración».
- Función «mi equipo» para saber quién pertenece al equipo de cada jefe.

**1d. Lectura por rol**
- El Jefe ya no lee las tablas directamente. Recibe funciones o vistas «equipo_*» sin identificación, correo, saldo ni descripción de novedades.
- El Funcionario solo lee lo suyo.
- Las reglas de los adjuntos se ajustan por rol.
- Prueba del servidor: con la sesión de un jefe ficticio, compruebo que no recibe ninguna identificación ajena.

**1e. Flujo único**
- Hay 2 solicitudes en «Cumplido» que pasan a «Aprobada», con respaldo previo.
- Se agregan: motivo de decisión, «registrado por», primera aprobación por, aprobación final por y «sin jefe asignado».
- Un disparador de la base exige:
  - las 5 transiciones;
  - motivo al rechazar o anular;
  - nadie aprueba lo propio;
  - las solicitudes de un Jefe o sin jefe van directo a la aprobación final;
  - sin cruces de fechas, con el aviso de con qué se cruza.
- La bandeja muestra a cada aprobador solo lo que le toca decidir, y la campana cuenta lo que realmente tiene pendiente.
- Lo de anticipos se aborda en la fase 3.3.

**1f. Nada se borra**
- Se quitan los permisos de borrado en todas las tablas y en el historial.
- Las relaciones dejan de arrastrar datos al borrar.
- Baja y reactivación las hace una función con fecha y motivo. La baja anula las solicitudes pendientes con el motivo «Baja del funcionario».
- Ventanas de confirmación en las acciones peligrosas.

**1g. Rastro**
- El historial se registra en todas las tablas, con el motivo.
- En el expediente se muestra en español y con los nombres que ve el usuario, junto con la pestaña «Documentos».

**1h. Archivos y Excel**
- El almacenamiento solo acepta PDF, JPG y PNG de hasta 10 MB.
- La librería `xlsx` se reemplaza por la versión corregida que publica su propio sitio, o por otra librería mantenida.

**1i. Datos ficticios**
- Nueva marca «ficticio» en la ficha y en todo lo que cuelga de ella. Se marcan BCL-001 a BCL-008.
- Quedan fuera de indicadores, bandejas, reportes y agenda.
- Filtro «Mostrar datos de ejemplo», solo para el Administrador.

QA: las pruebas listadas para la fase 1, más pruebas automáticas de permisos, del flujo y de «nadie aprueba lo propio».

## Fase 2: catálogos y parámetros
- Nuevas tablas: tipos de permiso (personal e institucional), tipos de novedad, régimen, feriados y parámetros.
- Los horarios pasan a tener clase semanal o turno rotativo, con días y almuerzo. Los horarios actuales quedan como semanales.
- El servidor impide que un permiso institucional descuente vacaciones.
- Se quitan del código las categorías fijas, los 480 minutos y los 7 días.
- La pantalla «Catálogos» tiene una pestaña por catálogo.
- QA: un cambio hecho en pantalla aparece en los formularios.

## Fase 3: módulos
- **3.1 Personal:**
  - El código lo genera una secuencia y se conservan los actuales.
  - Tipo y número de documento únicos, con validación de cédula en pantalla, en la carga masiva y en el servidor.
  - Se quita «servicios». Hay 2 fichas en «Servicios Generales» (es departamento, no tipo de personal); reviso su tipo de personal antes de quitarlo.
  - La carga masiva reconoce por documento y pide confirmación aparte para actualizar a personas existentes.
- **3.2 Timbres (requiere su aprobación):**
  - Nueva tabla, con un timbre por evento.
  - Las 168 filas actuales se convierten en eventos y la tabla vieja queda obsoleta.
  - Anular un timbre pide motivo; también hay importación CSV.
  - Cálculos diarios hechos en la base, también para los turnos rotativos.
- **3.3 Vacaciones:**
  - Ajuste inicial de saldo confirmado por Talento Humano.
  - Saldo calculado con ganancia diaria y máximo acumulable.
  - Se quita el anticipo.
  - Etiqueta «Ya gozada».
  - Planificación hecha por cada persona.
  - Reemplazo en la solicitud, del mismo departamento, con aviso en la campana.
- **3.4 Permisos** según el tipo del catálogo, con respaldo obligatorio cuando el tipo lo exige.
- **3.5 Novedades (requiere su aprobación):**
  - Fechas desde y hasta, tipo del catálogo y referencia a la novedad anterior.
  - Sin estado ni minutos; esas columnas quedan como obsoletas.
  - Solo Talento Humano y el Administrador las registran.
- **3.6 Justificaciones:** nuevo tipo de solicitud, con justificación automática cuando un permiso o una vacación aprobada cubre el horario.

## Fase 4: indicadores, reportes, agenda, inicio y menú
- Los indicadores son conteos simples calculados en la base.
- Los 5 reportes salen solo en Excel y PDF.
- La agenda es solo de lectura.
- El inicio tiene como máximo 4 tarjetas por rol, y el menú es el de la guía.
- Las carpetas se reorganizan por módulo, con un archivo único de textos.

## Fase 5: calidad y limpieza
- Estados de carga, error y vacío en todas las pantallas; páginas 404 y de error en español.
- Paginación en el servidor; se quita la recarga cada 60 segundos.
- Se corrigen los arreglos menores listados, se quita el código sin uso, se aplica Prettier y ningún archivo pasa de 300 líneas.
- Se quitan los permisos sobrantes para usuarios sin sesión, y los datos de ejemplo salen de las migraciones.

## Riesgos
- El cambio de reglas de acceso de la fase 1 puede dejar pantallas vacías hasta que se adapten. Por eso cada subpaso cambia la base y las pantallas a la vez.
- La convivencia entre la fila diaria y el timbre por evento durante la fase 3 necesita su aprobación.

## Preguntas para usted
1. **Novedades del Jefe y del Funcionario:** ¿dónde las ven? Propuesta: una pestaña en «Mi ficha» y otra en «Mi equipo».
2. **Indicadores del Jefe:** ¿los agrego como «Indicadores y reportes» para su equipo, o el Jefe solo tiene Reportes?
3. **Google:** las reglas permiten entrar con Google si la cuenta fue invitada, pero su fase 1 dice «sin alta automática por Google». ¿Mantengo el botón de Google solo para correos ya invitados, o lo quito?
4. **Anticipos existentes:** si hay solicitudes con anticipo, ¿se conservan tal cual (marcadas como obsoletas) o se tratan de otra forma?
5. **Último aprobador:** las reglas dicen que si el único aprobador posible es la propia persona, la solicitud pasa al Administrador. ¿Y si la solicitud es del propio Administrador y es el único?
6. **Correo de invitación:** se enviará con el correo estándar de la plataforma. ¿Le basta, o quiere un correo propio con su dominio?
7. ¿Confirma que **BCL-020** es real y que no debe marcarse como ficticia?
