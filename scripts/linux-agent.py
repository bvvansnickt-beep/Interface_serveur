#!/usr/bin/env python3
"""Lightweight, dependency-free Linux hardware telemetry agent."""

from __future__ import annotations

import csv
import io
import json
import logging
import os
import re
import shutil
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

LOGGER = logging.getLogger("homelab-metrics")
GIB = 1024**3
_cpu_lock = threading.Lock()
_previous_cpu: tuple[int, int] | None = None


def _read_cpu_percent() -> float | None:
    """Return CPU busy percentage since the previous sample; first sample is unknown."""
    global _previous_cpu
    with _cpu_lock:
        try:
            with open("/proc/stat", "r", encoding="ascii") as stat_file:
                fields = stat_file.readline().split()
            if not fields or fields[0] != "cpu":
                return None
            counters = [int(value) for value in fields[1:]]
            if len(counters) < 4:
                return None
            total = sum(counters)
            idle = counters[3] + (counters[4] if len(counters) > 4 else 0)
        except (OSError, ValueError):
            return None
        previous = _previous_cpu
        _previous_cpu = (total, idle)
        if previous is None:
            return None
        delta_total = total - previous[0]
        delta_idle = idle - previous[1]
    if delta_total <= 0:
        return None
    return round(max(0.0, min(100.0, (delta_total - delta_idle) * 100.0 / delta_total)), 1)


def _read_memory() -> tuple[float | None, float | None]:
    try:
        values: dict[str, int] = {}
        with open("/proc/meminfo", "r", encoding="ascii") as meminfo:
            for line in meminfo:
                match = re.match(r"^(MemTotal|MemAvailable):\s+(\d+)\s+kB", line)
                if match:
                    values[match.group(1)] = int(match.group(2))
        total_kib = values["MemTotal"]
        available_kib = values["MemAvailable"]
        used_kib = max(0, total_kib - available_kib)
        return round(used_kib * 1024 / GIB, 2), round(total_kib * 1024 / GIB, 2)
    except (OSError, KeyError, ValueError):
        return None, None


def _temperature_from_file(path: str) -> float | None:
    try:
        with open(path, "r", encoding="ascii") as sensor:
            raw_value = int(sensor.read().strip())
        value = raw_value / 1000.0 if abs(raw_value) >= 1000 else float(raw_value)
        return round(value, 1) if -20 <= value <= 150 else None
    except (OSError, ValueError):
        return None


def _read_cpu_temperature() -> float | None:
    candidates: list[tuple[int, float]] = []
    thermal_root = "/sys/class/thermal"
    try:
        for zone in os.listdir(thermal_root):
            if not zone.startswith("thermal_zone"):
                continue
            base = os.path.join(thermal_root, zone)
            try:
                with open(os.path.join(base, "type"), "r", encoding="ascii") as zone_type_file:
                    zone_type = zone_type_file.read().strip().lower()
            except OSError:
                continue
            if any(token in zone_type for token in ("x86_pkg_temp", "cpu", "package", "coretemp", "k10temp")):
                value = _temperature_from_file(os.path.join(base, "temp"))
                if value is not None:
                    priority = 0 if "pkg" in zone_type or "package" in zone_type else 1
                    candidates.append((priority, value))
    except OSError:
        pass

    hwmon_root = "/sys/class/hwmon"
    try:
        for device in os.listdir(hwmon_root):
            base = os.path.join(hwmon_root, device)
            try:
                with open(os.path.join(base, "name"), "r", encoding="ascii") as name_file:
                    chip_name = name_file.read().strip().lower()
            except OSError:
                continue
            if not any(token in chip_name for token in ("coretemp", "k10temp", "zenpower", "cpu_thermal")):
                continue
            for sensor_name in os.listdir(base):
                if not re.fullmatch(r"temp\d+_input", sensor_name):
                    continue
                sensor_index = sensor_name.removesuffix("_input").removeprefix("temp")
                try:
                    with open(os.path.join(base, f"temp{sensor_index}_label"), "r", encoding="ascii") as label_file:
                        label = label_file.read().strip().lower()
                except OSError:
                    label = chip_name
                if not any(token in label for token in ("package", "cpu", "tctl", "tdie", "core")):
                    continue
                value = _temperature_from_file(os.path.join(base, sensor_name))
                if value is not None:
                    priority = 0 if "package" in label or "tdie" in label else 1
                    candidates.append((priority, value))
    except OSError:
        pass
    if not candidates:
        return None
    best_priority = min(priority for priority, _ in candidates)
    preferred = [value for priority, value in candidates if priority == best_priority]
    return round(sum(preferred) / len(preferred), 1)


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
    paths = [item.strip() for item in os.environ.get("HOMELAB_DISK_PATHS", "/,/mnt/stockage").split(",") if item.strip()]
    devices: set[int] = set()
    total_bytes = 0
    used_bytes = 0
    for path in paths:
        try:
            stat = os.statvfs(path)
            device = os.stat(path).st_dev
            if device in devices:
                continue
            devices.add(device)
            total = stat.f_blocks * stat.f_frsize
            if total <= 0:
                continue
            total_bytes += total
            used_bytes += (stat.f_blocks - stat.f_bfree) * stat.f_frsize
        except OSError:
            continue
    if total_bytes <= 0:
        return None
    return round(max(0.0, min(100.0, used_bytes * 100.0 / total_bytes)), 1)


def _format_uptime(seconds: float) -> str:
    minutes = max(0, int(seconds // 60))
    days, minutes = divmod(minutes, 24 * 60)
    hours, minutes = divmod(minutes, 60)
    return f"{days}d {hours:02d}h {minutes:02d}m"


def collect_metrics() -> dict[str, Any]:
    try:
        with open("/proc/uptime", "r", encoding="ascii") as uptime_file:
            uptime_seconds = float(uptime_file.read().split()[0])
        uptime = _format_uptime(uptime_seconds)
    except (OSError, ValueError, IndexError):
        uptime = None
    ram_used, ram_total = _read_memory()
    gpu_percent, gpu_temp, vram_used, vram_total = _read_gpu()
    return {
        "online": True,
        "cpuPercent": _read_cpu_percent(),
        "cpuTemp": _read_cpu_temperature(),
        "ramUsedGb": ram_used,
        "ramTotalGb": ram_total,
        "gpuPercent": gpu_percent,
        "gpuTemp": gpu_temp,
        "vramUsedGb": vram_used,
        "vramTotalGb": vram_total,
        "diskPercent": _read_disk_percent(),
        "uptime": uptime,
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


def main() -> None:
    logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO").upper(), format="%(asctime)s %(levelname)s %(message)s")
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
