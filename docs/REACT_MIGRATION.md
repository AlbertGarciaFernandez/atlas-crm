# React migration preview

The existing verified static workspace remains at /. The new React 19.3.1 + TypeScript frontend lives at /react/. Both use the same IndexedDB workspace and shared deterministic engines. Migrated: shell, dashboard, supplier search/import/profile/registration/addition, customer records, trip planning, itinerary, example bookings/payments, traveler view. Documents, proposal creation, pricing and configurable workflows remain in the original UI until parity is achieved. No Next.js server or Supabase needed for the preview; esbuild compiles static assets. This is a staged migration, not a full copy of the original private application.

Run npm install, npm run typecheck, npm test, npm run build, npx playwright install chromium, npm run test:e2e. Serve dist/ over HTTP and open /react/. A successful CI run uploads the complete dist artifact. For Cloudflare Pages use build command npm run build and output directory dist; do not attach production secrets. The public preview is not deployed by this change. Only authorized public research may be bundled; confidential research is local-only. Reopen or reload when switching between tabs; no live cross-tab refresh is implemented.

The name/category seed now includes 134 research candidates; see [PUBLIC_RESEARCH.md](PUBLIC_RESEARCH.md).
