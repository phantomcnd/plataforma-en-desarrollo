import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
function recorrer(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? recorrer(join(dir, f.name)) : [join(dir, f.name)],
  );
}
const archivos = recorrer("src")
  .map((p) => p.replaceAll("\\", "/"))
  .filter(
    (p) =>
      /\.[jt]sx?$/.test(p) &&
      !p.includes("integrations/") &&
      !p.endsWith("routeTree.gen.ts") &&
      !p.includes("components/ui/") &&
      !p.includes("lib/"),
  );
describe("Grupo 7: arquitectura", () => {
  it("máximo 300 líneas en módulos y compartidos", () => {
    expect(archivos.filter((p) => readFileSync(p, "utf8").split("\n").length > 301)).toEqual([]);
  });
  it("ninguna pantalla consulta tablas directamente", () => {
    expect(
      archivos.filter(
        (p) => p.includes("/pantallas/") && /supabase\s*\./.test(readFileSync(p, "utf8")),
      ),
    ).toEqual([]);
  });
  it("supabase solo se usa en datos", () => {
    expect(
      archivos.filter(
        (p) =>
          !p.includes("/datos/") &&
          !p.includes(".test.") &&
          /supabase\s*\./.test(readFileSync(p, "utf8")),
      ),
    ).toEqual([]);
  });
  it("no existe el registro libre: ningún archivo llama a signUp", () => {
    expect(
      archivos.filter(
        (p) => !p.includes(".test.") && /\.signUp\s*\(/.test(readFileSync(p, "utf8")),
      ),
    ).toEqual([]);
  });
  it("solo avisos sondea", () => {
    expect(
      archivos.filter(
        (p) =>
          !p.endsWith("datos/avisos.ts") &&
          !p.includes(".test.") &&
          /refetchInterval\s*:/.test(readFileSync(p, "utf8")),
      ),
    ).toEqual([]);
  });
});
