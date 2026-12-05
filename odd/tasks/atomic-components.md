# Atomic component refactor

Branch: `refactor/atomic-components`; delivery: `ask-on-risk`; runner: `pnpm test`, `pnpm lint`, `pnpm build`.
Forecast: more than 400 authored lines; preserve existing behavior and the existing shared UI primitives.

## Specs

- S1: "Puedes analizar el proyecto y ver como puedes aandir un diseno mas atomico?"
- S2: "Tambien miraria por refactorizar las pages en componentes mas pequenos"
- S3: "tambien vi que hay archivos que contienen multiples custom hooks o componentes. Es preferible separarlos en diferentes archivos."
- S4: "Una vez encuentres todo y como hacerlo hazlo pensandolo detenidamente."

## Tasks

- T1 | S1-S4 | delegated, parallel independent catalog unit | done | cc72db1
- T2 | S1, S3-S4 | delegated, parallel independent product form unit | done | 9b090a2
- T3 | S2-S4 | delegated, parallel independent ordering page unit | done | 1f1a368
- T4 | S3-S4 | delegated, parallel independent hook organization unit | done | 1bf64db
- T5 | S1-S4 | delegated, parallel independent offers unit | done | a10c030
- T6 | S1-S4 | delegated, parallel independent discounts unit | done | aa3426a
- T7 | S1-S4 | delegated, parallel independent zone map unit | done | e4f4b9b
- T8 | S1-S4 | inline, final verification and remaining findings | done | final checks below

## Log

- L1: "Puedes analizar el proyecto y ver como puedes aandir un diseno mas atomico? Tambien miraria por refactorizar las pages en componentes mas pequenos, tambien vi que hay archivos que contienen multiples custom hooks o componentes. Es preferible separarlos en diferentes archivos. Una vez encuentres todo y como hacerlo hazlo pensandolo detenidamente."
- Baseline: `pnpm test` passed 296 tests; `pnpm lint` passed with four existing warnings; `pnpm build` passed with an existing bundle-size warning.
- Engram project resolution is ambiguous at the workspace root; mirror pending rather than guessing a project.
- Inventory identified additional cohesive forms in offers and discounts and an oversized zone map page; these form independent parallel units.
- T1 targeted tests passed; typecheck temporarily failed during a concurrent page move. T2, T3 and T4 targeted tests and typechecks passed.
- Parent seam check: `pnpm exec vitest run src/pages/categories.test.tsx src/pages/ordering.test.tsx src/components/products/create-product-dialog.test.tsx` passed 32 tests. Risk: none for T1-T4; compatibility exports and observable behavior are preserved.
- Some work units exceed the 400-line heuristic because extracted source is counted as both deletions and additions; their behavior remains cohesive.
- T5-T7 targeted tests passed; the parent reran the three affected page test files: 24 tests passed. Risk: none for T5-T7; existing interfaces and behavior remain unchanged.
- Final `pnpm test`: 48 files and 296 tests passed. `pnpm lint` passed with the same four baseline warnings. `pnpm build` passed with the same bundle-size warning.
- Kept compact, cohesive domain hook APIs and private table/list helper components together; further splitting without a distinct responsibility would add indirection. The smaller zones page remains a candidate for a future form extraction if it grows.
