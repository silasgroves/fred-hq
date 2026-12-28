# Local Google OAuth setup
1. Open https://console.cloud.google.com/ and create/select a project named Training HQ.
2. Enable Google Sheets API in API Library.
3. Open Google Auth Platform. Configure app branding and audience (External for personal Gmail), keep Testing, and add your own Google account as a test user.
4. Under Data Access add https://www.googleapis.com/auth/spreadsheets.readonly. This permission allows read-only access to spreadsheets the signed-in account can access, not just one file. The app's first test targets only the URL you enter.
5. Under Clients create a Web application OAuth client. Add Authorized JavaScript origins http://localhost and http://localhost:8000. Leave redirect URIs blank for this browser token-popup flow. No client secret is needed; do not share one.
6. Run python3 -m http.server 8000 --bind 127.0.0.1 and navigate to http://localhost:8000. Paste the client ID into the setup field, click Connect Google, then select your test account. Paste the URL of a private spreadsheet and check access. It should return its title and sheet names only.
7. Test denied consent, an account that lacks spreadsheet permission, signing out, expiry, and reload. Confirm no private data is in source, persistent browser storage, network logs posted elsewhere, or unauthenticated UI.
8. Keep deployment disabled until review and authorization testing are complete. Add the eventual hosted origin separately, without its path, only after approval.

Official docs:
- https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid
- https://developers.google.com/identity/oauth2/web/guides/use-token-model
- https://developers.google.com/workspace/sheets/api/quickstart/js

## Hosted automatic workbook loading
The public config includes the owner-approved master workbook ID. The website opens it after Google approves read-only access, without a URL prompt. Never enable public sharing on the workbook.
