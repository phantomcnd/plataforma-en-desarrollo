export const plantillasErrores: Record<string, string> = {
  SALDO_INSUFICIENTE:
    "Está pidiendo {n} días y tiene {m} disponibles. Pida {m} días o menos, o cambie las fechas.",
  CRUCE_FECHAS:
    "Las fechas se cruzan con su {tipo} {numero} del {desde} al {hasta}. Cambie las fechas o espere a que esa solicitud sea resuelta.",
  ESTADO_INVALIDO:
    "Esta solicitud ya no se puede cambiar: ahora está «{estado}». Actualice la pantalla para ver su estado actual.",
  DOCUMENTO_DUPLICADO:
    "Ya existe una persona con ese documento: {nombre} ({codigo}). Revise el número o abra su ficha.",
  FUERA_DE_CATALOGO:
    "«{valor}» no existe en {catalogo}. Elija una opción de la lista o agréguela en «Ajustes del sistema».",
  MAXIMO_EXCEDIDO:
    "Este tipo de permiso permite como máximo {max} {unidad} por solicitud. Reduzca las fechas o elija otro tipo.",
  CAMPO_REQUERIDO: "Falta completar «{campo}». Complételo para continuar.",
  VINCULO_FICHA_OCUPADA:
    "Esa ficha ya tiene la cuenta {correo}. Una ficha solo puede tener una cuenta: primero use «Quitar ficha» en esa otra cuenta.",
  REEMPLAZO_INVALIDO:
    "{nombre} no puede ser su reemplazo en esas fechas. Elija a otra persona de su departamento.",
  TIMBRE_DUPLICADO:
    "Ya existe un timbre de {tipo} para {nombre} a las {hora}. Revise el registro antes de agregar otro.",
  FECHA_PASADA:
    "No puede pedir {tipo} con fechas que ya pasaron. Si necesita justificar un día, use «Justificar» desde Mi asistencia.",
  JUSTIFICACION_FUERA_DE_PLAZO:
    "Ya pasó el plazo para justificar ese día: se puede hasta {n} días después. Comuníquese con Talento Humano para que la registre.",
  ANTES_DE_HORA: "Esta marca todavía no corresponde. Podrá registrarla desde las {hora}.",
  HORARIO_INCOMPLETO:
    "El horario «{horario}» no tiene definidos sus días de trabajo. Talento Humano debe completarlo en «Ajustes del sistema», «Horarios».",
};
