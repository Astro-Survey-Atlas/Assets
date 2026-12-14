#!/usr/bin/env python3
"""Generate the shields.io endpoint documents used by the README badges.

The README loads these files from the main branch, so they must be
regenerated whenever the survey catalog or the layer registry changes.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIR = ROOT / "docs" / "badges"


def _document(label: str, message: object, color: str) -> dict[str, object]:
    return {
        "schemaVersion": 1,
        "label": label,
        "message": str(message),
        "color": color,
        "labelColor": "090d10",
    }


def badge_documents(root: Path = ROOT) -> dict[str, dict[str, object]]:
    """Return the endpoint badge documents keyed by output file name."""
    catalog = json.loads((root / "src" / "surveys" / "survey-catalog.json").read_text(encoding="utf-8"))
    registry = json.loads((root / "src" / "layers" / "layer-registry.json").read_text(encoding="utf-8"))
    return {
        "surveys.json": _document("surveys", len(catalog["surveys"]), "0f766e"),
        "layers.json": _document("layers", len(registry["layers"]), "4338ca"),
    }


def render(document: dict[str, object]) -> str:
    return json.dumps(document, indent=2, ensure_ascii=False) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="fail if the committed badge files are stale")
    args = parser.parse_args(argv)

    outputs = {name: render(document) for name, document in badge_documents().items()}
    stale: list[str] = []
    for name, content in outputs.items():
        target = OUTPUT_DIR / name
        if args.check:
            if not target.exists() or target.read_text(encoding="utf-8") != content:
                stale.append(str(target.relative_to(ROOT)))
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")

    if stale:
        parser.error(f"stale badge files: {', '.join(stale)}; run npm run badges:build")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
