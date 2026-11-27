# Estudo preliminar — kitnets na Rua Farrapos (Garanhuns/PE)

Estudo de massa e layout para um lote de 9 × 27 m na Rua Farrapos (bairro Boa Vista, Zona de Alta Densidade pela Lei 3.620/2008). São três opções de 6 a 7 unidades (kitnet, 1 quarto e 2 quartos), pensadas para o público da UFAPE.

**Site:** https://fabioaspassos.github.io/estudo-kitnets-rua-farrapos/

> Estudo para discussão. **Não** é projeto legal: a aprovação exige projeto assinado por profissional habilitado (ART/RRT).

## Conteúdo

| Caminho | O que é |
|---|---|
| `gerar_plantas.py` | Fonte única da geometria: parâmetros do lote e da zona, tipologias e as opções A/B/C. Gera as plantas em PNG, PDF e DXF. |
| `detalhar_unidades.py` | Plantas ampliadas e mobiliadas de cada tipologia, com cotas. |
| `gerar_fachada.py` | Elevação frontal (SO), nas variantes A/C e B. |
| `exportar_modelo.py` | Exporta paredes, vãos, unidades e áreas externas para `site/data/modelo.json`. |
| `exportar_interiores.py` | Exporta as tipologias ampliadas (paredes, vãos, folhas de porta, móveis e ambientes) para `site/data/interiores.json`. |
| `montar_site.py` | Roda todos os scripts acima e copia imagens e arquivos para `site/`. |
| `site/` | Site estático: `index.html` + `js/app.js` + `js/modelo3d.js` (volumetria) e `interiores.html` + `js/interiores.js` (passeio em primeira pessoa). |

## Regenerar

```bash
python3 -m venv .venv && .venv/bin/pip install matplotlib ezdxf
.venv/bin/python montar_site.py
cd site && python3 -m http.server 8765   # http://localhost:8765
```

Para mudar uma opção, edite `OPCOES` em `gerar_plantas.py`. Cada opção é uma sequência de `(tipo, profundidade)` por pavimento, e a soma precisa dar 17,00 m. Depois rode `montar_site.py`. Plantas, DXF e modelo 3D saem da mesma geometria, então ficam sempre consistentes.

## Publicar

```bash
git subtree push --prefix site origin gh-pages
```

## Interiores 3D

`interiores.html?u=kitnet|1quarto|2quartos` (`&modo=corte`, `&noite=1`). Controles: clique + mouse para olhar, WASD/setas para andar, Shift para correr, C para a vista em corte, L para dia/noite. No celular: arrastar para olhar, joystick para andar e toque no piso para ir até ele. Os móveis vêm da função `reg()` em `detalhar_unidades.py`: para mudar um móvel, edite a tipologia lá e rode `montar_site.py`.

## Parâmetros de URL do modelo 3D

`?op=B&vista=fachada&data=12-21&hora=9` — `vista`: `3d | fachada | lateral | fundos | topo`.
