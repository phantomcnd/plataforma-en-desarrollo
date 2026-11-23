// Textos de «Flujo de aprobación»: quién aprueba las solicitudes de cada departamento y cómo cambiarlo.
export const flujo = {
  pasos: {
    titulo: "Así se aprueba una solicitud de permiso o vacaciones",
    uno: "La persona pide",
    unoAyuda: "Desde «Mis solicitudes».",
    dos: "Aprueba el jefe de su departamento",
    dosAyuda:
      "Primera aprobación. Si el departamento no tiene jefe, o quien pide es el jefe, pasa directo al paso 3.",
    tres: "Aprueba Talento Humano",
    tresAyuda: "Aprobación final. La da cualquiera de estas personas:",
    nadie: "Nadie tiene todavía el rol Talento Humano.",
  },
  tablero: "Departamentos",
  tableroAyuda:
    "Arrastre a una persona a otro departamento para cambiarla, o al lugar de «Jefe» para que apruebe ese departamento. Si no puede arrastrar, use el botón «Mover».",
  buscar: "Buscar persona",
  buscarAyuda: "Escriba parte del nombre o del código.",
  jefe: "Jefe",
  sinJefe: "Sin jefe: las solicitudes van directo a Talento Humano.",
  soltarJefe: "Suelte aquí a una persona con rol Jefe",
  personas: "Personas ({n})",
  vacio: "Nadie en este departamento.",
  sinDepartamento: "Sin departamento",
  rolJefe: "Rol Jefe",
  mover: "Mover",
  moverA: "Mover a {nombre}",
  destino: "Departamento",
  comoJefe: "Que sea el jefe de ese departamento",
  confirmarMover: "¿Mover a {nombre} al departamento {departamento}?",
  confirmarJefe: "¿Hacer a {nombre} jefe de {departamento}?",
  confirmarQuitarJefe:
    "¿Quitar a {nombre} como jefe de {departamento}? El departamento quedará sin jefe.",
  avisoRuta: "Las solicitudes que esperan la primera aprobación pasarán al nuevo jefe.",
  avisoMover:
    "Si la persona dirige un departamento y la cambia de departamento, deja de ser su jefe. Las solicitudes que esperan la primera aprobación pasarán al nuevo jefe.",
  dejaDeDirigir: "Dejará de ser jefe de: {departamentos}.",
  si: "Sí, cambiar",
  hecho: "Listo: {nombre} quedó en {departamento}.",
  hechoJefe: "Listo: {nombre} es jefe de {departamento}.",
  necesitaRol:
    "{nombre} no tiene el rol Jefe. Pida al Administrador que se lo dé en «Cuentas y roles» y vuelva a intentarlo.",
  mismo: "{nombre} ya está ahí.",
} as const;
