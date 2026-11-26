export const errores = {
  SIN_PERMISO:
    "No tiene permiso para hacer esto. Si cree que debería poder, comuníquese con el Administrador del sistema.",
  SIN_FICHA:
    "Su cuenta todavía no está vinculada a su ficha. Comuníquese con Talento Humano o con el Administrador del sistema.",
  CUENTA_INACTIVA:
    "Su cuenta todavía no está activada o fue desactivada. Pida al Administrador que la active con su correo.",
  SALDO_INSUFICIENTE:
    "Está pidiendo más días que los disponibles. Reduzca los días o cambie las fechas.",
  CRUCE_FECHAS:
    "Las fechas se cruzan con otra solicitud. Cambie las fechas o espere a que la otra solicitud sea resuelta.",
  AUTOAPROBACION:
    "No puede decidir esta solicitud en este paso. El visto bueno propio solo aplica a una jefatura con rol Talento Humano después de la revisión designada.",
  ESTADO_INVALIDO:
    "Esta solicitud ya no se puede cambiar. Actualice la pantalla para ver su estado actual.",
  MOTIVO_REQUERIDO: "Escriba el motivo para continuar. Debe tener al menos 10 caracteres.",
  RESPALDO_REQUERIDO:
    "Este tipo de permiso necesita un documento de respaldo. Adjunte un PDF, JPG o PNG de hasta 10 MB y vuelva a enviar.",
  DOCUMENTO_DUPLICADO: "Ya existe una persona con ese documento. Revise el número o abra su ficha.",
  CEDULA_INVALIDA: "La cédula debe tener 10 números. Revise que no falte ni sobre ninguno.",
  FUERA_DE_CATALOGO:
    "La opción no existe en la lista. Elija una opción de la lista o agréguela en «Ajustes del sistema».",
  SIN_APROBADOR:
    "Su solicitud quedó pendiente porque no hay otra persona que pueda aprobarla. Talento Humano y el Administrador pueden verla.",
  APROBADOR_JEFES_NO_CONFIGURADO:
    "No está configurada la persona que revisa primero las solicitudes de jefaturas. Talento Humano puede elegirla en «Flujo de aprobación».",
  APROBADOR_JEFES_INVALIDO:
    "Elija una persona activa, con ficha y cuenta habilitada, que no tenga rol Jefe ni dirija un departamento.",
  MAXIMO_EXCEDIDO:
    "Este tipo de permiso supera el máximo por solicitud. Reduzca las fechas o elija otro tipo.",
  SIN_DIAS_LABORABLES:
    "Las fechas elegidas solo incluyen fines de semana o feriados. Elija al menos un día laborable.",
  FECHAS_INVALIDAS: "Las fechas u horas no son correctas. Revise el inicio y el fin.",
  CAMPO_REQUERIDO: "Falta completar un dato obligatorio. Complételo para continuar.",
  REEMPLAZO_INVALIDO:
    "La persona no puede ser su reemplazo. Elija otra persona de su departamento.",
  JORNADA_COMPLETA:
    "Hoy ya registró las cuatro marcas. Si falta o sobra alguna, pida a Talento Humano que la corrija.",
  MARCACION_REPETIDA:
    "Se acaba de registrar una marca. Espere un minuto antes de intentar otra para evitar duplicados.",
  TIMBRE_DUPLICADO: "Ya existe este timbre. Revise el dato antes de agregar otro.",
  ULTIMO_ADMINISTRADOR:
    "No se puede quitar el rol al último Administrador. Asigne primero ese rol a otra cuenta.",
  CORREO_DUPLICADO:
    "Ese correo ya está registrado para otra persona. Revise que esté bien escrito o escriba otro.",
  DATO_INVALIDO: "El dato no tiene el formato esperado. Revise cómo está escrito.",
  VISTA_OBSOLETA:
    "Los datos cambiaron mientras revisaba el archivo, por eso no se guardó nada. Revise la nueva vista previa y confirme otra vez.",
  PLANTILLA_INVALIDA:
    "Este archivo no es la plantilla. Descargue la plantilla, llénela sin cambiar sus columnas y vuelva a subirla.",
  ACCESO_NO_CREADO:
    "No se pudo crear el acceso. Presione «Guardar cambios» de nuevo para reintentarlo.",
  ACCESO_CORREO_INVALIDO:
    "El correo no es válido para crear la cuenta. Revise que no tenga tildes, la letra ñ ni espacios y corríjalo en «Editar ficha».",
  ELIMINAR_CON_CUENTA:
    "Esta persona ya tiene una cuenta en uso, por eso no se puede eliminar. Use «Dar de baja».",
  ELIMINAR_CON_HISTORIAL:
    "Esta persona ya tiene movimientos (solicitudes, timbres, novedades u otros), por eso no se puede eliminar. Use «Dar de baja».",
  INVITACION_NO_CANCELABLE:
    "Esta invitación ya no está pendiente o corresponde a una ficha. Actualice la lista y use la acción de esa persona.",
  ACCESO_SIN_LLAVE:
    "Este servidor no tiene la llave de administración (SUPABASE_SERVICE_ROLE_KEY), por eso no puede crear cuentas. Avise al Administrador del sistema.",
  ACCESO_NO_DISPONIBLE:
    "El acceso no se pudo crear por un problema del servidor. Avise al Administrador del sistema.",
  ARCHIVO_INVALIDO: "El archivo debe ser PDF, JPG o PNG de hasta 10 MB.",
  SESION_VENCIDA: "Su sesión terminó. Ingrese de nuevo para continuar.",
  SALDO_NO_CONFIGURADO:
    "Todavía no se puede calcular el saldo de vacaciones: falta un dato de configuración en «Vacaciones y asistencia» o la tasa mensual del régimen. Avise a Talento Humano.",
  ALMUERZO_FUERA_DE_JORNADA:
    "El almuerzo debe quedar dentro de la jornada: la salida al almuerzo después del ingreso y el regreso antes de la salida.",
  VINCULO_SIN_INGRESO:
    "Esta cuenta todavía no ha ingresado al sistema por primera vez. Podrá vincularla con una ficha cuando ingrese.",
  VINCULO_FICHA_INACTIVA:
    "Esa ficha está dada de baja. Elija una ficha activa o reactive primero a la persona.",
  VINCULO_FICHA_OCUPADA:
    "Esa ficha ya tiene otra cuenta. Una ficha solo puede tener una cuenta: primero use «Quitar ficha» en la otra cuenta.",
  ROL_SIN_INGRESO:
    "Esta persona todavía no ha ingresado al sistema por primera vez. Podrá cambiarle el rol cuando ingrese.",
  ROL_JEFE_EN_FLUJO:
    "El rol Jefe no se da aquí. Para que alguien sea jefe, nómbrelo en «Flujo de aprobación».",
  ROL_CUENTA_INACTIVA:
    "La cuenta está desactivada, así que no se le puede dar este rol. Actívela primero.",
  ROL_SIN_FICHA:
    "Para ser Talento Humano la cuenta debe estar vinculada a una ficha activa; si no, la persona no puede usar el sistema ni recibe avisos. Primero pulse «Vincular con ficha».",
  ULTIMO_TALENTO_HUMANO:
    "Debe quedar al menos una cuenta activa de Talento Humano. Asigne ese rol a otra persona o active otra cuenta antes de continuar.",
  JEFE_SIN_CUENTA:
    "Esta persona todavía no tiene cuenta para ingresar, así que no podría aprobar. Créele el acceso desde su ficha.",
  JEFE_SIN_INGRESO:
    "Esta persona todavía no ha ingresado al sistema por primera vez. Podrá ser jefe cuando ingrese.",
  JEFE_CUENTA_INACTIVA:
    "La cuenta de esta persona está desactivada, así que no podría aprobar. Pida al Administrador que la active en «Cuentas y roles».",
  JEFE_ROL_GESTION:
    "Esta cuenta no puede ser jefe de un departamento. Elija una persona activa con rol Funcionario, Jefe o Talento Humano.",
  ANTES_DE_HORA:
    "Esta marca todavía no está habilitada. Revise la hora indicada en la tarjeta de Asistencia.",
  DIA_SIN_JORNADA:
    "Hoy no tiene una jornada programada. No registre una marca desde esta tarjeta; si cree que es un error, avise a Talento Humano.",
  HORARIO_ALMUERZO_INCOMPLETO:
    "Su horario no tiene bien definida la hora de almuerzo. No se puede registrar la salida ni el regreso hasta que Talento Humano lo actualice.",
  HORARIO_SEMANAL_INCOMPLETO:
    "Su horario semanal está incompleto o pendiente de revisión. Talento Humano debe corregirlo antes de registrar asistencia.",
  HORARIO_NO_VIGENTE:
    "Su horario todavía no está vigente. No registre asistencia desde esta tarjeta; consulte la fecha de inicio con Talento Humano.",
  HORARIO_NOCTURNO_NO_SOPORTADO:
    "Su horario cruza la medianoche y esta tarjeta aún no puede registrar ese turno con seguridad. Talento Humano debe revisar las marcas del turno.",
  VALIDACION_ASISTENCIA_NO_DISPONIBLE:
    "La validación de horario todavía no está activa en el sistema. No registre asistencia desde esta tarjeta; comuníquese con Talento Humano.",
  HORARIO_ALMUERZO_PENDIENTE:
    "El horario no define correctamente el almuerzo. Las marcas de salida y regreso pueden quedar pendientes; Talento Humano debe corregir el horario.",
  ERROR_ASISTENCIA: "No se pudo cargar la asistencia. Revise su conexión y vuelva a intentar.",
  FECHA_PASADA:
    "No puede pedir con fechas que ya pasaron. Si necesita justificar un día, use Justificar desde Mi asistencia.",
  SALDO_YA_NO_ALCANZA:
    "La persona ya no tiene saldo suficiente para estos días: su saldo cambió después de que la pidió. Rechácela con el motivo para que pida de nuevo.",
  JUSTIFICACION_FUERA_DE_PLAZO:
    "Ya pasó el plazo para justificar ese día. Comuníquese con Talento Humano para que la registre.",
  NADA_QUE_JUSTIFICAR:
    "Ese día no tiene un atraso, una falta ni una salida anticipada por justificar. Revise la fecha y el motivo elegidos.",
  JUSTIFICACION_EN_TRAMITE:
    "Ese día ya tiene una justificación en trámite o aprobada. Espere su resultado.",
  HORARIO_INCOMPLETO:
    "El horario no tiene definidos sus días de trabajo. Talento Humano debe completarlo en «Ajustes del sistema», «Horarios».",
  YA_EXISTE:
    "Ya existe un registro con ese nombre o esa fecha. Revise la lista antes de agregar otro.",
  ERROR_CONEXION: "No se pudo cargar la información. Revise su conexión y presione Reintentar.",
  /** Solo al guardar: la respuesta no llegó, así que el cambio pudo quedar hecho. No sirve para errores de carga. */
  ERROR_CONEXION_GUARDADO:
    "No recibimos confirmación del sistema. Antes de intentarlo de nuevo, revise si el cambio quedó guardado.",
  ERROR_DESCONOCIDO:
    "No pudimos completar esta acción. Intente de nuevo; si sigue igual, avise a Talento Humano.",
} as const;
