# Privacy and integration plan

## Foundation (current)
This is a local development prototype, not a secure production dashboard. Use fake records only. No GitHub Pages deployment, OAuth client credentials, spreadsheet connections, health integration, or live data are configured. A read-only metadata connection test is implemented in the code; see docs/google-oauth.md.

## Google Sheets access (next)
1. Confirm the existing training workbook and its structure. Keep sharing Restricted; do not publish it to the web.
2. Create or select a Google Cloud project, enable Sheets API, configure OAuth consent and the intended test user(s), and register a web OAuth client. Register the exact localhost development origin; add the eventual HTTPS site origin only after deployment is approved.
3. Use Google Identity Services to obtain an authorized, short-lived access token for read-only Sheets access. Use the narrowest scope that supports the intended workflow. Never put a client secret, access token, refresh token, or service account key in a static site or Git.
4. Fetch the explicitly configured private spreadsheet via Sheets API only after authorization. OAuth consent is not an access grant to an otherwise private sheet: Google must independently enforce its sharing permissions. Hold access tokens and fetched records in memory, not localStorage; clear records on sign-out and authorization failure. Do not log sensitive responses.
5. Add a signed-out state showing only a generic header and authorization control. Keep all real records out of source, build output, public assets, browser caches and Git history. Do not include third-party tracking.
6. Test with a separate unshared Google account; verify the sheet cannot be retrieved and records never appear in an unauthenticated browser. Test expiration, revocation, denied consent, network errors, and clearing data on sign-out.

## Future integrations
Apple Health and Garmin require a separately authorized import or sync bridge. Keep raw health exports and credentials out of Git. Reduce duplication, preserve source provenance and timestamps, and show missing metrics explicitly. Never infer a health metric that was not imported.

## Release gate
Do not enable Pages or change repository visibility until the owner explicitly approves, the authorization implementation works, and privacy checks pass. Hosting a static public shell does not make private Sheets public, but an insecure data configuration could expose records. Confirm hosting eligibility and settings at release time.

## Hosted v1.0 preview
The public data-free shell has been approved for free GitHub Pages hosting. The browser requests only the configured master workbook after Google authorization. The API scopes grant read-only access to spreadsheets the Google account already has permission to read, not write access. The UI loads known documented workbook tabs and keeps results and token in memory. The owner explicitly approved a hardcoded workbook ID in the public code. Google Drive sharing permissions remain Restricted; the ID alone grants no access. Verify access denial with a separate unshared account and use the fictional demo for UI validation before using real records. Health wearables are not connected.
