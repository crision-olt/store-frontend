# MSW mocking and shared data factories

Objective: mock HTTP with MSW wherever it applies, with faker-based data factories shared by unit tests and e2e.
Branch: none (worktree already has uncommitted user changes; no commits without explicit request).
Test runners: `pnpm test` (Vitest), `pnpm test:e2e` (Playwright).

## Specs

- S1: "I want to mock everything what we can with MSW." Scope interpretation: HTTP-response mocking moves to MSW handlers. Transport-contract tests in `src/lib/*-api.test.ts` that assert exact `fetch` call arguments (URL, headers, `credentials: 'include'`, body) stay on `vi.stubGlobal('fetch')` because MSW cannot observe fetch-call options — marked as assumption.
- S2: "Also I want to make factories of the data that we have. This factories we will use them on unit tests and e2e" — typed factories for the domain data (user, product, category, subcategory, allergen, products page, menu product, customer session, customer request) importable from both `src/**/*.test.*` and `e2e/*`.
- S3: "utiliza faker para los factoryes" — factories generate defaults with @faker-js/faker; explicit overrides always win; generated values must be safe for strict-mode Playwright assertions (unique names).
- S4: Existing suites must stay green: Vitest, Playwright, lint, format.

## Tasks

- T1 (S3) inline — Install @faker-js/faker + msw. Status: done.
- T2 (S2, S3) inline — Factories in `src/test/factory/` (auth.ts, catalog.ts, customer.ts) following the existing `TableFactory` object convention. Status: done (parent, inline).
- T3 (S1) inline — MSW handler sets in `src/test/msw/handlers.ts` (parameterized base URL, stateful catalog/customer) + `src/test/msw/server.ts` for Vitest. Status: done (parent, inline).
- T4 (S1, S2) delegated — Playwright bridge `e2e/support/msw.ts` using msw `getResponse()`; rewrite the three e2e specs on shared handlers + factories; retire the manual mock router. Status: done (writer A; 11 e2e passed; api-mocks.ts deleted; parent surface check OK).
- T5 (S1, S2) delegated — Migrate response-stubbing unit tests (customer-table.test.tsx, allergens.test.tsx, store-layout.test.tsx; evaluate ordering-api-adapter.test.ts; add minimal allergens transport test) to MSW + factories. Status: done (writer B; 341 unit tests passed; ordering-api-adapter.test.ts kept on vi.stubGlobal — pure transport contracts; new src/lib/allergens-api.test.ts preserves the credentials contract).
- T6 (S4) inline — README testing docs; run vitest + playwright + lint + format. Status: done (seam check: 58 files / 341 unit tests, 11 e2e, lint exit 0, format clean).

## Log

- L1 (2026-12-07, user, verbatim): "I want to mock everything what we can with MSW. Also I want to make factories of the data that we have. This factories we will use them on unit tests and e2e"
- L2 (2026-12-07, user, verbatim): "utiliza faker para los factoryes"
- Decision: skip `playwright-msw` (last published 2023-12, peer `msw ^2`; msw is now v3). Use msw v3 public `getResponse()` in a small `page.route` bridge instead — same handlers serve Vitest (`msw/node` setupServer) and Playwright.
- Evidence: msw v3 exports `getResponse`, `http`, `HttpResponse`, `sse`; `msw/node` exports `setupServer` (probed via node).
- Evidence: `getResponse(handlers, Request)` probe — query strings ignored in matching, `:param` segments parsed, unmatched returns undefined.
- Evidence (limitation): Node/undici normalizes `request.credentials` to 'same-origin', so MSW cannot observe `credentials: 'include'`; transport-contract tests in `src/lib/*-api.test.ts` stay on `vi.stubGlobal('fetch')` (confirms the S1 assumption). The allergens credentials contract moves to a new minimal `src/lib/allergens-api.test.ts`.
- Evidence: root tsconfig.json maps `@/*` to `./src/*`, so Playwright resolves `@/test/factory/*` from e2e specs.
- Risk: item 5 (dependencies: msw, @faker-js/faker added) — verification via full suites + independent verifier at close.
- Incident (resolved): mid-feature, every `import.meta.env.AUTH_SERVICE_URL` reference was renamed to `VITE_AUTH_SERVICE_URL` and the vite `define` block removed. Both writers denied it under audit; mtime evidence (all renamed files at 16:32:19, same second, before writers' first edits at 16:37+) shows a user-made IDE bulk rename concurrent with the feature. Accepted as user work (idiomatic VITE_ prefix); not reverted. Both suites verified green on top of it.
- Seam check (parent, observed): `pnpm test` 58 files / 341 tests passed; `pnpm exec playwright test` 11 passed; `pnpm lint` exit 0; `pnpm format` clean.
