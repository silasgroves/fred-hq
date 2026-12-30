# Fred HQ v1.0 / Training HQ
Fred HQ is the private landing page for tasks, training and personal spaces, hosted at the existing static GitHub Pages address. It reads the private training workbook through Google OAuth's Sheets read-only scope; Training HQ and its November archive remain intact inside the site. No personal records, OAuth secrets or access tokens are committed. The owner approved including the master workbook ID in src/config.js; this identifier is public and does not grant access. Keep the spreadsheet Restricted. The Google OAuth client ID is a public identifier.

## Use
Visit the deployed site and connect Google. The configured private workbook opens automatically and the Home page displays authorized tasks and training metrics. Use the Home, Tasks and Training HQ navigation. Travel, academics, diaries and Fred documents open their private Google Drive sources; Calendar and Gmail are shortcuts, not live integrations. Click Refresh to reload authorized data. Google's spreadsheet and Drive sharing rules determine access. Sign out clears all live data and access tokens from application memory. Tokens and records are never intentionally persisted or cached. The separate fictional demo works without signing in.

The owner-approved `Fred HQ Links` tab in the restricted master workbook is a private Key/URL/Purpose registry. Only recognized keys and HTTPS Google document, spreadsheet and folder links are accepted. Task reads use the existing Sheets read-only scope and only the `Tasks` tab's action/status/deadline columns A:I. Missing or denied task access does not block training. No task workbook ID, private domain link, personal data, or new credentials are committed. The dashboard never writes to the task sheet. Edit tasks via Fred or the original spreadsheet.

## Local development
Run `python3 -m http.server 8000 --bind 127.0.0.1` and open http://localhost:8000. Run `node --test tests/*.test.mjs` (Node 22+). Use synthetic data in tests. See docs/google-oauth.md for OAuth setup.

## Data architecture
- src/google-sheets.js — Google Sheets metadata and bounded-column data adapter.
- src/model.js — normalized workbook rows, workout and benchmark calculations.
- src/dashboard.js — nine interactive training views and the separate November archive.
- src/fred-home.js — command center, read-only tasks, and private document shortcuts.
- src/auth-ui.js — memory-only OAuth and connection lifecycle.
- src/config.js — approved workbook identifier (public source; no access credentials).
- src/demo.js — entirely fictional demo fixtures.
- src/style.css — light responsive design.

Source of truth: Workout Log for actual sessions; intervals/benchmarks/historical featured workouts do not count toward season meters. Health data and further analytics are separate future work. The dashboard cannot edit Google Sheets. Rival targets entered in the UI are session-only and are not verified comparable wins. See docs/privacy-and-setup.md.

## Security
Keep Sheets sharing Restricted. Test with an unshared account; authentication success alone does not guarantee authorization. No real records in GitHub. Avoid shared devices and sign out when done. No background sync or health integration; no third-party analytics.

### NovembERG archive
The separate NovembERG tab reads the original private November workbook only after Google authorization. Its pointer lives in the private master workbook's `Dashboard Archives` tab; no November records or archive ID are stored in GitHub. Archive permission errors do not prevent the winter dashboard from loading. November totals do not merge into winter statistics.

## Garmin recovery integration (manual first run)
The dashboard reads only approved daily aggregates from the optional private `Recovery Data` tab when signed in. It never calls Garmin or handles Garmin credentials. It shows metric-specific dates, latest import time, 7/30-day measured-day trends and activity summaries and estimated total, active, and resting calories separate from logged rowing volume. Calorie estimates are not nutrition targets. Empty data and missing measurements stay empty. No automatic sync is installed by the website.

Install `integrations/garmin-sync.gs` as a **container-bound Apps Script in the restricted training workbook** (Extensions > Apps Script, on desktop). Paste the source into `Code.gs`, save; project Settings > Script properties > add `GARMIN_API_KEY` with the key locally. Do not share the project or deploy it as a web app. Use the project time zone appropriate to your current location for the rolling 28-day retrieval window; the recorded date is Garmin's source-local calendar date. Run `testGarminConnection` first (no spreadsheet writes), review field coverage counts and approve Google access only for this workbook and external requests if prompted. Run `syncGarmin` only after the dry run; confirm private rows appear. Do not create a trigger before the initial live test and explicit approval. Revoke the key in Garmin and remove the script property to disconnect; the retained private summaries remain until separately removed. The sync retries no errors automatically and refuses to overwrite a previously available metric with a blank. Steps and resting HR support the verified nested Garmin fields; calorie fields are tested against synthetic data and should be verified on the owner's dry run. Extend the Recovery Data header with Total calories (kcal), Active calories (kcal), Resting calories (kcal) in K:M before installing this version. Garmin activity counts and durations are not added to official workout records.

## Private individual activities
The existing `syncGarmin` trigger refreshes the optional owner-only Garmin Activities tab alongside Recovery Data. The activity tab must match the header in `GARMIN_ACTIVITY_HEADERS`. Install the updated bound script, dry-run first, then manually sync. Only approved session summary fields are stored; no names, GPS, raw samples or credentials. The browser reconciles explicit Garmin sport keys and measured distance/time with official workout rows, adds unambiguous new eligible winter sessions to dashboard distance, and supplements missing HR only on a unique match. Potential duplicates are excluded from incremental totals until reviewed. No official Workout Log rows are written by Garmin or the dashboard; benchmark/interval data remain authoritative. Non-eligible sports display separately. Field units and type keys must be checked against the owner's Garmin view before relying on totals. Cardiac drift requires aligned samples and is not estimated from averages.

## Concept2 forward-only integration
Install `integrations/concept2-sync.gs` as a separate file in the owner-only bound Apps Script project; store CONCEPT2_API_TOKEN in Script properties. Run `testConcept2Import` (no writes) and then `syncConcept2` to establish the persistent UTC activation cutoff. Old workouts are excluded. Do not reset the cutoff or install duplicate time-driven triggers. The optional Concept2 Workouts tab must match C2_HEADERS. The read-only dashboard loads only A:U, reconciles matching manual and Garmin erg sessions before adding new work meters, preserves the official workout and benchmark logs, and excludes uncertain matches. PM5 splits and average HR are shown when available; missing data stays missing. No raw stroke samples or sensitive tokens are published. Verify the first new workout and automatic execution before relying on the feed.

## Apple Health daily fallback
The owner-only Apple Health Data tab A:I is maintained by a separately authorized six-hour sync, not by the site. It stores daily steps, sleep minutes, resting heart rate, recorded walking/running distance and flights, along with local day offset, source and refresh time. Garmin's present measurements take precedence; only missing steps, sleep and resting HR are filled from Apple Health. Walking/running distance is an activity metric, never added to training distance. No raw health records or actual measurements in GitHub. A scheduled refresh does not force device sync.

## Workspace navigation
Training HQ, Hamilton HQ, Tasks and My Diary are the four primary destinations. The Fred monogram opens the existing home/links directory. Training is grouped into Overview, Sessions, Performance and Recovery, with a view chooser preserving all existing subviews, plus November archive. Hamilton HQ filters Hamilton-specific tasks and links to private academic files; My Diary links to the private diary folder and activity index without requesting additional OAuth scopes. The site defaults to Training HQ Overview. No source workbook or task records are mutated by the site.
