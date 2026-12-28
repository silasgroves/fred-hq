# Training HQ

A small, dependency-free foundation for a permanent personal training dashboard. Six tabs, manual rowing and daily recovery check-ins, and a replaceable data adapter.

## Run locally
From the project directory:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://localhost:8000. Use fictional test entries only. The prototype uses browser localStorage (not encrypted or backed up); PR and calendar views are placeholders. The Google authorization connection-test UI is present but cannot authenticate until you configure a web OAuth client and enable Sheets API. It reads only spreadsheet metadata; real training record mapping is pending.

## Architecture
- index.html — app shell
- src/style.css — responsive light theme
- src/app.js — tab navigation and UI
- src/data.js — local storage adapter, to be replaced with authorized private data access

## Google authorization setup
The intended release architecture is a public, data-free GitHub Pages shell with Google OAuth and the Google Sheets API. Follow docs/google-oauth.md. OAuth configuration and end-to-end testing must be completed before any deployment.

Private repository, no deployment configuration, no personal records or secrets. Review changes on a feature branch before merging.
