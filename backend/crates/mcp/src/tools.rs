//! MCP tool definitions and the helpers they share. Geo, chart and usage live here;
//! Newsmix, fwd and litfass have their own modules.

use base64::Engine;
use serde_json::{json, Value};

use crate::{AppState, Caller};

type Run = for<'a> fn(&'a Caller, &'a Value, &'a AppState) -> std::pin::Pin<Box<dyn std::future::Future<Output = Value> + Send + 'a>>;

pub struct Tool {
    pub name: &'static str,
    pub description: &'static str,
    pub schema: Value,
    pub valid: fn(&Value) -> bool,
    pub run: Run,
}

pub static TOOLS: std::sync::LazyLock<Vec<Tool>> = std::sync::LazyLock::new(|| {
    let mut tools = base();
    tools.extend(crate::newsmix::tools());
    tools.extend(crate::fwd::tools());
    tools.extend(crate::litfass::tools());
    tools.extend(crate::knowledge::tools());
    tools
});

fn base() -> Vec<Tool> { vec![
    Tool {
        name: "geo_draw",
        description: "Draw markers, circles, polylines and polygons on a MilitärNews geo map. Returns a shareable geo URL. Requires admin or an active Max pass.",
        schema: json!({
            "type": "object",
            "properties": {
                "shapes": {"type": "array", "minItems": 1, "maxItems": 50, "items": {"type": "object"}},
                "center": {"type": "object", "properties": {"lat": {"type": "number"}, "lng": {"type": "number"}}, "required": ["lat", "lng"]},
                "zoom": {"type": "number", "minimum": 1, "maximum": 20}
            },
            "required": ["shapes"]
        }),
        valid: |args| {
            let Some(shapes) = args.get("shapes").and_then(Value::as_array) else { return false };
            !shapes.is_empty() && shapes.len() <= 50 && shapes.iter().all(|shape| {
                let kind = shape.get("type").and_then(Value::as_str).unwrap_or("");
                matches!(kind, "marker" | "circle" | "polyline" | "polygon")
            })
        },
        run: |caller, args, state| Box::pin(async move {
            if !allowed(caller, "export", state).await { return denied(state, "export").await; }
            let shapes = args.get("shapes").and_then(Value::as_array).cloned().unwrap_or_default();
            let first = &shapes[0];
            let center = args.get("center").cloned().unwrap_or_else(|| {
                let lat = first.get("lat").and_then(Value::as_f64)
                    .or_else(|| first.get("points").and_then(Value::as_array)
                        .and_then(|points| points.first())
                        .and_then(|point| point.get(0)).and_then(Value::as_f64)).unwrap_or(0.0);
                let lng = first.get("lng").and_then(Value::as_f64)
                    .or_else(|| first.get("points").and_then(Value::as_array)
                        .and_then(|points| points.first())
                        .and_then(|point| point.get(1)).and_then(Value::as_f64)).unwrap_or(0.0);
                json!({"lat": lat, "lng": lng})
            });
            let payload = json!({"center": center, "zoom": args.get("zoom").and_then(Value::as_f64).unwrap_or(8.0), "shapes": shapes});
            let encoded = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(payload.to_string().as_bytes());
            let url = format!("{}/geo?draw={}", state.site_url, encoded);
            report(caller, state, "export", "geo_draw");
            text(&format!("Open this map in geo ({} shapes): {url}", shapes.len()))
        }),
    },
    Tool {
        name: "chart_create",
        description: "Create a MilitärNews-style chart from labels and series. Returns an SVG data URL, or a PNG one with format=png. Requires admin or an active Max pass.",
        schema: json!({
            "type": "object",
            "properties": {
                "title": {"type": "string", "minLength": 1, "maxLength": 120},
                "subtitle": {"type": "string", "maxLength": 160},
                "paper": {"type": "string", "maxLength": 40},
                "watermark": {"type": "string", "maxLength": 40},
                "theme": {"type": "string", "enum": ["dark", "light"]},
                "source": {"type": "string", "maxLength": 80},
                "type": {"type": "string", "enum": ["bar", "line"]},
                "stacked": {"type": "boolean"},
                "labels": {"type": "array", "minItems": 1, "maxItems": 40, "items": {"type": "string"}},
                "series": {"type": "array", "minItems": 1, "maxItems": 8, "items": {"type": "object"}},
                "orientation": {"type": "string", "enum": ["landscape", "portrait"]},
                "format": {"type": "string", "enum": ["svg", "png"], "description": "Output format (default svg). With png the chart comes back as a PNG data URL instead of SVG."}
            },
            "required": ["title", "type", "labels", "series"]
        }),
        valid: |args| {
            let title = args.get("title").and_then(Value::as_str).unwrap_or("");
            let kind = args.get("type").and_then(Value::as_str).unwrap_or("");
            let labels = args.get("labels").and_then(Value::as_array);
            let series = args.get("series").and_then(Value::as_array);
            !title.is_empty() && title.len() <= 120 && matches!(kind, "bar" | "line")
                && labels.is_some_and(|v| !v.is_empty() && v.len() <= 40)
                && series.is_some_and(|v| !v.is_empty() && v.len() <= 8)
        },
        run: |caller, args, state| Box::pin(async move {
            if !allowed(caller, "export", state).await { return denied(state, "export").await; }
            let svg = chart_svg(args);
            let title = args.get("title").and_then(Value::as_str).unwrap_or("");
            let (mime, encoded) = if args.get("format").and_then(Value::as_str) == Some("png") {
                // Rasterizing is CPU work: keep it off the async worker.
                let png_svg = svg.clone();
                let png = tokio::task::spawn_blocking(move || chart_png(&png_svg)).await.ok().flatten();
                match png {
                    Some(png) => ("image/png", base64::engine::general_purpose::STANDARD.encode(png)),
                    None => ("image/svg+xml", base64::engine::general_purpose::STANDARD.encode(svg.as_bytes())),
                }
            } else {
                ("image/svg+xml", base64::engine::general_purpose::STANDARD.encode(svg.as_bytes()))
            };
            report(caller, state, "export", "chart_create");
            text(&format!("Chart ready: {title}\ndata:{mime};base64,{encoded}"))
        }),
    },
    Tool {
        name: "mcp_usage",
        description: "Show your remaining MCP usage this hour.",
        schema: json!({"type": "object", "properties": {}}),
        valid: |_| true,
        run: |caller, _args, state| Box::pin(async move {
            let (calls, exports, call_limit, export_limit) = state.limits.usage(caller.source, caller.uid).await;
            text(&format!("Tool calls: {calls}/{call_limit}\nExports: {exports}/{export_limit}"))
        }),
    },
]}

pub fn list() -> Vec<Value> {
    TOOLS.iter().map(|tool| json!({
        "name": tool.name, "description": tool.description, "inputSchema": tool.schema
    })).collect()
}

pub fn text(message: &str) -> Value {
    json!({"content": [{"type": "text", "text": message}]})
}

/// A structured result: the JSON as text for every client plus `structuredContent`.
pub fn data(value: Value) -> Value {
    let rendered = serde_json::to_string_pretty(&value).unwrap_or_default();
    json!({"content": [{"type": "text", "text": rendered}], "structuredContent": value})
}

/// A tool-level failure the assistant can read and explain.
pub fn error(message: &str) -> Value {
    json!({"content": [{"type": "text", "text": message}], "isError": true})
}

/// Take one unit of `kind` (`call` or `export`) from the caller's hourly budget.
pub async fn allowed(caller: &Caller, kind: &str, state: &AppState) -> bool {
    state.limits.take(caller.source, caller.uid, kind).await
}

pub async fn denied(state: &AppState, kind: &str) -> Value {
    let limit = if kind == "export" { state.limits.export_limit } else { state.limits.call_limit };
    error(&format!("Usage limit reached ({limit} per hour). Admins are unlimited."))
}

/// Record a tool use in the site telemetry (`kind` is `call` or `export`).
/// Fire and forget: the answer never waits for the telemetry round trip.
pub fn report(caller: &Caller, state: &AppState, kind: &str, target: &str) {
    let client = state.http.clone();
    let url = format!("{}/event", state.data_url);
    let key = state.data_key.clone();
    let body = json!({"uid": caller.uid, "role": caller.source,
        "kind": if kind == "export" { "mcp_export" } else { "mcp_call" },
        "target": target, "at": chrono::Utc::now().timestamp_millis()});
    tokio::spawn(async move {
        let result = client.post(url).bearer_auth(key).json(&body).send().await;
        if let Err(error) = result {
            tracing::warn!(%error, "MCP telemetry skipped");
        }
    });
}

/// Argument checks shared by the validators. A missing or null optional argument passes.
pub fn opt_str(args: &Value, key: &str, max: usize) -> bool {
    match args.get(key) {
        None | Some(Value::Null) => true,
        Some(Value::String(value)) => value.chars().count() <= max,
        _ => false,
    }
}

pub fn opt_int(args: &Value, key: &str, min: i64, max: i64) -> bool {
    match args.get(key) {
        None | Some(Value::Null) => true,
        Some(value) => value.as_i64().is_some_and(|number| (min..=max).contains(&number)),
    }
}

pub fn opt_bool(args: &Value, key: &str) -> bool {
    matches!(args.get(key), None | Some(Value::Null) | Some(Value::Bool(_)))
}

/// A trimmed, non-empty string argument.
pub fn arg_str<'a>(args: &'a Value, key: &str) -> Option<&'a str> {
    args.get(key).and_then(Value::as_str).map(str::trim).filter(|value| !value.is_empty())
}

/// The arguments are a JSON object (clients may also omit them, which arrives as `{}`).
pub fn is_object(args: &Value) -> bool {
    args.is_object()
}

fn esc(value: &str) -> String {
    value.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

fn chart_svg(args: &Value) -> String {
    let portrait = args.get("orientation").and_then(Value::as_str) == Some("portrait");
    let width = if portrait { 800 } else { 1200 };
    let height = if portrait { 1000 } else { 700 };
    let (left, right, top, bottom) = (90.0, 40.0, 150.0, 110.0);
    let plot_w = width as f64 - left - right;
    let plot_h = height as f64 - top - bottom;
    let labels = args.get("labels").and_then(Value::as_array).cloned().unwrap_or_default();
    let series = args.get("series").and_then(Value::as_array).cloned().unwrap_or_default();
    // Scale to the data, not to a floor of one: a chart of rates below 1
    // should use its whole height. An all-zero series still needs a divisor.
    // Stacked bars scale to the tallest stack (the per-label sum), not to the
    // largest single segment.
    let stacked = args.get("stacked").and_then(Value::as_bool).unwrap_or(false)
        && args.get("type").and_then(Value::as_str) == Some("bar");
    let value_at = |item: &Value, index: usize| -> f64 {
        item.get("values").and_then(Value::as_array)
            .and_then(|values| values.get(index))
            .and_then(Value::as_f64).unwrap_or(0.0).max(0.0)
    };
    let max = if stacked {
        (0..labels.len())
            .map(|index| series.iter().map(|item| value_at(item, index)).sum::<f64>())
            .fold(0.0f64, f64::max)
    } else {
        series.iter()
            .enumerate()
            .flat_map(|(_, item)| (0..labels.len()).map(move |index| value_at(item, index).max(0.0)))
            .fold(0.0f64, f64::max)
    };
    let max = if max > 0.0 { max } else { 1.0 };
    // The default is the dark MilitärNews look; `"theme": "light"` is for print/PDF:
    // white paper, dark ink and deeper series colours that keep their contrast.
    let light = args.get("theme").and_then(Value::as_str) == Some("light");
    let background = if light { "#ffffff" } else { "#06142a" };
    let heading = if light { "#06142a" } else { "#f2fbff" };
    let muted = if light { "#41607d" } else { "#9fb6c9" };
    let grid = if light { "#d8e3ee" } else { "#1c3a63" };
    let ink = if light { "#06142a" } else { "#e6f6ff" };
    let colors = if light {
        ["#0284c7", "#16a34a", "#ca8a04", "#dc2626", "#9333ea"]
    } else {
        ["#2ec5ff", "#4ade80", "#facc15", "#ff7a6b", "#c084fc"]
    };
    let mut parts = vec![
        format!("<rect width=\"{width}\" height=\"{height}\" fill=\"{background}\"/>"),
        format!("<text x=\"{}\" y=\"70\" text-anchor=\"middle\" font-family=\"BlackedOut, HP Simplified, sans-serif\" font-size=\"38\" font-weight=\"700\" fill=\"{heading}\">{}</text>",
            width / 2, esc(args.get("title").and_then(Value::as_str).unwrap_or(""))),
    ];
    if let Some(subtitle) = args.get("subtitle").and_then(Value::as_str) {
        parts.push(format!("<text x=\"{}\" y=\"112\" text-anchor=\"middle\" font-family=\"HP Simplified, Noto Sans, sans-serif\" font-size=\"22\" fill=\"{muted}\">{}</text>",
            width / 2, esc(subtitle)));
    }
    // Optional paper name in the top left corner, the brand watermark in the top right.
    if let Some(paper) = args.get("paper").and_then(Value::as_str).filter(|paper| !paper.is_empty()) {
        parts.push(format!("<text x=\"24\" y=\"34\" font-family=\"HP Simplified, Noto Sans, sans-serif\" font-size=\"20\" font-weight=\"700\" fill=\"{muted}\">{}</text>",
            esc(paper)));
    }
    let watermark = args.get("watermark").and_then(Value::as_str).unwrap_or("MILITÄRNEWS");
    if !watermark.is_empty() {
        parts.push(format!("<text x=\"{}\" y=\"34\" text-anchor=\"end\" font-family=\"HP Simplified, Noto Sans, sans-serif\" font-size=\"20\" font-weight=\"700\" fill=\"{muted}\">{}</text>",
            width - 24, esc(watermark)));
    }
    // Ticks keep enough decimals that a small range does not collapse to 0/1.
    let tick = |value: f64| -> String {
        if max >= 100.0 {
            format!("{}", value.round() as i64)
        } else if max >= 10.0 {
            format!("{value:.1}")
        } else {
            format!("{value:.2}")
        }
    };
    for index in 0..=4 {
        let y = top + plot_h * index as f64 / 4.0;
        parts.push(format!("<line x1=\"{left}\" y1=\"{y}\" x2=\"{}\" y2=\"{y}\" stroke=\"{grid}\" stroke-width=\"2\"/>", width as f64 - right));
        parts.push(format!("<text x=\"{}\" y=\"{}\" text-anchor=\"end\" font-family=\"HP Simplified, Noto Sans, sans-serif\" font-size=\"18\" fill=\"{muted}\">{}</text>",
            left - 14.0, y + 7.0, tick(max * (4 - index) as f64 / 4.0)));
    }
    let group_width = plot_w / labels.len().max(1) as f64;
    for (index, label) in labels.iter().enumerate() {
        let x = left + group_width * (index as f64 + 0.5);
        let label = label.as_str().unwrap_or("");
        let short: String = label.chars().take(14).collect();
        parts.push(format!("<text x=\"{x}\" y=\"{}\" text-anchor=\"middle\" font-family=\"HP Simplified, Noto Sans, sans-serif\" font-size=\"18\" fill=\"{muted}\">{}</text>",
            height as f64 - bottom + 36.0, esc(&short)));
    }
    let line = args.get("type").and_then(Value::as_str) == Some("line");
    if line {
        for (series_index, item) in series.iter().enumerate() {
            let color = colors[series_index % colors.len()];
            let values = item.get("values").and_then(Value::as_array).cloned().unwrap_or_default();
            let points = values.iter().enumerate().map(|(index, value)| {
                let x = left + group_width * (index as f64 + 0.5);
                let y = top + plot_h - value.as_f64().unwrap_or(0.0).max(0.0) / max * plot_h;
                format!("{:.1},{:.1}", x, y)
            }).collect::<Vec<_>>().join(" ");
            parts.push(format!("<polyline points=\"{points}\" fill=\"none\" stroke=\"{color}\" stroke-width=\"5\"/>"));
        }
    } else if stacked {
        let bar_w = (group_width * 0.7).max(1.0);
        for index in 0..labels.len() {
            let x = left + group_width * index as f64 + group_width * 0.15;
            let mut offset = 0.0;
            for (series_index, item) in series.iter().enumerate() {
                let color = colors[series_index % colors.len()];
                let h = value_at(item, index) / max * plot_h;
                let rx = if series_index + 1 == series.len() { 4 } else { 0 };
                parts.push(format!("<rect x=\"{x}\" y=\"{}\" width=\"{bar_w}\" height=\"{h}\" rx=\"{rx}\" fill=\"{color}\"/>",
                    top + plot_h - offset - h));
                offset += h;
            }
        }
    } else {
        for (series_index, item) in series.iter().enumerate() {
            let color = colors[series_index % colors.len()];
            let values = item.get("values").and_then(Value::as_array).cloned().unwrap_or_default();
            let bar_w = group_width * 0.7 / series.len().max(1) as f64;
            for (index, value) in values.iter().enumerate() {
                let h = value.as_f64().unwrap_or(0.0).max(0.0) / max * plot_h;
                let x = left + group_width * index as f64 + group_width * 0.15 + bar_w * series_index as f64;
                parts.push(format!("<rect x=\"{x}\" y=\"{}\" width=\"{}\" height=\"{h}\" rx=\"4\" fill=\"{color}\"/>",
                    top + plot_h - h, (bar_w - 4.0).max(1.0)));
            }
        }
    }
    for (series_index, item) in series.iter().enumerate() {
        let color = colors[series_index % colors.len()];
        let x = left + series_index as f64 * 260.0;
        let name = item.get("name").and_then(Value::as_str).unwrap_or("");
        parts.push(format!("<rect x=\"{x}\" y=\"{}\" width=\"22\" height=\"22\" rx=\"4\" fill=\"{color}\"/>", height - 44));
        parts.push(format!("<text x=\"{}\" y=\"{}\" font-family=\"HP Simplified, Noto Sans, sans-serif\" font-size=\"20\" fill=\"{ink}\">{}</text>",
            x + 32.0, height - 26, esc(name)));
    }
    // Optional source line, small in the bottom right corner below the legend.
    if let Some(source) = args.get("source").and_then(Value::as_str).filter(|source| !source.is_empty()) {
        parts.push(format!("<text x=\"{}\" y=\"{}\" text-anchor=\"end\" font-family=\"HP Simplified, Noto Sans, sans-serif\" font-size=\"14\" fill=\"{muted}\">{}</text>",
            width - 24, height - 10, esc(source)));
    }
    format!("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {width} {height}\" width=\"{width}\" height=\"{height}\">{}</svg>", parts.join(""))
}

/// The fonts chart PNGs are drawn with: the system set plus the brand fonts,
/// loaded once instead of on every render.
static CHART_FONTS: std::sync::LazyLock<std::sync::Arc<fontdb::Database>> =
    std::sync::LazyLock::new(|| {
        let mut db = fontdb::Database::new();
        db.load_system_fonts();
        db.load_font_data(include_bytes!("../fonts/BlackedOut-Regular.otf").to_vec());
        db.load_font_data(include_bytes!("../fonts/HPSimplified.ttf").to_vec());
        db.set_sans_serif_family("HP Simplified");
        std::sync::Arc::new(db)
    });

/// Rasterize a chart SVG to PNG. The brand fonts are embedded so the text
/// keeps its look on a bare container without system fonts.
fn chart_png(svg: &str) -> Option<Vec<u8>> {
    let mut opt = usvg::Options::default();
    opt.fontdb = CHART_FONTS.clone();
    // The heading stack says "BlackedOut"; the font's own family name has a space.
    let tree = usvg::Tree::from_str(&svg.replace("BlackedOut", "Blacked Out"), &opt).ok()?;
    let size = tree.size().to_int_size();
    let mut pixmap = tiny_skia::Pixmap::new(size.width(), size.height())?;
    resvg::render(&tree, tiny_skia::Transform::default(), &mut pixmap.as_mut());
    pixmap.encode_png().ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn chart_renders_svg() {
        let svg = chart_svg(&json!({"title": "Test", "paper": "Testblatt", "watermark": "Musterblatt",
            "type": "bar", "labels": ["a", "b"], "series": [{"name": "s", "values": [1, 2]}]}));
        assert!(svg.starts_with("<svg"));
        assert!(svg.contains("Test"));
        assert!(svg.contains("Musterblatt"));
        assert!(!svg.contains("MILITÄRNEWS"));
        assert!(svg.contains("Testblatt"));
        assert!(svg.contains("rx=\"4\""));
    }

    #[test]
    fn chart_light_theme_uses_paper_colours() {
        let light = chart_svg(&json!({"title": "Hell", "theme": "light", "type": "bar",
            "labels": ["a"], "series": [{"name": "s", "values": [1]}]}));
        let dark = chart_svg(&json!({"title": "Dunkel", "type": "bar",
            "labels": ["a"], "series": [{"name": "s", "values": [1]}]}));
        assert!(light.contains("<rect width=\"1200\" height=\"700\" fill=\"#ffffff\"/>"));
        assert!(dark.contains("<rect width=\"1200\" height=\"700\" fill=\"#06142a\"/>"));
        assert!(!light.contains("#2ec5ff") && dark.contains("#2ec5ff"));
    }

    #[test]
    fn chart_ticks_keep_decimals_for_small_ranges() {
        let svg = chart_svg(&json!({"title": "Klein", "type": "bar",
            "labels": ["a"], "series": [{"name": "s", "values": [0.346]}]}));
        assert!(svg.contains(">0.35<"));
        assert!(svg.contains(">0.00<"));
        let big = chart_svg(&json!({"title": "Groß", "type": "bar",
            "labels": ["a"], "series": [{"name": "s", "values": [2190257]}]}));
        assert!(big.contains(">2190257<"));
    }

    #[test]
    fn chart_watermark_defaults_and_can_be_hidden() {
        let base = json!({"title": "Test", "type": "bar",
            "labels": ["a"], "series": [{"name": "s", "values": [1]}]});
        assert!(chart_svg(&base).contains("MILITÄRNEWS"));
        let mut hidden = base;
        hidden["watermark"] = json!("");
        assert!(!chart_svg(&hidden).contains("MILITÄRNEWS"));
    }

    #[test]
    fn chart_source_sits_small_bottom_right() {
        let svg = chart_svg(&json!({"title": "Test", "type": "bar", "source": "Quelle: https://t.me/mnchat",
            "labels": ["a"], "series": [{"name": "s", "values": [1]}]}));
        assert!(svg.contains(">Quelle: https://t.me/mnchat</text>"));
        assert!(svg.contains("font-size=\"14\""));
        let plain = chart_svg(&json!({"title": "Test", "type": "bar",
            "labels": ["a"], "series": [{"name": "s", "values": [1]}]}));
        assert!(!plain.contains("Quelle:"));
    }

    #[test]
    fn chart_stacked_bars_stack_and_scale_to_the_sum() {
        let svg = chart_svg(&json!({"title": "Test", "type": "bar", "stacked": true,
            "labels": ["a"], "series": [{"name": "s1", "values": [30]}, {"name": "s2", "values": [20]}]}));
        // The axis reaches the stack total (50), not the largest segment (30), and
        // the second segment sits on top of the first: plot is y 150..590, so the
        // 30-segment is 264 high starting at 326 and the 20-segment starts at 150.
        assert!(svg.contains(">50.0<"));
        assert!(svg.contains("height=\"264"));
        assert!(svg.contains("y=\"326"));
        assert!(svg.contains("y=\"150\""));
        let grouped = chart_svg(&json!({"title": "Test", "type": "bar",
            "labels": ["a"], "series": [{"name": "s1", "values": [30]}, {"name": "s2", "values": [20]}]}));
        assert!(svg.len() != grouped.len());
        assert!(grouped.contains(">30.0<"));
    }

    #[test]
    fn chart_png_renders_a_real_png() {
        let svg = chart_svg(&json!({"title": "Test", "type": "bar", "labels": ["a", "b"],
            "series": [{"name": "s", "values": [1, 2]}]}));
        let png = chart_png(&svg).expect("png renders");
        assert!(png.starts_with(b"\x89PNG\r\n\x1a\n"));
        assert!(png.len() > 1000);
    }

    #[test]
    fn validators_reject_bad_arguments() {
        assert!(!(TOOLS[0].valid)(&json!({"shapes": []})));
        assert!(!(TOOLS[1].valid)(&json!({"title": "", "type": "bar", "labels": ["a"], "series": []})));
    }

    #[test]
    fn tool_names_are_unique_and_schemas_are_objects() {
        let mut names: Vec<&str> = TOOLS.iter().map(|tool| tool.name).collect();
        let count = names.len();
        names.sort_unstable();
        names.dedup();
        assert_eq!(names.len(), count);
        assert!(TOOLS.iter().all(|tool| tool.schema["type"] == "object"));
    }

    #[test]
    fn optional_argument_checks() {
        let args = json!({"s": "abc", "n": 5, "b": true, "z": null});
        assert!(opt_str(&args, "s", 3) && !opt_str(&args, "s", 2) && opt_str(&args, "missing", 1));
        assert!(!opt_str(&args, "n", 10));
        assert!(opt_int(&args, "n", 1, 5) && !opt_int(&args, "n", 6, 9) && !opt_int(&args, "s", 0, 9));
        assert!(opt_bool(&args, "b") && opt_bool(&args, "z") && !opt_bool(&args, "n"));
        assert_eq!(arg_str(&json!({"s": "  x "}), "s"), Some("x"));
        assert_eq!(arg_str(&json!({"s": "  "}), "s"), None);
    }

    #[test]
    fn structured_results_carry_text_and_data() {
        let value = data(json!({"a": 1}));
        assert_eq!(value["structuredContent"]["a"], 1);
        assert!(value["content"][0]["text"].as_str().unwrap().contains("\"a\": 1"));
        assert_eq!(error("no")["isError"], true);
    }
}
