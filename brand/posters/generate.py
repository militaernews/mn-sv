#!/usr/bin/env python3
"""Generate one self-contained HTML poster per MilitärNews tool.

The radar app logos are inlined so each poster is a single portable file.
Render to PNG with the in-app preview (1080 x 1350) or with any headless browser.
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
IMGS = ROOT / "frontend" / "static" / "img"
OUT = Path(__file__).resolve().parent

APPS = [
    {
        "id": "newsmix",
        "name": "Newsmix",
        "logo": IMGS / "newsmix.svg",
        "audience": "Für die Redaktion",
        "tagline": "Hunderte Nachrichtenkanäle, ein Feed je Region",
        "features": [
            "Meldungen auf Deutsch, Minuten nach dem Original",
            "Werbezeilen und Füllsel schon entfernt",
            "Jede Meldung im Kanal ihrer Region",
            "Alle Quellen mit Einordnung auf einen Blick",
        ],
        "path": "/newsmix",
        "cta": "Quellen ansehen",
    },
    {
        "id": "viz",
        "name": "Viz",
        "logo": IMGS / "viz.svg",
        "audience": "Für die Redaktion",
        "tagline": "Die einzige Reverse-Bildsuche auf Telegram, die wirklich funktioniert",
        "features": [
            "Findet auch zugeschnittene und neu komprimierte Kopien",
            "Suche per Foto oder per Beschreibung",
            "Durchsucht die gesamte Geschichte der Kanäle",
            "Quellenverfolgung: wie Bilder und Videos sich verbreiten",
        ],
        "path": "/viz",
        "cta": "viz öffnen",
    },
    {
        "id": "viz-newsmix",
        "name": "Viz + Newsmix",
        "logo": IMGS / "viz.svg",
        "extra_logo": IMGS / "newsmix.svg",
        "audience": "Für die Redaktion",
        "tagline": "Wo das Bild herkommt, wo die Meldung ankommt",
        "features": [
            "Reverse-Bildsuche nach Foto oder Beschreibung",
            "Hunderte Nachrichtenkanäle, ein Feed je Region",
            "Meldungen auf Deutsch, Minuten nach dem Original",
            "Jede Quelle mit Einordnung auf einen Blick",
        ],
        "path": "/tools",
        "cta": "Beide öffnen",
    },
    {
        "id": "geo",
        "name": "Karten",
        "logo": IMGS / "geo.svg",
        "audience": "Für die Redaktion",
        "tagline": "Lagekarten für Beiträge in wenigen Minuten",
        "features": [
            "Orte, Linien und Flächen per Klick",
            "Einheitlicher Kartenstil für alle Kanäle",
            "Download als Bild, direkt im Browser",
            "Auch als Mini-App im Vorschlags-Bot",
        ],
        "path": "/geo",
        "cta": "Karte erstellen",
    },
    {
        "id": "chart",
        "name": "Diagramme",
        "logo": IMGS / "chart.svg",
        "audience": "Für die Redaktion",
        "tagline": "Zahlen auf einen Blick, als Bild für den Kanal",
        "features": [
            "Balken-, Linien- und weitere Diagramme",
            "Farben und Schrift passend zu den Kanälen",
            "Download als Bild, direkt im Browser",
            "Auch als Mini-App im Vorschlags-Bot",
        ],
        "path": "/chart",
        "cta": "Diagramm erstellen",
    },
    {
        "id": "fwd",
        "name": "fwd",
        "logo": IMGS / "fwd.svg",
        "audience": "Für Pro, Max, Redakteure und Admins",
        "tagline": "Kurze Links mit Klickstatistik",
        "features": [
            "Links in Sekunden erstellen und kopieren",
            "Klicks pro Tag und beliebteste Links",
            "Verwaltung im Browser und im Telegram-Bot",
            "Nur für bezahlte Pläne und die Redaktion"
        ],
        "path": "/fwd",
        "cta": "fwd öffnen",
    },
    {
        "id": "socmed",
        "name": "SocMed",
        "logo": IMGS / "socmed.svg",
        "audience": "Für die Redaktion",
        "tagline": "Konten und Beiträge auf sozialen Medien finden",
        "features": [
            "Recherchewerkzeuge für mehrere Plattformen",
            "Gezielte Suche mit Operatoren",
            "Sammlung nützlicher OSINT-Links",
            "Alles an einem Ort",
        ],
        "path": "/socmed",
        "cta": "Werkzeuge öffnen",
    },
]

TEMPLATE = """<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=1080, initial-scale=1" />
<title>{name} — MilitärNews</title>
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{ width: 1080px; height: 1350px; overflow: hidden; }}
  body {{
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    background: #06142a;
    color: #e6f6ff;
    position: relative;
  }}
  /* Radar field */
  .field {{ position: absolute; inset: 0; overflow: hidden; }}
  .field::before {{
    content: ""; position: absolute; left: 540px; top: 470px;
    width: 1500px; height: 1500px; transform: translate(-50%, -50%);
    background: radial-gradient(circle,
      rgba(46,197,255,.18) 0%, rgba(12,58,107,.14) 38%, rgba(6,20,42,0) 70%);
  }}
  .ring {{
    position: absolute; left: 540px; top: 470px; border: 1px solid rgba(95,208,255,.13);
    border-radius: 50%; transform: translate(-50%, -50%);
  }}
  .r1 {{ width: 380px; height: 380px; }} .r2 {{ width: 700px; height: 700px; }}
  .r3 {{ width: 1040px; height: 1040px; }} .r4 {{ width: 1400px; height: 1400px; }}
  .sweep {{
    position: absolute; left: 540px; top: 470px; width: 1400px; height: 1400px;
    transform: translate(-50%, -50%);
    background: conic-gradient(from 200deg at 50% 50%,
      rgba(46,197,255,0) 0deg, rgba(46,197,255,.07) 26deg, rgba(46,197,255,0) 60deg);
    border-radius: 50%;
  }}
  .grid {{
    position: absolute; inset: 0; opacity: .18;
    background-image:
      linear-gradient(rgba(95,208,255,.10) 1px, transparent 1px),
      linear-gradient(90deg, rgba(95,208,255,.10) 1px, transparent 1px);
    background-size: 90px 90px;
    -webkit-mask-image: radial-gradient(circle at 50% 35%, #000 10%, transparent 72%);
    mask-image: radial-gradient(circle at 50% 35%, #000 10%, transparent 72%);
  }}
  .content {{ position: relative; z-index: 1; height: 100%; padding: 72px 84px 66px; display: flex; flex-direction: column; }}

  /* Brand line */
  .brand {{ display: flex; align-items: center; gap: 18px; }}
  .brand-mark {{ width: 58px; height: 58px; flex: none; }}
  .brand-name {{ font-size: 25px; font-weight: 800; letter-spacing: .22em; color: #9be7ff; }}
  .brand-sub {{ margin-top: 4px; font-size: 16px; letter-spacing: .32em; color: #6f93b3; text-transform: uppercase; }}
  .rule {{ margin-top: 30px; height: 2px; width: 100%; background: linear-gradient(90deg, #2ec5ff, rgba(46,197,255,0)); }}

  /* Hero */
  .hero {{ margin-top: 56px; text-align: center; }}
  .icon-wrap {{
    width: 250px; height: 250px; margin: 0 auto; display: grid; place-items: center;
    border-radius: 50%; box-shadow: 0 0 90px rgba(46,197,255,.22), 0 24px 70px rgba(0,0,0,.5);
    background: rgba(6,20,42,.55); border: 1px solid rgba(95,208,255,.22);
  }}
  .icon-wrap img, .icon-wrap svg {{ width: 218px; height: 218px; display: block; border-radius: 50%; }}
  .icon-pair {{ display: flex; align-items: center; justify-content: center; gap: 26px; }}
  .icon-pair .icon-wrap {{ width: 186px; height: 186px; margin: 0; }}
  .icon-pair .icon-wrap img, .icon-pair .icon-wrap svg {{ width: 158px; height: 158px; }}
  .icon-pair .plus {{ font-size: 54px; font-weight: 900; color: #2ec5ff; text-shadow: 0 0 24px rgba(46,197,255,.5); }}
  .audience {{
    margin-top: 34px; display: inline-block; padding: 9px 22px; border-radius: 999px;
    background: rgba(46,197,255,.10); border: 1px solid rgba(46,197,255,.35);
    color: #9be7ff; font-size: 19px; font-weight: 700; letter-spacing: .06em;
  }}
  .name {{
    margin-top: 18px; font-size: 104px; line-height: 1.02; font-weight: 900;
    letter-spacing: -.04em; color: #f2fbff; text-shadow: 0 8px 40px rgba(0,0,0,.45);
  }}
  .name.compact {{ font-size: 84px; }}
  .tagline {{
    margin: 18px auto 0; max-width: 860px; font-size: 34px; line-height: 1.25;
    font-weight: 650; color: #2ec5ff;
  }}

  /* Features */
  .features {{ margin-top: 52px; display: grid; gap: 20px; }}
  .feature {{ display: flex; align-items: flex-start; gap: 20px; }}
  .check {{
    flex: none; width: 38px; height: 38px; border-radius: 50%; margin-top: 2px;
    background: rgba(46,197,255,.14); border: 1px solid rgba(46,197,255,.45);
    display: grid; place-items: center; color: #9be7ff; font-size: 22px; font-weight: 900;
  }}
  .feature span {{ font-size: 26px; line-height: 1.35; color: #dbeefb; }}

  /* Footer CTA */
  .foot {{ margin-top: auto; }}
  .cta {{
    display: flex; align-items: center; justify-content: center; gap: 16px;
    height: 92px; border-radius: 999px; background: #2ec5ff; color: #04152b;
    font-size: 30px; font-weight: 800; letter-spacing: -.01em;
    box-shadow: 0 18px 48px rgba(46,197,255,.28);
  }}
  .cta .url {{ font-weight: 600; font-size: 24px; opacity: .72; }}
  .bottom {{
    margin-top: 28px; display: flex; justify-content: space-between; align-items: center;
    font-size: 17px; letter-spacing: .14em; color: #6f93b3; text-transform: uppercase;
  }}
  .bottom b {{ color: #9be7ff; font-weight: 700; }}
</style>
</head>
<body>
  <div class="field">
    <div class="sweep"></div>
    <div class="ring r4"></div><div class="ring r3"></div>
    <div class="ring r2"></div><div class="ring r1"></div>
    <div class="grid"></div>
  </div>
  <div class="content">
    <div class="brand">
      <svg class="brand-mark" viewBox="0 0 512 512">{mark}</svg>
      <div>
        <div class="brand-name">MILITÄRNEWS</div>
        <div class="brand-sub">Tools for editors</div>
      </div>
    </div>
    <div class="rule"></div>

    <div class="hero">
      {icon}
      <div class="audience">{audience}</div>
      <div class="name{compact}">{name}</div>
      <p class="tagline">{tagline}</p>
    </div>

    <div class="features">
      {features}
    </div>

    <div class="foot">
      <div class="cta">
        <span>{cta}</span>
        <span class="url">militaernews.vercel.app{path}</span>
      </div>
      <div class="bottom">
        <span><b>MilitärNews</b> · Open Web Tools</span>
        <span>OSINT · Research · Graphics</span>
      </div>
    </div>
  </div>
</body>
</html>
"""

MARK = (IMGS / "mn.svg").read_text(encoding="utf-8")
MARK = MARK[MARK.index("<svg") :]


def logo_html(path: Path) -> str:
    if path.suffix == ".svg":
        text = path.read_text(encoding="utf-8")
        return text[text.index("<svg") :]
    # WebP/PNG: inline as data URI so the poster stays self-contained.
    import base64

    mime = "image/webp" if path.suffix == ".webp" else "image/png"
    data = base64.b64encode(path.read_bytes()).decode("ascii")
    return f'<img src="data:{mime};base64,{data}" alt="" />'


escapes = str.maketrans({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})


def esc(value: str) -> str:
    return value.translate(escapes)


for app in APPS:
    logo = app["logo"]
    if not logo.exists():
        raise SystemExit(f"missing logo: {logo}")
    features = "\n      ".join(
        f'<div class="feature"><span class="check">✓</span><span>{esc(f)}</span></div>'
        for f in app["features"]
    )
    if app.get("extra_logo"):
        extra = app["extra_logo"]
        if not extra.exists():
            raise SystemExit(f"missing logo: {extra}")
        icon = (
            '<div class="icon-pair">'
            f'<div class="icon-wrap">{logo_html(logo)}</div>'
            '<div class="plus">+</div>'
            f'<div class="icon-wrap">{logo_html(extra)}</div>'
            '</div>'
        )
    else:
        icon = f'<div class="icon-wrap">{logo_html(logo)}</div>'
    html = TEMPLATE.format(
        name=esc(app["name"]),
        compact=" compact" if app.get("extra_logo") else "",
        audience=esc(app["audience"]),
        tagline=esc(app["tagline"]),
        features=features,
        cta=esc(app["cta"]),
        path=esc(app["path"]),
        icon=icon,
        mark=MARK,
    )
    target = OUT / f"{app['id']}-poster.html"
    target.write_text(html, encoding="utf-8")
    print(f"wrote {target}")
