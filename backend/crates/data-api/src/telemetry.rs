//! Admin telemetry summary: turns stored events into the windowed figures the
//! admin console shows. Pure, so it is unit-tested without a database.

use std::collections::{HashMap, HashSet};

use chrono::{DateTime, Duration, Utc};
use serde_json::{json, Value};

/// One stored event, as the summary reads it.
pub struct Event {
    pub at: i64,
    pub uid: i64,
    pub role: String,
    pub kind: String,
    pub target: String,
    pub detail: Value,
}

/// Stored timestamps are seconds or milliseconds depending on the writer.
pub fn event_seconds(at: i64) -> f64 {
    if at > 1_000_000_000_000 { at as f64 / 1000.0 } else { at as f64 }
}

/// The summary of the last `days` days: totals, one row per day (events and
/// active users), the busiest kinds, roles, targets and users, and the newest
/// events for the table.
pub fn summarise(events: &[Event], days: i64, now: DateTime<Utc>) -> Value {
    let cutoff = (now - Duration::days(days)).timestamp() as f64;
    let today = now.date_naive();
    let mut series: Vec<(String, usize, HashSet<i64>)> = (0..days)
        .rev()
        .map(|offset| {
            ((today - Duration::days(offset)).format("%Y-%m-%d").to_string(), 0, HashSet::new())
        })
        .collect();
    let mut total = 0usize;
    let mut by_kind: HashMap<String, usize> = HashMap::new();
    let mut by_role: HashMap<String, usize> = HashMap::new();
    let mut by_target: HashMap<String, usize> = HashMap::new();
    // uid -> (role of its newest event, event count)
    let mut by_uid: HashMap<i64, (String, usize)> = HashMap::new();
    let mut users = HashSet::new();
    let mut recent = Vec::new();
    for event in events {
        let seconds = event_seconds(event.at);
        if seconds < cutoff {
            continue;
        }
        total += 1;
        let day = DateTime::from_timestamp(seconds as i64, 0)
            .unwrap_or(now)
            .format("%Y-%m-%d")
            .to_string();
        if let Some((_, count, day_users)) = series.iter_mut().find(|(date, _, _)| *date == day) {
            *count += 1;
            if event.uid != 0 {
                day_users.insert(event.uid);
            }
        }
        *by_kind.entry(event.kind.clone()).or_default() += 1;
        *by_role.entry(event.role.clone()).or_default() += 1;
        *by_target.entry(event.target.clone()).or_default() += 1;
        if event.uid != 0 {
            users.insert(event.uid);
            // Events arrive newest first, so the first role seen is the current one.
            let entry = by_uid.entry(event.uid).or_insert_with(|| (event.role.clone(), 0));
            entry.1 += 1;
        }
        if recent.len() < 50 {
            recent.push(json!({"at": event.at, "uid": event.uid, "role": event.role,
                "kind": event.kind, "target": event.target, "detail": event.detail}));
        }
    }
    let ranked = |map: HashMap<String, usize>| -> Vec<(String, usize)> {
        let mut items: Vec<(String, usize)> = map.into_iter().collect();
        items.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
        items
    };
    let by_kind = ranked(by_kind);
    let by_role = ranked(by_role);
    let mut by_target = ranked(by_target);
    by_target.truncate(10);
    let mut uid_rows: Vec<(i64, String, usize)> =
        by_uid.into_iter().map(|(uid, (role, count))| (uid, role, count)).collect();
    uid_rows.sort_by(|a, b| b.2.cmp(&a.2).then_with(|| a.0.cmp(&b.0)));
    uid_rows.truncate(10);
    let pairs = |rows: Vec<(String, usize)>| -> Vec<Value> {
        rows.into_iter().map(|(name, count)| json!([name, count])).collect()
    };
    json!({
        "total": total,
        "uniqueUsers": users.len(),
        "series": series.into_iter()
            .map(|(date, count, day_users)| json!({"date": date, "count": count, "users": day_users.len()}))
            .collect::<Vec<_>>(),
        "byKind": pairs(by_kind),
        "byRole": pairs(by_role),
        "byTarget": pairs(by_target),
        "byUid": uid_rows.into_iter().map(|(uid, role, count)| json!({"uid": uid, "role": role, "count": count})).collect::<Vec<_>>(),
        "recent": recent
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn event(at: i64, uid: i64, kind: &str) -> Event {
        Event { at, uid, role: "free".into(), kind: kind.into(), target: String::new(), detail: json!({}) }
    }

    fn now() -> DateTime<Utc> {
        DateTime::from_timestamp(1_800_000_000, 0).unwrap()
    }

    #[test]
    fn reads_seconds_and_milliseconds() {
        assert_eq!(event_seconds(1_800_000_000), 1_800_000_000.0);
        assert_eq!(event_seconds(1_800_000_000_000), 1_800_000_000.0);
    }

    #[test]
    fn keeps_only_the_window_and_counts_users_per_day() {
        let now = now();
        let day = 86_400;
        let events = vec![
            event(now.timestamp() - day, 1, "app_open"), // yesterday
            event(now.timestamp() - day + 60, 1, "app_open"), // same user again
            event(now.timestamp() - day + 120, 2, "login"), // second user
            event((now.timestamp() - 10) * 1000, 0, "mcp_call"), // millis, anonymous
            event(now.timestamp() - 40 * day, 3, "login"), // outside the window
        ];
        let summary = summarise(&events, 7, now);
        assert_eq!(summary["total"], 4);
        assert_eq!(summary["uniqueUsers"], 2);
        let series = summary["series"].as_array().unwrap();
        assert_eq!(series.len(), 7);
        assert_eq!(series.last().unwrap()["count"], 1);
        assert_eq!(series.last().unwrap()["users"], 0);
        let yesterday = &series[series.len() - 2];
        assert_eq!(yesterday["count"], 3);
        assert_eq!(yesterday["users"], 2);
    }

    #[test]
    fn ranks_targets_and_users_and_keeps_the_newest_role() {
        let now = now();
        let mut events = Vec::new();
        for i in 0..12 {
            events.push(Event { target: format!("/t{}", i % 11), ..event(now.timestamp() - i, 7, "app_open") });
        }
        // The newest event of uid 7 has the admin role; older ones must not override it.
        events[0].role = "admin".into();
        let summary = summarise(&events, 7, now);
        assert_eq!(summary["byTarget"].as_array().unwrap().len(), 10);
        assert_eq!(summary["byUid"][0]["uid"], 7);
        assert_eq!(summary["byUid"][0]["role"], "admin");
        assert_eq!(summary["byUid"][0]["count"], 12);
    }

    #[test]
    fn keeps_fifty_recent_events() {
        let now = now();
        let events: Vec<Event> = (0..60).map(|i| event(now.timestamp() - i, 1, "login")).collect();
        let summary = summarise(&events, 7, now);
        assert_eq!(summary["recent"].as_array().unwrap().len(), 50);
        assert_eq!(summary["byKind"][0], json!(["login", 60]));
    }
}
