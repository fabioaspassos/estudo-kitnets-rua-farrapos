"""Exporta a geometria das 3 opções para JSON (consumido pelo visualizador 3D do site).

Mesma fonte de verdade das plantas: chama gerar_plantas.terreo()/superior() e coleta
paredes (camada PAREDE), vãos (portas/janelas), áreas externas e unidades.
Saída: site/data/modelo.json
"""
import json
from pathlib import Path

import gerar_plantas as gp

SITE = Path(__file__).parent / "site"
LAYERS_PISO = {"JARDIM", "PISO", "VAGA", "LIXO"}


def r3(v):
    return round(float(v), 3)


def coletar(d):
    paredes, vistos = [], set()
    for kind, g, layer, kw in d.items:
        if kind != "line" or layer != "PAREDE":
            continue
        esp = 0.15 if kw.get("lw", 2.4) > 3 else 0.10
        for a, b in zip(g, g[1:]):
            key = tuple(sorted([(r3(a[0]), r3(a[1])), (r3(b[0]), r3(b[1]))]))
            if key in vistos or key[0] == key[1]:
                continue
            vistos.add(key)
            paredes.append([*key[0], *key[1], esp])
    vaos = []
    for tipo, p0, p1 in d.openings:
        w = ((p1[0] - p0[0]) ** 2 + (p1[1] - p0[1]) ** 2) ** 0.5
        sub = tipo if tipo == "porta" else ("basculante" if w <= 0.85 else "janela")
        vaos.append({"tipo": sub, "p0": [r3(p0[0]), r3(p0[1])], "p1": [r3(p1[0]), r3(p1[1])]})
    areas = []
    for kind, g, layer, kw in d.items:
        if kind == "rect" and layer in LAYERS_PISO:
            x, y, w, h = g
            areas.append({"tipo": layer.lower(), "x": r3(x), "y": r3(y), "w": r3(w), "h": r3(h)})
    return paredes, vaos, areas


def unidades(seq, terreo):
    out, y = [], gp.Y0
    for i, (t, L) in enumerate(seq):
        cod = f"T{i+1:02d}" if terreo else f"{101+i}"
        out.append({"codigo": cod, "tipo": t, "nome": gp.NOME[t], "y0": r3(y), "L": r3(L),
                    "area": round(gp.W * L, 1)})
        y += L
    return out


def main():
    modelo = {
        "lote": {"w": gp.LOTE_W, "d": gp.LOTE_D, "az_cima": gp.AZ_CIMA,
                 "lat": -8.909131, "lon": -36.491610, "rua": "Rua Farrapos"},
        "edificio": {"W": gp.W, "gal": gp.GAL, "y0": gp.Y0, "y1": gp.Y1,
                     "esc_y0": gp.ESC_Y0, "esc_y1": gp.ESC_Y1, "pe": 2.88, "laje": 0.12,
                     "platibanda": 6.40, "reservatorio": [0.4, 2.8, 6.0, 8.2, 7.55]},
        "cores": gp.COR,
        "opcoes": {},
    }
    for key, (titulo, seq_t, seq_s) in gp.OPCOES.items():
        dt, ds = gp.Desenho(), gp.Desenho()
        gp.terreo(dt, seq_t)
        gp.superior(ds, seq_s)
        pt, vt, at = coletar(dt)
        ps, vs, _ = coletar(ds)
        q = gp.quadro(seq_t, seq_s)
        modelo["opcoes"][key] = {
            "titulo": titulo,
            "quadro": {k: round(v, 2) for k, v in q.items()},
            "terreo": {"paredes": pt, "vaos": vt, "unidades": unidades(seq_t, True)},
            "superior": {"paredes": ps, "vaos": vs, "unidades": unidades(seq_s, False)},
            "areas_externas": at,
        }
        print(key, "paredes", len(pt), len(ps), "vaos", len(vt), len(vs), "areas", len(at))
    (SITE / "data").mkdir(parents=True, exist_ok=True)
    (SITE / "data" / "modelo.json").write_text(json.dumps(modelo, ensure_ascii=False, indent=1))
    print("ok", SITE / "data" / "modelo.json")


if __name__ == "__main__":
    main()
