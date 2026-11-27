"""Exporta as tipologias ampliadas (paredes, vãos, folhas de porta, móveis e ambientes) para o passeio 3D.

Mesma geometria de detalhar_unidades.py (que por sua vez reusa gerar_plantas.unidade()).
Saída: site/data/interiores.json
"""
import json
import re
from pathlib import Path

import detalhar_unidades as du
from exportar_modelo import coletar, r3

SITE = Path(__file__).parent / "site"
AMBIENTES = {"Quarto": "Quarto", "Quarto 1": "Quarto 1", "Quarto 2": "Quarto 2", "Banho": "Banho", "A.S.": "Área de serviço",
             "Armário": "Despensa", "Estar · Cozinha · Dormir": "Estar / cozinha / dormir", "Sala · Cozinha": "Sala / cozinha"}


def main():
    out = {"W": du.W, "galeria": 1.2, "pe_direito": 2.60, "tipos": {}}
    for chave, fn in (("kitnet", du.kitnet), ("1quarto", du.um_quarto), ("2quartos", du.dois_quartos)):
        d, L, (titulo, sub, notas) = fn()
        paredes, vaos, _ = coletar(d)
        amb = []
        for kind, g, layer, kw in d.items:
            if kind != "text":
                continue
            x, y, s = g
            nome = s.split("\n")[0]
            if nome in AMBIENTES and 0 <= x <= du.W and 0 <= y <= L:
                m = re.search(r"([\d,]+) m²", s)
                amb.append({"nome": AMBIENTES[nome], "x": r3(x), "y": r3(y), "area": m.group(1) if m else None})
        out["tipos"][chave] = {
            "titulo": titulo, "L": L, "notas": notas,
            "paredes": paredes, "vaos": vaos,
            "folhas": [{k: ([r3(a) for a in v] if isinstance(v, list) else r3(v)) for k, v in f.items()} for f in d.folhas],
            "moveis": d.moveis, "ambientes": amb,
        }
        print(chave, "paredes", len(paredes), "vaos", len(vaos), "folhas", len(d.folhas), "moveis", len(d.moveis),
              "ambientes", [a["nome"] for a in amb])
    (SITE / "data").mkdir(parents=True, exist_ok=True)
    (SITE / "data" / "interiores.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
