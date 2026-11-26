export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ajustes_saldo: {
        Row: {
          creado_en: string
          dias: number
          empleado_id: string
          es_ejemplo: boolean
          fecha_corte: string
          id: string
          motivo: string
          registrado_por: string | null
          solicitud_id: string | null
          tipo: string
        }
        Insert: {
          creado_en?: string
          dias: number
          empleado_id: string
          es_ejemplo?: boolean
          fecha_corte: string
          id?: string
          motivo: string
          registrado_por?: string | null
          solicitud_id?: string | null
          tipo: string
        }
        Update: {
          creado_en?: string
          dias?: number
          empleado_id?: string
          es_ejemplo?: boolean
          fecha_corte?: string
          id?: string
          motivo?: string
          registrado_por?: string | null
          solicitud_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "ajustes_saldo_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ajustes_saldo_solicitud_id_fkey"
            columns: ["solicitud_id"]
            isOneToOne: false
            referencedRelation: "solicitudes"
            referencedColumns: ["id"]
          },
        ]
      }
      aprobador_solicitudes_jefes: {
        Row: {
          actualizado_en: string
          actualizado_por: string | null
          empleado_id: string | null
          id: string
        }
        Insert: {
          actualizado_en?: string
          actualizado_por?: string | null
          empleado_id?: string | null
          id?: string
        }
        Update: {
          actualizado_en?: string
          actualizado_por?: string | null
          empleado_id?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aprobador_solicitudes_jefes_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
        ]
      }
      asistencias: {
        Row: {
          almuerzo_retorno: string | null
          almuerzo_salida: string | null
          corregido: boolean
          created_at: string | null
          empleado_id: string
          entrada_prog: string | null
          entrada_real: string | null
          estado: string
          fecha: string
          fuente: string
          id: string
          min_atraso: number
          min_no_trabajados: number
          min_salida_anticipada: number
          observaciones: string | null
          salida_prog: string | null
          salida_real: string | null
        }
        Insert: {
          almuerzo_retorno?: string | null
          almuerzo_salida?: string | null
          corregido?: boolean
          created_at?: string | null
          empleado_id: string
          entrada_prog?: string | null
          entrada_real?: string | null
          estado?: string
          fecha: string
          fuente?: string
          id?: string
          min_atraso?: number
          min_no_trabajados?: number
          min_salida_anticipada?: number
          observaciones?: string | null
          salida_prog?: string | null
          salida_real?: string | null
        }
        Update: {
          almuerzo_retorno?: string | null
          almuerzo_salida?: string | null
          corregido?: boolean
          created_at?: string | null
          empleado_id?: string
          entrada_prog?: string | null
          entrada_real?: string | null
          estado?: string
          fecha?: string
          fuente?: string
          id?: string
          min_atraso?: number
          min_no_trabajados?: number
          min_salida_anticipada?: number
          observaciones?: string | null
          salida_prog?: string | null
          salida_real?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asistencias_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos: {
        Row: {
          clave: string
          creado_en: string
          id: string
          leido_en: string | null
          params: Json
          solicitud_id: string | null
          tipo: string
          user_id: string
        }
        Insert: {
          clave: string
          creado_en?: string
          id?: string
          leido_en?: string | null
          params?: Json
          solicitud_id?: string | null
          tipo: string
          user_id: string
        }
        Update: {
          clave?: string
          creado_en?: string
          id?: string
          leido_en?: string | null
          params?: Json
          solicitud_id?: string | null
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_solicitud_id_fkey"
            columns: ["solicitud_id"]
            isOneToOne: false
            referencedRelation: "solicitudes"
            referencedColumns: ["id"]
          },
        ]
      }
      cargos: {
        Row: {
          activo: boolean
          id: string
          nombre: string
        }
        Insert: {
          activo?: boolean
          id?: string
          nombre: string
        }
        Update: {
          activo?: boolean
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      departamentos: {
        Row: {
          activo: boolean
          id: string
          jefe_id: string | null
          nombre: string
        }
        Insert: {
          activo?: boolean
          id?: string
          jefe_id?: string | null
          nombre: string
        }
        Update: {
          activo?: boolean
          id?: string
          jefe_id?: string | null
          nombre?: string
        }
        Relationships: [
          {
            foreignKeyName: "departamentos_jefe_id_fkey"
            columns: ["jefe_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
        ]
      }
      empleados: {
        Row: {
          activo: boolean
          cargo: string
          codigo: string
          correo: string | null
          created_at: string | null
          departamento: string
          departamento_id: string | null
          es_ejemplo: boolean
          estado: string
          fecha_baja: string | null
          fecha_ingreso: string
          fecha_reactivacion: string | null
          horario_id: string | null
          id: string
          identificacion: string
          jefe_inmediato: string | null
          motivo_baja: string | null
          nombres: string
          regimen: string | null
          regimen_id: string | null
          saldo_vacaciones: number | null
          tipo_personal: string
          updated_at: string | null
          usuario_id: string | null
          vigente_desde: string | null
        }
        Insert: {
          activo?: boolean
          cargo: string
          codigo: string
          correo?: string | null
          created_at?: string | null
          departamento: string
          departamento_id?: string | null
          es_ejemplo?: boolean
          estado?: string
          fecha_baja?: string | null
          fecha_ingreso: string
          fecha_reactivacion?: string | null
          horario_id?: string | null
          id?: string
          identificacion: string
          jefe_inmediato?: string | null
          motivo_baja?: string | null
          nombres: string
          regimen?: string | null
          regimen_id?: string | null
          saldo_vacaciones?: number | null
          tipo_personal: string
          updated_at?: string | null
          usuario_id?: string | null
          vigente_desde?: string | null
        }
        Update: {
          activo?: boolean
          cargo?: string
          codigo?: string
          correo?: string | null
          created_at?: string | null
          departamento?: string
          departamento_id?: string | null
          es_ejemplo?: boolean
          estado?: string
          fecha_baja?: string | null
          fecha_ingreso?: string
          fecha_reactivacion?: string | null
          horario_id?: string | null
          id?: string
          identificacion?: string
          jefe_inmediato?: string | null
          motivo_baja?: string | null
          nombres?: string
          regimen?: string | null
          regimen_id?: string | null
          saldo_vacaciones?: number | null
          tipo_personal?: string
          updated_at?: string | null
          usuario_id?: string | null
          vigente_desde?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "empleados_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "empleados_horario_id_fkey"
            columns: ["horario_id"]
            isOneToOne: false
            referencedRelation: "horarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "empleados_regimen_id_fkey"
            columns: ["regimen_id"]
            isOneToOne: false
            referencedRelation: "regimenes"
            referencedColumns: ["id"]
          },
        ]
      }
      empleados_sensibles: {
        Row: {
          correo: string | null
          documento: string
          empleado_id: string
          requiere_revision: boolean
          tipo_documento: string | null
        }
        Insert: {
          correo?: string | null
          documento: string
          empleado_id: string
          requiere_revision?: boolean
          tipo_documento?: string | null
        }
        Update: {
          correo?: string | null
          documento?: string
          empleado_id?: string
          requiere_revision?: boolean
          tipo_documento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "empleados_sensibles_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: true
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
        ]
      }
      feriados: {
        Row: {
          activo: boolean
          fecha: string
          id: string
          nombre: string
        }
        Insert: {
          activo?: boolean
          fecha: string
          id?: string
          nombre: string
        }
        Update: {
          activo?: boolean
          fecha?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      historial: {
        Row: {
          accion: string
          anterior: Json | null
          campos: string[] | null
          creado: string | null
          empleado_id: string | null
          id: number
          motivo: string | null
          nuevo: Json | null
          registro_id: string | null
          rol: Database["public"]["Enums"]["app_role"] | null
          tabla: string
          usuario: string | null
        }
        Insert: {
          accion: string
          anterior?: Json | null
          campos?: string[] | null
          creado?: string | null
          empleado_id?: string | null
          id?: number
          motivo?: string | null
          nuevo?: Json | null
          registro_id?: string | null
          rol?: Database["public"]["Enums"]["app_role"] | null
          tabla: string
          usuario?: string | null
        }
        Update: {
          accion?: string
          anterior?: Json | null
          campos?: string[] | null
          creado?: string | null
          empleado_id?: string | null
          id?: number
          motivo?: string | null
          nuevo?: Json | null
          registro_id?: string | null
          rol?: Database["public"]["Enums"]["app_role"] | null
          tabla?: string
          usuario?: string | null
        }
        Relationships: []
      }
      horarios: {
        Row: {
          activo: boolean
          almuerzo: boolean
          almuerzo_min: number | null
          clase: string
          created_at: string | null
          dias_semana: number[] | null
          fecha_inicio_ciclo: string | null
          hora_almuerzo: string | null
          hora_entrada: string
          hora_inicio: string | null
          hora_salida: string
          horas_descanso: number | null
          horas_turno: number | null
          id: string
          nombre: string
          regimen: string
          requiere_revision: boolean
          tolerancia_min: number
          vigente_desde: string | null
        }
        Insert: {
          activo?: boolean
          almuerzo?: boolean
          almuerzo_min?: number | null
          clase?: string
          created_at?: string | null
          dias_semana?: number[] | null
          fecha_inicio_ciclo?: string | null
          hora_almuerzo?: string | null
          hora_entrada: string
          hora_inicio?: string | null
          hora_salida: string
          horas_descanso?: number | null
          horas_turno?: number | null
          id?: string
          nombre: string
          regimen?: string
          requiere_revision?: boolean
          tolerancia_min?: number
          vigente_desde?: string | null
        }
        Update: {
          activo?: boolean
          almuerzo?: boolean
          almuerzo_min?: number | null
          clase?: string
          created_at?: string | null
          dias_semana?: number[] | null
          fecha_inicio_ciclo?: string | null
          hora_almuerzo?: string | null
          hora_entrada?: string
          hora_inicio?: string | null
          hora_salida?: string
          horas_descanso?: number | null
          horas_turno?: number | null
          id?: string
          nombre?: string
          regimen?: string
          requiere_revision?: boolean
          tolerancia_min?: number
          vigente_desde?: string | null
        }
        Relationships: []
      }
      importaciones: {
        Row: {
          aplicadas: number | null
          archivo: string | null
          creado_en: string | null
          creado_por: string | null
          id: string
          omitidas: number | null
          recibidas: number | null
          resumen: Json | null
          tipo: string
        }
        Insert: {
          aplicadas?: number | null
          archivo?: string | null
          creado_en?: string | null
          creado_por?: string | null
          id?: string
          omitidas?: number | null
          recibidas?: number | null
          resumen?: Json | null
          tipo: string
        }
        Update: {
          aplicadas?: number | null
          archivo?: string | null
          creado_en?: string | null
          creado_por?: string | null
          id?: string
          omitidas?: number | null
          recibidas?: number | null
          resumen?: Json | null
          tipo?: string
        }
        Relationships: []
      }
      invitaciones: {
        Row: {
          activa: boolean
          confirmada_al_migrar: boolean | null
          correo: string
          creado_en: string
          empleado_id: string | null
          estado: string
          existente: boolean
          id: string
          invitado_por: string | null
          metodos: string[] | null
          rol: Database["public"]["Enums"]["app_role"]
          user_id: string | null
        }
        Insert: {
          activa?: boolean
          confirmada_al_migrar?: boolean | null
          correo: string
          creado_en?: string
          empleado_id?: string | null
          estado?: string
          existente?: boolean
          id?: string
          invitado_por?: string | null
          metodos?: string[] | null
          rol: Database["public"]["Enums"]["app_role"]
          user_id?: string | null
        }
        Update: {
          activa?: boolean
          confirmada_al_migrar?: boolean | null
          correo?: string
          creado_en?: string
          empleado_id?: string | null
          estado?: string
          existente?: boolean
          id?: string
          invitado_por?: string | null
          metodos?: string[] | null
          rol?: Database["public"]["Enums"]["app_role"]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitaciones_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
        ]
      }
      novedades: {
        Row: {
          adjunto_path: string | null
          corrige_a: string | null
          created_at: string | null
          descripcion: string | null
          empleado_id: string
          es_ejemplo: boolean
          estado: string
          fecha: string
          fecha_desde: string | null
          fecha_hasta: string | null
          id: string
          justificada: boolean
          minutos: number
          registrado_por: string | null
          tipo: string
          tipo_novedad_id: string | null
        }
        Insert: {
          adjunto_path?: string | null
          corrige_a?: string | null
          created_at?: string | null
          descripcion?: string | null
          empleado_id: string
          es_ejemplo?: boolean
          estado?: string
          fecha: string
          fecha_desde?: string | null
          fecha_hasta?: string | null
          id?: string
          justificada?: boolean
          minutos?: number
          registrado_por?: string | null
          tipo: string
          tipo_novedad_id?: string | null
        }
        Update: {
          adjunto_path?: string | null
          corrige_a?: string | null
          created_at?: string | null
          descripcion?: string | null
          empleado_id?: string
          es_ejemplo?: boolean
          estado?: string
          fecha?: string
          fecha_desde?: string | null
          fecha_hasta?: string | null
          id?: string
          justificada?: boolean
          minutos?: number
          registrado_por?: string | null
          tipo?: string
          tipo_novedad_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "novedades_corrige_a_fkey"
            columns: ["corrige_a"]
            isOneToOne: false
            referencedRelation: "novedades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "novedades_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "novedades_tipo_novedad_id_fkey"
            columns: ["tipo_novedad_id"]
            isOneToOne: false
            referencedRelation: "tipos_novedad"
            referencedColumns: ["id"]
          },
        ]
      }
      parametros: {
        Row: {
          clave: string
          valor: number | null
          vigente_desde: string
        }
        Insert: {
          clave: string
          valor?: number | null
          vigente_desde?: string
        }
        Update: {
          clave?: string
          valor?: number | null
          vigente_desde?: string
        }
        Relationships: []
      }
      planificacion_vacaciones: {
        Row: {
          created_at: string
          dias: number
          empleado_id: string
          es_ejemplo: boolean
          estado: string
          estado_v2: string | null
          fecha_desde: string | null
          fecha_hasta: string | null
          fin: string
          id: string
          inicio: string
          motivo_anulacion: string | null
          nota: string | null
          observaciones: string | null
          reemplazos: string[]
          registrado_por: string | null
        }
        Insert: {
          created_at?: string
          dias?: number
          empleado_id: string
          es_ejemplo?: boolean
          estado?: string
          estado_v2?: string | null
          fecha_desde?: string | null
          fecha_hasta?: string | null
          fin: string
          id?: string
          inicio: string
          motivo_anulacion?: string | null
          nota?: string | null
          observaciones?: string | null
          reemplazos?: string[]
          registrado_por?: string | null
        }
        Update: {
          created_at?: string
          dias?: number
          empleado_id?: string
          es_ejemplo?: boolean
          estado?: string
          estado_v2?: string | null
          fecha_desde?: string | null
          fecha_hasta?: string | null
          fin?: string
          id?: string
          inicio?: string
          motivo_anulacion?: string | null
          nota?: string | null
          observaciones?: string | null
          reemplazos?: string[]
          registrado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "planificacion_vacaciones_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
        ]
      }
      regimenes: {
        Row: {
          activo: boolean
          dias_vacaciones_mes: number
          id: string
          nombre: string
        }
        Insert: {
          activo?: boolean
          dias_vacaciones_mes: number
          id?: string
          nombre: string
        }
        Update: {
          activo?: boolean
          dias_vacaciones_mes?: number
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      solicitud_pasos: {
        Row: {
          como_suplente: boolean
          decidido_en: string
          decidido_por: string | null
          decision: string
          empleado_id: string | null
          es_ejemplo: boolean
          etapa: string
          id: string
          motivo: string | null
          rol: Database["public"]["Enums"]["app_role"] | null
          solicitud_id: string
        }
        Insert: {
          como_suplente?: boolean
          decidido_en?: string
          decidido_por?: string | null
          decision: string
          empleado_id?: string | null
          es_ejemplo?: boolean
          etapa: string
          id?: string
          motivo?: string | null
          rol?: Database["public"]["Enums"]["app_role"] | null
          solicitud_id: string
        }
        Update: {
          como_suplente?: boolean
          decidido_en?: string
          decidido_por?: string | null
          decision?: string
          empleado_id?: string | null
          es_ejemplo?: boolean
          etapa?: string
          id?: string
          motivo?: string | null
          rol?: Database["public"]["Enums"]["app_role"] | null
          solicitud_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitud_pasos_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitud_pasos_solicitud_id_fkey"
            columns: ["solicitud_id"]
            isOneToOne: false
            referencedRelation: "solicitudes"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitudes: {
        Row: {
          adjunto_path: string | null
          anticipo_vacaciones: boolean
          aprobador: string | null
          aprobador_jefes_id: string | null
          archivo_path: string | null
          cantidad: number | null
          categoria: string | null
          con_cargo_vacaciones: boolean
          created_at: string | null
          departamento_id: string | null
          descuenta_vacaciones: boolean
          destino: string | null
          dias: number
          dias_descuento: number
          documento: string | null
          empleado_id: string
          es_ejemplo: boolean
          estado: string
          estado_v2: string | null
          fecha_desde: string | null
          fecha_hasta: string | null
          fecha_solicitud: string
          fin: string
          hora_desde: string | null
          hora_hasta: string | null
          id: string
          inicio: string
          justifica: string | null
          minutos: number
          motivo: string | null
          motivo_resolucion: string | null
          numero: string
          planificacion_id: string | null
          rango: unknown
          reemplazo_id: string | null
          registrado_por: string | null
          requiere_primera: boolean
          saldo_descontado: boolean
          sin_jefe: boolean
          tipo: string
          tipo_permiso_id: string | null
          unidad: string | null
        }
        Insert: {
          adjunto_path?: string | null
          anticipo_vacaciones?: boolean
          aprobador?: string | null
          aprobador_jefes_id?: string | null
          archivo_path?: string | null
          cantidad?: number | null
          categoria?: string | null
          con_cargo_vacaciones?: boolean
          created_at?: string | null
          departamento_id?: string | null
          descuenta_vacaciones?: boolean
          destino?: string | null
          dias?: number
          dias_descuento?: number
          documento?: string | null
          empleado_id: string
          es_ejemplo?: boolean
          estado?: string
          estado_v2?: string | null
          fecha_desde?: string | null
          fecha_hasta?: string | null
          fecha_solicitud?: string
          fin: string
          hora_desde?: string | null
          hora_hasta?: string | null
          id?: string
          inicio: string
          justifica?: string | null
          minutos?: number
          motivo?: string | null
          motivo_resolucion?: string | null
          numero?: string
          planificacion_id?: string | null
          rango?: unknown
          reemplazo_id?: string | null
          registrado_por?: string | null
          requiere_primera?: boolean
          saldo_descontado?: boolean
          sin_jefe?: boolean
          tipo: string
          tipo_permiso_id?: string | null
          unidad?: string | null
        }
        Update: {
          adjunto_path?: string | null
          anticipo_vacaciones?: boolean
          aprobador?: string | null
          aprobador_jefes_id?: string | null
          archivo_path?: string | null
          cantidad?: number | null
          categoria?: string | null
          con_cargo_vacaciones?: boolean
          created_at?: string | null
          departamento_id?: string | null
          descuenta_vacaciones?: boolean
          destino?: string | null
          dias?: number
          dias_descuento?: number
          documento?: string | null
          empleado_id?: string
          es_ejemplo?: boolean
          estado?: string
          estado_v2?: string | null
          fecha_desde?: string | null
          fecha_hasta?: string | null
          fecha_solicitud?: string
          fin?: string
          hora_desde?: string | null
          hora_hasta?: string | null
          id?: string
          inicio?: string
          justifica?: string | null
          minutos?: number
          motivo?: string | null
          motivo_resolucion?: string | null
          numero?: string
          planificacion_id?: string | null
          rango?: unknown
          reemplazo_id?: string | null
          registrado_por?: string | null
          requiere_primera?: boolean
          saldo_descontado?: boolean
          sin_jefe?: boolean
          tipo?: string
          tipo_permiso_id?: string | null
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "solicitudes_aprobador_jefes_id_fkey"
            columns: ["aprobador_jefes_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_planificacion_id_fkey"
            columns: ["planificacion_id"]
            isOneToOne: false
            referencedRelation: "planificacion_vacaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_reemplazo_id_fkey"
            columns: ["reemplazo_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_tipo_permiso_id_fkey"
            columns: ["tipo_permiso_id"]
            isOneToOne: false
            referencedRelation: "tipos_permiso"
            referencedColumns: ["id"]
          },
        ]
      }
      timbres: {
        Row: {
          anulado: boolean
          anulado_en: string | null
          anulado_por: string | null
          empleado_id: string
          es_ejemplo: boolean
          fecha: string
          id: string
          importacion_id: string | null
          momento: string
          motivo: string | null
          motivo_anulacion: string | null
          origen: string
          registrado_por: string | null
          tipo: string
        }
        Insert: {
          anulado?: boolean
          anulado_en?: string | null
          anulado_por?: string | null
          empleado_id: string
          es_ejemplo?: boolean
          fecha: string
          id?: string
          importacion_id?: string | null
          momento: string
          motivo?: string | null
          motivo_anulacion?: string | null
          origen: string
          registrado_por?: string | null
          tipo: string
        }
        Update: {
          anulado?: boolean
          anulado_en?: string | null
          anulado_por?: string | null
          empleado_id?: string
          es_ejemplo?: boolean
          fecha?: string
          id?: string
          importacion_id?: string | null
          momento?: string
          motivo?: string | null
          motivo_anulacion?: string | null
          origen?: string
          registrado_por?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "timbres_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timbres_importacion_id_fkey"
            columns: ["importacion_id"]
            isOneToOne: false
            referencedRelation: "importaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      tipos_novedad: {
        Row: {
          activo: boolean
          id: string
          nombre: string
        }
        Insert: {
          activo?: boolean
          id?: string
          nombre: string
        }
        Update: {
          activo?: boolean
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      tipos_permiso: {
        Row: {
          activo: boolean
          ambito: string
          descripcion: string | null
          descuenta_vacaciones: boolean
          id: string
          maximo: number | null
          nombre: string
          requiere_respaldo: boolean
          unidad: string
        }
        Insert: {
          activo?: boolean
          ambito: string
          descripcion?: string | null
          descuenta_vacaciones?: boolean
          id?: string
          maximo?: number | null
          nombre: string
          requiere_respaldo?: boolean
          unidad: string
        }
        Update: {
          activo?: boolean
          ambito?: string
          descripcion?: string | null
          descuenta_vacaciones?: boolean
          id?: string
          maximo?: number | null
          nombre?: string
          requiere_respaldo?: boolean
          unidad?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      agenda_mes: { Args: { p_desde: string; p_hasta: string }; Returns: Json }
      anular_solicitud: {
        Args: { p_motivo: string; p_solicitud_id: string }
        Returns: Json
      }
      anular_timbre: {
        Args: { p_motivo: string; p_timbre_id: string }
        Returns: undefined
      }
      aprobar_solicitud: {
        Args: { p_comentario?: string; p_solicitud_id: string }
        Returns: Json
      }
      asignar_rol: {
        Args: {
          p_motivo: string
          p_rol: Database["public"]["Enums"]["app_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      asignar_usuario_sitap: {
        Args: {
          _empleado?: string
          _rol: Database["public"]["Enums"]["app_role"]
          _usuario: string
        }
        Returns: undefined
      }
      asistencia_detalle: {
        Args: {
          p_departamento_id?: string
          p_desde: string
          p_desplazamiento?: number
          p_empleado_id?: string
          p_hasta: string
          p_limite?: number
          p_solo_novedades?: boolean
        }
        Returns: Json
      }
      asistencia_periodo: {
        Args: {
          p_desde: string
          p_desplazamiento?: number
          p_empleado_id?: string
          p_hasta: string
          p_limite?: number
        }
        Returns: Json
      }
      avisos_pendientes: { Args: never; Returns: Json }
      bandeja_aprobacion: {
        Args: {
          p_desplazamiento?: number
          p_incluir_suplencia?: boolean
          p_limite?: number
        }
        Returns: Json
      }
      buscar_personas: {
        Args: {
          p_ambito?: string
          p_buscar?: string
          p_desplazamiento?: number
          p_empleado_id?: string
          p_limite?: number
        }
        Returns: Json
      }
      candidatos_reemplazo: { Args: { p_empleado_id?: string }; Returns: Json }
      catalogo_opciones: {
        Args: {
          p_catalogo: string
          p_desplazamiento?: number
          p_limite?: number
        }
        Returns: Json
      }
      cobertura_asistencia: {
        Args: { p_departamento_id?: string }
        Returns: Json
      }
      configuracion_aprobador_jefes: { Args: never; Returns: Json }
      configurar_aprobador_jefes: {
        Args: { p_empleado_id?: string }
        Returns: Json
      }
      confirmar_importacion_personal:
        | {
            Args: {
              p_archivo?: string
              p_filas: Json
              p_huella: string
              p_sobrescribir_existentes?: boolean
            }
            Returns: Json
          }
        | {
            Args: {
              p_archivo?: string
              p_filas: Json
              p_sobrescribir_existentes?: boolean
            }
            Returns: Json
          }
      confirmar_importacion_saldos: {
        Args: { p_archivo?: string; p_fecha_corte: string; p_filas: Json }
        Returns: Json
      }
      confirmar_importacion_timbres: {
        Args: { p_archivo?: string; p_filas: Json }
        Returns: Json
      }
      crear_solicitud: {
        Args: {
          p_adjunto_path?: string
          p_destino?: string
          p_empleado_id?: string
          p_fecha_desde: string
          p_fecha_hasta: string
          p_hora_desde?: string
          p_hora_hasta?: string
          p_justifica?: string
          p_motivo?: string
          p_reemplazo_id?: string
          p_tipo: string
          p_tipo_permiso_id?: string
        }
        Returns: Json
      }
      dar_baja_funcionario: {
        Args: { p_empleado_id: string; p_fecha_baja?: string; p_motivo: string }
        Returns: undefined
      }
      cancelar_invitacion: {
        Args: { p_invitacion_id: string; p_motivo: string }
        Returns: Json
      }
      detalle_solicitud: { Args: { p_solicitud_id: string }; Returns: Json }
      documentos_expediente: { Args: { p_empleado_id: string }; Returns: Json }
      eliminar_funcionario: {
        Args: { p_empleado_id: string; p_motivo: string }
        Returns: string[]
      }
      equipo_novedades: {
        Args: {
          p_desde: string
          p_desplazamiento?: number
          p_hasta: string
          p_limite?: number
        }
        Returns: Json
      }
      es_administrador: { Args: { _user_id: string }; Returns: boolean }
      es_empleado_propio: { Args: { _empleado: string }; Returns: boolean }
      eventos_justificables: {
        Args: {
          p_desde: string
          p_desplazamiento?: number
          p_empleado_id?: string
          p_hasta: string
          p_limite?: number
        }
        Returns: Json
      }
      ficha_personal: { Args: { p_empleado_id?: string }; Returns: Json }
      flujo_aprobacion: { Args: never; Returns: Json }
      generar_alertas: { Args: never; Returns: Json }
      guardar_catalogo: {
        Args: { p_catalogo: string; p_datos: Json }
        Returns: Json
      }
      guardar_funcionario: {
        Args: { p_datos: Json; p_empleado_id?: string }
        Returns: Json
      }
      guardar_planificacion: {
        Args: {
          p_anular?: boolean
          p_empleado_id?: string
          p_fecha_desde: string
          p_fecha_hasta: string
          p_id?: string
          p_motivo?: string
          p_nota?: string
        }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      historial_expediente: {
        Args: {
          p_desplazamiento?: number
          p_empleado_id: string
          p_limite?: number
        }
        Returns: Json
      }
      importar_colaboradores_sitap: { Args: { _filas: Json }; Returns: Json }
      indicadores: {
        Args: { p_departamento_id?: string; p_desde: string; p_hasta: string }
        Returns: Json
      }
      invitar_cuenta: {
        Args: {
          p_correo: string
          p_empleado_id?: string
          p_rol: Database["public"]["Enums"]["app_role"]
        }
        Returns: Json
      }
      listar_catalogo: {
        Args: {
          p_catalogo: string
          p_desplazamiento?: number
          p_limite?: number
        }
        Returns: Json
      }
      listar_cuentas: {
        Args: {
          p_buscar?: string
          p_desplazamiento?: number
          p_limite?: number
        }
        Returns: Json
      }
      listar_novedades: {
        Args: {
          p_desplazamiento?: number
          p_empleado_id?: string
          p_limite?: number
          p_mostrar_ejemplo?: boolean
        }
        Returns: Json
      }
      listar_personal: {
        Args: {
          p_buscar?: string
          p_departamento_id?: string
          p_desplazamiento?: number
          p_estado?: string
          p_limite?: number
          p_mostrar_ejemplo?: boolean
        }
        Returns: Json
      }
      listar_planificacion: {
        Args: {
          p_desplazamiento?: number
          p_limite?: number
          p_mostrar_ejemplo?: boolean
          p_propias?: boolean
        }
        Returns: Json
      }
      listar_solicitudes: {
        Args: {
          p_desplazamiento?: number
          p_estado?: string
          p_limite?: number
          p_mostrar_ejemplo?: boolean
          p_propias?: boolean
          p_tipo?: string
        }
        Returns: Json
      }
      listar_timbres: {
        Args: {
          p_desplazamiento?: number
          p_empleado_id?: string
          p_limite?: number
          p_mostrar_ejemplo?: boolean
        }
        Returns: Json
      }
      listar_usuarios_sitap: {
        Args: never
        Returns: {
          correo: string
          empleado: string
          nombre: string
          rol: string
          usuario: string
        }[]
      }
      marcaciones_hoy: { Args: never; Returns: Json }
      marcar_aviso_leido: { Args: { p_aviso_id: string }; Returns: undefined }
      marcar_timbre: { Args: never; Returns: Json }
      mi_resumen: { Args: never; Returns: Json }
      mover_a_departamento: {
        Args: {
          p_como_jefe?: boolean
          p_departamento_id: string
          p_empleado_id: string
        }
        Returns: Json
      }
      persona_por_documento: { Args: { p_documento: string }; Returns: Json }
      previsualizar_importacion_personal: {
        Args: { p_filas: Json }
        Returns: Json
      }
      previsualizar_importacion_saldos: {
        Args: { p_fecha_corte: string; p_filas: Json }
        Returns: Json
      }
      previsualizar_importacion_timbres: {
        Args: { p_filas: Json }
        Returns: Json
      }
      previsualizar_solicitud: {
        Args: {
          p_empleado_id?: string
          p_fecha_desde: string
          p_fecha_hasta: string
          p_tipo: string
        }
        Returns: Json
      }
      previsualizar_solicitud_completa: {
        Args: {
          p_empleado_id?: string
          p_fecha_desde: string
          p_fecha_hasta: string
          p_hora_desde?: string
          p_hora_hasta?: string
          p_tipo: string
          p_tipo_permiso_id?: string
        }
        Returns: Json
      }
      reactivar_funcionario: {
        Args: { p_empleado_id: string; p_motivo: string }
        Returns: undefined
      }
      rechazar_solicitud: {
        Args: { p_motivo: string; p_solicitud_id: string }
        Returns: Json
      }
      registrar_ajuste_saldo: {
        Args: {
          p_dias: number
          p_empleado_id: string
          p_fecha_corte: string
          p_motivo: string
          p_solicitud_id?: string
          p_tipo: string
        }
        Returns: string
      }
      registrar_novedad: {
        Args: {
          p_adjunto_path?: string
          p_corrige_a?: string
          p_descripcion: string
          p_empleado_id: string
          p_fecha_desde: string
          p_fecha_hasta?: string
          p_tipo_novedad_id: string
        }
        Returns: string
      }
      registrar_timbre_manual: {
        Args: {
          p_empleado_id: string
          p_momento: string
          p_motivo: string
          p_tipo: string
        }
        Returns: string
      }
      reporte_asistencia: {
        Args: {
          p_departamento_id?: string
          p_desde: string
          p_desplazamiento?: number
          p_empleado_id?: string
          p_hasta: string
          p_justificado?: string
          p_limite?: number
          p_solo_novedades?: boolean
        }
        Returns: Json
      }
      reporte_asistencia_anterior_0074: {
        Args: {
          p_desde: string
          p_desplazamiento?: number
          p_hasta: string
          p_limite?: number
        }
        Returns: Json
      }
      reporte_general: {
        Args: {
          p_departamento_id?: string
          p_desde: string
          p_empleado_id?: string
          p_hasta: string
        }
        Returns: Json
      }
      reporte_general_anterior_0074: {
        Args: { p_departamento_id?: string; p_desde: string; p_hasta: string }
        Returns: Json
      }
      reporte_indicadores: {
        Args: {
          p_departamento_id?: string
          p_desde: string
          p_desplazamiento?: number
          p_empleado_id?: string
          p_hasta: string
          p_limite?: number
        }
        Returns: Json
      }
      reporte_indicadores_anterior_0074: {
        Args: {
          p_desde: string
          p_desplazamiento?: number
          p_hasta: string
          p_limite?: number
        }
        Returns: Json
      }
      reporte_nomina: {
        Args: {
          p_cargo?: string
          p_departamento_id?: string
          p_desplazamiento?: number
          p_empleado_id?: string
          p_estado?: string
          p_horario_id?: string
          p_ingreso_desde?: string
          p_ingreso_hasta?: string
          p_limite?: number
          p_regimen_id?: string
          p_tipo_personal?: string
        }
        Returns: Json
      }
      reporte_nomina_anterior_0074: {
        Args: { p_desplazamiento?: number; p_limite?: number }
        Returns: Json
      }
      reporte_novedades: {
        Args: {
          p_departamento_id?: string
          p_desde?: string
          p_desplazamiento?: number
          p_empleado_id?: string
          p_estado?: string
          p_hasta?: string
          p_limite?: number
          p_tipo_novedad_id?: string
        }
        Returns: Json
      }
      reporte_novedades_anterior_0074: {
        Args: { p_desplazamiento?: number; p_limite?: number }
        Returns: Json
      }
      reporte_solicitudes: {
        Args: {
          p_departamento_id?: string
          p_desde?: string
          p_desplazamiento?: number
          p_empleado_id?: string
          p_estado?: string
          p_hasta?: string
          p_limite?: number
          p_tipo?: string
          p_tipo_permiso_id?: string
        }
        Returns: Json
      }
      reporte_solicitudes_anterior_0074: {
        Args: { p_desplazamiento?: number; p_limite?: number }
        Returns: Json
      }
      saldo_vacaciones: { Args: { p_funcionario_id?: string }; Returns: Json }
      sitap_acciones: { Args: { p_id: string }; Returns: string[] }
      sitap_activa: { Args: never; Returns: boolean }
      sitap_aprobador_jefes: {
        Args: { p_solicitud_id: string }
        Returns: boolean
      }
      sitap_asignado_aprobador_jefes: {
        Args: { p_solicitud_id: string }
        Returns: boolean
      }
      sitap_cedula_valida: { Args: { p: string }; Returns: boolean }
      sitap_decidir: {
        Args: { p_accion: string; p_motivo?: string; p_solicitud_id: string }
        Returns: Json
      }
      sitap_es_aprobador_jefes: { Args: never; Returns: boolean }
      sitap_exigir: { Args: { p_th?: boolean }; Returns: undefined }
      sitap_ficha: { Args: never; Returns: string }
      sitap_jefe: { Args: { p_id: string }; Returns: boolean }
      sitap_rol: {
        Args: never
        Returns: Database["public"]["Enums"]["app_role"]
      }
      sitap_th: { Args: never; Returns: boolean }
      sitap_visible: { Args: { p_id: string }; Returns: boolean }
      vincular_cuenta_ficha: {
        Args: { p_empleado_id: string; p_motivo: string; p_user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "talento_humano" | "jefe" | "funcionario" | "administrador"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["talento_humano", "jefe", "funcionario", "administrador"],
    },
  },
} as const
