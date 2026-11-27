import { Visualizador } from './modelo3d.js';

const fmt = (n, d = 1) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const TIPO = { K: 'Kitnet', '1Q': '1 quarto', '2Q': '2 quartos' };

const resp = await fetch('data/modelo.json');
const M = await resp.json();
const meta = await fetch('data/arquivos.json').then((r) => r.json());
document.getElementById('versao').textContent = 'revisão ' + meta.gerado_em;

// ---------- tabela comparativa + cards
const ops = Object.entries(M.opcoes);
const mix = (op) => {
  const todas = [...op.terreo.unidades, ...op.superior.unidades];
  const c = {};
  todas.forEach((u) => (c[u.tipo] = (c[u.tipo] || 0) + 1));
  return ['K', '1Q', '2Q'].filter((t) => c[t]).map((t) => `${c[t]} × ${TIPO[t]}`).join(' + ');
};
const tamanhos = (op) => {
  const s = new Map();
  [...op.terreo.unidades, ...op.superior.unidades].forEach((u) => {
    const k = u.tipo; const a = s.get(k) || [Infinity, 0];
    s.set(k, [Math.min(a[0], u.area), Math.max(a[1], u.area)]);
  });
  return ['K', '1Q', '2Q'].filter((t) => s.has(t)).map((t) => {
    const [a, b] = s.get(t); return `${TIPO[t]} ${a === b ? fmt(a) : fmt(a) + '–' + fmt(b)} m²`;
  }).join('<br>');
};
const nome = (t) => t.split('—')[1].split('(')[0].trim();

const tab = document.getElementById('tabela-opcoes');
tab.innerHTML = `
  <thead><tr><th></th>${ops.map(([k, o]) => `<th><span class="op-letra">${k}</span>${nome(o.titulo)}</th>`).join('')}</tr></thead>
  <tbody>
    <tr><td>Unidades</td>${ops.map(([, o]) => `<td class="mono destaque">${o.quadro.n}</td>`).join('')}</tr>
    <tr><td>Composição</td>${ops.map(([, o]) => `<td>${mix(o)}</td>`).join('')}</tr>
    <tr><td>Tamanhos</td>${ops.map(([, o]) => `<td class="mono">${tamanhos(o)}</td>`).join('')}</tr>
    <tr><td>Térreo → superior</td>${ops.map(([, o]) => `<td class="mono pequeno">${o.terreo.unidades.map((u) => u.tipo).join(' · ')}<br>${o.superior.unidades.map((u) => u.tipo).join(' · ')}</td>`).join('')}</tr>
    <tr><td>Área privativa</td>${ops.map(([, o]) => `<td class="mono">${fmt(o.quadro.privativa)} m²</td>`).join('')}</tr>
    <tr><td>Área construída</td>${ops.map(([, o]) => `<td class="mono">${fmt(o.quadro.construida)} m² <span class="lim">/ 243,0</span></td>`).join('')}</tr>
    <tr><td>CU · TO</td>${ops.map(([, o]) => `<td class="mono">${fmt(o.quadro.cu, 2)} · ${fmt(o.quadro.to)} %</td>`).join('')}</tr>
    <tr><td>Vagas</td>${ops.map(() => `<td>2 carros · 4 motos · bicicletário</td>`).join('')}</tr>
  </tbody>`;

const cards = document.getElementById('cards-opcoes');
cards.innerHTML = ops.map(([k, o]) => `
  <article class="card-op">
    <header><span class="op-letra">${k}</span><div><h3>${nome(o.titulo)}</h3><p>${mix(o)}</p></div></header>
    <a href="img/opcao_${k}.png" class="zoom"><img src="img/opcao_${k}.png" alt="Plantas da opção ${k}" loading="lazy"></a>
    <div class="acoes">
      <button class="btn" data-ver3d="${k}">Ver no 3D</button>
      <a class="btn sec" href="arquivos/opcao_${k}.dxf" download>DXF</a>
    </div>
  </article>`).join('');

// ---------- arquivos
document.getElementById('lista-arquivos').innerHTML = meta.grupos.map((g) => `
  <div class="grupo-arq"><h4>${g.titulo}</h4><ul>${g.itens.map((i) => `
    <li><a href="arquivos/${i.arquivo}" download>${i.nome}</a><span class="mono">${i.tipo} · ${i.tamanho}</span></li>`).join('')}</ul></div>`).join('');

// ---------- lightbox
const lb = document.getElementById('lightbox');
document.addEventListener('click', (e) => {
  const a = e.target.closest('a.zoom');
  if (a) { e.preventDefault(); lb.querySelector('img').src = a.getAttribute('href'); lb.showModal(); }
});
lb.addEventListener('click', (e) => { if (e.target === lb || e.target.classList.contains('fechar')) lb.close(); });

// ---------- 3D
const el = document.getElementById('viewer');
el.querySelector('.carregando')?.remove();
const V = new Visualizador(el, M);
window.__m = V;
// rótulos atrapalham nas elevações: desliga em fachada/lateral e religa nas demais vistas
const chkRot = document.querySelector('[data-k="rotulos"]');
V.onVista = (v) => {
  const on = !['fachada', 'lateral'].includes(v);
  chkRot.checked = on; V.set('rotulos', on);
};

const desc = document.getElementById('op-desc');
const solInfo = document.getElementById('sol-info');
const hora = document.getElementById('hora');
let dataSel = '06-21';
const dataDe = (v) => {
  const y = new Date().getFullYear();
  if (v === 'hoje') return new Date();
  const [m, d] = v.split('-').map(Number); return new Date(y, m - 1, d);
};
const atualizarSol = () => {
  const h = Number(hora.value);
  const { az, el: e } = V.setSol(dataDe(dataSel), h);
  const hh = String(Math.floor(h)).padStart(2, '0'), mm = String(Math.round((h % 1) * 60)).padStart(2, '0');
  solInfo.textContent = e > 0 ? `${hh}:${mm} · azimute ${fmt(az, 0)}° · altura ${fmt(e, 0)}°` : `${hh}:${mm} · sol abaixo do horizonte`;
};
const setOp = (k) => {
  V.setOpcao(k);
  desc.textContent = `${nome(M.opcoes[k].titulo)}: ${mix(M.opcoes[k])}`;
  document.querySelectorAll('[data-grupo="opcao"] button').forEach((b) => b.classList.toggle('on', b.dataset.v === k));
};

document.querySelectorAll('.seg').forEach((seg) => seg.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const g = seg.dataset.grupo, v = b.dataset.v;
  seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  if (g === 'opcao') setOp(v);
  if (g === 'vista') V.setVista(v);
  if (g === 'data') { dataSel = v; atualizarSol(); }
}));
document.querySelectorAll('#painel input[type=checkbox]').forEach((c) =>
  c.addEventListener('change', () => V.set(c.dataset.k, c.checked)));
hora.addEventListener('input', atualizarSol);

let anim = null;
document.getElementById('play').addEventListener('click', (e) => {
  if (anim) { clearInterval(anim); anim = null; e.target.textContent = '▶'; return; }
  e.target.textContent = '❚❚';
  anim = setInterval(() => {
    let h = Number(hora.value) + 0.25; if (h > 18.25) h = 5.75;
    hora.value = h; atualizarSol();
  }, 120);
});

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ver3d]'); if (!b) return;
  setOp(b.dataset.ver3d);
  document.getElementById('modelo').scrollIntoView({ behavior: 'smooth' });
});

// parâmetros de URL: ?op=B&vista=fachada&hora=9&data=12-21
const q = new URLSearchParams(location.search);
if (q.get('data')) { dataSel = q.get('data'); document.querySelectorAll('[data-grupo="data"] button').forEach((b) => b.classList.toggle('on', b.dataset.v === dataSel)); }
if (q.get('hora')) hora.value = q.get('hora');
setOp(q.get('op') || 'A');
if (q.get('vista')) { V.setVista(q.get('vista'), false); document.querySelectorAll('[data-grupo="vista"] button').forEach((b) => b.classList.toggle('on', b.dataset.v === q.get('vista'))); }
atualizarSol();
