# SITAP — Informe de entrega y límites de verificación

Fecha de verificación: 19/11/2026 UTC.

**La reconstrucción completa NO queda certificada ni terminada.** Se aplicó una implementación amplia, pero quedan funciones y pruebas obligatorias pendientes. Este informe no sustituye esas comprobaciones. No se publicó la aplicación ni se cargó personal real para probar.

## 1. Implementación por módulo

| Módulo               | Implementado                                                                                                                                          | Incompleto / no certificado                                                                                                                            |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Acceso               | Ingreso, Google existente, recuperación y definición de contraseña; registro libre cerrado después de verificar 6 invitaciones existentes activas     | Envío de nuevas invitaciones, textos exactos del correo y SMTP propio; ingreso real no probado por instrucción del dueño                               |
| Cuentas y roles      | Listado exclusivo Administrador, cambio de rol y vinculación/desvinculación con motivo; protección último Administrador                               | Alta/invitación de nuevas cuentas, desactivación y reenvío                                                                                             |
| Personal             | Listado por alcance, ficha, datos sensibles separados, función de guardado, baja/reactivación e historial                                             | Edición completa de ficha, historial de vigencia de horarios y aviso al cambiar jefaturas                                                              |
| Catálogos            | Departamentos, horarios, regímenes, feriados, tipos y parámetros; funciones de lectura/escritura                                                      | Formularios condicionales de horarios, validaciones exhaustivas y opciones visuales de jefaturas                                                       |
| Asistencia           | Timbres manuales, anulación con motivo, lectura y cálculo por período; importación CSV con vista previa                                               | Pantalla completa de incidencias/calendario, reglas exactas de cobertura, vigencias y justificaciones; cálculo no certificado                          |
| Vacaciones           | Saldo derivado del ajuste inicial y parámetros, reserva de pendientes; saldo ausente = No registrado; creación y vista previa; planificación separada | Alertas de planificación/máximo completas, reemplazos en formulario, vínculo al plan y pruebas de tope/acumulación exacta                              |
| Permisos             | Tipos configurados, máximos, motivo, fechas/horas y descuento por parámetros                                                                          | Adjuntos y formularios condicionados; validación completa de cobertura y saldo antes de envío                                                          |
| Aprobaciones         | Funciones de aprobar/rechazar/anular con validación, bloqueo de filas, pasos e historial; no UPDATE directo desde componentes                         | QA de todas las flechas y carreras simultáneas; etiqueta sin aprobador y reruteo completo                                                              |
| Novedades            | Registro y lista informativa, pestaña en ficha, campos sensibles limitados                                                                            | Pestaña específica Mi equipo, apertura de adjuntos, correcciones completas                                                                             |
| Justificaciones      | Solo estructura de solicitud/campos prevista                                                                                                          | No está implementado el flujo completo que comprueba evento, antigüedad y cobertura. No usarlo como terminado                                          |
| Indicadores/reportes | Conteos reales y reportes por alcance; ExcelJS y PDF en navegador, descarga por páginas                                                               | Filtros completos y exactitud del cálculo de asistencia; no se certificaron exportaciones con sesión real                                              |
| Agenda/avisos        | Lista mensual; fecha final del mes correcta; avisos de resolución y reemplazo en servidor, conteos de pendientes                                      | Calendario completo, lectura de avisos y alertas de saldo/planificación completas                                                                      |
| Importaciones        | Excel/CSV personal y CSV timbres, vista previa sin escritura, confirmación separada y revalidación servidor                                           | Plantilla personal es CSV, no Excel; faltan resumen N/M, errores descargables, detalle de campos omitidos/fechas y protección de vista previa obsoleta |

## 2. Pruebas y salidas

### 2.1 Conservación final consultada

```text
cuentas=6
invitadas_activas=6
roles_intactos=6
metodos_intactos=6
confirmacion_intacta=6
cuentas_sin_ficha=6
fichas=9
solicitudes=7
ajustes_saldo=0
adjuntos_en_respaldos=0
```

Las seis cuentas conservan roles, métodos y confirmación; incluida la cuenta no confirmada. No se alteraron contraseñas ni se crearon cuentas. La simulación SQL comprueba autorización, no demuestra una autenticación Google/correo real. Todas están sin ficha vinculada, como antes: no tienen datos propios asociados; no se inventó ninguna vinculación. Talento Humano y Administrador ven la ficha real BCL-020; los ejemplos se ocultan por defecto.

### 2.2 Prueba final de las seis sesiones (transacción revertida)

Se establecieron los claims y el rol authenticated dentro de una transacción; se invocaron mi_resumen, listar_personal, listar_solicitudes, listar_cuentas cuando correspondía y saldo_vacaciones. Se terminó con ROLLBACK.

| Cuenta (ordinal estable de prueba) | Rol real       | Activa | Fichas por defecto | Solicitudes por defecto | Cuentas | Sin ficha | Saldo BCL-020 |
| ---------------------------------- | -------------- | ------ | -----------------: | ----------------------: | ------: | --------- | ------------- |
| 1                                  | talento_humano | true   |                  1 |                       1 |       0 | true      | no_registrado |
| 2                                  | administrador  | true   |                  1 |                       1 |       6 | true      | no_registrado |
| 3                                  | talento_humano | true   |                  1 |                       1 |       0 | true      | no_registrado |
| 4                                  | funcionario    | true   |                  0 |                       0 |       0 | true      | DENEGADO      |
| 5                                  | talento_humano | true   |                  1 |                       1 |       0 | true      | no_registrado |
| 6                                  | talento_humano | true   |                  1 |                       1 |       0 | true      | no_registrado |

Salida adicional: `ajustes_creados:0`, `roles_diferentes:0`.

### 2.3 SQL ejecutado (alcance parcial)

```text
6 cuentas: OK rol intacto, lectura limitada, DELETE y UPDATE directo de estado denegados.
P17: cédula 1710034065 aceptada; 1710034066 y provincia 99 rechazadas.
P7 crear solicitud sin ficha: esperado SIN_FICHA; obtenido SIN_FICHA.
P4 detalle ajeno: esperado SIN_PERMISO; obtenido SIN_PERMISO.
P4 saldo ajeno: esperado SIN_PERMISO; obtenido SIN_PERMISO.
P6 TH asignar rol: esperado SIN_PERMISO; obtenido SIN_PERMISO.
P20 quitar último Administrador: esperado ULTIMO_ADMINISTRADOR; obtenido ULTIMO_ADMINISTRADOR.
P10 anular con motivo vacío: esperado MOTIVO_REQUERIDO; obtenido MOTIVO_REQUERIDO.
P18 preview timbres inválidos: total 1; estado error; errores CUENTA_INACTIVA, FECHAS_INVALIDAS; conteo de timbres sin cambio.
```

Durante QA falló la primera vista previa de timbres por una referencia SQL ambigua; se corrigió en 0030 y se repitió exitosamente. La primera consulta auxiliar de permisos falló por ambigüedad de una variable de la propia prueba; se corrigió y se repitió. No se presenta ninguna de esas ejecuciones fallidas como un aprobado.

**No se ejecutó toda la batería P1–P23.** P1, P4, P6, P7, P10, P17, P18 y P20 tienen comprobaciones parciales. Faltan matriz completa P2, Jefe A/B P3/P5, estados/autoaprobación P8/P9, concurrencia P11, cálculos P12–P16, guardados/trace P19–P21, Storage P22 y reversión de cada migración P23. No existe cuenta Jefe actual; no se crearon cuentas para suplirla. No se alteraron fichas reales para fabricar pruebas.

### 2.4 Frontend y formato

```text
bunx vitest run
Test Files 2 passed (2)
Tests 36 passed (36)
```

35 pruebas de contrato (roles, mensajes sin revelar detalle, CSV, límites 10 MB/5000 filas) y 1 de configuración de rutas. Las pruebas legacy retiradas ya no cubren los nuevos cálculos PostgreSQL.

```text
Prettier: All matched files use Prettier code style!
Observabilidad: build OK
Archivos de aplicación fuera de generados/base UI: ninguno >300 líneas.
Documentos docs/ respecto a c1f4bc5: sin diferencias.
```

Playwright sin sesión real:

```text
URL http://localhost:8080/ingreso
Formulario 1
Registro libre 0
Desbordamiento móvil False (360 x 800)
```

Se inspeccionaron capturas de ingreso en escritorio y móvil. No se verificaron pantallas autenticadas en navegador porque el dueño prohibió iniciar sesiones reales; las comprobaciones de las seis cuentas fueron exclusivamente SQL revertido.

## 3. Security Advisor y auditoría

Resultado final del asesor:

```text
1 INFO: public.asistencias tiene RLS sin políticas.
Sin advertencias SECURITY DEFINER públicas accesibles.
Sin observaciones de rendimiento restantes.
```

`asistencias` es histórico obsoleto preservado, sin grants API ni políticas, por lo que está bloqueado; se documentó como tal. No se abrió acceso para quitar la observación.

Auditoría adicional:

```text
tablas_publicas_sin_rls=0
funciones_publicas_definer_accesibles_authenticated=0
grants_DELETE_TRUNCATE_anon_authenticated=0
anon_usage_respaldo=false
```

Las implementaciones privilegiadas se movieron a privado con envoltorios public invoker; cada implementación conserva validación. Esto no equivale a una auditoría exhaustiva de seguridad ni certifica los flujos no probados.

## 4. Criterios UX uno por uno

| #   | Resultado honesto                                                                                                                   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Parcial: pantallas propias en español; valores legados/fechas no auditados exhaustivamente                                          |
| 2   | Parcial: diccionario único reexportado y errores separados; faltan textos parametrizados exactos y separación por todos los módulos |
| 3   | Parcial: tablas tienen carga, error/reintentar y espera 15 s; no todas las pantallas/detalles                                       |
| 4   | Parcial: códigos traducidos y probados; datos concretos del DETAIL todavía no se muestran                                           |
| 5   | Parcial: subtítulos; no auditado botón principal único por pantalla                                                                 |
| 6   | Implementado: Inicio 3 indicadores sin gráficos; no probado con 4 roles en navegador                                                |
| 7   | Parcial: accesos de un toque; justificar no está completo ni verificado                                                             |
| 8   | Parcial: creación navega a detalle; falta mensaje de qué ocurre después                                                             |
| 9   | Parcial: motivo obligatorio mínimo 10 servidor/formulario; mensaje junto a cada campo no certificado                                |
| 10  | Parcial: menú por rol y comprobaciones servidor; URL directa autenticada no probada en navegador                                    |
| 11  | Parcial: 5 estados y Ya gozada calculada; colores/etiquetas no completos                                                            |
| 12  | Implementado estructuralmente: pasos con nombre/fecha/motivo; sin flujo completo verificado                                         |
| 13  | Parcial: vista previa servidor y resumen; faltan variantes y bloqueo visual completo                                                |
| 14  | Solo ingreso verificado a 360 px sin desbordar; resto no certificado                                                                |
| 15  | Parcial: etiquetas en formularios; catálogos/opcionales necesitan auditoría                                                         |
| 16  | No certificado: foco/Esc de biblioteca; contraste AA y teclado integral pendientes                                                  |
| 17  | Parcial: proyecciones y saldo ajeno denegado; falta prueba Jefe completa                                                            |
| 18  | Implementado en pantallas nuevas: sin registro libre, anticipos, cumplido/corrección ni borrar; no auditado cada dato legado        |
| 19  | Parcial: preview y confirmación separada en ambas importaciones; no guardado definitivo de prueba                                   |
| 20  | Parcial: conteo real y número ausente a 0; falta campana y lectura completa                                                         |
| 21  | No medido: requiere prueba de usabilidad con persona sin experiencia                                                                |

## 5. Pendientes, motivos y desviaciones

No se declara el plano terminado. Faltan: nuevas invitaciones y gestión completa de cuentas; justificaciones; adjuntos firmados/subida; alertas de planificación/máximo; sustitutos; vigencias sin recalcular pasado; edición completa de ficha; filtros y formularios de catálogos; importación con plantilla Excel, errores descargables y preview obsoleto; calendario completo; batería SQL y QA de UX integral.

Son trabajo definido por el plano, no decisiones del dueño pendientes. No se deben disfrazar de huecos de especificación. SMTP propio sí depende de su configuración antes de invitar a todo el personal. La comprobación de autenticación real está prohibida por la instrucción actual; no se hizo.

No se implementó ninguna interpretación nueva para lo no definido. Hubo desviaciones de implementación documentadas arriba: wrappers/listados en vez de todas las vistas del contrato; mensajes genéricos donde se requieren parámetros; plantilla CSV; lógica de cálculos aún no certificada. Requieren corrección, no aprobación para inventar reglas.

Las cuentas no fueron borradas, desactivadas ni obligadas a registrarse otra vez. Cerrar registro libre no modifica su confirmación previa: la cuenta no confirmada permanece así. La prueba SQL no demuestra que esa cuenta supere los controles del proveedor de acceso.

## 6. Archivos, migraciones y dependencias

Migraciones aplicadas: 0012–0031 en drizzle/migrations (historial/cuentas, esquema aditivo, integridad/RLS, mapeo aprobado, lecturas/saldo, escrituras, aprobación, listas/detalles, baja/roles, archivos, asistencia, reportes, importación personal, privado/wrappers, validaciones, índices, importación timbres y correcciones). Journal/snapshots y tipos se regeneraron automáticamente. Ninguna tabla, columna ni fila fue borrada.

Aplicación: src/compartido/{componentes,datos,textos,utilidades}; src/modulos/{acceso,asistencia,catalogos,cuentas,indicadores-reportes,inicio,novedades,personal,solicitudes}/pantallas; rutas adaptadas y nuevas en src/routes; __root, styles.css, package.json, bun.lock, AGENTS.md, roadmap.md y este informe. Tipos/árbol de rutas son generados, no editados a mano. Los seis documentos originales permanecen exactos.

Retirados:

- src/components/sitap/{Agenda,CargaPersonal,PlanificacionVacaciones,ReemplazosVacaciones,Solicitudes,Tablero,ui}.tsx
- src/lib/{access,dashboard,indicadores,vacaciones,reemplazos,importar-personal,exportar,sitap}.ts y pruebas legacy dependientes.
- src/components/ui/chart.tsx, sin consumidores.
- Dependencias xlsx npm y recharts; ExcelJS 4.4.0 incorporado. jsPDF conservado.

### Respaldo interno conservado

| Tabla copia                | Filas | md5 M0                           |
| -------------------------- | ----: | -------------------------------- |
| asistencias_0              |   168 | 625d080f8d9a2baec0b7d9700e04f3a2 |
| empleados_0                |     9 | 7b6170b24043d65f5dd5c43fc6c6eb52 |
| historial_0                |   220 | 9df9a2cfa55dd1984db534f05fe1ec54 |
| horarios_0                 |     4 | 44b35f913b46ddb882355660cd5bb51c |
| novedades_0                |     3 | bb354a58415dc529f6c7f1d6c2098564 |
| planificacion_vacaciones_0 |     1 | bf4d0bb85ffc4f178bb8c638f6d0dfc1 |
| solicitudes_0              |     7 | 67e5d8b6117ffb73e6d9335034be69ff |
| user_roles_0               |     6 | 993150033a9b8ea03d86689b8677bbda |
| politicas_0                |    23 | 8a9783c0b335bf8d0ddb2da19c7b0198 |
| grants_0                   |   240 | 3a6b12efddde4ec708beffa7bf93dfd1 |
| funciones_0                |    15 | ef2d16cab4c34ae130b47cdaa5fd3510 |

BCL-020: Administración, administrativo, real; saldo No registrado. BCL-005/BCL-006: administrativo, Servicios Generales, ejemplo. BCL-001–008 se marcaron como ejemplo según aprobación y se conservaron. Exportación externa no realizada conforme a su decisión. Estos md5 son el manifiesto M0 consultado, no una prueba de reversión P23 ejecutada.

## 7. Revisión adicional contra la petición (19/11/2026, después de la entrega)

Se abrieron `/ingreso`, `/recuperar`, `/definir-contrasena` y una dirección inexistente a 1280×1800 y 360×800. Las 16 capturas (dos tamaños y clase de tema claro/oscuro) se inspeccionaron. Ninguna mostró desbordamiento horizontal. El enlace «¿Olvidó su contraseña?» llegó a `/recuperar` en los cuatro casos. No se enviaron formularios ni correos, ni se iniciaron sesiones.

**Tema:** la aplicación actual solo define una paleta en `:root`; no tiene una paleta `.dark` ni selector de tema. Añadir la clase oscura no cambia la apariencia. Por tanto, no hay un segundo tema implementado que se pueda certificar; las capturas iguales no demuestran compatibilidad con un tema oscuro.

Se intentaron además 16 destinos protegidos en ambos tamaños: panel, personal, importación de personal, asistencia, importación de timbres, catálogos, cuentas, Mi ficha, Mi equipo, Mis solicitudes, planificación, solicitudes, Por aprobar, novedades, agenda e indicadores/reportes. Los 32 intentos llegaron a `/ingreso` sin sesión. **Esto comprueba únicamente el rechazo sin sesión; no verifica las pantallas internas, sus datos ni un paso posterior dentro de cada módulo.** La prohibición del dueño de iniciar sesiones reales se conservó y no se eludió mediante una sesión fabricada en el navegador.

La petición original exige todo el plano, todas las pruebas y recorridos completos. La entrega no los satisface: siguen pendientes las funciones y QA de las secciones 1, 4 y 5. La revisión adicional no convierte esos pendientes en aprobados. No se modificó la aplicación ni la base de datos en esta revisión; solo se añadió esta evidencia al informe. No se publicó nada.
