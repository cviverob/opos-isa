#!/usr/bin/env python3
"""Builds public/jokes.json from tools/jokes_data.txt ("emoji|text" per line).

Usage: ~/work/venv/bin/python -I tools/generate_jokes.py   (use --check to only validate)
Output: [{id, text, emoji, colors:[startHex, endHex]}]; ids are ID_BASE..ID_BASE+N-1 (2001..); texts must be unique.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tools" / "jokes_data.txt"
OUT = ROOT / "public" / "jokes.json"
MIN_JOKES = 300
MAX_LEN = 150
# Ids start here so the persisted "shown" log of an older bank never collides:
# the joke repository ignores stale ids, so the history restarts cleanly after the upgrade.
ID_BASE = 2001

# Gradient pairs (start, end): varied hues, medium saturation so text stays readable.
PALETTE = [
    ("#FF9A9E", "#FAD0C4"), ("#A18CD1", "#FBC2EB"), ("#84FAB0", "#8FD3F4"),
    ("#FCCB90", "#D57EEB"), ("#FDCB6E", "#FF7675"), ("#74EBD5", "#9FACE6"),
    ("#F6D365", "#FDA085"), ("#96E6A1", "#D4FC79"), ("#FFB88C", "#DE6262"),
    ("#89F7FE", "#66A6FF"), ("#C471F5", "#FA71CD"), ("#FEE140", "#FA709A"),
]


def build():
    jokes, seen = [], set()
    for n, raw in enumerate(SRC.read_text(encoding="utf-8").splitlines(), 1):
        if not raw.strip():
            continue
        emoji, sep, text = raw.partition("|")
        emoji, text = emoji.strip(), text.strip()
        if not sep or not emoji or len(text) < 10 or len(text) > MAX_LEN:
            raise SystemExit(f"línea {n}: formato inválido: {raw!r}")
        key = " ".join(text.lower().split())
        if key in seen:
            raise SystemExit(f"línea {n}: chiste repetido: {text!r}")
        seen.add(key)
        i = len(jokes)
        jokes.append({"id": ID_BASE + i, "text": text, "emoji": emoji,
                      "colors": list(PALETTE[(i * 5 + i // len(PALETTE)) % len(PALETTE)])})
    if len(jokes) < MIN_JOKES:
        raise SystemExit(f"sólo {len(jokes)} chistes (mínimo {MIN_JOKES})")
    return jokes


if __name__ == "__main__":
    data = build()
    if "--check" not in sys.argv:
        OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"OK: {len(data)} chistes únicos")
