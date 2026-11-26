// Textos de «Cuentas y roles»: quién puede entrar al sistema, qué puede hacer y cómo cambiarlo, en palabras simples.
export const cuentas = {
  // Acciones por fila
  cambiar: "Cambiar rol",
  vincular: "Vincular con ficha",
  desvincular: "Quitar ficha",
  configurarJefatura: "Configurar departamento o jefatura",
  pendiente: "Invitación pendiente",
  // Encabezado y búsqueda
  buscar: "Buscar cuenta",
  buscarAyuda: "Escriba el correo o el nombre.",
  todas: "Todas",
  // Qué hace cada rol (de REGLAS-NEGOCIO.md), en el orden en que se muestran
  rolesTitulo: "Qué puede hacer cada rol",
  rolesAyuda:
    "Pulse un rol para filtrar. La jefatura se configura por departamento en «Flujo de aprobación»; si la persona tiene rol Talento Humano, lo conserva.",
  cuentasN: "{n} cuentas",
  cuentaUna: "1 cuenta",
  descripcionRol: {
    administrador: "Todo lo demás, y es el único que cambia roles y vincula cuentas con fichas.",
    talento_humano:
      "Gestiona al personal y los ajustes, y da la aprobación final de las solicitudes. Si también dirige un departamento, conserva ambos permisos.",
    jefe: "Da la primera revisión de su departamento. El rol Jefe no da aprobación final. Se asigna por departamento en «Flujo de aprobación».",
    funcionario: "Ve sus propios datos y pide permisos y vacaciones.",
  },
  // Aviso de cuentas que no pueden usar el sistema
  sinFichaTitulo: "{n} cuentas no pueden usar el sistema",
  sinFichaUna: "1 cuenta no puede usar el sistema",
  sinFichaAyuda:
    "No tienen ficha vinculada, así que al ingresar solo ven un aviso y no reciben nada. Pulse «Vincular con ficha» en cada una.",
  verCuales: "Ver cuáles",
  verTodas: "Ver todas",
  // Cada fila
  sinFicha: "Sin ficha vinculada",
  sinFichaFila: "No puede usar el sistema",
  origen: { sistema: "Creada en el sistema", antigua: "Cuenta antigua" },
  sinIngreso: "Podrá cambiarle el rol cuando ingrese por primera vez.",
  fallida: "La invitación falló. Vuelva a guardar la ficha de la persona para crearla otra vez.",
  vacio: "No hay cuentas con ese filtro.",
  // Cambiar rol
  cambiarTitulo: "Cambiar el rol de {nombre}",
  rolNuevo: "Rol nuevo",
  rolesNota:
    "El rol Jefe no se da aquí: se da solo al nombrar jefe de un departamento en «Flujo de aprobación».",
  verFlujo: "Ir a Flujo de aprobación",
  opcionRol: "{rol}: {descripcion}",
  rolSinFicha:
    "Esta cuenta no tiene ficha vinculada. Para que sea Talento Humano, primero pulse «Vincular con ficha».",
  conservaJefaturaRolTh:
    "Conservará la jefatura de {departamentos} y su nuevo rol Talento Humano podrá dar el visto bueno final.",
  retiraJefatura:
    "Al cambiar a este rol se quitará la jefatura de {departamentos}; la aprobación de su departamento se recalculará.",
  // Vincular
  vincularTitulo: "Vincular {nombre} con una ficha",
  vincularAyuda:
    "Elija la ficha de la persona. Una ficha solo puede tener una cuenta; las que ya tienen una dicen «ya tiene cuenta».",
  fichaNueva: "Ficha",
  vincularNadie: "No hay fichas activas. Cree primero la ficha en «Personal».",
  yaTieneCuenta: "ya tiene cuenta",
  fichaOcupadaTitulo: "Esa ficha ya tiene la cuenta {correo}.",
  fichaOcupadaPasos:
    "Una ficha solo puede tener una cuenta. Para pasarla a esta: 1) pulse «Ver esa cuenta» y allí «Quitar ficha»; 2) vuelva a esta cuenta y pulse «Vincular con ficha». La otra cuenta no se borra: queda sin ficha.",
  verEsaCuenta: "Ver esa cuenta",
  desvincularPregunta:
    "¿Quitarle la ficha a {nombre}? La cuenta no se borra, pero no podrá usar el sistema hasta que le vincule otra ficha. La ficha queda libre para otra cuenta.",
  eliminarAlta: "Eliminar alta sin historial",
  cancelarInvitacion: "Cancelar invitación",
  cancelarInvitacionTitulo: "Cancelar la invitación de {nombre}",
  cancelarInvitacionHecho: "Se canceló la invitación. El registro queda guardado en el historial.",
  bajaTitulo: "Dar de baja a {nombre}",
  bajaHecho: "Se dio de baja a {nombre}. Su historial se conserva.",
} as const;
