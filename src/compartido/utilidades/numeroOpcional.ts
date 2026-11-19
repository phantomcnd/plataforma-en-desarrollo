export function numeroOpcional(valor: string | undefined): number | undefined {
  return valor === undefined || valor.trim() === "" ? undefined : Number(valor);
}
