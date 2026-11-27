"""Plantas ampliadas (layout mobiliado + cotas) de cada tipologia sugerida.

Reusa a geometria de paredes/portas/janelas de gerar_plantas.unidade() (modo DETALHE),
garantindo que a planta ampliada bate com as plantas de pavimento.
Coordenadas locais: u = 0 na parede cega (divisa NO) ate W = 6,30 na galeria/passagem (SE);
v = 0 na face da unidade voltada para a rua.
"""
import math

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.backends.backend_pdf import PdfPages

import gerar_plantas as gp
from gerar_plantas import Desenho, W, OUT, render_mpl, render_dxf

gp.DETALHE["on"] = True
MOB = dict(fc="#ececec", ec="#6f6f6f", lw=0.7, z=3)
LOUCA = dict(fc="white", ec="#555", lw=0.7, z=3.5)


def circ(cx, cy, r, n=28):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def elipse(cx, cy, rx, ry, n=28):
    return [(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]


# ---------------------------------------------------------------- registro semantico (modelo 3D)
def reg(d, tipo, **kw):
    """Guarda o movel com tipo e medidas para o passeio 3D (exportar_interiores.py)."""
    if not hasattr(d, "moveis"):
        d.moveis = []
    d.moveis.append({"tipo": tipo, **{k: (round(v, 3) if isinstance(v, float) else v) for k, v in kw.items()}})


# ---------------------------------------------------------------- simbolos de mobiliario
def cama(d, x, y, w, h, travesseiro="baixo"):
    reg(d, "cama", x=x, y=y, w=w, h=h, trav=travesseiro)
    d.rect(x, y, w, h, "MOBILIARIO", **MOB)
    if travesseiro in ("baixo", "cima"):
        n = 2 if w > 1.2 else 1
        tw = (w - 0.15 * (n + 1)) / n
        yy = y + 0.08 if travesseiro == "baixo" else y + h - 0.38
        for i in range(n):
            d.rect(x + 0.15 + i * (tw + 0.15), yy, tw, 0.3, "MOBILIARIO", fc="white", ec="#888", lw=0.5, z=3.6)
        yl = y + 0.55 if travesseiro == "baixo" else y + h - 0.55
        d.line([(x, yl), (x + w, yl)], "MOBILIARIO", color="#888", lw=0.5, z=3.6)
    else:  # travesseiro a direita/esquerda (cama girada)
        n = 2 if h > 1.2 else 1
        th = (h - 0.15 * (n + 1)) / n
        xx = x + w - 0.38 if travesseiro == "dir" else x + 0.08
        for i in range(n):
            d.rect(xx, y + 0.15 + i * (th + 0.15), 0.3, th, "MOBILIARIO", fc="white", ec="#888", lw=0.5, z=3.6)
        xl = x + w - 0.55 if travesseiro == "dir" else x + 0.55
        d.line([(xl, y), (xl, y + h)], "MOBILIARIO", color="#888", lw=0.5, z=3.6)


def guarda_roupa(d, x, y, w, h):
    reg(d, "roupeiro", x=x, y=y, w=w, h=h)
    d.rect(x, y, w, h, "MOBILIARIO", **MOB)
    d.line([(x, y), (x + w, y + h)], "MOBILIARIO", color="#999", lw=0.4, z=3.6)
    d.line([(x + w, y), (x, y + h)], "MOBILIARIO", color="#999", lw=0.4, z=3.6)
    d.text(x + w / 2, y + h / 2, "roupeiro", size=4.5, color="#555", rotation=90 if h > w else 0, z=6)


def bancada(d, x, y, w, h, pia=None, fogao=None, nome=None):
    reg(d, "bancada", x=x, y=y, w=w, h=h)
    d.rect(x, y, w, h, "MOBILIARIO", fc="#e2ddd3", ec="#6f6f6f", lw=0.7, z=3)
    if pia:  # (cx, cy) centro da cuba
        cx, cy = pia
        vert = h > w
        d.rect(cx - (0.2 if vert else 0.25), cy - (0.25 if vert else 0.2), 0.4 if vert else 0.5,
               0.5 if vert else 0.4, "MOBILIARIO", **LOUCA)
    if fogao:
        cx, cy, n = fogao
        vert = h > w
        d.rect(cx - 0.27, cy - 0.27 * (n / 2 if vert else 1), 0.54, 0.54 * (n / 4 if vert else 1) if not vert else 0.27 * n,
               "MOBILIARIO", fc="#d0d0d0", ec="#555", lw=0.6, z=3.5)
        offs = [(-0.12, -0.12), (0.12, -0.12), (-0.12, 0.12), (0.12, 0.12)][:n] if n == 4 else \
            ([(0, -0.13), (0, 0.13)] if vert else [(-0.13, 0), (0.13, 0)])
        for ox, oy in offs:
            d.poly(circ(cx + ox, cy + oy, 0.07), "MOBILIARIO", fc="none", ec="#333", lw=0.5, z=3.7)
    if nome:
        d.text(x + w / 2, y + h / 2, nome, size=4.5, color="#555", rotation=90 if h > w else 0, z=6)


def geladeira(d, x, y, w=0.7, h=0.7):
    reg(d, "geladeira", x=x, y=y, w=w, h=h)
    d.rect(x, y, w, h, "MOBILIARIO", fc="#f5f5f5", ec="#555", lw=0.8, z=3)
    d.text(x + w / 2, y + h / 2, "gel.", size=4.5, color="#555", z=6)


def vaso(d, cx, cy, ang):
    """ang = direcao para onde o vaso 'olha' (0 = +u, 90 = +v...). Caixa acoplada encostada na parede oposta."""
    reg(d, "vaso", cx=cx, cy=cy, ang=ang)
    a = math.radians(ang)
    ux, uy = math.cos(a), math.sin(a)
    px, py = -uy, ux
    # caixa
    bx, by = cx - ux * 0.27, cy - uy * 0.27
    pts = [(bx + px * 0.2 - ux * 0.09, by + py * 0.2 - uy * 0.09), (bx - px * 0.2 - ux * 0.09, by - py * 0.2 - uy * 0.09),
           (bx - px * 0.2 + ux * 0.09, by - py * 0.2 + uy * 0.09), (bx + px * 0.2 + ux * 0.09, by + py * 0.2 + uy * 0.09)]
    d.poly(pts, "LOUCA", **LOUCA)
    eli = [(cx + ux * 0.05 + ux * 0.22 * math.cos(t) - px * 0.18 * math.sin(t) * -1,
            cy + uy * 0.05 + uy * 0.22 * math.cos(t) + py * 0.18 * math.sin(t)) for t in
           [2 * math.pi * i / 28 for i in range(28)]]
    d.poly(eli, "LOUCA", **LOUCA)


def lavatorio(d, x, y, w=0.45, h=0.5):
    reg(d, "lavatorio", x=x, y=y, w=w, h=h)
    d.rect(x, y, w, h, "LOUCA", **LOUCA)
    d.poly(elipse(x + w / 2, y + h / 2, w * 0.32, h * 0.3), "LOUCA", fc="none", ec="#555", lw=0.5, z=3.6)


def box(d, x, y, w, h):
    reg(d, "box", x=x, y=y, w=w, h=h)
    d.rect(x, y, w, h, "LOUCA", fc="#e7f0f7", ec="#555", lw=0.6, z=3)
    d.line([(x, y), (x + w, y + h)], "LOUCA", color="#9ab", lw=0.4, z=3.4)
    d.line([(x + w, y), (x, y + h)], "LOUCA", color="#9ab", lw=0.4, z=3.4)
    d.poly(circ(x + w / 2, y + h / 2, 0.05), "LOUCA", fc="#555", ec="none", z=3.6)
    d.text(x + w / 2, y + h / 2 + 0.2, "box", size=4.5, color="#456", z=6)


def maquina(d, x, y):
    reg(d, "lavadora", x=x, y=y, w=0.6, h=0.6)
    d.rect(x, y, 0.6, 0.6, "MOBILIARIO", fc="white", ec="#555", lw=0.7, z=3)
    d.poly(circ(x + 0.3, y + 0.3, 0.2), "MOBILIARIO", fc="none", ec="#555", lw=0.5, z=3.6)
    d.text(x + 0.3, y + 0.3, "lav.", size=4, color="#555", z=6)


def tanque(d, x, y):
    reg(d, "tanque", x=x, y=y, w=0.5, h=0.5)
    d.rect(x, y, 0.5, 0.5, "LOUCA", **LOUCA)
    d.rect(x + 0.08, y + 0.08, 0.34, 0.3, "LOUCA", fc="none", ec="#777", lw=0.4, z=3.6)


def mesa(d, cx, cy, w, h, lugares):
    reg(d, "mesa", cx=cx, cy=cy, w=w, h=h, lugares=lugares)
    d.rect(cx - w / 2, cy - h / 2, w, h, "MOBILIARIO", fc="#e2d5c3", ec="#6f6f6f", lw=0.7, z=3)
    pos = []
    if lugares >= 2:
        pos += [(cx - w / 2 - 0.22, cy), (cx + w / 2 + 0.22, cy)]
    if lugares >= 4:
        pos += [(cx, cy - h / 2 - 0.22), (cx, cy + h / 2 + 0.22)]
    for px, py in pos:
        d.rect(px - 0.2, py - 0.2, 0.4, 0.4, "MOBILIARIO", fc="#f2f2f2", ec="#888", lw=0.5, z=2.9)


def sofa(d, x, y, w, h, encosto="baixo"):
    reg(d, "sofa", x=x, y=y, w=w, h=h, encosto=encosto)
    d.rect(x, y, w, h, "MOBILIARIO", **MOB)
    if encosto == "baixo":
        d.rect(x, y, w, 0.2, "MOBILIARIO", fc="#d6d6d6", ec="#777", lw=0.5, z=3.4)
    else:
        d.rect(x, y + h - 0.2, w, 0.2, "MOBILIARIO", fc="#d6d6d6", ec="#777", lw=0.5, z=3.4)
    for xx in (x, x + w - 0.2):
        d.rect(xx, y, 0.2, h, "MOBILIARIO", fc="#d6d6d6", ec="#777", lw=0.5, z=3.4)


def generico(d, x, y, w, h, nome, rot=0):
    reg(d, {"c.m.": "criado", "estudo": "escrivaninha", "mesa": "escrivaninha", "rack/TV": "rack"}.get(nome, "caixa"),
        x=x, y=y, w=w, h=h)
    d.rect(x, y, w, h, "MOBILIARIO", **MOB)
    d.text(x + w / 2, y + h / 2, nome, size=4.5, color="#555", rotation=rot, z=6)


# ---------------------------------------------------------------- cotas
def cota_h(d, y, xs, off=0.0):
    for xa, xb in zip(xs, xs[1:]):
        d.line([(xa, y), (xb, y)], "COTA", color="#333", lw=0.6, z=6)
        d.text((xa + xb) / 2, y + 0.18, f"{xb - xa:.2f}".replace(".", ","), size=5.5, color="#222")
    for xx in xs:
        d.line([(xx - 0.08, y - 0.08), (xx + 0.08, y + 0.08)], "COTA", color="#333", lw=0.8, z=6)
        d.line([(xx, y - 0.15), (xx, y + 0.15)], "COTA", color="#333", lw=0.4, z=6)


def cota_v(d, x, ys):
    for ya, yb in zip(ys, ys[1:]):
        d.line([(x, ya), (x, yb)], "COTA", color="#333", lw=0.6, z=6)
        d.text(x - 0.2, (ya + yb) / 2, f"{yb - ya:.2f}".replace(".", ","), size=5.5, color="#222", rotation=90)
    for yy in ys:
        d.line([(x - 0.08, yy - 0.08), (x + 0.08, yy + 0.08)], "COTA", color="#333", lw=0.8, z=6)
        d.line([(x - 0.15, yy), (x + 0.15, yy)], "COTA", color="#333", lw=0.4, z=6)


def contexto(d, L, rotulo_lado="galeria / passagem (SE)"):
    """Faixa da galeria/passagem e indicacao da parede cega."""
    d.rect(W, 0, 1.2, L, "GALERIA", fc="#f1f1f1", ec="none", z=0.5)
    d.text(W + 0.6, L / 2, rotulo_lado, size=6, rotation=90, color="#777")
    d.rect(-0.35, 0, 0.2, L, "DIVISA", fc="#bbb", ec="none", z=0.5)
    d.text(-0.55, L / 2, "divisa NO — parede cega", size=5.5, rotation=90, color="#b03030")


# ---------------------------------------------------------------- tipologias
def kitnet():
    L = 4.25
    d = Desenho()
    contexto(d, L)
    gp.unidade(d, "K", 0, L, "")
    # banho 1,60 x 2,30
    box(d, 0.05, 0.05, 1.5, 0.9)
    lavatorio(d, 1.1, 1.0)
    vaso(d, 0.42, 1.6, 0)
    # cozinha
    bancada(d, 0.05, 2.45, 0.6, 1.05)
    reg(d, "pia", x=0.12, y=2.62, w=0.4, h=0.5)
    reg(d, "cooktop", x=0.1, y=3.2, w=0.5, h=0.27, bocas=2)
    d.rect(0.12, 2.62, 0.4, 0.5, "LOUCA", **LOUCA)
    d.rect(0.1, 3.2, 0.5, 0.27, "MOBILIARIO", fc="#d0d0d0", ec="#555", lw=0.6, z=3.5)
    for oy in (0.0,):
        d.poly(circ(0.23, 3.335, 0.06), "MOBILIARIO", fc="none", ec="#333", lw=0.5, z=3.7)
        d.poly(circ(0.47, 3.335, 0.06), "MOBILIARIO", fc="none", ec="#333", lw=0.5, z=3.7)
    geladeira(d, 0.05, 3.5, 0.65, 0.7)
    # dormir
    cama(d, 1.75, 0.05, 1.4, 1.9, "baixo")
    generico(d, 3.2, 0.05, 0.45, 0.45, "c.m.")
    guarda_roupa(d, 3.75, 0.05, 1.5, 0.55)
    # estudo / refeicao
    generico(d, 5.75, 0.35, 0.5, 1.1, "estudo", rot=90)
    d.rect(5.2, 0.7, 0.4, 0.4, "MOBILIARIO", fc="#f2f2f2", ec="#888", lw=0.5, z=2.9)
    reg(d, "cadeira", x=5.2, y=0.7, w=0.4, h=0.4, frente="x+")
    mesa(d, 2.55, 3.25, 0.75, 0.75, 2)
    sofa(d, 3.6, 3.5, 1.5, 0.7, "cima")
    d.text(4.2, 2.3, "Estar · Cozinha · Dormir", size=6.5)
    d.text(4.2, 1.95, f"{(W*L - 1.6*2.3):.1f} m²".replace(".", ","), size=6)
    cota_h(d, L + 0.45, [0, 1.6, W])
    cota_v(d, -0.95, [0, 2.3, L])
    cota_h(d, L + 0.95, [0, W])
    return d, L, ("Kitnet — 26,8 m² (6,30 × 4,25)",
                  "Unidades T02–T04 e 102/103 (opções A e C). Variante 'de frente' (T01) abre porta e janela para o jardim frontal;\n"
                  "variante da opção B tem 4,60–5,00 m de fundo (29–31,5 m²) e ganha espaço de estar.",
                  ["Cama de casal + roupeiro 1,50 m + bancada de estudo junto à janela",
                   "Kitchenette: pia, cooktop 2 bocas, geladeira; mesa para 2",
                   "Banho 1,60 × 2,30 com box 0,90 (ventilação por duto/exaustor)",
                   "Público-alvo: estudante sozinho — mobiliado é o padrão do mercado"])


def um_quarto():
    L = 6.00
    d = Desenho()
    contexto(d, L)
    gp.unidade(d, "1Q", 0, L, "")
    # banho 1,60 x 2,40
    box(d, 0.05, 0.05, 1.5, 0.9)
    lavatorio(d, 1.1, 1.05)
    vaso(d, 0.42, 1.7, 0)
    # A.S. 1,30 x 2,40
    tanque(d, 1.7, 0.08)
    maquina(d, 2.25, 0.08)
    # quarto 3,40 x 3,00
    guarda_roupa(d, 2.95, 0.05, 0.55, 1.9)
    cama(d, 4.55, 0.05, 1.4, 1.9, "baixo")
    generico(d, 4.05, 0.05, 0.45, 0.45, "c.m.")
    generico(d, 5.75, 2.1, 0.5, 0.85, "mesa", rot=90)
    # sala/cozinha
    bancada(d, 0.05, 3.05, 0.6, 2.1)
    reg(d, "pia", x=0.12, y=3.35, w=0.4, h=0.5)
    reg(d, "cooktop", x=0.08, y=4.1, w=0.54, h=0.54, bocas=4)
    d.rect(0.12, 3.35, 0.4, 0.5, "LOUCA", **LOUCA)
    d.rect(0.08, 4.1, 0.54, 0.54, "MOBILIARIO", fc="#d0d0d0", ec="#555", lw=0.6, z=3.5)
    for ox, oy in [(-0.12, -0.12), (0.12, -0.12), (-0.12, 0.12), (0.12, 0.12)]:
        d.poly(circ(0.35 + ox, 4.37 + oy, 0.06), "MOBILIARIO", fc="none", ec="#333", lw=0.5, z=3.7)
    geladeira(d, 0.05, 5.25, 0.7, 0.7)
    mesa(d, 1.85, 4.3, 0.8, 0.8, 4)
    # sofá deslocado para x >= 4,10: deixa 1,00 m livre diante da porta do quarto (x 3,10–3,90)
    sofa(d, 4.1, 3.08, 1.8, 0.8, "baixo")
    # rack alinhado ao sofá e fora do giro da porta de entrada (dobradiça em 6,30 / 4,90, folha 0,90)
    generico(d, 4.2, 5.6, 1.4, 0.35, "rack/TV")
    d.text(3.75, 4.85, f"Sala · Cozinha\n{(W*(L-3.0) + (2.9*0.6)):.1f} m²".replace(".", ","), size=6.5)
    cota_h(d, L + 0.45, [0, 1.6, 2.9, W])
    cota_v(d, -0.95, [0, 2.4, 3.0, L])
    cota_h(d, L + 0.95, [0, W])
    return d, L, ("Apartamento 1 quarto — 37,8 m² (6,30 × 6,00)",
                  "Unidades da opção B (T02/T03 com 6,20 m = 39,1 m²; 101/102 com 6,00 m). Na unidade de frente (101) o\n"
                  "quarto ganha janela extra para a rua e banho/A.S. ganham basculantes na fachada.",
                  ["Quarto 3,40 × 3,00 com cama de casal, roupeiro e mesa de estudo",
                   "Sala e cozinha integradas: cooktop 4 bocas, mesa para 4, sofá",
                   "Área de serviço própria (tanque + lavadora) — diferencial p/ casal ou professor",
                   "Banho 1,60 × 2,40 (ventilação por duto/exaustor)"])


def dois_quartos():
    L = 8.50
    d = Desenho()
    contexto(d, L)
    gp.unidade(d, "2Q", 0, L, "")
    # banho 2,00 x 2,40
    box(d, 0.05, 0.05, 1.95, 0.9)
    lavatorio(d, 0.05, 1.05)
    vaso(d, 0.5, 2.05, 270)
    # A.S. 2,00 x 1,60
    tanque(d, 0.05, 2.5)
    maquina(d, 0.05, 3.1)
    # armario / despensa
    for k in range(4):
        d.line([(0.05, 4.15 + k * 0.4), (0.55, 4.15 + k * 0.4)], "MOBILIARIO", color="#888", lw=0.5, z=3.4)
    d.rect(0.05, 4.05, 0.5, 1.7, "MOBILIARIO", fc="none", ec="#777", lw=0.6, z=3.3)
    reg(d, "estante", x=0.05, y=4.05, w=0.5, h=1.7)
    d.text(2.6, 2.9, "circulação 1,20", size=5, rotation=90, color="#666")
    # quarto 1 (casal) 3,10 x 3,00 — cama girada, cabeceira na janela
    cama(d, 4.4, 0.08, 1.9, 1.4, "dir")
    guarda_roupa(d, 3.25, 0.08, 0.55, 1.6)
    generico(d, 4.6, 2.45, 1.0, 0.5, "estudo")
    # quarto 2 (solteiro) 3,10 x 2,80
    cama(d, 5.35, 3.85, 0.9, 1.9, "cima")
    guarda_roupa(d, 3.25, 4.15, 0.55, 1.6)
    generico(d, 4.15, 3.05, 1.0, 0.5, "estudo")
    # sala/cozinha 6,30 x 2,70
    bancada(d, 0.05, 5.85, 0.6, 1.85)
    reg(d, "pia", x=0.12, y=6.05, w=0.4, h=0.5)
    reg(d, "cooktop", x=0.08, y=6.85, w=0.54, h=0.54, bocas=4)
    d.rect(0.12, 6.05, 0.4, 0.5, "LOUCA", **LOUCA)
    d.rect(0.08, 6.85, 0.54, 0.54, "MOBILIARIO", fc="#d0d0d0", ec="#555", lw=0.6, z=3.5)
    for ox, oy in [(-0.12, -0.12), (0.12, -0.12), (-0.12, 0.12), (0.12, 0.12)]:
        d.poly(circ(0.35 + ox, 7.12 + oy, 0.06), "MOBILIARIO", fc="none", ec="#333", lw=0.5, z=3.7)
    geladeira(d, 0.05, 7.75, 0.7, 0.7)
    mesa(d, 1.85, 7.25, 0.8, 0.8, 4)
    sofa(d, 3.5, 5.83, 1.9, 0.8, "baixo")
    generico(d, 3.6, 8.1, 1.5, 0.35, "rack/TV")
    d.text(4.4, 7.2, "Sala · Cozinha\n17,0 m²".replace(".", ","), size=6.5)
    cota_h(d, L + 0.45, [0, 2.0, 3.2, W])
    cota_v(d, -0.95, [0, 2.4, 3.0, 4.0, 5.8, L])
    cota_h(d, L + 0.95, [0, W])
    return d, L, ("Apartamento 2 quartos — 53,5 m² (6,30 × 8,50)",
                  "Opção A: T02 e 101 · Opção C: 101. Na unidade de frente (101) o quarto 1 ganha janela para a rua e o banho\n"
                  "um basculante na fachada; suas janelas laterais dão para o vão da escada.",
                  ["Quarto 1 (casal) 3,10 × 3,00 e quarto 2 (solteiro) 3,10 × 2,80 — ambos com mesa de estudo",
                   "Pensado para 2 estudantes dividindo ou professor/família pequena",
                   "Sala/cozinha 17 m², cooktop 4 bocas, mesa p/ 4; A.S. e despensa próprias",
                   "Banho 2,00 × 2,40 (ventilação por duto/exaustor)"])


def main():
    tipos = [("kitnet", kitnet), ("1quarto", um_quarto), ("2quartos", dois_quartos)]
    with PdfPages(OUT / "unidades_ampliadas.pdf") as pdf:
        for nome, fn in tipos:
            d, L, (titulo, sub, notas) = fn()
            h = L + 6.2
            fig, ax = plt.subplots(figsize=(11, 11 * h / 10.6))
            render_mpl(ax, d, 0)
            ax.text(-1.4, L + 2.6, titulo, fontsize=15, weight="bold")
            ax.text(-1.4, L + 1.75, sub, fontsize=8.5, color="#444", va="center")
            for i, n in enumerate(notas):
                ax.text(-1.4, -0.7 - i * 0.42, "• " + n, fontsize=9, va="top")
            ax.text(-1.4, -0.75 - len(notas) * 0.42 - 0.2,
                    "Esboço sem escala exata para discussão — medidas no eixo das paredes; confirmar com arquiteto.",
                    fontsize=7.5, color="#a33", va="top")
            ax.text(7.2, -0.35, "↑ rua (SO)", fontsize=8, color="#777", va="top", rotation=0) if False else None
            ax.annotate("", xy=(7.85, -0.05), xytext=(7.85, -0.75),
                        arrowprops=dict(arrowstyle="<-", color="#777"))
            ax.text(8.05, -0.4, "lado da rua (SO)", fontsize=7.5, color="#777", va="center")
            ax.set_xlim(-1.6, 9.0)
            ax.set_ylim(-0.95 - len(notas) * 0.42 - 0.8, L + 3.2)
            ax.set_aspect("equal")
            ax.axis("off")
            fig.subplots_adjust(left=0.02, right=0.98, top=0.98, bottom=0.02)
            fig.savefig(OUT / f"unidade_{nome}.png", dpi=150)
            pdf.savefig(fig)
            plt.close(fig)
            render_dxf(OUT / f"unidade_{nome}.dxf", [(d, 0)])
            print("ok", nome)


if __name__ == "__main__":
    main()
