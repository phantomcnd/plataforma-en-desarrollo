// Textos de ingreso y recuperación de contraseña.
export const acceso = {
  titulo: "Ingresar",
  aviso: "Ingrese con su correo y contraseña. Si no tiene cuenta, pídala a Talento Humano.",
  contrasena: "Contraseña",
  mostrarContrasena: "Mostrar contraseña",
  ocultarContrasena: "Ocultar contraseña",
  creadoPor: "Creado por:",
  autores: [
    "Sánchez Villacis Sandy Tatiana",
    "Montesdeoca Navas Carlos",
    "Robayo Peñaherrera Cecilia Nataly",
  ],
  recuperar: "¿Olvidó su contraseña?",
  recuperacion: "Recuperar contraseña",
  definir: "Cree su contraseña",
  guardar: "Guardar contraseña e ingresar",
  recuperada:
    "Si ese correo tiene una cuenta, le enviamos un enlace para crear una nueva contraseña.",
  fallo: "El correo o la contraseña no son correctos. Revíselos e intente de nuevo.",
  // Al crear la contraseña nueva, el sistema dice por qué no la aceptó.
  claveFiltrada:
    "Esa contraseña aparece en listas públicas de contraseñas filtradas y no es segura. Escriba otra.",
  claveCorta: "La contraseña es muy corta. Escriba una más larga.",
  claveCaracteres:
    "A la contraseña le faltan tipos de caracteres (por ejemplo, letras y números). Escriba otra.",
  claveIgual: "La contraseña nueva debe ser distinta de la anterior.",
  claveNoGuardada:
    "No se pudo guardar la contraseña. Pida un enlace nuevo con «¿Olvidó su contraseña?» e intente de nuevo.",
} as const;
