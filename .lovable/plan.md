# Paso 1 — Rol Administrador, «Cuentas y roles» y «Catálogos»

## Lo que ya revisé en la base real
- La cuenta **admin@admin.com** existe, está confirmada, es de correo y contraseña (no Google) y hoy tiene el rol **Funcionario**. Cumple las condiciones de F.
- Hoy hay 6 cuentas: 4 con Talento Humano y 2 con Funcionario. Ninguna tiene dos roles ni le falta rol.
- La tabla de roles solo impide repetir el mismo rol dos veces; todavía no impide dos roles distintos.
- Los cambios de vinculación con una ficha ya quedan en el historial, porque modifican la ficha. Los cambios de rol **no** quedan registrados hoy.
- Los respaldos adjuntos tienen tres reglas solo para Talento Humano (leer, subir y borrar), además de las reglas para lo propio.

## 1. Base de datos y servidor

**Migración 1 (solo esto):** agregar el valor `administrador` al tipo de rol.

**Migración 2:**
1. **Un solo rol por cuenta:** regla de unicidad sobre la cuenta en la tabla de roles. Los datos actuales ya la cumplen, así que no cambia ningún rol.
2. **Permisos completos del Administrador:** cambiar la función central `has_role` para que, cuando se pregunte por Talento Humano o por Jefe, también responda «sí» si la cuenta es Administrador. Así cada regla, función y validación que hoy usa `has_role(..., 'talento_humano')` o `has_role(..., 'jefe')` acepta también al Administrador, sin reescribir sus condiciones ni el flujo. Esto cubre:
   - Reglas de acceso «TH full» en: asistencias, empleados, historial, horarios, novedades, solicitudes; «TH administra planificacion».
   - Reglas que aceptan al Jefe: lectura de asistencias, empleados, horarios, novedades, planificación y solicitudes; «Jefe revisa solicitudes».
   - Reglas de respaldos: «TH lee respaldos», «TH sube respaldos», «TH borra respaldos».
   - Funciones y validaciones: `validar_revision_solicitud`, `validar_saldo_vacaciones`, `importar_colaboradores_sitap`.
   - Lo propio (`es_empleado_propio`) no cambia: el Administrador solo lo usa si su cuenta está vinculada a una ficha.
3. **Solo el Administrador gestiona cuentas:** nueva función de apoyo `es_administrador`, y cambio en `listar_usuarios_sitap` y `asignar_usuario_sitap` para que comprueben solo el rol Administrador (consultando la tabla directamente, no `has_role`). A cualquier otro rol le responden: «Esta acción es solo del Administrador.»
4. **Último Administrador:** en `asignar_usuario_sitap`, si la cuenta es la única con rol Administrador y se le asigna otro rol, se rechaza con «Debe quedar al menos un Administrador.» La protección de Talento Humano queda igual.
5. **Rastro:** `asignar_usuario_sitap` dejará de borrar y volver a crear el rol: lo **actualizará** en el mismo registro. Se agrega a la tabla de roles el mismo registro automático de historial que ya usan las demás tablas, que guarda quién (cuenta que actúa), cuándo, valor anterior y valor nuevo. Las vinculaciones siguen registrándose en el historial de la ficha (antes y después de la cuenta vinculada).
6. **Designar Administrador:** volver a comprobar que admin@admin.com existe, está confirmada y es de correo; solo entonces cambiar su rol de Funcionario a Administrador. Si algo no coincide, no cambia nada y le aviso. Ninguna otra cuenta cambia.

## 2. Código de la aplicación
- `src/lib/access.ts`: rol nuevo `administrador` con etiqueta «Administrador»; se calcula `esAdmin`; `esTH` pasa a ser verdadero para Talento Humano **y** Administrador (así todas las pantallas que hoy usan `esTH` funcionan sin tocarlas una por una). En las acciones de aprobación, el Administrador recibe las mismas que Talento Humano (que ya incluyen las del Jefe).
- `src/lib/access.test.ts`: pruebas nuevas: el Administrador tiene las acciones de TH, y su etiqueta.
- Nueva pantalla `cuentas.tsx` («Cuentas y roles»): se mueve tal cual la tabla de cuentas.
- Nueva pantalla `catalogos.tsx` («Catálogos»): se mueven tal cual horarios, tolerancias y «Nuevo horario».
- `configuracion.tsx`: queda como redirección a «Catálogos», para no romper enlaces guardados.
- Menú (`route.tsx`): reemplazar la entrada «Usuarios y configuración» por las dos nuevas.

## 3. Pantallas
| Rol | Menú |
|---|---|
| Administrador | Todo el menú actual + «Cuentas y roles» + «Catálogos» |
| Talento Humano | Todo el menú actual + «Catálogos» |
| Jefe / Funcionario | Menú actual, sin ninguna de las dos |

- **Cuentas y roles:** lista de cuentas, selector de rol (ahora con «Administrador») y selector de ficha vinculada, igual que hoy. Texto: «Las cuentas nuevas ingresan como funcionario sin datos hasta su vinculación. Cada cuenta tiene un solo rol.» Mensajes de error del servidor tal cual.
- **Catálogos:** igual a la sección actual de horarios y tolerancias.
- **Entrar sin permiso:** se muestra «Esta pantalla es solo del Administrador.» o «Esta pantalla es solo de Talento Humano o del Administrador.», sin cargar datos. El servidor rechaza igualmente.
- El encabezado muestra «Administrador».

## 4. Riesgos y dudas
- **Riesgo bajo con datos:** la regla de un solo rol se crea sobre datos que ya la cumplen; si alguien añadiera un segundo rol antes de aplicarla, la migración falla sin cambiar nada.
- La cuenta admin@admin.com no tiene ficha vinculada, así que no verá «lo propio» hasta que se vincule.
- El Administrador, igual que Talento Humano hoy, puede hacer la verificación final y también la revisión del jefe. No cambio esa regla.
- Cómo lo verificaré sin tocar cuentas reales: consultas de solo lectura a la base (roles, reglas, funciones), pruebas del código, y revisar pantallas con la sesión de admin@admin.com solo si usted la habilita en la vista previa; no crearé cuentas de prueba ni cambiaré roles.

**Preguntas:**
1. ¿Le parece bien el cambio central (que la comprobación de TH/Jefe acepte al Administrador) o prefiere que cada regla nombre al Administrador una por una? El resultado es el mismo; lo segundo es más largo pero se lee explícito tabla por tabla.
2. ¿Talento Humano debe seguir pudiendo leer en el historial los registros de cambios de rol, o solo el Administrador?
3. ¿Puedo dejar la dirección antigua «configuración» llevando a «Catálogos», o prefiere eliminarla del todo?
