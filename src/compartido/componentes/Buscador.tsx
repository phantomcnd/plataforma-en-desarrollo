import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
/** Buscador de las listas: etiqueta visible, lupa y un ejemplo de qué escribir. */
export function Buscador({
  etiqueta,
  ayuda,
  valor,
  alCambiar,
}: {
  etiqueta: string;
  ayuda: string;
  valor: string;
  alCambiar: (valor: string) => void;
}) {
  return (
    <label className="grid min-w-0 flex-1 gap-1 text-base font-medium sm:max-w-md">
      {etiqueta}
      <span className="relative block">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          className="pl-10"
          placeholder={ayuda}
          value={valor}
          onChange={(e) => alCambiar(e.target.value)}
        />
      </span>
    </label>
  );
}
