import * as React from "react";

import { cn } from "@/lib/utils";

/** Lista desplegable nativa con el mismo borde, alto y esquinas que los campos de texto. */
const SelectNativo = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  ({ className, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "flex min-h-11 w-full rounded-md border border-input bg-background px-3 text-base transition-colors focus-visible:border-primary aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  ),
);
SelectNativo.displayName = "SelectNativo";

export { SelectNativo };
