# Public demo deployment

The generated dist directory contains two static interfaces: the React workspace at / (also /react/) and the original workspace at /legacy.html. Relative asset paths support hosting under a subdirectory. There is no backend, secret, live AI service or external database. Do not upload the private research archive, staging files, customer data or credentials. Public name/category seed is the only bundled supplier research projection.

## Cloudflare Pages (preferred for Atlas infrastructure)

Create a separate Pages project and connect this repository. Select the reviewed main branch after the PR has been merged. Framework preset: none. Build command: npm run build. Build output directory: dist. Set Node.js to 22 if needed. No environment secrets. Use the generated project URL initially; attach a custom demo domain only after verification. The build copies the Cloudflare Pages _headers file with a restrictive CSP. Confirm /, /react/ and /legacy.html work, including IndexedDB and a reset.

## GitHub Pages (alternative)

After merging the reviewed PR, enable Settings > Pages > Build and deployment > Source: GitHub Actions. Run the "Publish Atlas preview" workflow manually from main. It runs unit, type, build and browser checks before uploading and deploying the static artifact. The workflow does not auto-publish on PRs or pushes and does not change settings or DNS. The deployment job will report the actual URL on success. Repository settings, Pages enablement and the deployment itself are not performed by this commit.

## Acceptance

- CI green on exact deployed commit.
- Verify static artifact contains only reviewed public files; full research archive stays local.
- Verify no network upload or real payments/messages, and test shared local persistence.
- Disclose that the traveler portal is a local preview, not production authentication.
- Test mobile layout and accessibility before portfolio release. Keep original UI as fallback until React parity.
- Add a committed dependency lockfile before marking the build reproducible.

## Visual review

CI captures seven screenshots from the actual Chromium preview, using only synthetic and public-name seed data. Download the atlas-crm-screenshots artifact alongside the compiled atlas-crm-preview artifact. The screenshots are evidence of browser rendering, not a complete manual visual or accessibility review.
