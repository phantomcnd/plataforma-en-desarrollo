import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
export type Rol = 'administrador' | 'talento_humano' | 'jefe' | 'funcionario';
export const rolLabel: Record<Rol, string> = { administrador: 'Administrador', talento_humano: 'Talento Humano', jefe: 'Jefe', funcionario: 'Funcionario' };
export function accionesPermitidas(rol: Rol, estado: string): string[] {
  if (rol === 'funcionario') return ['pendiente', 'correccion'].includes(estado) ? ['cancelado'] : [];
  if (['pendiente', 'correccion'].includes(estado)) return ['aprobado_jefe', 'correccion', 'rechazado'];
  if (rol === 'jefe') return [];
  if (estado === 'aprobado_jefe') return ['aprobado', 'rechazado'];
  return estado === 'aprobado' ? ['cumplido', 'cancelado'] : [];
}
export function useAccess() {
  return useQuery({ queryKey: ['access'], queryFn: async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error('Sesión no disponible');
    const { data, error } = await supabase.from('user_roles').select('role').eq('user_id', auth.user.id);
    if (error) throw error;
    const roles = data?.map(r => r.role) ?? [];
    const rol: Rol = roles.includes('administrador') ? 'administrador' : roles.includes('talento_humano') ? 'talento_humano' : roles.includes('jefe') ? 'jefe' : 'funcionario';
    const esAdmin = rol === 'administrador';
    return { rol, userId: auth.user.id, esAdmin, esTH: esAdmin || rol === 'talento_humano' };
  }});
}
