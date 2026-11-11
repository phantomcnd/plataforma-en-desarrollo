import { describe, expect, it } from 'vitest';
import { accionesPermitidas } from './access';
describe('permisos por rol', () => {
  it('jefe revisa una solicitud pendiente', () => expect(accionesPermitidas('jefe','pendiente')).toEqual(['aprobado_jefe','correccion','rechazado']));
  it('jefe no hace la verificación final de TH', () => expect(accionesPermitidas('jefe','aprobado_jefe')).toEqual([]));
  it('funcionario solo puede cancelar su solicitud pendiente', () => expect(accionesPermitidas('funcionario','pendiente')).toEqual(['cancelado']));
  it('TH verifica una solicitud aprobada por jefe', () => expect(accionesPermitidas('talento_humano','aprobado_jefe')).toEqual(['aprobado','rechazado']));
});
