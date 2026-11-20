// Mensajes de validación de los formularios (se muestran bajo el campo, en trato de «usted»).
export const validacion = {
  obligatorio: "Complete este dato.",
  elegir: "Elija una opción.",
  elegirPlaceholder: "Elija una opción",
  sinOpciones: "Todavía no hay opciones. Agréguelas primero en Catálogos.",
  correo:
    "Escriba un correo válido, sin tildes, sin la letra ñ y sin espacios. Por ejemplo: nombre@dominio.com.",
  nombres: "Escriba el nombre completo, solo con letras.",
  cedula: "La cédula debe tener 10 números y ser válida. Revise que no falte ni sobre ninguno.",
  pasaporte: "El pasaporte debe tener entre 8 y 20 letras o números, sin espacios.",
  fecha: "Escriba una fecha válida.",
  fechaRango: "Esta fecha no puede ser anterior a la fecha de inicio.",
  horaRango: "Esta hora debe ser posterior a la hora de inicio.",
  numero: "Escriba un número válido.",
  numeroNegativo: "Escriba un número igual o mayor que cero.",
  motivoCorto: "Explique el motivo con al menos 10 caracteres.",
  largo: "Este dato es demasiado largo. Acórtelo.",
  revise: "Revise los datos marcados.",
} as const;
