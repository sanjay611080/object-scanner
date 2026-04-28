"""
Thin wrapper around pyserial that talks to the Arduino servo sketch.

Wire protocol (line-based, 9600 baud):
    "A<angle>\n"   -> rotate to <angle> degrees (0..180)
    "R\n"          -> reset to 0 degrees

If the serial port is unavailable (development laptop, CI) the controller
silently falls back to a no-op simulation so the rest of the app keeps working.
"""

from __future__ import annotations

import threading
import time
from typing import Optional

try:
    import serial  # pyserial
except ImportError:  # pragma: no cover
    serial = None  # type: ignore


class ServoController:
    def __init__(self, port: str = "/dev/cu.usbmodem1101", baud: int = 9600):
        self.port = port
        self.baud = baud
        self._ser: Optional["serial.Serial"] = None
        self._lock = threading.Lock()
        self._connect()

    def _connect(self) -> None:
        if serial is None:
            print("[servo] pyserial not installed — running in simulation mode")
            return
        try:
            self._ser = serial.Serial(self.port, self.baud, timeout=1)
            time.sleep(2)  # Arduino auto-resets on connect
            print(f"[servo] connected on {self.port}")
        except Exception as e:
            print(f"[servo] could not open {self.port}: {e} — simulating")
            self._ser = None

    def _write(self, line: str) -> None:
        with self._lock:
            if self._ser is None:
                print(f"[servo:sim] {line.strip()}")
                return
            try:
                self._ser.write(line.encode("utf-8"))
                self._ser.flush()
            except Exception as e:
                print(f"[servo] write failed: {e}")

    def rotate(self, angle: int) -> None:
        angle = max(0, min(180, int(angle)))
        self._write(f"A{angle}\n")

    def reset(self) -> None:
        self._write("R\n")

    def rotate_then_reset(self, angle: int, hold_seconds: int = 5) -> None:
        """Rotate to `angle`, hold for `hold_seconds`, then reset to 0.

        Runs the hold + reset on a background thread so the HTTP request
        returns immediately and the UI countdown stays in sync.
        """
        self.rotate(angle)

        def _later() -> None:
            time.sleep(hold_seconds)
            self.reset()

        threading.Thread(target=_later, daemon=True).start()
