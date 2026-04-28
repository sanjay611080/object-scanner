"""Append scan submissions to an .xlsx file via openpyxl."""

from __future__ import annotations

import threading
from pathlib import Path
from typing import Dict, List

from openpyxl import Workbook, load_workbook

COLUMNS = [
    "timestamp",
    "session_id",
    "label",
    "confidence",
    "weight_kg",
    "servo_angle",
    "tokens_awarded",
    "front_image",
    "side_image",
    "top_image",
]


class ExcelLogger:
    def __init__(self, path: Path):
        self.path = Path(path)
        self._lock = threading.Lock()
        if not self.path.exists():
            wb = Workbook()
            ws = wb.active
            ws.title = "Scans"
            ws.append(COLUMNS)
            wb.save(self.path)

    def append(self, record: Dict) -> None:
        with self._lock:
            wb = load_workbook(self.path)
            ws = wb["Scans"]
            ws.append([record.get(c, "") for c in COLUMNS])
            wb.save(self.path)

    def total_tokens(self) -> int:
        with self._lock:
            if not self.path.exists():
                return 0
            wb = load_workbook(self.path, read_only=True)
            ws = wb["Scans"]
            total = 0
            for i, row in enumerate(ws.iter_rows(values_only=True)):
                if i == 0:
                    continue
                try:
                    total += int(row[6] or 0)
                except (TypeError, ValueError):
                    pass
            return total

    def recent(self, limit: int = 20) -> List[Dict]:
        with self._lock:
            if not self.path.exists():
                return []
            wb = load_workbook(self.path, read_only=True)
            ws = wb["Scans"]
            rows = list(ws.iter_rows(values_only=True))[1:]
            rows = rows[-limit:][::-1]
            return [dict(zip(COLUMNS, r)) for r in rows]
