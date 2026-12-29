# Training HQ v1.0
A responsive, light nine-tab rowing dashboard hosted as a static GitHub Pages site. It reads a compatible private training workbook through Google OAuth's Sheets read-only scope. No personal records, OAuth secrets or access tokens are committed. The owner approved including the master workbook ID in src/config.js; this identifier is public and does not grant access. Keep the spreadsheet Restricted. The Google OAuth client ID is a public identifier.

## Use
Visit the deployed site and connect Google. The configured private workbook opens automatically. Google's spreadsheet sharing rules determine access. Click Refresh on the dashboard to reload the current workbook. Sign out clears all live data and access tokens from application memory. Tokens and records are never intentionally persisted or cached. The separate fictional demo works without signing in.

## Local development
Run `python3 -m http.server 8000 --bind 127.0.0.1` and open http://localhost:8000. Run `node --test tests/*.test.mjs` (Node 22+). Use synthetic data in tests. See docs/google-oauth.md for OAuth setup.

## Data architecture
- src/google-sheets.js — Google Sheets metadata and bounded-column data adapter.
- src/model.js — normalized workbook rows, workout and benchmark calculations.
- src/dashboard.js — nine interactive views.
- src/auth-ui.js — memory-only OAuth and connection lifecycle.
- src/config.js — approved workbook identifier (public source; no access credentials).
- src/demo.js — entirely fictional demo fixtures.
- src/style.css — light responsive design.

Source of truth: Workout Log for actual sessions; intervals/benchmarks/historical featured workouts do not count toward season meters. Health data and further analytics are separate future work. The dashboard cannot edit Google Sheets. Rival targets entered in the UI are session-only and are not verified comparable wins. See docs/privacy-and-setup.md.

## Security
Keep Sheets sharing Restricted. Test with an unshared account; authentication success alone does not guarantee authorization. No real records in GitHub. Avoid shared devices and sign out when done. No background sync or health integration; no third-party analytics.

### NovembERG archive
The separate NovembERG tab reads the original private November workbook only after Google authorization. Its pointer lives in the private master workbook's `Dashboard Archives` tab; no November records or archive ID are stored in GitHub. Archive permission errors do not prevent the winter dashboard from loading. November totals do not merge into winter statistics.
