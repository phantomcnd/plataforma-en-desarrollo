// Textos del tablero de «Indicadores y reportes». Cada gráfico lleva una pregunta como título y una línea que dice
// cómo leerlo, para que se entienda sin explicación aparte.
export const tablero = {
  vistas: { resumen: "Resumen con gráficos", listados: "Listados para descargar" },
  encabezado: "Del {desde} al {hasta} · {departamento} · {persona} · {n} personas activas",
  todos: "Todos los departamentos",
  todoPersonal: "Todo el personal",
  vacio: "No hay datos en este periodo.",
  asistencia: {
    titulo: "Asistencia",
    ayuda:
      "Solo personal administrativo: es el que marca su ingreso y salida. El personal operativo no se evalúa aquí.",
    sinDatos: "No hay días de trabajo con marcas en este periodo.",
    puntualidad: "Puntualidad",
    puntualidadDetalle: "{n} de {m} días con ingreso fueron a tiempo",
    atrasos: "Atrasos",
    atrasosDetalle: "{n} personas · {m} minutos en total",
    faltas: "Faltas",
    faltasDetalle: "{n} personas · {m} sin justificar",
    salidas: "Salidas anticipadas",
    salidasDetalle: "Además, {n} veces se pasaron del almuerzo",
    dias: {
      titulo: "¿Cómo fueron los días de trabajo?",
      ayuda: "Cada día de cada persona cuenta una vez: llegó a tiempo, llegó tarde o faltó.",
      aTiempo: "Llegó a tiempo",
      tarde: "Llegó tarde",
      falta: "Faltó",
      unidad: "{n} días",
    },
    departamentos: {
      titulo: "¿Qué departamento llega más a tiempo?",
      ayuda: "Barra llena = todos los días a tiempo. Debajo, sus atrasos y faltas.",
      detalle: "{a} atrasos · {f} faltas · {s} salidas anticipadas",
    },
    top: {
      titulo: "¿Quiénes se atrasaron más?",
      ayuda:
        "Las 10 personas con más atrasos. El número es cuántas veces; debajo, los minutos sumados.",
      detalle: "{n} minutos en total",
    },
    meses: {
      titulo: "¿Cómo cambió mes a mes?",
      ayuda: "Cada mes tiene tres columnas: atrasos, faltas y salidas anticipadas.",
    },
  },
  solicitudes: {
    titulo: "Solicitudes",
    ayuda: "Vacaciones y permisos que caen dentro del periodo elegido.",
    tramite: "En trámite",
    tramiteDetalle: "Esperan una aprobación",
    aprobadas: "Aprobadas",
    rechazadas: "Rechazadas",
    tipos: {
      titulo: "¿Qué se pide más?",
      ayuda: "Cuántas solicitudes hay de cada tipo. Debajo, en qué van y cuánto tiempo suman.",
      detalle: "{p} personas · {a} aprobadas · {t} en trámite · {r} rechazadas{extra}",
      dias: " · {n} días",
      horas: " · {n} horas",
    },
  },
  vacaciones: {
    titulo: "Vacaciones",
    ayuda: "Solo vacaciones aprobadas dentro del periodo.",
    pidieron: "Personas que pidieron",
    tomaron: "Personas que ya salieron",
    tomados: "Días ya tomados",
    programados: "Días programados",
    programadosDetalle: "Aprobados, todavía no llegan",
  },
  saldos: {
    titulo: "¿Cuántos días le quedan a cada persona?",
    ayuda:
      "Los días se acumulan al terminar cada mes según el régimen laboral. «Disponible» descuenta además lo que está en trámite.",
    personas: "Personas",
    total: "Días por tomar (todos)",
    promedio: "Promedio por persona",
    maximo: "Llegaron al máximo",
    sinDias: "Sin días",
    buscar: "Buscar persona",
    buscarAyuda: "Nombre o código",
    descargar: "Descargar en Excel",
    archivo: "Saldos de vacaciones",
  },
} as const;
