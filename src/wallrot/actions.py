"""L7: Composio actions. Code picks tools and recipients; no model does."""
import os
from datetime import date, timedelta

from .config import Settings
from .schemas import Finding


class Actions:
    def __init__(self, settings: Settings, client=None):
        self.s = settings
        self._client = client

    def _run(self, slug: str, arguments: dict) -> dict:
        if self.s.dry_run:
            return {"tool": slug, "dry_run": True, "arguments": arguments}
        if self._client is None:
            from composio import Composio
            self._client = Composio()
        toolkit = slug.split("_", 1)[0]
        res = self._client.tools.execute(
            slug, arguments, user_id=self.s.user_id,
            version=os.environ[f"COMPOSIO_VERSION_{toolkit}"],
        )
        return {"tool": slug, "dry_run": False, "result": res}

    def file(self, f: Finding, today: date | None = None) -> list[dict]:
        if not f.approved:
            raise PermissionError("a person must approve a finding before any action")
        today = today or date.today()
        recheck = today + timedelta(days=180)
        row = [today.isoformat(), f.notice.title, f.claim.text, f.judgement.verdict.value,
               f.judgement.quote, f.judgement.source_url, recheck.isoformat()]
        out = [self._run("GOOGLESHEETS_SPREADSHEETS_VALUES_APPEND", {
            "spreadsheetId": self.s.sheet_id, "range": "Register!A:G",
            "valueInputOption": "RAW", "values": [row]})]
        if f.judgement.verdict == "outdated":
            out.append(self._run("GMAIL_CREATE_EMAIL_DRAFT", {
                "recipient_email": self.s.owner_email,
                "subject": f"Please replace a notice: {f.notice.title}",
                "body": (f"The notice says: {f.claim.text}\n\n"
                         f"The official source says: {f.judgement.quote}\n"
                         f"{f.judgement.source_url}\n\nChecked {today.isoformat()}.")}))
        out.append(self._run("GOOGLECALENDAR_CREATE_EVENT", {
            "summary": f"Re-check notice: {f.notice.title}",
            "start_datetime": f"{recheck.isoformat()}T10:00:00",
            "event_duration_minutes": 15, "create_meeting_room": False}))
        return out
