"""Fachada frontal (elevação SO, vista da Rua Farrapos) — estudo preliminar.

Eixo X = largura do lote, igual à planta (0 = divisa NO à esquerda de quem olha da rua, 9 = divisa SE).
Eixo Z = altura (0 = nível do térreo, adotado = nível da rua no portão).
Duas variantes: opções A/C (apto 2 quartos em cima) e opção B (apto 1 quarto em cima).
O térreo frontal é a kitnet T01 nas três opções.
"""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.backends.backend_pdf import PdfPages

from gerar_plantas import Desenho, W, GAL, LOTE_W, OUT, render_mpl, render_dxf

PE = 2.88          # piso a piso (16 espelhos de 18 cm)
LAJE = 0.12
PLAT = 6.40        # topo da platibanda
REV = (0.4, 2.8, 7.55)  # reservatório: x0, x1, topo

C_REBOCO = "#f4f1ea"
C_DESTAQUE = "#c9825b"   # terracota (revestimento cerâmico/tijolinho)
C_PEDRA = "#b9ad9b"      # embasamento em pedra / porcelanato rústico
C_VIDRO = "#bcd6e8"
C_ESQ = "#3d3d3d"


def esquadria(d, x0, x1, z0, z1, tipo="correr"):
    d.rect(x0, z0, x1 - x0, z1 - z0, "ESQUADRIA", fc=C_VIDRO, ec=C_ESQ, lw=1.4, z=4)
    if tipo == "correr":
        xm = (x0 + x1) / 2
        d.line([(xm, z0), (xm, z1)], "ESQUADRIA", color=C_ESQ, lw=1.0, z=5)
        d.line([(x0 + 0.1, z0 + 0.12), (x0 + 0.3, z0 + 0.12)], "ESQUADRIA", color="#567", lw=0.6, z=5)
    elif tipo == "basculante":
        n = 3
        for i in range(1, n):
            zz = z0 + (z1 - z0) * i / n
            d.line([(x0, zz), (x1, zz)], "ESQUADRIA", color=C_ESQ, lw=0.7, z=5)
    # peitoril
    d.rect(x0 - 0.05, z0 - 0.05, x1 - x0 + 0.1, 0.05, "ESQUADRIA", fc="#888", ec="#555", lw=0.5, z=5)


def porta_fachada(d, x0, x1, z0=0.0, h=2.10):
    d.rect(x0, z0, x1 - x0, h, "ESQUADRIA", fc="#8a6a4f", ec=C_ESQ, lw=1.4, z=4)
    for k in range(1, 6):
        zz = z0 + h * k / 6
        d.line([(x0 + 0.08, zz), (x1 - 0.08, zz)], "ESQUADRIA", color="#6d533d", lw=0.6, z=5)
    d.rect(x1 - 0.2, z0 + 1.0, 0.06, 0.12, "ESQUADRIA", fc="#ddd", ec="#555", lw=0.4, z=6)


def brise(d, x0, x1, z0, z1, n=6):
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n
        d.rect(x - 0.035, z0, 0.07, z1 - z0, "BRISE", fc="#7b5a40", ec="#5b402c", lw=0.5, z=6)
    d.rect(x0 - 0.05, z1, x1 - x0 + 0.1, 0.06, "BRISE", fc="#5b402c", ec="none", z=6)


def gradil(d, x0, x1, z0, z1, passo=0.13, cor="#4a4a4a", alpha=0.75, lw=0.55):
    d.rect(x0, z0, x1 - x0, 0.05, "GRADIL", fc=cor, ec="none", z=8)
    d.rect(x0, z1 - 0.05, x1 - x0, 0.05, "GRADIL", fc=cor, ec="none", z=8)
    n = int((x1 - x0) / passo)
    for i in range(n + 1):
        x = x0 + i * (x1 - x0) / max(n, 1)
        d.line([(x, z0), (x, z1)], "GRADIL", color=cor, lw=lw, z=8)


def arbusto(d, cx, r, z0=0.0, cor="#7fae6a"):
    import math
    pts = [(cx + r * math.cos(t) * 1.15, z0 + r * 0.9 + r * math.sin(t) * 0.9)
           for t in [math.pi * i / 20 for i in range(21)]]
    pts += [(cx - r * 1.15, z0), (cx + r * 1.15, z0)]
    d.poly(pts, "VEGETACAO", fc=cor, ec="#5d8a4c", lw=0.6, z=9)


def pessoa(d, x, h=1.70):
    import math
    r = 0.11
    d.poly([(x + r * math.cos(2 * math.pi * i / 20), h - r + r * math.sin(2 * math.pi * i / 20)) for i in range(20)],
           "ESCALA", fc="#555", ec="none", z=9.5)
    d.poly([(x - 0.2, h - 0.25), (x + 0.2, h - 0.25), (x + 0.16, 0.85), (x + 0.12, 0), (x + 0.02, 0),
            (x, 0.8), (x - 0.02, 0), (x - 0.12, 0), (x - 0.16, 0.85)], "ESCALA", fc="#555", ec="none", z=9.5)


def fachada(variante):
    d = Desenho()
    xb = W + GAL  # 7,50 — fim do volume construído
    # chão / calçada / rua
    d.rect(-1.2, -0.6, LOTE_W + 2.6, 0.6, "TERRENO", fc="#d9cbb5", ec="none", z=0)
    d.line([(-1.2, 0), (LOTE_W + 1.4, 0)], "TERRENO", color="#5a4a35", lw=1.6, z=10)
    d.text(LOTE_W / 2, -0.47, "RUA FARRAPOS — nível do térreo = nível da rua no acesso (rua em declive ao longo da testada)",
           size=5.5, color="#6b5233")
    # divisas
    d.line([(0, -0.6), (0, 7.9)], "DIVISA", color="#b03030", lw=0.7, ls="-.", z=11)
    d.line([(LOTE_W, -0.6), (LOTE_W, 7.9)], "DIVISA", color="#b03030", lw=0.7, ls="-.", z=11)
    d.text(0.0, 8.15, "divisa NO", size=5.5, color="#b03030")
    d.text(LOTE_W, 8.15, "divisa SE", size=5.5, color="#b03030")
    # muro de divisa SE (visto de topo) e parede cega NO
    d.rect(LOTE_W - 0.15, 0, 0.15, 2.2, "MURO", fc="#ddd6c8", ec="#888", lw=0.6, z=1)

    # ---------------- volume principal (fundo: reservatório)
    d.rect(REV[0], PLAT - 0.2, REV[1] - REV[0], REV[2] - PLAT + 0.2, "VOLUME", fc="#e6e1d6", ec="#777", lw=0.9, z=0.8)
    d.text((REV[0] + REV[1]) / 2, (PLAT + REV[2]) / 2 + 0.05, "reservatório\n(recuado)", size=5, color="#777")
    # corpo das unidades (0..W) — térreo com embasamento de pedra até 1,00
    d.rect(0, 0, W, PLAT, "VOLUME", fc=C_REBOCO, ec=C_ESQ, lw=1.6, z=1)
    d.rect(0, 0, W, 0.9, "REVEST", fc=C_PEDRA, ec="none", z=1.5)
    for k in range(1, 3):
        d.line([(0, k * 0.3), (W, k * 0.3)], "REVEST", color="#9d917f", lw=0.4, z=1.6)
    # faixa de laje entre pisos e platibanda
    d.rect(0, PE - LAJE, xb, LAJE + 0.18, "LAJE", fc="#e2ddd2", ec="#777", lw=0.8, z=2)
    d.rect(0, PLAT - 0.65, xb, 0.65, "PLATIBANDA", fc="#ebe6db", ec="#777", lw=0.8, z=2)
    d.rect(-0.03, PLAT, xb + 0.06, 0.06, "PLATIBANDA", fc="#999", ec="none", z=2.1)   # rufo/pingadeira

    # ---------------- faixa da escada / galeria (W..xb)
    d.rect(W, 0, GAL, PLAT - 0.65, "VAZIO", fc="#9c9a95", ec="none", z=0.9)  # sombra/fundo do vão
    for i in range(1, 17):
        z = i * 0.18
        d.line([(W, z), (xb, z)], "ESCADA", color="#e9e7e2", lw=1.3, z=1.2)
    d.rect(W, 0, 0.12, PE, "PILAR", fc="#d8d3c8", ec="#777", lw=0.6, z=1.3)
    d.rect(xb - 0.15, 0, 0.15, PLAT - 0.65, "PILAR", fc="#d8d3c8", ec="#777", lw=0.7, z=3)
    gradil(d, W + 0.12, xb - 0.15, PE + 0.06, PE + 1.16, passo=0.11)      # guarda-corpo galeria
    d.line([(W + 0.15, 0.9), (xb - 0.2, PE + 0.9)], "ESCADA", color="#333", lw=1.0, z=1.4)  # corrimão (indicativo)
    d.text(W + GAL / 2, PE + 1.75, "galeria", size=5.5, color="white")
    d.text(W + GAL / 2, 1.9, "escada", size=5.5, color="#333")

    # ---------------- térreo: kitnet T01 (porta 4,95–5,85; janela 1,60–3,80)
    esquadria(d, 1.6, 3.8, 1.0, 2.2)
    porta_fachada(d, 4.95, 5.85)
    d.rect(1.3, 2.32, 4.85, 0.1, "MARQUISE", fc="#cfc8b9", ec="#777", lw=0.7, z=4)   # marquise 0,60
    d.text(3.75, 2.53, "marquise 0,60 (proteção sol da tarde / chuva)", size=4.8, color="#666")
    d.text(3.1, 0.55, "T01 · kitnet", size=6, weight="bold", color="#4a4030")
    d.rect(5.98, 1.75, 0.22, 0.15, "NUMERO", fc="#333", ec="none", z=5)

    # ---------------- superior
    z0 = PE
    if variante == "AC":
        d.rect(0, z0 + 0.06, 3.2, PLAT - 0.65 - z0 - 0.06, "REVEST", fc=C_DESTAQUE, ec="none", z=1.6)
        for k in range(1, 12):
            d.line([(0, z0 + 0.06 + k * 0.25), (3.2, z0 + 0.06 + k * 0.25)], "REVEST", color="#b06f4b", lw=0.35, z=1.7)
        esquadria(d, 0.6, 1.4, z0 + 1.6, z0 + 2.2, "basculante")
        esquadria(d, 3.9, 5.7, z0 + 1.0, z0 + 2.2)
        brise(d, 3.75, 5.85, z0 + 0.15, z0 + 2.45, n=8)
        rot = "101 · apto 2 quartos (quarto 1 + banho)"
    else:
        d.rect(0, z0 + 0.06, 2.9, PLAT - 0.65 - z0 - 0.06, "REVEST", fc=C_DESTAQUE, ec="none", z=1.6)
        for k in range(1, 12):
            d.line([(0, z0 + 0.06 + k * 0.25), (2.9, z0 + 0.06 + k * 0.25)], "REVEST", color="#b06f4b", lw=0.35, z=1.7)
        esquadria(d, 0.5, 1.1, z0 + 1.6, z0 + 2.2, "basculante")
        esquadria(d, 1.95, 2.55, z0 + 1.6, z0 + 2.2, "basculante")
        esquadria(d, 3.6, 5.6, z0 + 1.0, z0 + 2.2)
        brise(d, 3.45, 5.75, z0 + 0.15, z0 + 2.45, n=8)
        rot = "101 · apto 1 quarto (quarto + banho + A.S.)"
    d.text(3.1, z0 + 0.45, rot, size=5.5, weight="bold", color="#4a4030", z=7)

    # ---------------- primeiro plano: muro frontal com gradil, portões, jardim
    d.rect(0, 0, LOTE_W, 0.45, "MURO", fc="#d7d0c2", ec="#777", lw=0.7, z=7.5)          # mureta
    gradil(d, 0.05, 4.95, 0.0, 2.0, passo=0.14)                                          # portão veículos (correr)
    d.text(2.5, -0.18, "portão de correr (2 vagas)", size=5, color="#333", z=12)
    gradil(d, 5.3, 6.6, 0.0, 2.0, passo=0.12)                                            # portão pedestre
    d.rect(5.25, 0, 0.05, 2.0, "GRADIL", fc="#444", ec="none", z=8)
    d.rect(6.6, 0, 0.05, 2.0, "GRADIL", fc="#444", ec="none", z=8)
    d.text(5.95, -0.18, "pedestres", size=5, color="#333", z=12)
    gradil(d, 4.95, 5.25, 0.45, 2.0)
    gradil(d, 6.65, 7.55, 0.45, 2.0)
    # abrigo de lixo + medidores (alvenaria) na divisa SE
    d.rect(7.55, 0, 1.3, 1.35, "ABRIGO", fc="#cbc3b3", ec="#777", lw=0.8, z=8.5)
    d.rect(7.65, 0.75, 0.5, 0.45, "ABRIGO", fc="#eee", ec="#666", lw=0.5, z=8.6)
    d.rect(8.25, 0.75, 0.5, 0.45, "ABRIGO", fc="#eee", ec="#666", lw=0.5, z=8.6)
    d.text(8.2, 0.42, "lixo · medid.", size=4.5, color="#333", z=9)
    gradil(d, 7.55, 8.85, 1.35, 2.0)
    arbusto(d, 8.2, 0.55, 1.35)
    arbusto(d, 5.15, 0.25, 0.45, "#8bb877")
    arbusto(d, 7.0, 0.3, 0.45, "#8bb877")
    pessoa(d, 6.0)

    # ---------------- cotas de nível e horizontais
    xc = LOTE_W + 0.7
    for z, s in ((0, "+0,00 térreo"), (PE, "+2,88 piso superior"), (2 * PE, "+5,76 laje cobertura"),
                 (PLAT, "+6,40 platibanda"), (REV[2], "+7,55 reservatório")):
        d.line([(xc - 0.25, z), (xc + 0.05, z)], "COTA", color="#333", lw=0.8, z=12)
        d.poly([(xc - 0.1, z), (xc, z + 0.12), (xc + 0.1, z)], "COTA", fc="#333", ec="none", z=12)
        d.text(xc + 0.95, z + 0.12, s, size=5.5, color="#222", z=12)
    yd = -1.05
    for xa, xb_, s in ((0, W, "6,30 unidades"), (W, xb, "1,20"), (xb, LOTE_W, "1,50 afast.")):
        d.line([(xa, yd), (xb_, yd)], "COTA", color="#333", lw=0.6, z=12)
        for xx in (xa, xb_):
            d.line([(xx - 0.07, yd - 0.07), (xx + 0.07, yd + 0.07)], "COTA", color="#333", lw=0.8, z=12)
        d.text((xa + xb_) / 2, yd - 0.22, s, size=5.5, color="#222", z=12)
    d.line([(0, yd - 0.55), (LOTE_W, yd - 0.55)], "COTA", color="#333", lw=0.6, z=12)
    d.text(LOTE_W / 2, yd - 0.77, "testada 9,00", size=5.5, color="#222", z=12)
    return d


def main():
    variantes = [("AC", "Fachada frontal (sudoeste) — Opções A e C"),
                 ("B", "Fachada frontal (sudoeste) — Opção B")]
    with PdfPages(OUT / "fachada_frontal.pdf") as pdf:
        fig, axs = plt.subplots(1, 2, figsize=(18, 8.2))
        dxf_list = []
        for ax, (v, titulo) in zip(axs, variantes):
            d = fachada(v)
            render_mpl(ax, d, 0)
            ax.set_title(titulo, fontsize=13, weight="bold", loc="left")
            ax.set_xlim(-1.3, 12.0)
            ax.set_ylim(-2.1, 8.5)
            ax.set_aspect("equal")
            ax.axis("off")
            dxf_list.append((d, 0 if v == "AC" else 14))
        fig.text(0.015, 0.03,
                 "Materiais sugeridos: reboco claro (reflete o sol da tarde) · embasamento em pedra/porcelanato rústico até 0,90 · "
                 "painel em tijolinho/cerâmica terracota no superior ·\nbrise vertical de madeira/alumínio na janela do quarto (fachada SO = sol da tarde) · "
                 "marquise de concreto 0,60 sobre o acesso · telhado de fibrocimento oculto pela platibanda · muro com mureta 0,45 + gradil até 2,00 "
                 "(mantém a fachada visível e a ventilação).",
                 fontsize=8, wrap=True)
        fig.text(0.015, 0.008, "Esboço para discussão — sem escala exata; cotas de nível a definir após levantamento topográfico "
                 "(a rua tem declive ao longo da testada).", fontsize=8, color="#a33")
        fig.subplots_adjust(left=0.01, right=0.99, top=0.94, bottom=0.10, wspace=0.03)
        fig.savefig(OUT / "fachada_frontal.png", dpi=140)
        pdf.savefig(fig)
        plt.close(fig)
        render_dxf(OUT / "fachada_frontal.dxf", dxf_list)
    print("ok")


if __name__ == "__main__":
    main()
