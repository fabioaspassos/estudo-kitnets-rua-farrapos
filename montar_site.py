"""Monta o site estático em site/: regenera desenhos, exporta o modelo 3D e copia imagens/arquivos.

Uso: .venv/bin/python montar_site.py
"""
import datetime as dt
import json
import shutil
import subprocess
import sys
from pathlib import Path

BASE = Path(__file__).parent
SAIDA = BASE / "saida"
SITE = BASE / "site"
PY = sys.executable

for script in ("gerar_plantas.py", "detalhar_unidades.py", "gerar_fachada.py", "exportar_modelo.py", "exportar_interiores.py"):
    subprocess.run([PY, str(BASE / script)], check=True, stdout=subprocess.DEVNULL)

(SITE / "img").mkdir(parents=True, exist_ok=True)
(SITE / "arquivos").mkdir(parents=True, exist_ok=True)
for png in SAIDA.glob("*.png"):
    shutil.copy2(png, SITE / "img" / png.name)


def tam(p):
    b = p.stat().st_size
    return f"{b/1024:.0f} KB" if b < 1024 ** 2 else f"{b/1024**2:.1f} MB"


GRUPOS = [
    ("Pranchas em PDF", [("estudo_plantas_rua_farrapos.pdf", "Plantas das opções A, B e C"),
                         ("unidades_ampliadas.pdf", "Tipologias ampliadas"),
                         ("fachada_frontal.pdf", "Fachada frontal")]),
    ("CAD (DXF, metros)", [("opcao_A.dxf", "Opção A — térreo + superior"),
                           ("opcao_B.dxf", "Opção B — térreo + superior"),
                           ("opcao_C.dxf", "Opção C — térreo + superior"),
                           ("unidade_kitnet.dxf", "Kitnet"),
                           ("unidade_1quarto.dxf", "Apto 1 quarto"),
                           ("unidade_2quartos.dxf", "Apto 2 quartos"),
                           ("fachada_frontal.dxf", "Fachada frontal")]),
    ("Imagens em alta", [("opcao_A.png", "Plantas opção A"), ("opcao_B.png", "Plantas opção B"),
                         ("opcao_C.png", "Plantas opção C"), ("fachada_frontal.png", "Fachada frontal")]),
]
meta = {"gerado_em": dt.date.today().strftime("%d/%m/%Y"), "grupos": []}
for titulo, itens in GRUPOS:
    g = {"titulo": titulo, "itens": []}
    for arq, nome in itens:
        src = SAIDA / arq
        shutil.copy2(src, SITE / "arquivos" / arq)
        g["itens"].append({"arquivo": arq, "nome": nome, "tipo": src.suffix[1:].upper(), "tamanho": tam(src)})
    meta["grupos"].append(g)
shutil.copy2(SITE / "data" / "modelo.json", SITE / "arquivos" / "modelo.json")
meta["grupos"].append({"titulo": "Dados", "itens": [{"arquivo": "modelo.json", "nome": "Geometria das opções (JSON)",
                                                      "tipo": "JSON", "tamanho": tam(SITE / "data" / "modelo.json")}]})
(SITE / "data" / "arquivos.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
print("site montado em", SITE)
