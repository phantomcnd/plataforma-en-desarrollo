# Mejora integral de SITAP

- [x] Tanda final: completar pendientes alcanzables A–H sin rediseño ni tocar seis cuentas; informe parcial 0032–0037.
- [x] Tanda final: 88 pruebas frontend, QA SQL parcial revertido, asesor 1 INFO justificado, cuentas idénticas.
- [x] Tanda final: informe por letras, 21 criterios UX, P1–P23 y límites explícitos; no publicar.
- [ ] Bloqueado: invitaciones/correos requieren resolver contrato Edge Function frente al servidor actual y alta sin tocar auth.
- [ ] Bloqueado: MIME del bucket no expuesto por herramientas; no certificar restricciones por validación del navegador.
- [ ] Bloqueado: QA Jefe con UUID fijo incompatible con FK a auth.users y prohibición de crear/cambiar cuentas; P11/P23 sin entorno aislado.
- [ ] Pendiente no certificado: B4 histórico y pruebas integrales restantes; detalle en reports/SITAP-TANDA-FINAL.md.

- [x] Pulido visual: marco, ingreso, KPI, estados, tablas y formularios recuperados desde c1f4bc5; CSS/textos/datos intactos; 36 pruebas y capturas públicas verificadas. Cuenta de ejemplo desactivada: verificación interna limitada a errores y ventanas, sin modificarla.

- [x] Incorporar carga masiva Excel/CSV de colaboradores con plantilla, validación y vista previa; conservar UUIDs y campos no informados, sin ejecutar importación definitiva.
- [x] Verificar 31 pruebas, lectura autenticada del Excel adjunto, errores, vista previa CSV, plantilla y pantalla móvil; guardado definitivo no ejecutado por restricción del usuario.
- [x] Asignar múltiples reemplazos al registrar o editar planificación; verificar guardado, recarga, cambio de colaboradores y rechazo de autorreemplazo con sesión TH.
- [x] Registrar planificación y alertas de cumplimiento de vacaciones (aviso 7 días antes, inicio vencido y confirmación pendiente).
- [x] Controlar saldo disponible con reservas y tramitar anticipos con aprobación y descuento automático.
- [x] Verificar 18 pruebas y flujo autenticado TH: planificación, bloqueo de exceso, anticipo, aprobación y cancelación; retirar registros temporales y restaurar saldo.
- [x] Renovar diseño, navegación y visualización de todos los módulos.
- [x] Unificar indicadores reales, filtros, alertas y calendario interactivo.
- [x] Completar exportación Excel/PDF y corregir errores funcionales.
- [x] Implementar roles seguros con vinculación explícita de cuentas; jefes revisan todas las solicitudes.
- [x] Verificar 14 pruebas, navegación autenticada de módulos, filtros, calendario y guardado de acceso; preservar datos.
- [x] Paso 1: rol Administrador, «Cuentas y roles» y «Catálogos».
- [x] Fase 0: documentos de reglas y guía en docs/.
- [ ] Reconstrucción aprobada: modelo y reglas del plano, sin borrar datos ni cambiar roles existentes.
- [x] Registrar y verificar las seis cuentas existentes como invitadas y activas antes de cerrar el registro libre; roles, métodos y confirmación intactos (6/6).
- [x] Migrar departamentos y tipos «servicios» aprobados; ajustes de saldo: 0.
- [ ] Reconstruir pantallas, datos, textos e importaciones según los seis documentos, que permanecen intactos.
- [ ] Ejecutar QA del plano y simulación revertida de las seis cuentas; entregar evidencia y asesor de seguridad.
- [x] Entregar informe de seis puntos con evidencia y lista explícita de lo incompleto; no publicar.
- [ ] Cierre no certificado: faltan invitaciones nuevas, justificaciones, adjuntos, alertas completas, historial de vigencias y QA P1–P23 integral. Detalle en informe; no considerar la reconstrucción terminada.
