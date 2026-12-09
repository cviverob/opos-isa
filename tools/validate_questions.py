"""Validate public/questions.json. Exit code 1 on any problem."""
import json
import re
import sys
from pathlib import Path

PATH = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "public/questions.json"
EXPECTED = 300
LEAK = re.compile(
    r"Listado de preguntas|Convocatoria:|Categor[ií]a:|Nº de preguntas|Página \d+ de|sede\.gobiernodecanarias|"
    r"verifica_doc|documento electr|firmado electr|^\s*[A-D]\)\s|Respuesta Correcta:",
)


def main():
    qs = json.loads(PATH.read_text(encoding="utf-8"))
    errors = []
    if len(qs) != EXPECTED:
        errors.append(f"se esperaban {EXPECTED} preguntas, hay {len(qs)}")
    ids = [q.get("id") for q in qs]
    if len(set(ids)) != len(ids):
        errors.append("ids duplicados")
    if ids != list(range(1, len(qs) + 1)):
        errors.append("ids no consecutivos desde 1")
    texts = [q["text"] for q in qs]
    if len(set(texts)) != len(texts):
        errors.append("enunciados duplicados: " + str([t for t in set(texts) if texts.count(t) > 1])[:300])
    for q in qs:
        i = q["id"]
        if set(q) != {"id", "text", "options", "correctIndex"}:
            errors.append(f"#{i}: claves inesperadas {sorted(q)}")
        if not q["text"].strip():
            errors.append(f"#{i}: enunciado vacío")
        if len(q["options"]) != 4:
            errors.append(f"#{i}: {len(q['options'])} opciones")
        if not all(o.strip() for o in q["options"]):
            errors.append(f"#{i}: opción vacía")
        if len({o.strip() for o in q["options"]}) != len(q["options"]):
            errors.append(f"#{i}: opciones repetidas")
        if q["correctIndex"] not in range(4):
            errors.append(f"#{i}: correctIndex inválido")
        for s in [q["text"], *q["options"]]:
            if LEAK.search(s):
                errors.append(f"#{i}: texto de cabecera/pie colado: {s[:80]!r}")
            if "  " in s or s != s.strip():
                errors.append(f"#{i}: espacios sobrantes: {s[:60]!r}")
    for e in errors:
        print("ERROR", e)
    print("OK" if not errors else f"{len(errors)} errores", f"({len(qs)} preguntas)")
    sys.exit(1 if errors else 0)


main()
