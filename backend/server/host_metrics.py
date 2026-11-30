"""Live host metrics for the admin health page, read from /proc and the filesystem."""

from __future__ import annotations

import shutil
import time


def host_metrics() -> dict:
    cpu = None
    try:
        def sample():
            with open("/proc/stat") as handle:
                fields = [int(value) for value in handle.readline().split()[1:]]
            return fields[3] + fields[4], sum(fields)

        idle1, total1 = sample()
        time.sleep(0.2)
        idle2, total2 = sample()
        if total2 > total1:
            cpu = round(max(0.0, 1 - (idle2 - idle1) / (total2 - total1)) * 100, 1)
    except Exception:
        pass

    memory = None
    try:
        values = {}
        with open("/proc/meminfo") as handle:
            for line in handle:
                key, value = line.split(":", 1)
                values[key] = int(value.strip().split()[0])
        total = values.get("MemTotal", 0)
        available = values.get("MemAvailable", values.get("MemFree", 0))
        if total:
            memory = {
                "totalBytes": total * 1024,
                "availableBytes": available * 1024,
                "percent": round((total - available) / total * 100, 1),
            }
    except Exception:
        pass

    disk = None
    try:
        usage = shutil.disk_usage("/")
        disk = {
            "totalBytes": usage.total,
            "freeBytes": usage.free,
            "percent": round(usage.used / usage.total * 100, 1),
        }
    except Exception:
        pass

    uptime = None
    try:
        with open("/proc/uptime") as handle:
            uptime = int(float(handle.read().split()[0]))
    except Exception:
        pass

    return {"cpuPercent": cpu, "memory": memory, "disk": disk, "uptimeSeconds": uptime}
