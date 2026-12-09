"""Extract the question bank from the official PDF into public/questions.json.

Usage: ~/work/venv/bin/python -I tools/extract_questions.py [pdf] [out.json]
"""
import json
import re
import sys
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_PDF = Path.home() / "work/opos-pdf-isa/preguntas.pdf"
DEFAULT_OUT = ROOT / "public/questions.json"
LETTERS = "ABCD"

HEADER_RE = re.compile(
    r"^(Listado de preguntas definitivo|Convocatoria:|Categor[ií]a:|Nº de preguntas de reserva)"
)
FOOTER_START_RE = re.compile(r"^Página \d+ de \d+$")
QSTART_RE = re.compile(r"^(\d+)\.(?:\s+(.*))?$")
OPT_RE = re.compile(r"^([A-D])\)(?:\s*(.*))?$")
ANSWER_RE = re.compile(r"^Respuesta Correcta:\s*([A-D])\s*$")


def norm(parts):
    return re.sub(r"\s+", " ", " ".join(parts)).strip()


def page_lines(doc):
    """Yield content lines of the annex, dropping per-page headers and footers."""
    started = False
    for page in doc:
        raw = [l.strip() for l in page.get_text().splitlines()]
        if not started:
            if not any(l == "Listado de preguntas definitivo" for l in raw):
                continue
            started = True
        for l in raw:
            if FOOTER_START_RE.match(l):
                break  # everything after is footer (signature, verification URL)
            if not l or HEADER_RE.match(l):
                continue
            yield l


def extract(pdf_path):
    doc = pymupdf.open(str(pdf_path))
    questions = []
    cur = None  # dict with id, text parts, options parts, answer
    target = None  # list receiving continuation lines

    def finish():
        if cur is None:
            return
        q = {
            "id": cur["id"],
            "text": norm(cur["text"]),
            "options": [norm(o) for o in cur["opts"]],
            "correctIndex": LETTERS.index(cur["answer"]),
        }
        questions.append(q)

    for line in page_lines(doc):
        expected = len(questions) + 1
        m = ANSWER_RE.match(line)
        if m and cur is not None and len(cur["opts"]) == 4:
            cur["answer"] = m.group(1)
            finish()
            cur = None
            target = None
            continue
        if cur is None:
            m = QSTART_RE.match(line)
            if m and int(m.group(1)) == expected:
                cur = {"id": expected, "text": [], "opts": [], "answer": None}
                target = cur["text"]
                if m.group(2):
                    target.append(m.group(2))
                continue
            raise ValueError(f"Unexpected line outside a question (expected #{expected}): {line!r}")
        m = OPT_RE.match(line)
        if m and len(cur["opts"]) < 4 and m.group(1) == LETTERS[len(cur["opts"])]:
            cur["opts"].append([])
            target = cur["opts"][-1]
            if m.group(2):
                target.append(m.group(2))
            continue
        target.append(line)
    if cur is not None:
        raise ValueError(f"Question {cur['id']} not terminated")
    return questions


def main():
    pdf = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_PDF
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else DEFAULT_OUT
    questions = extract(pdf)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(questions, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(questions)} preguntas -> {out}")


if __name__ == "__main__":
    main()
