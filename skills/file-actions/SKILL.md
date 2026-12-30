---
name: file-actions
description: Record an approved finding in Sheets, draft an email in Gmail and set a Calendar re-check via Composio.
---
# File actions

Actions run only after a person approves. Code, not a model, chooses the tool, the recipient and the sheet.

| Step | Composio tool | When |
| --- | --- | --- |
| Register row | GOOGLESHEETS_SPREADSHEETS_VALUES_APPEND | every approved finding |
| Email draft (never sent automatically) | GMAIL_CREATE_EMAIL_DRAFT | outdated only |
| Re-check in 180 days | GOOGLECALENDAR_CREATE_EVENT | every approved finding |

With WALLROT_DRY_RUN=true nothing leaves the app; the planned calls are returned for display.
Before going live, confirm each tool's argument names against its current schema and pin its toolkit version.
