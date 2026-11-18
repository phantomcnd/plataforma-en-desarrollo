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
      empleados: {
        Row: {
          cargo: string
          codigo: string
          correo: string | null
          created_at: string | null
          departamento: string
          estado: string
          fecha_ingreso: string
          horario_id: string | null
          id: string
          identificacion: string
          jefe_inmediato: string | null
          nombres: string
          regimen: string | null
          saldo_vacaciones: number | null
          tipo_personal: string
          updated_at: string | null
          usuario_id: string | null
        }
        Insert: {
          cargo: string
          codigo: string
          correo?: string | null
          created_at?: string | null
          departamento: string
          estado?: string
          fecha_ingreso: string
          horario_id?: string | null
          id?: string
          identificacion: string
          jefe_inmediato?: string | null
          nombres: string
          regimen?: string | null
          saldo_vacaciones?: number | null
          tipo_personal: string
          updated_at?: string | null
          usuario_id?: string | null
        }
        Update: {
          cargo?: string
          codigo?: string
          correo?: string | null
          created_at?: string | null
          departamento?: string
          estado?: string
          fecha_ingreso?: string
          horario_id?: string | null
          id?: string
          identificacion?: string
          jefe_inmediato?: string | null
          nombres?: string
          regimen?: string | null
          saldo_vacaciones?: number | null
          tipo_personal?: string
          updated_at?: string | null
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "empleados_horario_id_fkey"
            columns: ["horario_id"]
            isOneToOne: false
            referencedRelation: "horarios"
            referencedColumns: ["id"]
          },
        ]
      }
      historial: {
        Row: {
          accion: string
          anterior: Json | null
          creado: string | null
          id: number
          nuevo: Json | null
          registro_id: string | null
          tabla: string
          usuario: string | null
        }
        Insert: {
          accion: string
          anterior?: Json | null
          creado?: string | null
          id?: number
          nuevo?: Json | null
          registro_id?: string | null
          tabla: string
          usuario?: string | null
        }
        Update: {
          accion?: string
          anterior?: Json | null
          creado?: string | null
          id?: number
          nuevo?: Json | null
          registro_id?: string | null
          tabla?: string
          usuario?: string | null
        }
        Relationships: []
      }
      horarios: {
        Row: {
          almuerzo: boolean
          created_at: string | null
          hora_entrada: string
          hora_salida: string
          id: string
          nombre: string
          regimen: string
          tolerancia_min: number
        }
        Insert: {
          almuerzo?: boolean
          created_at?: string | null
          hora_entrada: string
          hora_salida: string
          id?: string
          nombre: string
          regimen?: string
          tolerancia_min?: number
        }
        Update: {
          almuerzo?: boolean
          created_at?: string | null
          hora_entrada?: string
          hora_salida?: string
          id?: string
          nombre?: string
          regimen?: string
          tolerancia_min?: number
        }
        Relationships: []
      }
      novedades: {
        Row: {
          created_at: string | null
          descripcion: string | null
          empleado_id: string
          estado: string
          fecha: string
          id: string
          justificada: boolean
          minutos: number
          tipo: string
        }
        Insert: {
          created_at?: string | null
          descripcion?: string | null
          empleado_id: string
          estado?: string
          fecha: string
          id?: string
          justificada?: boolean
          minutos?: number
          tipo: string
        }
        Update: {
          created_at?: string | null
          descripcion?: string | null
          empleado_id?: string
          estado?: string
          fecha?: string
          id?: string
          justificada?: boolean
          minutos?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "novedades_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
        ]
      }
      planificacion_vacaciones: {
        Row: {
          created_at: string
          dias: number
          empleado_id: string
          estado: string
          fin: string
          id: string
          inicio: string
          observaciones: string | null
          reemplazos: string[]
        }
        Insert: {
          created_at?: string
          dias?: number
          empleado_id: string
          estado?: string
          fin: string
          id?: string
          inicio: string
          observaciones?: string | null
          reemplazos?: string[]
        }
        Update: {
          created_at?: string
          dias?: number
          empleado_id?: string
          estado?: string
          fin?: string
          id?: string
          inicio?: string
          observaciones?: string | null
          reemplazos?: string[]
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
      solicitudes: {
        Row: {
          anticipo_vacaciones: boolean
          aprobador: string | null
          archivo_path: string | null
          categoria: string | null
          con_cargo_vacaciones: boolean
          created_at: string | null
          dias: number
          documento: string | null
          empleado_id: string
          estado: string
          fecha_solicitud: string
          fin: string
          id: string
          inicio: string
          minutos: number
          motivo: string | null
          planificacion_id: string | null
          saldo_descontado: boolean
          tipo: string
        }
        Insert: {
          anticipo_vacaciones?: boolean
          aprobador?: string | null
          archivo_path?: string | null
          categoria?: string | null
          con_cargo_vacaciones?: boolean
          created_at?: string | null
          dias?: number
          documento?: string | null
          empleado_id: string
          estado?: string
          fecha_solicitud?: string
          fin: string
          id?: string
          inicio: string
          minutos?: number
          motivo?: string | null
          planificacion_id?: string | null
          saldo_descontado?: boolean
          tipo: string
        }
        Update: {
          anticipo_vacaciones?: boolean
          aprobador?: string | null
          archivo_path?: string | null
          categoria?: string | null
          con_cargo_vacaciones?: boolean
          created_at?: string | null
          dias?: number
          documento?: string | null
          empleado_id?: string
          estado?: string
          fecha_solicitud?: string
          fin?: string
          id?: string
          inicio?: string
          minutos?: number
          motivo?: string | null
          planificacion_id?: string | null
          saldo_descontado?: boolean
          tipo?: string
        }
        Relationships: [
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
        ]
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
      asignar_usuario_sitap: {
        Args: {
          _empleado?: string
          _rol: Database["public"]["Enums"]["app_role"]
          _usuario: string
        }
        Returns: undefined
      }
      es_administrador: { Args: { _user_id: string }; Returns: boolean }
      es_empleado_propio: { Args: { _empleado: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      importar_colaboradores_sitap: { Args: { _filas: Json }; Returns: Json }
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
