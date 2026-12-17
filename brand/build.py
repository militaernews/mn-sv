"""Build every logo from brand/logos/*/brand.json with generator/brand.py.

    python brand/build.py

Writes each logo's SVG next to its config and copies it to frontend/static/img/<name>.svg. The main logo is
also copied to frontend/static/icon.svg. PNG icons are rendered from that SVG by `bun run logos` (sharp).
"""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "generator" / "brand"))
import brand as generator  # noqa: E402


def main() -> None:
    static = HERE.parent / "frontend" / "static"
    for config in sorted((HERE / "logos").glob("*/brand.json")):
        name = config.parent.name
        written = generator.build(config)
        target = static / "img" / f"{name}.svg"
        shutil.copyfile(config.parent / "logo.svg", target)
        print(target)
        for path in written:
            if path.suffix == ".svg" and path.name == "social.svg":
                shutil.copyfile(path, static / "img" / f"{name}-social.svg")
    shutil.copyfile(HERE / "logos" / "mn" / "logo.svg", static / "icon.svg")
    print(static / "icon.svg")
    # The bare radar, used as the background of the gift and invite page circles.
    radar = generator.svg(512, 512, generator.radar(256, 256, 254))
    (static / "img" / "radar.svg").write_text(radar, encoding="utf-8")
    print(static / "img" / "radar.svg")


if __name__ == "__main__":
    main()
