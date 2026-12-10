"""Standard-library checks for the telemetry agent's normalized contract."""

from __future__ import annotations

import importlib.util
import json
import os
import threading
import unittest
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen
from unittest.mock import patch
from http.server import ThreadingHTTPServer


SCRIPT_DIR = Path(__file__).resolve().parent


def load_agent(module_name: str, filename: str):
    spec = importlib.util.spec_from_file_location(module_name, SCRIPT_DIR / filename)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load {filename}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


linux_agent = load_agent("homelab_linux_agent", "linux-agent.py")
windows_agent = load_agent("homelab_windows_agent", "windows-agent.py")


EXPECTED_METRIC_FIELDS = {
    "online",
    "cpuPercent",
    "cpuTemp",
    "ramUsedGb",
    "ramTotalGb",
    "gpuPercent",
    "gpuTemp",
    "vramUsedGb",
    "vramTotalGb",
    "diskPercent",
    "uptime",
}


class AgentContractTests(unittest.TestCase):
    def test_linux_uptime_format(self) -> None:
        self.assertEqual(linux_agent._format_uptime(1_234_567), "14d 06h 56m")

    def test_windows_uptime_format(self) -> None:
        self.assertEqual(windows_agent._format_uptime(1_234_567), "14d 06h 56m")

    def test_linux_gpu_absence_is_null_not_zero(self) -> None:
        with patch.object(linux_agent.shutil, "which", return_value=None):
            self.assertEqual(linux_agent._read_gpu(), (None, None, None, None))

    def test_windows_gpu_absence_is_null_not_zero(self) -> None:
        with patch.object(windows_agent.shutil, "which", return_value=None):
            self.assertEqual(windows_agent._read_gpu(), (None, None, None, None))

    @unittest.skipUnless(os.name == "nt", "Windows system API integration requires Windows 11")
    def test_windows_agent_returns_normalized_real_measurements(self) -> None:
        metrics = windows_agent.collect_metrics()
        self.assertEqual(set(metrics), EXPECTED_METRIC_FIELDS)
        self.assertIs(metrics["online"], True)
        self.assertIsInstance(metrics["ramTotalGb"], float)
        self.assertIsInstance(metrics["diskPercent"], float)
        self.assertGreaterEqual(metrics["diskPercent"], 0.0)
        self.assertLessEqual(metrics["diskPercent"], 100.0)
        self.assertRegex(metrics["uptime"], r"^\d+d \d{2}h \d{2}m$")
        self.assertIsNone(metrics["cpuTemp"])

    @unittest.skipUnless(os.name == "nt", "Windows HTTP-agent check requires Windows 11")
    def test_windows_http_endpoints_respond_with_real_json(self) -> None:
        server = ThreadingHTTPServer(("127.0.0.1", 0), windows_agent.MetricsHandler)
        server.daemon_threads = True
        thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
        thread.start()
        base_url = f"http://127.0.0.1:{server.server_address[1]}"
        try:
            with urlopen(f"{base_url}/health", timeout=2) as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.loads(response.read()), {"status": "ok"})
            with urlopen(f"{base_url}/metrics", timeout=3) as response:
                metrics = json.loads(response.read())
                self.assertEqual(set(metrics), EXPECTED_METRIC_FIELDS)
                self.assertIs(metrics["online"], True)
        except URLError as error:
            if isinstance(error.reason, PermissionError):
                self.skipTest("The execution environment blocks local HTTP sockets")
            raise
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=2)

    @unittest.skipUnless(os.name == "posix", "Linux system metric integration requires Linux")
    def test_linux_agent_returns_normalized_real_measurements(self) -> None:
        metrics = linux_agent.collect_metrics()
        self.assertEqual(set(metrics), EXPECTED_METRIC_FIELDS)
        self.assertIs(metrics["online"], True)
        self.assertIsInstance(metrics["ramTotalGb"], float)
        self.assertIsInstance(metrics["uptime"], str)


if __name__ == "__main__":
    unittest.main()
