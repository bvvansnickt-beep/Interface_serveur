"""Lightweight Windows 11 telemetry agent using only the Python standard library."""

from __future__ import annotations

import ctypes
import csv
import io
import json
import logging
import os
import shutil
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from ctypes import wintypes

LOGGER = logging.getLogger("homelab-metrics")
GIB = 1024**3
_cpu_lock = threading.Lock()
_previous_cpu: tuple[int, int] | None = None


def _format_uptime(seconds: int) -> str:
    minutes = max(0, seconds // 60)
    days, minutes = divmod(minutes, 24 * 60)
    hours, minutes = divmod(minutes, 60)
    return f"{days}d {hours:02d}h {minutes:02d}m"


def _filetime_value(value: wintypes.FILETIME) -> int:
    return (value.dwHighDateTime << 32) | value.dwLowDateTime


def _read_cpu_percent() -> float | None:
    global _previous_cpu
    with _cpu_lock:
        try:
            kernel = wintypes.FILETIME()
            user = wintypes.FILETIME()
            idle = wintypes.FILETIME()
            kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
            get_system_times = kernel32.GetSystemTimes
            get_system_times.argtypes = [
                ctypes.POINTER(wintypes.FILETIME),
                ctypes.POINTER(wintypes.FILETIME),
                ctypes.POINTER(wintypes.FILETIME),
            ]
            get_system_times.restype = wintypes.BOOL
            if not get_system_times(ctypes.byref(idle), ctypes.byref(kernel), ctypes.byref(user)):
                return None
            total = _filetime_value(kernel) + _filetime_value(user)
            idle_ticks = _filetime_value(idle)
        except (AttributeError, OSError):
            return None
        previous = _previous_cpu
        _previous_cpu = (total, idle_ticks)
        if previous is None:
            return None
        delta_total = total - previous[0]
        delta_idle = idle_ticks - previous[1]
    if delta_total <= 0:
        return None
    return round(max(0.0, min(100.0, (delta_total - delta_idle) * 100.0 / delta_total)), 1)


class MEMORYSTATUSEX(ctypes.Structure):
    _fields_ = [
        ("dwLength", wintypes.DWORD),
        ("dwMemoryLoad", wintypes.DWORD),
        ("ullTotalPhys", ctypes.c_ulonglong),
        ("ullAvailPhys", ctypes.c_ulonglong),
        ("ullTotalPageFile", ctypes.c_ulonglong),
        ("ullAvailPageFile", ctypes.c_ulonglong),
        ("ullTotalVirtual", ctypes.c_ulonglong),
        ("ullAvailVirtual", ctypes.c_ulonglong),
        ("ullAvailExtendedVirtual", ctypes.c_ulonglong),
    ]


def _read_memory() -> tuple[float | None, float | None]:
    try:
        status = MEMORYSTATUSEX()
        status.dwLength = ctypes.sizeof(MEMORYSTATUSEX)
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        global_memory_status = kernel32.GlobalMemoryStatusEx
        global_memory_status.argtypes = [ctypes.POINTER(MEMORYSTATUSEX)]
        global_memory_status.restype = wintypes.BOOL
        if not global_memory_status(ctypes.byref(status)) or status.ullTotalPhys <= 0:
            return None, None
        used = max(0, status.ullTotalPhys - status.ullAvailPhys)
        return round(used / GIB, 2), round(status.ullTotalPhys / GIB, 2)
    except (AttributeError, OSError):
        return None, None


def _read_gpu() -> tuple[float | None, float | None, float | None, float | None]:
    executable = shutil.which("nvidia-smi")
    if not executable:
        return None, None, None, None
    command = [
        executable,
        "--query-gpu=utilization.gpu,temperature.gpu,memory.used,memory.total",
        "--format=csv,noheader,nounits",
    ]
    try:
        completed = subprocess.run(command, capture_output=True, text=True, check=True, timeout=1.0)
        row = next(csv.reader(io.StringIO(completed.stdout)))
        if len(row) != 4:
            return None, None, None, None

        def number(value: str) -> float | None:
            try:
                parsed = float(value.strip())
                return parsed if parsed >= 0 else None
            except ValueError:
                return None

        utilization, temperature, memory_used, memory_total = (number(value) for value in row)
        return (
            round(utilization, 1) if utilization is not None else None,
            round(temperature, 1) if temperature is not None else None,
            round(memory_used / 1024, 2) if memory_used is not None else None,
            round(memory_total / 1024, 2) if memory_total is not None else None,
        )
    except (OSError, subprocess.SubprocessError, csv.Error, StopIteration):
        return None, None, None, None


def _read_disk_percent() -> float | None:
    system_drive = os.environ.get("SystemDrive", "C:")
    root = system_drive.rstrip("\\/") + "\\"
    try:
        available = ctypes.c_ulonglong()
        total_free = ctypes.c_ulonglong()
        total = ctypes.c_ulonglong()
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        get_disk_space = kernel32.GetDiskFreeSpaceExW
        get_disk_space.argtypes = [
            wintypes.LPCWSTR,
            ctypes.POINTER(ctypes.c_ulonglong),
            ctypes.POINTER(ctypes.c_ulonglong),
            ctypes.POINTER(ctypes.c_ulonglong),
        ]
        get_disk_space.restype = wintypes.BOOL
        if not get_disk_space(root, ctypes.byref(available), ctypes.byref(total), ctypes.byref(total_free)) or total.value <= 0:
            return None
        used = max(0, total.value - total_free.value)
        return round(max(0.0, min(100.0, used * 100.0 / total.value)), 1)
    except (AttributeError, OSError):
        return None


def _read_uptime() -> str | None:
    try:
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        get_tick_count = kernel32.GetTickCount64
        get_tick_count.argtypes = []
        get_tick_count.restype = ctypes.c_ulonglong
        uptime_seconds = int(get_tick_count() // 1000)
        return _format_uptime(uptime_seconds)
    except (AttributeError, OSError):
        return None


def collect_metrics() -> dict[str, Any]:
    ram_used, ram_total = _read_memory()
    gpu_percent, gpu_temp, vram_used, vram_total = _read_gpu()
    return {
        "online": True,
        "cpuPercent": _read_cpu_percent(),
        "cpuTemp": None,
        "ramUsedGb": ram_used,
        "ramTotalGb": ram_total,
        "gpuPercent": gpu_percent,
        "gpuTemp": gpu_temp,
        "vramUsedGb": vram_used,
        "vramTotalGb": vram_total,
        "diskPercent": _read_disk_percent(),
        "uptime": _read_uptime(),
    }


class MetricsHandler(BaseHTTPRequestHandler):
    server_version = "HomelabMetrics/1.0"
    sys_version = ""

    def do_GET(self) -> None:
        if self.path not in ("/health", "/metrics"):
            self._send_json(404, {"error": "not_found"})
            return
        if self.path == "/health":
            self._send_json(200, {"status": "ok"})
            return
        self._send_json(200, collect_metrics())

    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload, separators=(",", ":"), allow_nan=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format_string: str, *args: object) -> None:
        LOGGER.info("%s - %s", self.client_address[0], format_string % args)


def _configure_logging() -> None:
    log_directory = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "HomelabPortal" / "logs"
    try:
        log_directory.mkdir(parents=True, exist_ok=True)
        from logging.handlers import RotatingFileHandler

        handler = RotatingFileHandler(log_directory / "metrics-agent.log", maxBytes=1_000_000, backupCount=2, encoding="utf-8")
        logging.basicConfig(level=logging.INFO, handlers=[handler], format="%(asctime)s %(levelname)s %(message)s")
    except OSError:
        logging.basicConfig(level=logging.CRITICAL)


def main() -> None:
    _configure_logging()
    host = os.environ.get("HOMELAB_METRICS_HOST", "0.0.0.0")
    port = int(os.environ.get("HOMELAB_METRICS_PORT", "9101"))
    server = ThreadingHTTPServer((host, port), MetricsHandler)
    server.daemon_threads = True
    server.request_queue_size = 16
    LOGGER.info("Metrics agent listening on %s:%d", host, port)
    try:
        server.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        LOGGER.info("Stopping metrics agent")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
