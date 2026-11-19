# SITAP — Informe de tanda final, 19/11/2026

## Resultado y límites

Revisión adicional: se abrieron cinco rutas públicas y quince destinos protegidos a 1280×1800 y 360×800, sin iniciar sesiones. Las públicas no mostraron desbordamiento; recuperación llegó al paso siguiente. Todos los destinos protegidos terminaron en Ingreso. En escritorio aparecieron tres errores recuperables de renderizado/hidratación durante ese recorrido; no quedaron diagnosticados ni corregidos. No se verificaron las pantallas internas. El proyecto no define tema oscuro independiente. Los créditos disponibles se agotaron durante esta revisión; continuar los pendientes requiere créditos disponibles.

**Entrega parcial: no se certifica terminado todo el plano.** Se conservaron diseño, documentos, seis cuentas, roles y métodos de ingreso. No se publicó, no se crearon cuentas, no se cargó personal ni se registró ajuste de saldo. No se añadió ninguna barrera ni trigger sobre `auth`.

Las pruebas de base se hicieron con `BEGIN … ROLLBACK`, usando sesiones simuladas. No se inició sesión real. Las pantallas internas nuevas no tienen verificación autenticada de extremo a extremo: la prohibición de iniciar sesiones y crear cuentas se respetó. Las pruebas unitarias no reemplazan ese recorrido.

## 1. Implementación A–H

| Letra | Estado | Hecho y faltante |
|---|---|---|
| A | Parcial | Cuentas muestra Inactiva según su ficha; botón Desvincular con motivo. No hay acción separada de desactivar. **Invitar/reenvío/correos no implementados**: el plano pide Edge Function y esta aplicación exige funciones de TanStack; no se inventó otro flujo. El trigger de alta existente asigna Funcionario y no consume invitaciones; no se modificó porque auth está expresamente protegido. |
| B | Parcial | Tipo justificación ampliado, índice único parcial, validación de evento existente/no cubierto y plazo configurado; motivos para fechas pasadas. Mi asistencia ofrece eventos justificables y formulario con fecha/tipo fijos. Aprobación existente ya marca flags sin quitar minutos. No se ejecutó prueba integral de creación/aprobación; parámetros vacíos y horarios por revisar impiden un caso real sin configurar datos. |
| C | Parcial | Dos buckets privados, 10 MB, políticas INSERT/SELECT; sin políticas de edición/borrado. Subida compartida en solicitudes/novedades, visor y `url_adjunto` autenticada con URL de 60 s. **MIME a nivel bucket sigue sin configurar**: herramienta de buckets no expone allowed_mime_types. Navegador valida PDF/JPG/PNG, pero eso no certifica la restricción del almacenamiento. `respaldos` intacto. |
| D | Parcial | EXCLUDE gist confirmado en base y probado con INSERT forzado: 23P01; cero conflictos previos. Recalcular ruta y triggers de departamento/jefe, avisos Sin jefe. Buscar personas, catalogo_opciones, equipo_novedades con privado definer/public invoker. No duplicó linea_tiempo_solicitud: `detalle_solicitud.pasos` ya entrega equivalente. Alertas al abrir Inicio, clave estable, campana con lectura y sondeo visible. Ruta por pérdida de rol/baja aún no tiene QA integral. |
| E | Parcial | Selector de reemplazo usa candidatos_reemplazo; avisos de aprobación/anulación ya existían y no se rehicieron. Enlace plan→solicitud con fechas; trigger liga plan activo coincidente y detalle muestra vínculo. No se certificó recorrido autenticado ni aviso del reemplazo con datos nuevos. |
| F | Parcial | Plantillas ExcelJS de personal/timbres, resumen N/M, descarga Excel de filas originales con motivos, confirmación separada de actualización. Confirmar sigue revalidando en base. No se ejecutó importación definitiva. La previsualización puede marcar correcta una fila que guardar_funcionario rechaza; ese desfase preexistente no queda certificado. |
| G | Parcial | Edición completa de ficha con guardar_funcionario, selección de jefe por catálogo, horarios condicionales semanal/rotativo, vigente_desde en ambos y HORARIO_INCOMPLETO validado. **B4 histórico no resuelto**: cálculo actual usa horario/parámetros actuales; fecha guardada no demuestra no recalcular pasado. No se sustituyó por una simulación. |
| H | Parcial | /sin-ficha y /cuenta-inactiva, redirección /aprobaciones y /reportes; /configuracion y /auth ya redirigían. Splat conserva /personal_/$id hacia /personal/$id. 27 códigos existentes traducidos, detalle estructurado interpolado y fallbacks sin marcador. Rechazada usa X (único cambio visual). **El contrato dice 28 pero enumera 27**: no se inventó el vigésimo octavo. Guardas hacia nuevos avisos no se añadieron, pues mi_resumen devuelve ok aun sin ficha. |

### Equivalencias no duplicadas

- `linea_tiempo_solicitud`: equivalente en `detalle_solicitud.pasos`, nombre, fecha, motivo.
- Novedades reducidas ya salían en `listar_novedades`; se añadió equipo_novedades por su contrato de rango y paginación, con campos seguros.
- Avisos al reemplazo al aprobar/anular ya estaban en `privado.sitap_decidir`.
- Desvinculación servidor con motivo ya estaba en `vincular_cuenta_ficha`; se añadió la acción explícita en pantalla.

## 2. Pruebas SQL P1–P23

**No todas se ejecutaron.** Cada salida siguiente indica alcance; «No» no significa que pase. No se crearon usuarios de UUID fijo porque `user_roles.user_id` tiene FK a `auth.users`. Insertarlos requeriría crear cuentas o eludir integridad; ambas opciones se descartaron. No se reasignó ninguna de las seis cuentas para suplir Jefes.

| Prueba | Estado | Salida o motivo |
|---|---|---|
| P1 | Parcial | 6 cuentas × 20 tablas DELETE WHERE false: **120 → 42501**. UPDATE directo solicitudes denegado. No toda matriz anon/RPC/TRUNCATE. |
| P2 | Parcial | SELECT 6 cuentas × 21 tablas simulado; no matriz completa cuatro roles × S/I/U. No hay Jefe actual. |
| P3 | No | Jefe A/B bloqueado por FK de roles a auth.users y prohibición de crear cuentas/cambiar las seis. |
| P4 | Parcial | Funcionario detalle ajeno → SIN_PERMISO; saldo ajeno → SIN_PERMISO. |
| P5 | No | Sin Jefe simulado válido; no se eludió FK ni se cambió cuenta existente. |
| P6 | Parcial | Cinco no Administradores asignar_rol → SIN_PERMISO. Invitación no existe; Jefe no disponible. |
| P7 | Parcial | Funcionario sin ficha crear → SIN_FICHA. Sin prueba de inactivo creada. |
| P8 | No | No se ejecutaron todas las transiciones con fixtures. |
| P9 | No | Sin Jefe/fixtures; reruta no certificado por ciclo completo. |
| P10 | Parcial | Anular solicitud real con espacios, sin escribir → MOTIVO_REQUERIDO. |
| P11 | No | Concurrencia requiere conexiones separadas y fixture visible compartido; no se dejó fixture confirmado en producción. |
| P12 | No | No se creó ajuste inicial ni se sustituyó reloj de negocio para el caso enero/julio. |
| P13 | No | Parámetros y ajustes actuales vacíos; no se configuraron datos de producción para QA. |
| P14 | No | No batería semanal/rotativa; horarios existentes por revisión, ejemplos excluidos de asistencia. |
| P15 | No | Justificación/flags implementados pero sin prueba integral de cobertura y aprobación. |
| P16 | Parcial | Solapes previos: **0**. INSERT de copia forzada dentro de ROLLBACK → **23P01**. No toda combinación horas/días. |
| P17 | Parcial | 1710034065=true; 1710034066=false; 9 dígitos=false; provincia99=false; letras=false. No toda escritura de pasaporte/duplicado. |
| P18 | Parcial | Preview timbre inválido total 1, estado error, CUENTA_INACTIVA/FECHAS_INVALIDAS; conteo timbres idéntico. Sin lote 5000/confirmación. |
| P19 | No | No batería anulación/corrección de novedad. |
| P20 | Parcial | Último Administrador → ULTIMO_ADMINISTRADOR, sin cambiar rol. No baja/reactivación completa. |
| P21 | Parcial | Historial protegido en P1 y matriz de lectura; no rastro de cada escritura. |
| P22 | No | Políticas nuevas revisadas, sin simulación Jefe ni upload real. MIME bucket no cumplido. |
| P23 | No | No reversión completa de migraciones en copia restaurada. Se escribieron instrucciones de reversión, no se probaron. |

### Salidas resumidas literales

```text
P1 resultado 42501 casos 120
P6 resultado SIN_PERMISO casos 5
P4 detalle ajeno SIN_PERMISO
P4 saldo ajeno SIN_PERMISO
P7 sin ficha SIN_FICHA
P10 motivo vacio MOTIVO_REQUERIDO
P20 ultimo administrador ULTIMO_ADMINISTRADOR
P17 valida true; invalida false; nueve digitos false; provincia99 false; letras false
P18 preview timbres total 1; estado error; sin_escritura true
P16 INSERT forzado 23P01
HORARIO_INCOMPLETO: horario semanal con dias=[]
FECHAS_INVALIDAS: vigencia retroactiva
count y md5 idénticos en todas las tablas públicas
```

### Huellas comprobadas

En prueba de permisos se comparó inicio/final de todas las tablas públicas y se lanzó error si count o md5 diferían; no hubo diferencia. Esta comprobación **no es P23** ni demuestra que cada caso faltante se ejecutó. El archivo reproducible es `reports/sql/tanda-final-lecturas.sql`.

| Tabla | Filas | MD5 |
|---|---:|---|
| ajustes_saldo | 0 | d41d8cd98f00b204e9800998ecf8427e |
| asistencias | 168 | b8e0316f97d38ae0935b0c6e71f7d93a |
| avisos | 0 | d41d8cd98f00b204e9800998ecf8427e |
| departamentos | 5 | d5c6fc53e44ba90610eab5985a7086c4 |
| empleados | 9 | 9721ff74577b735d5bc68ab7ce5e1f2d |
| empleados_sensibles | 9 | ede80d7600b4fa9c479757483bc5d9fe |
| feriados | 0 | d41d8cd98f00b204e9800998ecf8427e |
| historial | 589 | f056c405f33ee6434ee1c0b096e0b087 |
| horarios | 4 | 404f35fd0f953d67e6666564ebebaaea |
| importaciones | 0 | d41d8cd98f00b204e9800998ecf8427e |
| invitaciones | 6 | 3398bf8998c4c64bd572a28f48abaefb |
| novedades | 3 | 8433449c6350116e7eb8d6b1ebeca536 |
| parametros | 0 | d41d8cd98f00b204e9800998ecf8427e |
| planificacion_vacaciones | 1 | d541750b71acccb7b771ad041f3e7fcb |
| regimenes | 0 | d41d8cd98f00b204e9800998ecf8427e |
| solicitud_pasos | 6 | 89aaf2b441d99479c8f7deddef023d3c |
| solicitudes | 7 | 09717a03940eb83b3615f1d7cc6005b3 |
| timbres | 321 | 555fd5553ab92bc15c7dae518cd6fad8 |
| tipos_novedad | 0 | d41d8cd98f00b204e9800998ecf8427e |
| tipos_permiso | 0 | d41d8cd98f00b204e9800998ecf8427e |
| user_roles | 6 | 11d4b302ccf1d9ed6f763f29203a20dd |

### Matriz de lectura real, sin exponer correos

Las cuentas 1–4 (TH) ven 1 ficha real, 1 sensible, 1 solicitud, 1 paso, 1 planificación, 5 departamentos, 4 horarios, 582 filas de historial y solo su propio rol. Invitaciones 0; timbres/novedades/avisos/ajustes/catálogos vacíos 0; legado asistencias 42501. Administrador puede ver ejemplos; Funcionario sin ficha no recibe fichas ajenas. Esta matriz no valida ingresar por Google ni sustituye P2 completo.

## 3. Pruebas frontend, grupos 1–9

```text
Test Files 6 passed (6)
Tests 88 passed (88)
contrato.test.ts 35
app-routing.test.tsx 1
tandaFinal.test.ts (utilidades) 15
tandaFinal.test.tsx (componentes) 11
invalidaciones.test.ts 21
arquitectura-tanda.test.ts 5
ESLint módulos/compartido: 0 errores, 2 advertencias
build OK
```

| Grupo | Estado | Alcance |
|---|---|---|
| 1 | Parcial | Códigos existentes, detalle saldo/cruce, fallback, red y desconocido. No todas las variantes con datos. |
| 2 | Parcial | Pruebas existentes menú/roles y coincidencia raíz; no todas las guardas/URL. |
| 3 | Parcial | Solo campos declarados, numérico vacío undefined; no todos los formularios/campo servidor. |
| 4 | Parcial | 403 utilizable, tramo 25 filas y accesibilidad tabla; no todos los filtros. |
| 5 | Implementado en TablaDatos | Temporizador 15 s y botón Reintentar probado; no todas las pantallas usan la tabla. |
| 6 | Parcial | 19 escrituras con invalidaciones y no recarga global; no todo ciclo de sesión. |
| 7 | Parcial | 300 líneas, sin consultas en pantallas, sin supabase fuera datos, sin signup, solo avisos sondea. No jsx-no-literals/knip completos. |
| 8 | Parcial | 10 MB/5000 filas, macros rechazadas, fórmulas texto, plantillas y ceros, MIME local. No confirma sin clic por recorrido real. |
| 9 | Parcial | jest-axe estados 5, tabla y formulario de motivo; no todos los componentes interactivos. |

Nuevas rutas públicas /sin-ficha y /cuenta-inactiva e ingreso: 1280×1800 y 360×800, seis capturas revisadas, sin overflow ni errores de página. No se iniciaron sesiones. Avisos de ESLint: dependencia alCambiar en Formulario y exportación valor en TablaDatos; el segundo es preexistente.

## 4. Security Advisor

Resultado final: **0 ERROR, 0 WARN, 1 INFO**. No se alcanzó literalmente cero hallazgos.

- INFO `RLS Enabled No Policy` en `public.asistencias`: histórico obsoleto, deliberadamente inaccesible y con lectura revocada. Añadir una política para silenciarlo abriría acceso innecesario; se conservó.
- El asesor no prueba MIME, aprobación, ausencia de filtración en todos los recorridos ni el correo; no se presenta como certificación total.

## 5. Criterios UX §9, uno por uno

| # | Estado | Evidencia o límite |
|---|---|---|
| 1 | Parcial | Nuevos textos españoles; no auditoría completa de textos antiguos/base. |
| 2 | Parcial | Nuevos textos centralizados; raíces y algunas piezas base tienen literales previos. |
| 3 | Parcial | Tabla con timeout probado; Inicio/Ficha/Detalle no todo el contrato. |
| 4 | Parcial | Interpolación estructurada; algunos errores SQL no envían detalle suficiente. |
| 5 | Parcial | Diseño conservado; no toda pantalla revisada por rol. |
| 6 | Parcial | Inicio conserva 3 tarjetas sin gráficos; no tarjetas específicas completas para 4 roles. |
| 7 | Parcial | Accesos existentes más Justificar desde eventos; sin prueba de tiempos/toques autenticada. |
| 8 | Parcial | Navega al detalle; frases específicas de siguiente etapa pendientes. |
| 9 | Parcial | Motivos existentes y Formulario común; no ciclo completo de baja/reactivación. |
| 10 | Parcial | Matriz de menú existente probada parcialmente; nuevas guardas no completas. |
| 11 | Implementado | 5 estados compartidos; Rechazada con cierre; ya_gozada sale de servidor. |
| 12 | Parcial | Pasos nombre/fecha/motivo existentes; faltan etapas omitidas/actuales completas. |
| 13 | Parcial | Preview existente; condicionales horas/días; sin todo flujo real. |
| 14 | Parcial | Público móvil verificado; internos no verificados con sesión. |
| 15 | Parcial | Formulario común con etiquetas/opcionales; no todo campo antiguo. |
| 16 | Parcial | jest-axe básico, no contraste/teclado integral. |
| 17 | Parcial | Recorte servidor existente/equipo nuevo; P5/P22 pendientes. |
| 18 | Parcial | No signup/anticipos nuevos; no auditoría completa visual. |
| 19 | Parcial | Preview y confirmación conservadas; no importación definitiva. |
| 20 | Parcial | Campana muestra número solo >0 y lectura; falta probar con avisos reales nuevos. |
| 21 | No | No prueba con persona sin experiencia ni sesión real. |

## 6. Seis cuentas: comparación inicio/final

Consulta a auth.users sin imprimir correos, orden de creación. **Todos los valores coinciden al inicio y al final con la línea base entregada, incluidos últimos ingresos.** No hubo nuevo ingreso por nuestra ejecución ni observado durante esta tanda.

| Cuenta | Providers | Confirmada | Último ingreso UTC exacto | Bloqueada/borrada | Rol |
|---|---|---|---|---|---|
| 1 | google | Sí | 2026-10-27 04:08:01.830188 | No/No | talento_humano |
| 2 | email | **No** | NULL | No/No | talento_humano |
| 3 | google | Sí | 2026-11-18 19:30:03.823776 | No/No | talento_humano |
| 4 | google | Sí | 2026-11-18 00:33:42.810095 | No/No | talento_humano |
| 5 | google | Sí | 2026-11-18 20:30:36.835156 | No/No | funcionario |
| 6 | email | Sí | 2026-11-18 23:10:37.013036 | No/No | administrador |

Huella agregada de providers/confirmación/último/bloqueo/borrado/rol: `7159bb51eb2a753b6516dfc9dd0857a4`, seis filas. **Es comprobación de conservación de acceso, no inicio de sesión probado.** La cuenta 2 sigue sin confirmar; no se cambió ni se prometió que pueda ingresar. mi_resumen simulado devuelve ok y sin ficha para las seis, pues actualmente no están vinculadas: ese resultado no demuestra acceso a una ficha propia.

## 7. Archivos, migraciones y pendientes

- Migraciones **0032–0037**, con instrucciones de reversión dentro de cada una; no ejecutadas como reversas. 0034 amplía CHECK de tipos, conservando valores/fila, pero sustituye el constraint anterior: no es adición literal del objeto aunque no destruye datos. Se declara esta desviación.
- Datos/UI: Formulario, Estado, Menu, CampanaAvisos, VisorAdjunto; datos adjuntos/avisos/plantillasExcel/invalidaciones; textos tandaFinal/plantillasErrores; pantallas Nueva/Detalle/Planificación/Asistencia/Novedades/Cuentas/Catálogos/Ficha/Importar/Inicio; EditarFicha; rutas avisos, splat y redirecciones; pruebas nuevas.
- Dependencias añadidas de QA: jest-axe, @types/jest-axe, @testing-library/user-event. No dependencia de negocio eliminada; no se añadió xlsx.
- Ningún archivo anterior eliminado de forma definitiva; se retiraron solo rutas temporales creadas en esta tanda para evitar duplicados.
- `docs/` y `src/styles.css` intactos. Ninguna migración modifica auth.users ni los roles actuales.
- Pendientes principales: invitaciones/correos/reenvío; MIME efectivo del bucket; B4 histórico; QA SQL completo y Jefes sin cuentas válidas; P11/P23; guardas/28.º código no definido; recorridos internos reales. No se inventaron alternativas ni se presentaron como terminados.