"""Social banners for shared pages that have no tool logo (invite, gift, pricing, ...).

    python brand/og.py

Writes brand/og/<name>.svg in the Militär-News radar look. The 1200×600 PNGs for
frontend/static/img/og are rendered from those SVGs by `bun run og` (brand/render-og.ts).
"""

from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "generator" / "brand"))
import brand as generator  # noqa: E402

# Icon fragments are drawn in a 512×512 box and may use the gradients and filters
# #col, #glow, #screen and #sweep, like the tool icons in brand/logos/*/brand.json.

INVITE = """
<g>
    <rect x="126" y="164" width="260" height="184" rx="14" fill="url(#col)"/>
    <path d="M126 178L256 286L386 178" fill="none" stroke="#9be7ff" stroke-width="5" stroke-linejoin="round"/>
    <g fill="none" stroke="#bdefff" stroke-width="4" filter="url(#glow)">
        <rect x="126" y="164" width="260" height="184" rx="14"/>
        <path d="M126 178L256 286L386 178"/>
    </g>
    <circle cx="372" cy="344" r="44" fill="#2ec5ff" filter="url(#glow)"/>
    <path d="M372 324V364M352 344H392" stroke="#061a36" stroke-width="10" stroke-linecap="round"/>
</g>
"""

GIFT = """
<g>
    <rect x="140" y="238" width="232" height="156" rx="12" fill="url(#col)"/>
    <rect x="124" y="192" width="264" height="52" rx="10" fill="#1f6fae"/>
    <rect x="240" y="192" width="32" height="202" fill="#2ec5ff" fill-opacity=".9"/>
    <g fill="none" stroke="#bdefff" stroke-width="4" filter="url(#glow)">
        <rect x="140" y="238" width="232" height="156" rx="12"/>
        <rect x="124" y="192" width="264" height="52" rx="10"/>
        <path d="M256 192C224 148 184 152 188 178C192 200 228 196 256 192Z"/>
        <path d="M256 192C288 148 328 152 324 178C320 200 284 196 256 192Z"/>
    </g>
    <circle cx="256" cy="192" r="12" fill="#2ec5ff" filter="url(#glow)"/>
    <path d="M120 128L126 146L144 152L126 158L120 176L114 158L96 152L114 146Z" fill="#9be7ff" filter="url(#glow)"/>
</g>
"""

PRICING = """
<g>
    <circle cx="256" cy="256" r="122" fill="url(#col)"/>
    <circle cx="256" cy="256" r="122" fill="none" stroke="#bdefff" stroke-width="4" filter="url(#glow)"/>
    <circle cx="256" cy="256" r="98" fill="none" stroke="#9be7ff" stroke-opacity=".35" stroke-width="3"/>
    <path d="M315 197A84 84 0 1 0 315 315" fill="none" stroke="#bdefff" stroke-width="14" stroke-linecap="round" filter="url(#glow)"/>
    <path d="M220 226H300M220 274H300" stroke="#bdefff" stroke-width="12" stroke-linecap="round"/>
</g>
"""

ABOUT = """
<g>
    <circle cx="256" cy="256" r="124" fill="url(#col)"/>
    <circle cx="256" cy="256" r="124" fill="none" stroke="#bdefff" stroke-width="4" filter="url(#glow)"/>
    <circle cx="256" cy="256" r="98" fill="none" stroke="#9be7ff" stroke-opacity=".3" stroke-width="3"/>
    <circle cx="256" cy="186" r="14" fill="#2ec5ff" filter="url(#glow)"/>
    <path d="M256 232V330" stroke="#bdefff" stroke-width="16" stroke-linecap="round" filter="url(#glow)"/>
</g>
"""

RESEARCH = """
<g>
    <path d="M168 132H296L356 192V380H168Z" fill="url(#col)"/>
    <path d="M296 132V192H356" fill="#1f6fae"/>
    <g fill="none" stroke="#bdefff" stroke-width="4" filter="url(#glow)">
        <path d="M168 132H296L356 192V380H168Z"/>
        <path d="M296 132V192H356"/>
    </g>
    <g fill="#9be7ff">
        <rect x="196" y="226" width="132" height="9" rx="4"/>
        <rect x="196" y="258" width="104" height="9" rx="4"/>
        <rect x="196" y="290" width="120" height="9" rx="4"/>
        <rect x="196" y="322" width="80" height="9" rx="4"/>
    </g>
    <circle cx="306" cy="334" r="32" fill="#0d3768" fill-opacity=".9" stroke="#2ec5ff" stroke-width="8" filter="url(#glow)"/>
    <path d="M330 358L360 388" stroke="#2ec5ff" stroke-width="12" stroke-linecap="round" filter="url(#glow)"/>
</g>
"""

DOCS = """
<g>
    <path d="M256 182C222 158 180 150 140 160V356C180 346 222 352 256 376Z" fill="url(#col)"/>
    <path d="M256 182C290 158 332 150 372 160V356C332 346 290 352 256 376Z" fill="#0d3768"/>
    <g fill="none" stroke="#bdefff" stroke-width="4" filter="url(#glow)">
        <path d="M256 182C222 158 180 150 140 160V356C180 346 222 352 256 376Z"/>
        <path d="M256 182C290 158 332 150 372 160V356C332 346 290 352 256 376Z"/>
        <path d="M256 182V376"/>
    </g>
    <g fill="#9be7ff">
        <rect x="168" y="206" width="64" height="8" rx="4"/>
        <rect x="168" y="232" width="52" height="8" rx="4"/>
        <rect x="280" y="206" width="64" height="8" rx="4"/>
        <rect x="280" y="232" width="52" height="8" rx="4"/>
    </g>
</g>
"""

BRAND = """
<g>
    <circle cx="196" cy="230" r="78" fill="#2ec5ff" fill-opacity=".65"/>
    <circle cx="316" cy="230" r="78" fill="#9be7ff" fill-opacity=".5"/>
    <circle cx="256" cy="320" r="78" fill="#f2fbff" fill-opacity=".45"/>
    <g fill="none" stroke="#bdefff" stroke-width="4" filter="url(#glow)">
        <circle cx="196" cy="230" r="78"/>
        <circle cx="316" cy="230" r="78"/>
        <circle cx="256" cy="320" r="78"/>
    </g>
</g>
"""

TOOLS = """
<g>
    <rect x="140" y="140" width="106" height="106" rx="18" fill="url(#col)"/>
    <rect x="266" y="140" width="106" height="106" rx="18" fill="#2ec5ff" fill-opacity=".85"/>
    <rect x="140" y="266" width="106" height="106" rx="18" fill="#1f6fae"/>
    <rect x="266" y="266" width="106" height="106" rx="18" fill="url(#col)"/>
    <g fill="none" stroke="#bdefff" stroke-width="4" filter="url(#glow)">
        <rect x="140" y="140" width="106" height="106" rx="18"/>
        <rect x="266" y="140" width="106" height="106" rx="18"/>
        <rect x="140" y="266" width="106" height="106" rx="18"/>
        <rect x="266" y="266" width="106" height="106" rx="18"/>
    </g>
</g>
"""

CHANGELOG = """
<g>
    <circle cx="256" cy="256" r="122" fill="url(#col)"/>
    <circle cx="256" cy="256" r="122" fill="none" stroke="#bdefff" stroke-width="4" filter="url(#glow)"/>
    <circle cx="256" cy="256" r="96" fill="none" stroke="#9be7ff" stroke-opacity=".3" stroke-width="3"/>
    <path d="M256 190V258L304 286" fill="none" stroke="#bdefff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"/>
    <circle cx="256" cy="258" r="12" fill="#2ec5ff"/>
    <g fill="#9be7ff">
        <circle cx="256" cy="148" r="5"/>
        <circle cx="256" cy="364" r="5"/>
        <circle cx="148" cy="256" r="5"/>
        <circle cx="364" cy="256" r="5"/>
    </g>
</g>
"""

PAGES = {
    "invite": {
        "icon": INVITE,
        "tagline": ["Einmaliger Link für Redakteure:", "alle Werkzeuge freigeschaltet."],
        "tags": "TELEGRAM · BRAND-TOOLS · ZUGANG",
    },
    "gift": {
        "icon": GIFT,
        "tagline": ["Geschenkcode einlösen:", "Abo oder Nutzung freischalten."],
        "tags": "ABO · GUTHABEN · TELEGRAM",
    },
    "pricing": {
        "icon": PRICING,
        "tagline": ["Pro und Max als 30-Tage-Pass,", "bezahlt mit Telegram Stars."],
        "tags": "PLÄNE · LIMITS · TELEGRAM STARS",
    },
    "about": {
        "icon": ABOUT,
        "tagline": ["Wie MilitärNews arbeitet", "und warum wir Quellen prüfen."],
        "tags": "PROJEKT · QUELLEN · PRINZIPIEN",
    },
    "research": {
        "icon": RESEARCH,
        "tagline": ["Papers zu Nachrichten,", "Netzwerken und KI."],
        "tags": "METHODE · EVALUATION · DATEN",
    },
    "docs": {
        "icon": DOCS,
        "tagline": ["Anleitungen für Werkzeuge", "auf Deutsch und Englisch."],
        "tags": "GUIDES · API · MCP-SERVER",
    },
    "brand": {
        "icon": BRAND,
        "tagline": ["Logos, Farben, Poster und", "Vorlagen zum Herunterladen."],
        "tags": "LOGOS · FONTS · VORLAGEN",
    },
    "tools": {
        "icon": TOOLS,
        "tagline": ["Alle Werkzeuge von", "MilitärNews auf einen Blick."],
        "tags": "NEWSMIX · VIZ · GEO · CHART",
    },
    "changelog": {
        "icon": CHANGELOG,
        "tagline": ["Was sich auf der Seite", "und in den Bots ändert."],
        "tags": "RELEASES · NEUIGKEITEN · UPDATES",
    },
}


def main() -> None:
    out = HERE / "og"
    out.mkdir(exist_ok=True)
    for name, page in PAGES.items():
        svg = generator.social(page["icon"], name.upper(), page["tagline"], page["tags"])
        path = out / f"{name}.svg"
        path.write_text(svg, encoding="utf-8")
        print(path)


if __name__ == "__main__":
    main()
