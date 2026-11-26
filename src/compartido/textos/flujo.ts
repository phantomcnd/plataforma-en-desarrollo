// Textos de «Flujo de aprobación»: quién aprueba las solicitudes de cada departamento y cómo cambiarlo.
export const flujo = {
  pasos: {
    titulo: "Así se aprueba una solicitud de permiso o vacaciones",
    uno: "La persona pide",
    unoAyuda: "Desde «Mis solicitudes».",
    dos: "Primera aprobación",
    dosAyuda:
      "Personal: revisa primero el jefe del departamento. Si quien solicita también dirige un departamento, revisa primero la persona designada abajo. Si no hay jefe ni una persona designada, pasa directo a la aprobación final.",
    tres: "Aprobación final",
    tresAyuda: "La puede dar cualquier cuenta activa con rol Talento Humano o Administrador:",
    nadie: "No hay cuentas disponibles para la aprobación final.",
    comoCambiar:
      "La jefatura define la primera revisión. El visto bueno final depende del rol de la cuenta: Talento Humano o Administrador, asignado en «Cuentas y roles».",
    soloAdmin:
      "La jefatura define la primera revisión. El permiso final depende del rol Talento Humano o Administrador de la cuenta.",
    irCuentas: "Ir a Cuentas y roles",
  },
  tablero: "Departamentos",
  solicitudJefe:
    "Si usted dirige un departamento, su solicitud primero la revisa la persona designada y después pasa a una cuenta con rol Talento Humano o Administrador. Si su cuenta tiene rol Talento Humano, puede dar su visto bueno final después de esa primera revisión.",
  aprobadorJefesTitulo: "Responsable de primera revisión para solicitudes de jefaturas",
  aprobadorJefesAyuda:
    "La persona designada revisa primero las solicitudes de quienes dirigen un departamento. Después, una cuenta con rol Talento Humano o Administrador da el visto bueno final. Si quien solicita también tiene rol Talento Humano y dirige un departamento, su solicitud vuelve a la bandeja final de Talento Humano para su visto bueno.",
  aprobadorJefesActual: "Persona designada",
  aprobadorJefesSinAsignar: "Todavía no hay una persona designada.",
  aprobadorJefesElegir: "Elegir persona",
  aprobadorJefesCambiar: "Cambiar persona",
  aprobadorJefesCampo: "Persona que revisa primero las solicitudes de jefaturas",
  aprobadorJefesCampoAyuda:
    "Elija una persona activa, con ficha y cuenta habilitada, que no tenga rol Jefe ni dirija un departamento. El cambio se aplica a solicitudes nuevas; las que ya están en trámite conservan su asignación.",
  aprobadorJefesPersonaSinDepto: "Sin departamento",
  aprobadorJefesHecho:
    "Se actualizó la persona responsable de revisar primero las solicitudes de jefaturas.",
  aprobadorJefesNoHayCandidatos:
    "No hay personas activas, con cuenta habilitada, que no tengan rol Jefe ni dirijan un departamento. Active o vincule una cuenta antes de asignar este paso.",
  tableroAyuda:
    "Cada tarjeta es un departamento. Pulse «Elegir jefe» para nombrar a quien aprueba primero, o «Mover» junto a una persona para pasarla a otro departamento. Siempre se le pedirá confirmar antes de guardar. También puede arrastrar a la persona.",
  buscar: "Buscar persona",
  buscarAyuda: "Escriba parte del nombre o del código.",
  jefe: "Jefe",
  jefeCargando: "Consultando jefe…",
  jefeNoDisponible: "Jefe no disponible",
  sinJefeAsignado: "Sin jefe asignado",
  sinJefe:
    "Sin jefe: las solicitudes van directo a la aprobación final (una cuenta con rol Talento Humano o Administrador).",
  soltarJefe: "Pulse «Elegir jefe» para nombrar uno.",
  noPuedeJefe: "Esta persona no puede ser jefe",
  elegirJefe: "Elegir jefe",
  cambiarJefe: "Cambiar jefe",
  quitarJefe: "Quitar jefe",
  elegirTitulo: "Elegir jefe de {departamento}",
  elegirAyuda:
    "Si hoy es Funcionario, su rol pasará a «Jefe». Si ya tiene rol Talento Humano, lo conserva y mantiene su permiso de aprobación final. Esta lista solo muestra a quien puede dirigir un departamento.",
  elegirNoAparece:
    "¿No aparece alguien? Puede que todavía no haya ingresado al sistema, no tenga cuenta, la tenga desactivada o ya dirija un departamento. El Administrador no se asigna como jefe desde aquí.",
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
  conservaTalentoHumano:
    "Conservará su rol Talento Humano y su permiso para dar el visto bueno final.",
  vuelveFuncionario: "Su rol volverá a «Funcionario».",
  anteriorVuelve: "{nombre} deja de ser jefe de {departamento} y su rol vuelve a «Funcionario».",
  anteriorConservaTalentoHumano:
    "{nombre} deja la jefatura de {departamento}, pero conserva su rol Talento Humano y el permiso de aprobación final.",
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
  esGestion: "{nombre} es Administrador y no se puede asignar como jefe desde esta pantalla.",
  mismo: "{nombre} ya está ahí.",
} as const;
