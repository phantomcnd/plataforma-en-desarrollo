<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

- Keep HR calculations and approval enforcement in PostgreSQL triggers; dashboards aggregate RLS-visible records without synthetic data.
- Link employee records to accounts explicitly through HR-managed UUIDs; roles live only in protected user_roles and privileged account changes use authenticated database functions.
- Share semantic multicolor tokens and reusable dashboard/calendar/export components across existing modules to preserve their workflows.
- Store vacation planning separately and link requests by UUID; compute compliance from linked approval states and reserve pending ordinary requests under employee row locks to prevent overspending.
- Keep replacement employee UUIDs on vacation plans under the existing HR write policies; validate selected identities in PostgreSQL and allow coverage updates without changing linked request dates.
- Bulk employee imports preview in the existing personnel module and commit through one HR-only, security-invoker PostgreSQL transaction; preserve employee UUIDs, omitted fields, account links and audit triggers, and reject stale previews to prevent lost updates.
- The administrador role inherits talento_humano and jefe through has_role; account/role management checks es_administrador only, so HR cannot manage accounts.
- Keep privileged database implementations in non-exposed privado with public invoker wrappers; authorization remains inside each implementation.
- Route feature screens through src/modulos and shared data/UI through src/compartido; components never query tables directly, so role projections stay centralized.
- Re-export module text dictionaries from textos.ts and generate Excel/PDF only in the browser, keeping files below the approved line budget.
- Render status pills through the shared presentation-only Estado component, preserving original semantic fills and accessible text/icon pairs without modifying data values.
- Resolve signed attachments through an authenticated server function with the caller's Storage policies; normalize returned paths to the browser-facing storage origin.
- Keep attachment inputs and field errors in the shared Formulario; pass only declared fields to action converters.
- Compute on-open notices in PostgreSQL and poll only through the shared useAvisos hook, preventing duplicated client calculations.
