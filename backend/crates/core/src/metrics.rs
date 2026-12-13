//! Live host metrics from /proc and statvfs, matching the Python service.

use serde_json::{json, Value};
use std::fs;
use std::mem::MaybeUninit;

fn cpu_percent() -> Option<f64> {
    fn sample() -> Option<(u64, u64)> {
        let line = fs::read_to_string("/proc/stat").ok()?;
        let fields: Vec<u64> = line.lines().next()?.split_whitespace().skip(1)
            .filter_map(|v| v.parse().ok()).collect();
        if fields.len() < 5 { return None; }
        let idle = fields[3] + fields[4];
        Some((idle, fields.iter().sum()))
    }
    let (idle1, total1) = sample()?;
    std::thread::sleep(std::time::Duration::from_millis(200));
    let (idle2, total2) = sample()?;
    if total2 <= total1 { return None; }
    Some((1.0 - (idle2 - idle1) as f64 / (total2 - total1) as f64).clamp(0.0, 1.0) * 100.0)
}

fn memory() -> Option<Value> {
    let text = fs::read_to_string("/proc/meminfo").ok()?;
    let mut values = std::collections::HashMap::new();
    for line in text.lines() {
        let (key, value) = line.split_once(':')?;
        values.insert(key, value.split_whitespace().next()?.parse::<u64>().ok()? * 1024);
    }
    let total = *values.get("MemTotal")?;
    let available = values.get("MemAvailable").or_else(|| values.get("MemFree")).copied()?;
    if total == 0 { return None; }
    Some(json!({
        "totalBytes": total,
        "availableBytes": available,
        "percent": round1((total - available) as f64 * 100.0 / total as f64)
    }))
}

fn disk() -> Option<Value> {
    unsafe {
        let mut stat: MaybeUninit<libc::statvfs> = MaybeUninit::uninit();
        if libc::statvfs(b"/\0".as_ptr() as *const _, stat.as_mut_ptr()) != 0 { return None; }
        let stat = stat.assume_init();
        let total = stat.f_blocks * stat.f_frsize;
        let free = stat.f_bfree * stat.f_frsize;
        if total == 0 { return None; }
        Some(json!({
            "totalBytes": total,
            "freeBytes": free,
            "percent": round1((total - free) as f64 * 100.0 / total as f64)
        }))
    }
}

fn round1(value: f64) -> f64 { (value * 10.0).round() / 10.0 }

pub fn host_metrics() -> Value {
    let uptime = fs::read_to_string("/proc/uptime").ok()
        .and_then(|text| text.split_whitespace().next().and_then(|v| v.parse::<f64>().ok()))
        .map(|v| v as u64);
    json!({
        "cpuPercent": cpu_percent().map(round1),
        "memory": memory(),
        "disk": disk(),
        "uptimeSeconds": uptime
    })
}
