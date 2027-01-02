# Opt-in Travel Queue checkoff sync

The usual Fred HQ login stays read-only. In Travel HQ, **Enable checkoffs** requests a separate, session-only Google OAuth `drive.file` token; it never requests the general spreadsheets write or Drive write scope. It permits the app to access files the owner explicitly picks, and Fred restricts its writes to the exact private registry-linked Travel Queue. The site also verifies via Drive metadata that the file is an owner-owned, unshared, editable Google spreadsheet. No private sheet ID or API key goes in GitHub.

## One-time Google setup (owner only)

If the file was previously granted to this Google Cloud application, clicking Enable checkoffs may be sufficient. Otherwise:

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select the **existing Fred OAuth project's** settings; do not create a new project or OAuth client. Confirm the web client ID matches the one configured in Fred HQ.
2. In APIs & Services > Library, enable Google Drive API and Google Picker API if not already enabled. Google Sheets API should already be enabled for Fred HQ. In the OAuth consent screen, add `https://www.googleapis.com/auth/drive.file` if required.
3. In APIs & Services > Credentials, create a **restricted browser API key** for Picker. Under application restrictions choose Websites; permit only `https://silasgroves.github.io/*` and `https://docs.google.com/*` (Google Picker's iframe). Under API restrictions allow only Google Picker API and Google Drive API. Do not send the key in chat or commit it. No client secret is needed. See [Google's Picker setup instructions](https://developers.google.com/workspace/drive/picker/guides/web-picker-sample).
4. Open Fred HQ and sign in as the owner. Travel HQ > Enable checkoffs. Accept the per-file Google authorization, not a broad write grant. If prompted, paste the restricted browser key into the field and select **only Fred — Travel Queue**. The app rejects an incorrect selection. The key is used for the Picker launch only and is not persisted. Once the file entitlement has been granted, subsequent sessions should not require a key; the app attempts the exact known workbook first.
5. Verify that the control says Completion sync enabled. The usual dashboard login is still read-only. If access fails, leave checkoffs disabled and review the project, account and workbook's Restricted sharing. Never make the sheet public.

## Activity state

- Check the circle or choose Mark complete; an activity moves to Completed only after a verified history append. Skip has its own tab and is not counted as complete. Undo restores the previous open activity state (or Planned for items marked closed before the history feature).
- An activity is identified by stable Trip ID and Item ID. The Itinerary tab's Activity status is the baseline; the existing Activity History tab A:H is the canonical record of subsequent dashboard checkoffs. Read both tabs together. No booking, date, reservation, other HQ data, or calendar is modified.
- Each event has a nonce and predecessor nonce in its ID. Replay in append order; only matching predecessor and prior status changes take effect, and duplicate/stale concurrent changes are ignored. Undo links to the reversed event. The app verifies a fresh owner-only file and reads state before the append and reads back after it. An uncertain network outcome is reconciled, never blindly retried. Do not manually reorder history or change its headers; a deliberate baseline correction must reconcile subsequent events.
- Cross-device sync is online via the private workbook: refresh the dashboard on the other device. No cached private itinerary, offline writes, server credentials, or new sharing. Disable for session or sign out to clear write access from app memory; revoke the app's Google access if you want to remove its authorization. No real checkoffs are made in the public fictional demo.
