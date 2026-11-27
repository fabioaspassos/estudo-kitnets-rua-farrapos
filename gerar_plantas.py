"""Estudo preliminar de plantas - Kitnets/aptos, Rua Farrapos, Boa Vista, Garanhuns-PE.

Lote 9,00 x 27,00 m (243 m2). Parametros ZAD - Lei 3.620/2008 (Plano Diretor), Anexo II:
TO 60%, solo natural 15%, gabarito T+1, CU 1,0, afast. frontal 5,0 / fundos 3,0 / lateral 1,5
(lateral nulo se parede sem aberturas - Obs. D).

Sistema de coordenadas (metros): x = largura (0 = divisa NOROESTE, parede cega; 9 = divisa SUDESTE),
y = profundidade (0 = alinhamento da Rua Farrapos, 27 = fundos / NORDESTE).

Gera PNG + PDF (todas as opcoes) + DXF por opcao.
"""
import math
from pathlib import Path

import ezdxf
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.backends.backend_pdf import PdfPages
from matplotlib.patches import Rectangle, Polygon, FancyArrow

OUT = Path(__file__).parent / "saida"
OUT.mkdir(exist_ok=True)

LOTE_W, LOTE_D = 9.0, 27.0
W = 6.30            # largura das unidades (da parede cega ate a galeria)
GAL = 1.20          # galeria / faixa coberta
Y0, Y1 = 5.0, 22.0  # inicio e fim da edificacao
ESC_Y0, ESC_Y1 = 5.10, 9.30  # escada (15 pisos x 0,28)
AZ_CIMA = 54        # azimute para onde aponta o "cima" da planta (NE)

COR = {"K": "#f6d58e", "1Q": "#a9cdf0", "2Q": "#b5e0b0"}
NOME = {"K": "Kitnet", "1Q": "Apto 1 quarto", "2Q": "Apto 2 quartos"}


class Desenho:
    """Guarda primitivas para renderizar em matplotlib e DXF."""

    def __init__(self):
        self.items = []
        self.openings = []  # vaos para o modelo 3D: (tipo, (x0, y0), (x1, y1))
        self.folhas = []    # folhas de porta (dobradica, direcao do vao, sentido de abertura, largura)

    def rect(self, x, y, w, h, layer, **kw):
        self.items.append(("rect", (x, y, w, h), layer, kw))

    def line(self, pts, layer, **kw):
        self.items.append(("line", pts, layer, kw))

    def poly(self, pts, layer, **kw):
        self.items.append(("poly", pts, layer, kw))

    def text(self, x, y, s, layer="TEXTO", **kw):
        self.items.append(("text", (x, y, s), layer, kw))


def arco(cx, cy, r, a0, a1, n=12):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def porta(d, hinge, along, into, w=0.8):
    hx, hy = hinge
    ax, ay = along
    ix, iy = into
    d.openings.append(("porta", (hx, hy), (hx + w * ax, hy + w * ay)))
    if hasattr(d, "folhas"):
        d.folhas.append({"hinge": [hx, hy], "along": [ax, ay], "into": [ix, iy], "w": w})
    d.line([(hx, hy), (hx + w * ax, hy + w * ay)], "VAO", color="white", lw=6.5, z=4)
    d.line([(hx, hy), (hx + w * ix, hy + w * iy)], "PORTA", color="k", lw=1.0, z=5)
    a_into = math.degrees(math.atan2(iy, ix))
    a_al = math.degrees(math.atan2(ay, ax))
    diff = (a_al - a_into + 540) % 360 - 180
    d.line(arco(hx, hy, w, a_into, a_into + diff), "PORTA", color="k", lw=0.6, z=5)


def janela(d, p0, p1):
    (x0, y0), (x1, y1) = p0, p1
    d.openings.append(("janela", p0, p1))
    d.line([p0, p1], "VAO", color="white", lw=6.5, z=4)
    L = math.hypot(x1 - x0, y1 - y0)
    nx, ny = -(y1 - y0) / L, (x1 - x0) / L
    for o in (-0.07, 0.0, 0.07):
        d.line([(x0 + o * nx, y0 + o * ny), (x1 + o * nx, y1 + o * ny)], "JANELA",
               color="#1f5fa8", lw=0.9, z=5)


DETALHE = {"on": False}


class _Proxy:
    """Desenho que filtra textos de etiqueta no modo detalhado."""

    def __init__(self, base, text):
        self._b, self.text = base, text

    def __getattr__(self, k):
        return getattr(self._b, k)


def movel(d, x, y, w, h, nome=None):
    if DETALHE["on"]:
        return
    d.rect(x, y, w, h, "MOBILIARIO", fc="#e9e9e9", ec="#8a8a8a", lw=0.6, z=3)
    if nome:
        d.text(x + w / 2, y + h / 2, nome, size=5, color="#666", z=6)


# ---------------------------------------------------------------- unidades
def unidade(d, tipo, y0, L, codigo, frente=False, ultima=False, entrada_frontal=False):
    """Desenha uma unidade em coordenadas locais (u: 0..W a partir da parede cega, v: 0..L)."""
    P = lambda u, v: (u, y0 + v)
    if DETALHE["on"]:
        _t = d.text
        def _txt(x, y, s, layer="TEXTO", **kw):
            if "·" in s or s in ("bancada",):
                return
            _t(x, y, s, layer, **kw)
        d = _Proxy(d, _txt)
    area = W * L
    d.rect(0, y0, W, L, "UNIDADE", fc=COR[tipo], ec="none", alpha=0.35, z=1)

    def parede(pts, ext=False):
        d.line([P(*p) for p in pts], "PAREDE", color="k", lw=4.2 if ext else 2.4, z=3)

    parede([(0, 0), (W, 0), (W, L), (0, L), (0, 0)], ext=True)
    tag = f"{codigo}\n{NOME[tipo]} · {area:.1f} m²".replace(".", ",")

    if tipo == "K":
        if entrada_frontal:  # kitnet do terreo frontal: abre para o jardim/recuo
            parede([(0, L - 2.3), (1.6, L - 2.3), (1.6, L)])
            d.text(*P(0.8, L - 1.15), "Banho", size=6)
            porta(d, P(1.6, L - 1.25), (0, 1), (1, 0), 0.7)
            porta(d, P(4.95, 0), (1, 0), (0, 1), 0.9)
            janela(d, P(1.6, 0), P(3.8, 0))
            movel(d, 0.05, y0 + 0.1, 0.6, L - 2.5, None)
            d.text(*P(0.35, (L - 2.4) / 2), "bancada", size=5, rotation=90, color="#666")
            movel(d, 2.3, y0 + L - 1.45, 1.9, 1.4, "cama")
            d.text(*P(4.2, 1.9), tag, size=7.5, weight="bold", z=7)
            d.text(*P(4.2, 1.15), "estar · cozinha · dormir", size=6, z=7)
        else:
            parede([(0, 2.3), (1.6, 2.3), (1.6, 0)])
            d.text(*P(0.8, 1.15), "Banho", size=6)
            porta(d, P(1.55, 2.3), (-1, 0), (0, -1), 0.7)
            porta(d, P(W, L - 1.3), (0, 1), (-1, 0), 0.9)
            janela(d, P(W, 0.4), P(W, 2.0))
            movel(d, 0.05, y0 + 2.45, 0.6, L - 2.55)
            d.text(*P(0.35, 2.45 + (L - 2.55) / 2), "bancada", size=5, rotation=90, color="#666")
            movel(d, 1.9, y0 + 0.08, 1.9, 1.4, "cama")
            d.text(*P(3.6, L - 1.2), tag, size=7.5, weight="bold", z=7)
            d.text(*P(3.6, L - 1.95), "estar · cozinha · dormir", size=6, z=7)
            if ultima:
                janela(d, P(2.4, L), P(4.2, L))

    elif tipo == "1Q":
        parede([(2.9, 0), (2.9, 3.0), (W, 3.0)])
        parede([(0, 2.4), (2.9, 2.4)])
        parede([(1.6, 0), (1.6, 2.4)])
        d.text(*P(4.6, 1.8), ("Quarto\n%.1f m²" % ((W - 2.9) * 3.0)).replace(".", ","), size=6)
        d.text(*P(0.8, 1.2), "Banho", size=6)
        d.text(*P(2.25, 1.2), "A.S.", size=6)
        porta(d, P(3.1, 3.0), (1, 0), (0, -1), 0.8)
        porta(d, P(1.55, 2.4), (-1, 0), (0, -1), 0.7)
        porta(d, P(1.75, 2.4), (1, 0), (0, 1), 0.7)
        porta(d, P(W, L - 1.1), (0, 1), (-1, 0), 0.9)
        janela(d, P(W, 0.6), P(W, 2.3))
        if L - 1.4 - 3.4 > 0.5:
            janela(d, P(W, 3.4), P(W, L - 1.4))
        movel(d, 4.5, y0 + 0.1, 1.4, 1.9, "cama")
        movel(d, 0.05, y0 + 3.1, 0.6, L - 3.2)
        d.text(*P(0.35, 3.1 + (L - 3.2) / 2), "bancada", size=5, rotation=90, color="#666")
        movel(d, 4.1, y0 + 3.15, 1.8, 0.8, "sofá")  # fora da frente da porta do quarto (x 3,10–3,90)
        d.text(*P(3.0, 3.0 + (L - 3.0) * 0.62), tag, size=7.5, weight="bold", z=7)
        d.text(*P(3.0, 3.0 + (L - 3.0) * 0.62 - 0.75), "sala · cozinha", size=6, z=7)
        if frente:
            janela(d, P(3.6, 0), P(5.6, 0))
            janela(d, P(0.5, 0), P(1.1, 0))   # basculante banho
            janela(d, P(1.95, 0), P(2.55, 0))  # basculante A.S.
        if ultima:
            janela(d, P(1.2, L), P(3.0, L))

    elif tipo == "2Q":
        parede([(3.2, 0), (3.2, 5.8)])
        parede([(3.2, 3.0), (W, 3.0)])
        parede([(0, 5.8), (2.0, 5.8)])
        parede([(3.2, 5.8), (W, 5.8)])
        parede([(2.0, 0), (2.0, 5.8)])
        parede([(0, 2.4), (2.0, 2.4)])
        parede([(0, 4.0), (2.0, 4.0)])
        d.text(*P(4.75, 1.5), ("Quarto 1\n%.1f m²" % ((W - 3.2) * 3.0)).replace(".", ","), size=6)
        d.text(*P(4.75, 4.4), ("Quarto 2\n%.1f m²" % ((W - 3.2) * 2.8)).replace(".", ","), size=6)
        d.text(*P(1.0, 1.2), "Banho", size=6)
        d.text(*P(1.0, 3.2), "A.S.", size=6)
        d.text(*P(1.0, 4.9), "Armário", size=5.5)
        porta(d, P(3.2, 2.0), (0, 1), (1, 0), 0.8)
        porta(d, P(3.2, 4.0), (0, -1), (1, 0), 0.8)
        porta(d, P(2.0, 2.2), (0, -1), (-1, 0), 0.7)
        porta(d, P(2.0, 2.6), (0, 1), (-1, 0), 0.7)
        porta(d, P(2.0, 5.6), (0, -1), (-1, 0), 0.6)
        porta(d, P(W, L - 1.2), (0, 1), (-1, 0), 0.9)
        janela(d, P(W, 0.7), P(W, 2.3))
        janela(d, P(W, 3.6), P(W, 5.2))
        janela(d, P(W, 6.0), P(W, 7.0))
        movel(d, 4.65, y0 + 0.1, 1.4, 1.9, "cama")
        movel(d, 4.65, y0 + 3.1, 0.9, 1.9, "cama")
        movel(d, 0.05, y0 + 5.95, 0.6, L - 6.05)
        d.text(*P(3.2, 7.55), tag, size=7.5, weight="bold", z=7)
        d.text(*P(3.2, 6.8), "sala · cozinha", size=6, z=7)
        if frente:
            janela(d, P(3.9, 0), P(5.7, 0))
            janela(d, P(0.6, 0), P(1.4, 0))   # basculante banho
        if ultima:
            janela(d, P(1.6, L), P(4.4, L))
    return area


# ---------------------------------------------------------------- pavimentos
def base_lote(d, titulo):
    d.rect(-1.0, -4.2, LOTE_W + 2.0, 4.0, "RUA", fc="#d9cbb5", ec="none", z=0)
    d.text(LOTE_W / 2, -2.2, "RUA FARRAPOS (terra)", size=8, weight="bold", color="#6b5233")
    d.line([(0, 0), (LOTE_W, 0), (LOTE_W, LOTE_D), (0, LOTE_D), (0, 0)], "LOTE",
           color="#b03030", lw=1.4, ls="-.", z=6)
    # linhas de afastamento minimo
    d.line([(0, 5), (LOTE_W, 5)], "AFASTAMENTO", color="#b03030", lw=0.6, ls="--", z=2)
    d.line([(0, LOTE_D - 3), (LOTE_W, LOTE_D - 3)], "AFASTAMENTO", color="#b03030", lw=0.6, ls="--", z=2)
    d.line([(7.5, 0), (7.5, LOTE_D)], "AFASTAMENTO", color="#b03030", lw=0.6, ls="--", z=2)
    d.text(LOTE_W / 2, LOTE_D + 2.2, titulo, size=11, weight="bold")
    # cotas
    def cota_v(x, ya, yb, s):
        d.line([(x, ya), (x, yb)], "COTA", color="#444", lw=0.6, z=6)
        for yy in (ya, yb):
            d.line([(x - 0.15, yy), (x + 0.15, yy)], "COTA", color="#444", lw=0.6, z=6)
        d.text(x - 0.3, (ya + yb) / 2, s, size=6, rotation=90, color="#333")

    def cota_h(y, xa, xb, s):
        d.line([(xa, y), (xb, y)], "COTA", color="#444", lw=0.6, z=6)
        for xx in (xa, xb):
            d.line([(xx, y - 0.15), (xx, y + 0.15)], "COTA", color="#444", lw=0.6, z=6)
        d.text((xa + xb) / 2, y + 0.3, s, size=6, color="#333")

    cota_h(LOTE_D + 0.6, 0, W, "6,30")
    cota_h(LOTE_D + 0.6, W, W + GAL, "1,20")
    cota_h(LOTE_D + 0.6, W + GAL, LOTE_W, "1,50")
    cota_h(LOTE_D + 1.3, 0, LOTE_W, "9,00")
    d.text(-0.45, LOTE_D / 2 + 6, "divisa NO — parede cega (afast. nulo, Obs. D)", size=5.5,
           rotation=90, color="#b03030")
    return cota_v


def terreo(d, seq):
    cota_v = base_lote(d, "PAVIMENTO TÉRREO")
    # recuo frontal: vagas, caminho, jardim
    for i, x in enumerate((0.0, 2.5)):
        d.rect(x + 0.05, 0.1, 2.4, 4.8, "VAGA", fc="none", ec="#555", lw=0.8, ls="--", z=2)
        d.text(x + 1.25, 2.5, f"VAGA {i+1}\ncarro\n2,50×5,00", size=6)
    d.rect(5.0, 0, 2.5, 5.0, "PISO", fc="#efefef", ec="none", z=0.5)
    d.text(6.25, 2.6, "acesso\npedestres", size=6)
    d.rect(7.5, 1.0, 1.5, 4.0, "JARDIM", fc="#cfe8c1", ec="none", z=0.5)
    d.text(8.25, 3.0, "jardim", size=6, rotation=90)
    d.rect(7.55, 0.1, 1.4, 0.8, "LIXO", fc="#ddd", ec="#777", lw=0.6, z=2)
    d.text(8.25, 0.5, "lixo/medid.", size=5)
    d.line([(0.1, 0), (4.9, 0)], "PORTAO", color="#7a4", lw=3, z=6)
    d.text(2.5, -0.55, "portão veículos", size=5.5, color="#474")
    d.line([(5.3, 0), (6.6, 0)], "PORTAO", color="#47a", lw=3, z=6)
    # passagem lateral
    d.rect(W, Y0, GAL, LOTE_D - 5 - Y0 + 0.0, "PISO", fc="#efefef", ec="none", z=0.5)
    d.rect(W + GAL, ESC_Y0, 1.5, ESC_Y1 - ESC_Y0 + 0.4, "PISO", fc="#efefef", ec="none", z=0.5)
    d.rect(W + GAL, ESC_Y1 + 0.4, 1.5, Y1 - ESC_Y1 - 0.4, "JARDIM", fc="#cfe8c1", ec="none", z=0.5)
    d.text(W + GAL + 0.75, 16.0, "jardim / brita (solo natural)", size=5.5, rotation=90)
    d.text(W + 0.6, 15.8, "passagem coberta (sob galeria)", size=5.5, rotation=90)
    escada(d, "SOBE")
    # fundos
    d.rect(0, Y1, LOTE_W, LOTE_D - Y1, "JARDIM", fc="#cfe8c1", ec="none", z=0.3)
    for i in range(4):
        x = 0.2 + i * 1.1
        d.rect(x, 24.6, 1.0, 2.2, "VAGA", fc="none", ec="#555", lw=0.7, ls="--", z=2)
        d.text(x + 0.5, 25.7, f"moto\n{i+1}", size=5)
    d.rect(4.8, 25.2, 1.4, 1.6, "VAGA", fc="none", ec="#555", lw=0.7, ls="--", z=2)
    d.text(5.5, 26.0, "bicicl.", size=5)
    d.rect(W, Y1, LOTE_W - W, 1.0, "PISO", fc="#efefef", ec="none", z=0.4)
    d.text(7.65, 25.0, "varal /\nlavanderia\ncoletiva", size=5.5)
    d.rect(0.0, 22.0, 4.7, 2.3, "PISO", fc="#efefef", ec="none", z=0.4)
    d.text(2.3, 23.1, "circulação motos (piso drenante)", size=5)
    y, total = Y0, 0
    for i, (tipo, L) in enumerate(seq):
        cod = f"T{i+1:02d}"
        total += unidade(d, tipo, y, L, cod, frente=(i == 0), ultima=(i == len(seq) - 1),
                         entrada_frontal=(i == 0 and tipo == "K"))
        cota_v(-0.9, y, y + L, f"{L:.2f}".replace(".", ","))
        y += L
    cota_v(-0.9, 0, Y0, "recuo 5,00")
    cota_v(-0.9, Y1, LOTE_D, "fundos 5,00")
    assert abs(y - Y1) < 1e-6, (y, Y1)
    return total


def escada(d, sentido):
    x0 = W
    d.rect(x0, ESC_Y0, GAL, ESC_Y1 - ESC_Y0, "ESCADA", fc="white", ec="k", lw=1.2, z=3)
    n = 15
    for i in range(1, n):
        yy = ESC_Y0 + i * (ESC_Y1 - ESC_Y0) / n
        d.line([(x0, yy), (x0 + GAL, yy)], "ESCADA", color="k", lw=0.5, z=4)
    d.line([(x0 + GAL / 2, ESC_Y0 + 0.15), (x0 + GAL / 2, ESC_Y1 - 0.35)], "ESCADA", color="k", lw=0.8, z=5)
    d.line([(x0 + GAL / 2 - 0.15, ESC_Y1 - 0.55), (x0 + GAL / 2, ESC_Y1 - 0.3),
            (x0 + GAL / 2 + 0.15, ESC_Y1 - 0.55)], "ESCADA", color="k", lw=0.8, z=5)
    d.text(x0 + GAL / 2, ESC_Y0 - 0.35 if sentido == "SOBE" else ESC_Y1 + 0.35,
           f"{sentido} (16 degraus)", size=5)


def superior(d, seq):
    base_lote(d, "PAVIMENTO SUPERIOR")
    d.rect(0, 0, LOTE_W, Y0, "RECUO", fc="none", ec="none")
    d.text(4.5, 2.5, "(recuo frontal — vagas abaixo)", size=6, color="#999")
    d.text(4.5, 24.5, "(fundos — quintal abaixo)", size=6, color="#999")
    d.rect(W, ESC_Y1, GAL, Y1 - ESC_Y1, "GALERIA", fc="#f3f3f3", ec="none", z=0.5)
    d.line([(W + GAL, Y0), (W + GAL, Y1)], "GUARDA_CORPO", color="#555", lw=2.0, z=4)
    d.line([(W, Y1), (W + GAL, Y1)], "GUARDA_CORPO", color="#555", lw=2.0, z=4)
    d.line([(W, Y0), (W + GAL, Y0)], "GUARDA_CORPO", color="#555", lw=2.0, z=4)
    d.text(W + 0.6, 15.8, "galeria de acesso 1,20", size=5.5, rotation=90)
    d.text(W + GAL + 0.75, 14.0, "vazio — afastamento lateral 1,50", size=5.5, rotation=90, color="#999")
    escada(d, "DESCE")
    y, total = Y0, 0
    for i, (tipo, L) in enumerate(seq):
        total += unidade(d, tipo, y, L, f"{101+i}", frente=(i == 0), ultima=(i == len(seq) - 1))
        y += L
    assert abs(y - Y1) < 1e-6, (y, Y1)
    return total


# ---------------------------------------------------------------- render
def render_mpl(ax, d, dx=0.0):
    for kind, g, layer, kw in d.items:
        z = kw.get("z", 2)
        if kind == "rect":
            x, y, w, h = g
            ax.add_patch(Rectangle((x + dx, y), w, h, facecolor=kw.get("fc", "none"),
                                   edgecolor=kw.get("ec", "k"), lw=kw.get("lw", 1),
                                   ls=kw.get("ls", "-"), alpha=kw.get("alpha", 1), zorder=z))
        elif kind == "line":
            xs = [p[0] + dx for p in g]
            ys = [p[1] for p in g]
            ax.plot(xs, ys, color=kw.get("color", "k"), lw=kw.get("lw", 1), ls=kw.get("ls", "-"),
                    zorder=z, solid_capstyle="butt")
        elif kind == "poly":
            ax.add_patch(Polygon([(px + dx, py) for px, py in g], closed=True, facecolor=kw.get("fc", "none"),
                                 edgecolor=kw.get("ec", "k"), lw=kw.get("lw", 1), alpha=kw.get("alpha", 1),
                                 zorder=z))
        elif kind == "text":
            x, y, s = g
            ax.text(x + dx, y, s, ha="center", va="center", fontsize=kw.get("size", 7) * 1.3,
                    weight=kw.get("weight", "normal"), color=kw.get("color", "k"),
                    rotation=kw.get("rotation", 0), zorder=kw.get("z", 7), linespacing=1.15)


def render_dxf(path, desenhos):
    doc = ezdxf.new("R2010", setup=True)
    doc.units = ezdxf.units.M
    msp = doc.modelspace()
    for d, dx in desenhos:
        for kind, g, layer, kw in d.items:
            if layer == "VAO":
                continue
            if layer not in doc.layers:
                doc.layers.add(layer)
            if kind == "rect":
                x, y, w, h = g
                if kw.get("ec", "k") == "none" and layer not in ("UNIDADE",):
                    continue
                msp.add_lwpolyline([(x + dx, y), (x + w + dx, y), (x + w + dx, y + h), (x + dx, y + h)],
                                   close=True, dxfattribs={"layer": layer})
            elif kind == "line":
                msp.add_lwpolyline([(p[0] + dx, p[1]) for p in g], dxfattribs={"layer": layer})
            elif kind == "poly":
                if kw.get("ec", "k") != "none":
                    msp.add_lwpolyline([(p[0] + dx, p[1]) for p in g], close=True, dxfattribs={"layer": layer})
            elif kind == "text":
                x, y, s = g
                for k, ln in enumerate(s.split("\n")):
                    t = msp.add_text(ln, height=0.14 * kw.get("size", 7) / 7,
                                     rotation=kw.get("rotation", 0), dxfattribs={"layer": "TEXTO"})
                    t.set_placement((x + dx, y - k * 0.25), align=ezdxf.enums.TextEntityAlignment.MIDDLE_CENTER)
    doc.saveas(path)


def norte(ax, cx, cy, r=1.1):
    a = math.radians(AZ_CIMA)  # norte fica AZ_CIMA graus a esquerda do "cima"
    vx, vy = -math.sin(a), math.cos(a)
    ax.add_patch(FancyArrow(cx - vx * r, cy - vy * r, 2 * vx * r, 2 * vy * r, width=0.12,
                            head_width=0.5, head_length=0.6, color="k", length_includes_head=True, zorder=9))
    ax.text(cx + vx * (r + 0.6), cy + vy * (r + 0.6), "N", ha="center", va="center",
            fontsize=11, weight="bold", zorder=9)


OPCOES = {
    "A": ("Opção A — Mix equilibrado (6 unidades: 4 kitnets + 2 aptos 2Q)",
          [("K", 4.25), ("2Q", 8.50), ("K", 4.25)],
          [("2Q", 8.50), ("K", 4.25), ("K", 4.25)]),
    "B": ("Opção B — Foco em 1 quarto (6 unidades: 2 kitnets + 4 aptos 1Q)",
          [("K", 4.60), ("1Q", 6.20), ("1Q", 6.20)],
          [("1Q", 6.00), ("1Q", 6.00), ("K", 5.00)]),
    "C": ("Opção C — Densidade (7 unidades: 6 kitnets + 1 apto 2Q)",
          [("K", 4.25), ("K", 4.25), ("K", 4.25), ("K", 4.25)],
          [("2Q", 8.50), ("K", 4.25), ("K", 4.25)]),
}

AREA_LOTE = LOTE_W * LOTE_D
A_ESC = GAL * (ESC_Y1 - ESC_Y0)
A_GAL = GAL * (Y1 - ESC_Y1)


def quadro(seq_t, seq_s):
    priv = W * sum(L for _, L in seq_t) + W * sum(L for _, L in seq_s)
    constr = priv + A_ESC + A_GAL
    proj = (W + GAL) * (Y1 - Y0)
    return dict(privativa=priv, construida=constr, cu=constr / AREA_LOTE, to=proj / AREA_LOTE * 100,
                n=len(seq_t) + len(seq_s))


def main():
    resumo = []
    with PdfPages(OUT / "estudo_plantas_rua_farrapos.pdf") as pdf:
        for key, (titulo, seq_t, seq_s) in OPCOES.items():
            dt, ds = Desenho(), Desenho()
            terreo(dt, seq_t)
            superior(ds, seq_s)
            fig, ax = plt.subplots(figsize=(15, 21))
            render_mpl(ax, dt, 0)
            render_mpl(ax, ds, 13.5)
            norte(ax, 23.6, -2.3)
            q = quadro(seq_t, seq_s)
            resumo.append((key, titulo, seq_t, seq_s, q))
            fig.suptitle(titulo, fontsize=15, weight="bold", y=0.985)
            ax.text(0, 31.4, "Estudo preliminar · Rua Farrapos, Boa Vista (João da Mata) — Garanhuns/PE · "
                    "lote 9,00 × 27,00 m = 243 m² · Zona de Alta Densidade (Lei 3.620/2008)",
                    fontsize=9, color="#333")
            unidades = []
            for pav, seq, pref in (("T", seq_t, "T"), ("S", seq_s, "1")):
                for i, (t, L) in enumerate(seq):
                    cod = f"T{i+1:02d}" if pav == "T" else f"{101+i}"
                    unidades.append(f"{cod}: {NOME[t]} {W*L:.1f} m²".replace(".", ","))
            meio = len(unidades) // 2
            txt = ("Unidades (área bruta, eixo de paredes): " + " | ".join(unidades[:meio]) + "\n"
                   + " | ".join(unidades[meio:]) + "\n"
                   f"Área privativa {q['privativa']:.1f} m² · área construída {q['construida']:.1f} m² "
                   f"(limite CU 1,0 = 243,0 m²) · CU {q['cu']:.2f} · TO {q['to']:.1f}% (máx. 60%) · "
                   f"2 vagas carro + 4 motos + bicicletário").replace(".", ",")
            ax.text(0, -6.0, txt, fontsize=9.5, va="top", wrap=True)
            ax.text(0, -7.9, "Esboço para discussão — NÃO é projeto legal. Confirmar zona, afastamentos e exigência de vagas na "
                    "Secretaria de Planejamento de Garanhuns.\nBanhos e A.S. internos com ventilação mecânica/duto "
                    "(parede NO cega na divisa).", fontsize=8.5, color="#a33", va="top")
            for i, (t, nm) in enumerate(NOME.items()):
                ax.add_patch(Rectangle((14 + i * 3.6, 29.6), 0.5, 0.5, fc=COR[t], alpha=0.6, ec="k", lw=0.5))
                ax.text(14.7 + i * 3.6, 29.85, nm, fontsize=7.5, va="center")
            ax.text(20.5, -3.6, "frente: SUDOESTE (sol da tarde)\nlateral SE: sol da manhã + vento\nfundos: NORDESTE",
                    fontsize=6.5, ha="center", va="top")
            ax.set_xlim(-2.0, 24.5)
            ax.set_ylim(-9.6, 32.2)
            ax.set_aspect("equal")
            ax.axis("off")
            fig.subplots_adjust(left=0.02, right=0.98, top=0.97, bottom=0.01)
            fig.savefig(OUT / f"opcao_{key}.png", dpi=130)
            pdf.savefig(fig)
            plt.close(fig)
            render_dxf(OUT / f"opcao_{key}.dxf", [(dt, 0), (ds, 13.5)])
    for key, titulo, st, ss, q in resumo:
        print(key, titulo)
        print("   ", {k: round(v, 2) for k, v in q.items()})


if __name__ == "__main__":
    main()
