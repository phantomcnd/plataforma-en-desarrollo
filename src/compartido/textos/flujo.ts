// Textos de «Flujo de aprobación»: quién aprueba las solicitudes de cada departamento y cómo cambiarlo.
export const flujo = {
  pasos: {
    titulo: "Así se aprueba una solicitud de permiso o vacaciones",
    uno: "La persona pide",
    unoAyuda: "Desde «Mis solicitudes».",
    dos: "Primera aprobación",
    dosAyuda:
      "Personal: aprueba el jefe del departamento. Si solicita una persona con rol Jefe, aprueba el funcionario encargado que se indica abajo. Si no hay jefe asignado, las solicitudes del resto del personal pasan directo a la aprobación final.",
    tres: "Aprueba Talento Humano o el Administrador",
    tresAyuda: "Aprobación final. La da cualquiera de estas personas:",
    nadie: "Nadie tiene todavía el rol Talento Humano.",
    comoCambiar:
      "El rol Talento Humano lo da el Administrador en «Cuentas y roles» → «Cambiar rol». La persona debe haber ingresado al sistema y tener su ficha vinculada.",
    soloAdmin: "El rol Talento Humano lo cambia el Administrador en «Cuentas y roles».",
    irCuentas: "Ir a Cuentas y roles",
  },
  tablero: "Departamentos",
  solicitudJefe:
    "Como Jefe, su solicitud primero la revisa el funcionario encargado de las solicitudes de jefes y después pasa a Talento Humano o al Administrador.",
  aprobadorJefesTitulo: "Funcionario encargado de solicitudes de jefes",
  aprobadorJefesAyuda:
    "Cuando una persona con rol Jefe solicita permiso o vacaciones, este funcionario da la primera aprobación. Después, la solicitud pasa a Talento Humano o al Administrador.",
  aprobadorJefesActual: "Funcionario seleccionado",
  aprobadorJefesSinAsignar: "Todavía no hay un funcionario seleccionado.",
  aprobadorJefesElegir: "Elegir funcionario",
  aprobadorJefesCambiar: "Cambiar funcionario",
  aprobadorJefesCampo: "Funcionario que revisa solicitudes de jefes",
  aprobadorJefesCampoAyuda:
    "Elija una persona con cuenta activa de Funcionario. El cambio se aplicará a las solicitudes nuevas.",
  aprobadorJefesPersonaSinDepto: "Sin departamento",
  aprobadorJefesHecho: "Se actualizó el funcionario encargado de solicitudes de jefes.",
  aprobadorJefesNoHayCandidatos:
    "No hay funcionarios activos con cuenta habilitada. Active o vincule una cuenta antes de asignar este paso.",
  tableroAyuda:
    "Cada tarjeta es un departamento. Pulse «Elegir jefe» para nombrar a quien aprueba primero, o «Mover» junto a una persona para pasarla a otro departamento. Siempre se le pedirá confirmar antes de guardar. También puede arrastrar a la persona.",
  buscar: "Buscar persona",
  buscarAyuda: "Escriba parte del nombre o del código.",
  jefe: "Jefe",
  jefeCargando: "Consultando jefe…",
  jefeNoDisponible: "Jefe no disponible",
  sinJefeAsignado: "Sin jefe asignado",
  sinJefe:
    "Sin jefe: las solicitudes van directo a la aprobación final (Talento Humano o Administrador).",
  soltarJefe: "Pulse «Elegir jefe» para nombrar uno.",
  noPuedeJefe: "Esta persona no puede ser jefe",
  elegirJefe: "Elegir jefe",
  cambiarJefe: "Cambiar jefe",
  quitarJefe: "Quitar jefe",
  elegirTitulo: "Elegir jefe de {departamento}",
  elegirAyuda:
    "Si la persona hoy es Funcionario, su rol pasará a «Jefe» al confirmar. Esta lista solo muestra a quien ya puede ser jefe.",
  elegirNoAparece:
    "¿No aparece alguien? Puede que todavía no haya ingresado al sistema, que no tenga cuenta o la tenga desactivada, o que sea Talento Humano o Administrador (ya dan la aprobación final).",
  elegirNadie: "Nadie coincide con la búsqueda.",
  estaEn: "Está en {departamento}",
  dirige: "Jefe de {departamentos}",
  sinCuenta: "Sin cuenta",
  aunNoIngresa: "Aún no ingresa",
  inactiva: "Cuenta desactivada",
  roles: { jefe: "Jefe", talento_humano: "Talento Humano", administrador: "Administrador" },
  personas: "Personas ({n})",
  vacio: "Nadie en este departamento.",
  sinDepartamento: "Sin departamento",
  mover: "Mover",
  moverA: "Mover a {nombre}",
  moverTitulo: "¿A qué departamento pasa {nombre}?",
  moverAyuda:
    "La lista indica quién es el jefe de cada departamento. Si la persona es jefe de uno, dejará de serlo. Después se le pedirá confirmar.",
  confirmarTitulo: "Confirme el cambio",
  confirmarMover: "¿Mover a {nombre} al departamento {departamento}?",
  confirmarJefe: "¿Hacer a {nombre} jefe de {departamento}?",
  confirmarQuitarJefe:
    "¿Quitar a {nombre} como jefe de {departamento}? El departamento quedará sin jefe.",
  avisoRuta: "Las solicitudes que esperan la primera aprobación pasarán al nuevo jefe.",
  pasaAJefe: "Su rol pasará a «Jefe»: verá en «Por aprobar» las solicitudes de {departamento}.",
  vuelveFuncionario: "Su rol volverá a «Funcionario».",
  anteriorVuelve: "{nombre} deja de ser jefe de {departamento} y su rol vuelve a «Funcionario».",
  anteriorSigue:
    "{nombre} deja de ser jefe de {departamento} (sigue como jefe de otro departamento).",
  dejaDeDirigir: "Dejará de ser jefe de: {departamentos}.",
  tambienPasa: "{nombre} también quedará en el departamento {departamento}.",
  si: "Sí, cambiar",
  hecho: "Listo: {nombre} quedó en {departamento}.",
  hechoJefe: "Listo: {nombre} es jefe de {departamento}.",
  sinIngresar:
    "{nombre} todavía no ha ingresado al sistema por primera vez. Podrá ser jefe cuando ingrese, porque hasta entonces no puede aprobar.",
  cuentaInactiva:
    "La cuenta de {nombre} está desactivada, así que no podría aprobar. Pida al Administrador que la active en «Cuentas y roles».",
  necesitaCuenta:
    "{nombre} todavía no tiene cuenta para ingresar, así que no podría aprobar. Créele el acceso desde su ficha («Editar ficha») y vuelva a intentarlo.",
  esGestion:
    "{nombre} es {rol}: ya da la aprobación final, por eso no puede ser jefe de un departamento.",
  mismo: "{nombre} ya está ahí.",
} as const;
