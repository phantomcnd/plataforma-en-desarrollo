import { expect, it } from 'vitest';
import { candidatosReemplazo } from './reemplazos';
it('selecciona colaboradores activos distintos de quien sale de vacaciones', () => {
  expect(candidatosReemplazo([{id:'titular',estado:'activo'},{id:'reemplazo',estado:'activo'},{id:'inactivo',estado:'inactivo'}],'titular')).toEqual([{id:'reemplazo',estado:'activo'}]);
});