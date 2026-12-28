# Training HQ

A small, dependency-free foundation for a permanent personal training dashboard. Six tabs, manual rowing and daily recovery check-ins, and a replaceable data adapter.

## Run locally
From the project directory:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://localhost:8000. Use fictional test entries only. The prototype uses browser localStorage (not encrypted or backed up); PR and calendar views are placeholders. No live integration or authentication is enabled.

## Architecture
- index.html — app shell
- src/style.css — responsive light theme
- src/app.js — tab navigation and UI
- src/data.js — local storage adapter, to be replaced with authorized private data access

## Next milestone: Google authorization
The intended release architecture is a public, data-free GitHub Pages shell with Google OAuth and the Google Sheets API. OAuth configuration and authorization must be completed and tested before any deployment. See docs/privacy-and-setup.md.

Private repository, no deployment configuration, no personal records or secrets. Review changes on a feature branch before merging.
