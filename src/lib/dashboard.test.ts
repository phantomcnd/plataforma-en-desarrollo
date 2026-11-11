import { describe, expect, it } from 'vitest';
import { intersecta } from './dashboard';
describe('filtros de solicitudes', () => {
  it('incluye vacaciones que cruzan el período', () => expect(intersecta('2026-10-25T05:00:00Z','2026-11-03T05:00:00Z','2026-11-01','2026-11-30')).toBe(true));
});

describe('fecha institucional', () => {
  it('incluye vacaciones según la fecha de Ecuador, no UTC', () => expect(intersecta('2026-11-02T02:00:00Z','2026-11-02T03:00:00Z','2026-11-01','2026-11-01')).toBe(true));
});
