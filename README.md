# RupeeLedger

Amazon.in FBA and Easy Ship unit economics calculator. The Next.js App Router shell prerenders UI regions as React element trees; the strict TypeScript calculation engine is covered by the original 34 regression tests plus domain, state, and component tests. `useCalculatorState.ts` owns hydration-safe persistence and reducer state. React owns form interactions, conditional inputs, calculated output regions, seven dashboard tabs, presets, CSV export, validation, and popovers. No legacy controller script is loaded.

## Run locally

```sh
npm ci
npm run dev
```

## Quality gates

```sh
npm run typecheck
npm run lint
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
```

After `npm run build`, `npm run test:e2e` starts the production server and saves viewport-sized captures to `tests/e2e/artifacts/` at 1440×900 and 375×812. The suite checks reset, presets, the Example 2 promo/profit target across all seven tabs, Mini Sealer Easy Ship, exempt GST warning, open popover, keyboard tabs, persistence, console errors, overflow, security headers, and immutable hashed asset caching.

## Architecture

- `src/app/`: static metadata, Work Sans / Plus Jakarta Sans / Fira Code fonts, Tailwind v4 theme, security headers, and route error boundary.
- `src/domain/`: strict calculator types, 2026 schedules/presets, pure calculation engine, and the additional pricing/formatting/validation/export helpers.
- `src/features/calculator/`: the React-owned client workspace, controlled input panel, KPI strip, dynamic Overview, live formulas, break-even and cashflow regions, seven dashboard tabs, popover, footer, and `useCalculatorState.ts` reducer. The reducer hydrates `amazon_in_fba_calc_state_v2` after mount and persists state without reading browser storage during SSR.
- `tests/`: Vitest domain/component tests and Playwright workflow/visual captures.

The static legacy source of truth remains in the sibling `FBA_Calculator` directory and is not modified by this app.

## Deployment

The app is configured for Vercel hosting. Connect the repository to Vercel and use the standard Next.js build command `npm run build`. CI runs typecheck, lint, unit/component tests, production build, and Playwright checks; it does not deploy.







