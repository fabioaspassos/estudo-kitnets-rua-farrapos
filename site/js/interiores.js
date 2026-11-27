// Passeio 3D pelas tipologias (kitnet, 1 quarto, 2 quartos).
// Geometria vem de data/interiores.json (exportar_interiores.py) — mesma das plantas ampliadas.
// Convenção: planta (x = da parede cega NO até a galeria SE, y = profundidade) → mundo (X = x, Y = altura, Z = -y).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const D = await fetch('data/interiores.json').then((r) => r.json());
const W = D.W, GAL = D.galeria, PD = D.pe_direito;
const ALT = { porta: [0, 2.10], janela: [1.00, 2.20], basculante: [1.60, 2.20] };
const OLHO = 1.60, RAIO = 0.2;
const COARSE = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- texturas procedurais
function texPiso() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const v = 228 + Math.round(Math.random() * 8);
    g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(i * 256, j * 256, 256, 256);
    for (let k = 0; k < 900; k++) {
      const s = v - 14 + Math.random() * 22;
      g.fillStyle = `rgba(${s},${s - 4},${s - 9},.25)`;
      g.fillRect(i * 256 + Math.random() * 256, j * 256 + Math.random() * 256, 2 + Math.random() * 3, 1 + Math.random() * 2);
    }
  }
  g.strokeStyle = 'rgba(150,140,125,.9)'; g.lineWidth = 3;
  for (const p of [0, 256, 512]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 512); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(512, p); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(1 / 1.2, 1 / 1.2); t.anisotropy = 8; // 2 x 2 peças de 60 cm por textura
  return t;
}
function texMadeira(base = [176, 138, 100]) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const k = Math.sin(y * 0.11) * 9 + Math.sin(y * 0.37) * 5 + (Math.random() - 0.5) * 6;
    g.fillStyle = `rgba(${base[0] + k},${base[1] + k},${base[2] + k},.55)`; g.fillRect(0, y, 256, 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function texAzulejo() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#eef0ef'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#c9cecd'; g.lineWidth = 2;
  for (let p = 0; p <= 256; p += 64) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.stroke(); }
  for (let p = 0; p <= 256; p += 128) { g.beginPath(); g.moveTo(0, p); g.lineTo(256, p); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const M = {
  piso: new THREE.MeshStandardMaterial({ map: texPiso(), roughness: 0.55 }),
  parede: new THREE.MeshStandardMaterial({ color: 0xf3f0ea, roughness: 0.95 }),
  teto: new THREE.MeshStandardMaterial({ color: 0xfbfaf7, roughness: 1 }),
  azulejo: new THREE.MeshStandardMaterial({ map: texAzulejo(), roughness: 0.35 }),
  madeira: new THREE.MeshStandardMaterial({ map: texMadeira(), roughness: 0.6 }),
  madeiraEsc: new THREE.MeshStandardMaterial({ map: texMadeira([122, 90, 62]), roughness: 0.6 }),
  marcenaria: new THREE.MeshStandardMaterial({ color: 0xe9e3d8, roughness: 0.5, side: THREE.DoubleSide }),
  tampo: new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.25 }),
  branco: new THREE.MeshStandardMaterial({ color: 0xf6f6f4, roughness: 0.3 }),
  louca: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12 }),
  inox: new THREE.MeshStandardMaterial({ color: 0xd4d8db, roughness: 0.3, metalness: 0.55 }),
  preto: new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.15 }),
  vidro: new THREE.MeshPhysicalMaterial({ color: 0xd8e9f2, roughness: 0.02, transparent: true, opacity: 0.18, depthWrite: false }),
  aluminio: new THREE.MeshStandardMaterial({ color: 0x2f3134, roughness: 0.4, metalness: 0.6 }),
  espelho: new THREE.MeshStandardMaterial({ color: 0xdfe6ea, roughness: 0.02, metalness: 1 }),
  lencol: new THREE.MeshStandardMaterial({ color: 0xf1ede6, roughness: 0.9 }),
  manta: new THREE.MeshStandardMaterial({ color: 0xb5623c, roughness: 0.95 }),
  manta2: new THREE.MeshStandardMaterial({ color: 0x5f7f96, roughness: 0.95 }),
  sofa: new THREE.MeshStandardMaterial({ color: 0x80878e, roughness: 0.95 }),
  almofada: new THREE.MeshStandardMaterial({ color: 0xd8b27a, roughness: 0.95 }),
  porta: new THREE.MeshStandardMaterial({ map: texMadeira([196, 168, 132]), roughness: 0.55 }),
  galeria: new THREE.MeshStandardMaterial({ color: 0xcfcac0, roughness: 0.9 }),
  gradil: new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.4 }),
  chao: new THREE.MeshStandardMaterial({ color: 0x9fb47f, roughness: 1 }),
  muro: new THREE.MeshStandardMaterial({ color: 0xe0d9cb, roughness: 1 }),
  vizinho: new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 1 }),
  lampada: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d6, emissiveIntensity: 2.2 }),
  planta: new THREE.MeshStandardMaterial({ color: 0x5e8a4a, roughness: 0.9 }),
};

// ---------------------------------------------------------------- helpers de geometria
function B(x0, x1, y0, y1, h0, h1, mat, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0), h1 - h0, Math.abs(y1 - y0)), mat);
  m.position.set((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2);
  m.castShadow = cast; m.receiveShadow = true;
  return m;
}
function C(cx, cy, r, h0, h1, mat, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h1 - h0, seg), mat);
  m.position.set(cx, (h0 + h1) / 2, -cy); m.castShadow = true; m.receiveShadow = true;
  return m;
}
const segDist = (px, py, s) => {
  const [x0, y0, x1, y1] = s, dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / L2));
  const qx = x0 + t * dx, qy = y0 + t * dy;
  return { d: Math.hypot(px - qx, py - qy), qx, qy };
};

// ---------------------------------------------------------------- construção de uma tipologia
class Tipologia {
  constructor(chave) {
    this.k = chave; this.T = D.tipos[chave]; this.L = this.T.L;
    this.g = new THREE.Group(); this.teto = new THREE.Group(); this.rotulos = [];
    this.colSeg = []; this.colRect = []; this.luzes = [];
    this.construir();
  }

  distParedes(px, py) {
    let m = Infinity;
    for (const s of this.T.paredes) m = Math.min(m, segDist(px, py, s).d);
    return m;
  }

  // lado livre (normal em coordenadas de planta) de um retângulo encostado
  ladoLivre(x, y, w, h, todos = false) {
    const c = [];
    if (w >= h || todos) c.push([0, -1, x + w / 2, y - 0.2], [0, 1, x + w / 2, y + h + 0.2]);
    if (h >= w || todos) c.push([-1, 0, x - 0.2, y + h / 2], [1, 0, x + w + 0.2, y + h / 2]);
    let best = c[0], bd = -1;
    for (const cand of c) {
      let d = this.distParedes(cand[2], cand[3]);
      for (const r of this.colRect) {
        if (cand[2] > r[0] && cand[2] < r[2] && cand[3] > r[1] && cand[3] < r[3]) d = Math.min(d, 0.01);
      }
      if (d > bd) { bd = d; best = cand; }
    }
    return [best[0], best[1]];
  }

  construir() {
    const { T, L, g } = this;
    // piso, teto e galeria
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(W, L), M.piso);
    piso.rotation.x = -Math.PI / 2; piso.position.set(W / 2, 0.001, -L / 2); piso.receiveShadow = true;
    piso.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? L : W); });
    piso.userData.piso = true; g.add(piso); this.piso = piso;
    this.teto.add(B(0, W + GAL, -3, L + 3, PD, PD + 0.12, M.teto));
    // fachadas das unidades vizinhas ao longo da galeria
    g.add(B(W - 0.075, W + 0.075, -3, -0.075, 0, PD, M.parede));
    g.add(B(W - 0.075, W + 0.075, L + 0.075, L + 3, 0, PD, M.parede));
    g.add(this.teto);
    g.add(B(W, W + GAL, -3, L + 3, -0.12, 0.0, M.galeria));
    const piG = new THREE.Mesh(new THREE.PlaneGeometry(GAL, L + 6), M.galeria);
    piG.rotation.x = -Math.PI / 2; piG.position.set(W + GAL / 2, 0.002, -L / 2); piG.receiveShadow = true; g.add(piG);
    // guarda-corpo (montantes + corrimão)
    const xg = W + GAL - 0.04;
    g.add(B(xg - 0.02, xg + 0.02, -3, L + 3, 1.06, 1.1, M.gradil));
    g.add(B(xg - 0.02, xg + 0.02, -3, L + 3, 0.08, 0.11, M.gradil));
    for (let y = -3; y <= L + 3; y += 0.11) g.add(B(xg - 0.008, xg + 0.008, y, y + 0.016, 0.0, 1.06, M.gradil, false));
    for (const y of [-2.9, L + 2.75]) g.add(B(W + GAL - 0.15, W + GAL, y, y + 0.15, -0.1, PD + 0.1, M.parede));
    // entorno (pavimento superior: chão 2,88 m abaixo)
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), M.chao);
    chao.rotation.x = -Math.PI / 2; chao.position.set(W, -2.88, -L / 2); chao.receiveShadow = true; g.add(chao);
    g.add(B(9.0, 9.15, -10, L + 10, -2.88, -0.68, M.muro));
    g.add(B(10.5, 16.5, -6, L + 6, -2.88, 3.3, M.vizinho));
    // paredes vizinhas às unidades contíguas (fecham as pontas da galeria visualmente)
    this.paredes();
    this.portas();
    for (const m of T.moveis) this.movel(m);
    this.lampadas();
  }

  paredes() {
    const { T, g } = this;
    const banhos = T.ambientes.filter((a) => a.nome === 'Banho');
    for (const seg of T.paredes) {
      const [x0, y0, x1, y1, t] = seg;
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      const ints = [];
      for (const v of T.vaos) {
        const d0 = Math.abs((v.p0[0] - x0) * uy - (v.p0[1] - y0) * ux), d1 = Math.abs((v.p1[0] - x0) * uy - (v.p1[1] - y0) * ux);
        if (d0 > 0.03 || d1 > 0.03) continue;
        let s0 = (v.p0[0] - x0) * ux + (v.p0[1] - y0) * uy, s1 = (v.p1[0] - x0) * ux + (v.p1[1] - y0) * uy;
        if (s0 > s1) [s0, s1] = [s1, s0];
        if (s1 < -0.01 || s0 > L + 0.01) continue;
        ints.push({ s0: Math.max(0, s0), s1: Math.min(L, s1), tipo: v.tipo });
      }
      ints.sort((a, b) => a.s0 - b.s0);
      const rot = Math.atan2(dy, dx);
      const peca = (sa, sb, h0, h1) => {
        if (sb - sa < 0.005 || h1 - h0 < 0.005) return;
        const e0 = sa <= 0.001 ? t / 2 : 0, e1 = sb >= L - 0.001 ? t / 2 : 0;
        const len = sb - sa + e0 + e1, mid = (sa - e0 + sb + e1) / 2;
        const m = new THREE.Mesh(new THREE.BoxGeometry(len, h1 - h0, t), M.parede);
        m.position.set(x0 + ux * mid, (h0 + h1) / 2, -(y0 + uy * mid)); m.rotation.y = rot;
        m.castShadow = m.receiveShadow = true; g.add(m);
      };
      // colisão: parede inteira menos as portas
      let sc = 0;
      for (const it of ints.filter((i) => i.tipo === 'porta')) {
        if (it.s0 > sc) this.colSeg.push([x0 + ux * sc, y0 + uy * sc, x0 + ux * it.s0, y0 + uy * it.s0, t]);
        sc = it.s1;
      }
      if (sc < L) this.colSeg.push([x0 + ux * sc, y0 + uy * sc, x1, y1, t]);
      let s = 0;
      for (const it of ints) {
        peca(s, it.s0, 0, PD);
        const [a, b] = ALT[it.tipo];
        peca(it.s0, it.s1, 0, a); peca(it.s0, it.s1, b, PD);
        if (it.tipo !== 'porta') this.esquadria(x0, y0, ux, uy, rot, it.s0, it.s1, a, b, t, it.tipo);
        s = it.s1;
      }
      peca(s, L, 0, PD);
    }
    // revestimento cerâmico até 1,80 m nas paredes do banho (placas finas por dentro)
    for (const b of banhos) this.azulejar(b.x, b.y);
  }

  azulejar(cx, cy) {
    // retângulo do banho = paredes mais próximas em cada direção a partir do rótulo
    const lim = { x0: [0, 0.15], x1: [W, 0.15], y0: [0, 0.15], y1: [this.L, 0.15] };
    for (const [x0, y0, x1, y1, t] of this.T.paredes) {
      if (Math.abs(x0 - x1) < 1e-3 && Math.min(y0, y1) <= cy && Math.max(y0, y1) >= cy) {
        if (x0 < cx && x0 >= lim.x0[0]) lim.x0 = [x0, t]; if (x0 > cx && x0 <= lim.x1[0]) lim.x1 = [x0, t];
      }
      if (Math.abs(y0 - y1) < 1e-3 && Math.min(x0, x1) <= cx && Math.max(x0, x1) >= cx) {
        if (y0 < cy && y0 >= lim.y0[0]) lim.y0 = [y0, t]; if (y0 > cy && y0 <= lim.y1[0]) lim.y1 = [y0, t];
      }
    }
    const e = 0.006, H = 1.8;
    const X0 = lim.x0[0] + lim.x0[1] / 2, X1 = lim.x1[0] - lim.x1[1] / 2, Y0 = lim.y0[0] + lim.y0[1] / 2, Y1 = lim.y1[0] - lim.y1[1] / 2;
    const portas = this.T.vaos.filter((v) => v.tipo === 'porta');
    // cada parede: [eixo fixo, valor no eixo, face interna, de, até, sentido para dentro]
    const lados = [['x', lim.x0[0], X0, Y0, Y1, +1], ['x', lim.x1[0], X1, Y0, Y1, -1], ['y', lim.y0[0], Y0, X0, X1, +1], ['y', lim.y1[0], Y1, X0, X1, -1]];
    for (const [ax, val, face, a0, a1, sg] of lados) {
      const furos = portas.filter((v) => Math.abs((ax === 'x' ? v.p0[0] : v.p0[1]) - val) < 0.02 && Math.abs((ax === 'x' ? v.p1[0] : v.p1[1]) - val) < 0.02)
        .map((v) => { const c = ax === 'x' ? [v.p0[1], v.p1[1]] : [v.p0[0], v.p1[0]]; return [Math.min(...c), Math.max(...c)]; })
        .sort((p, q) => p[0] - q[0]);
      let s = a0;
      const placa = (sa, sb) => {
        if (sb - sa < 0.01) return;
        const f0 = sg > 0 ? face : face - e, f1 = sg > 0 ? face + e : face;
        // material próprio por placa para a textura ficar na escala real (peças de 30 × 60 cm)
        const mat = M.azulejo.clone(); mat.map = M.azulejo.map.clone(); mat.map.needsUpdate = true;
        mat.map.repeat.set((sb - sa) / 1.2, H / 1.2);
        this.g.add(ax === 'x' ? B(f0, f1, sa, sb, 0, H, mat, false) : B(sa, sb, f0, f1, 0, H, mat, false));
      };
      for (const [p0, p1] of furos) { placa(s, Math.min(p0, a1)); s = Math.max(s, p1); }
      placa(s, a1);
    }
  }

  esquadria(x0, y0, ux, uy, rot, s0, s1, a, b, t, tipo) {
    const mid = (s0 + s1) / 2, len = s1 - s0;
    const add = (l, h, d, du, hc, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, d), mat);
      m.position.set(x0 + ux * (mid + du), hc, -(y0 + uy * (mid + du))); m.rotation.y = rot; m.castShadow = true; this.g.add(m);
    };
    const f = 0.045;
    add(len, f, t * 0.6, 0, a + f / 2, M.aluminio); add(len, f, t * 0.6, 0, b - f / 2, M.aluminio);
    add(f, b - a, t * 0.6, -len / 2 + f / 2, (a + b) / 2, M.aluminio); add(f, b - a, t * 0.6, len / 2 - f / 2, (a + b) / 2, M.aluminio);
    if (tipo === 'janela') add(f, b - a, t * 0.6, 0, (a + b) / 2, M.aluminio);
    else for (let k = 1; k < 3; k++) add(len, 0.03, t * 0.6, 0, a + (b - a) * k / 3, M.aluminio);
    const v = new THREE.Mesh(new THREE.BoxGeometry(len - 2 * f, b - a - 2 * f, 0.008), M.vidro);
    v.position.set(x0 + ux * mid, (a + b) / 2, -(y0 + uy * mid)); v.rotation.y = rot; this.g.add(v);
    // peitoril
    add(len + 0.06, 0.03, t + 0.06, 0, a - 0.015, M.marcenaria);
  }

  portas() {
    for (const f of this.T.folhas) {
      const [hx, hy] = f.hinge, [ix, iy] = f.into, [ax, ay] = f.along, w = f.w - 0.03;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2.08, 0.035), M.porta);
      const cx = hx + ix * (w / 2) + ax * 0.03, cy = hy + iy * (w / 2) + ay * 0.03;
      m.position.set(cx, 1.04, -cy); m.rotation.y = Math.atan2(iy, ix); m.castShadow = true; this.g.add(m);
      const mac = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.06), M.inox);
      mac.position.set(hx + ix * (w - 0.08) + ax * 0.03, 1.02, -(hy + iy * (w - 0.08) + ay * 0.03));
      mac.rotation.y = Math.atan2(iy, ix); this.g.add(mac);
    }
  }

  bloqueia(x, y, w, h) { this.colRect.push([x, y, x + w, y + h]); }

  movel(m) {
    const g = this.g, add = (o) => g.add(o);
    const { x, y, w, h } = m;
    switch (m.tipo) {
      case 'cama': {
        add(B(x, x + w, y, y + h, 0.0, 0.3, M.madeira));
        add(B(x + 0.02, x + w - 0.02, y + 0.02, y + h - 0.02, 0.3, 0.54, M.lencol));
        const cab = { baixo: [x, x + w, y - 0.02, y + 0.04], cima: [x, x + w, y + h - 0.04, y + h + 0.02], dir: [x + w - 0.04, x + w + 0.02, y, y + h], esq: [x - 0.02, x + 0.04, y, y + h] }[m.trav];
        add(B(...cab, 0.0, 1.0, M.madeiraEsc));
        const casal = Math.min(w, h) > 1.2, man = m.trav === 'baixo' || m.trav === 'esq' ? 0 : 1;
        const mt = casal ? M.manta : M.manta2;
        if (m.trav === 'baixo') add(B(x - 0.01, x + w + 0.01, y + 0.7, y + h + 0.01, 0.42, 0.565, mt));
        if (m.trav === 'cima') add(B(x - 0.01, x + w + 0.01, y - 0.01, y + h - 0.7, 0.42, 0.565, mt));
        if (m.trav === 'dir') add(B(x - 0.01, x + w - 0.7, y - 0.01, y + h + 0.01, 0.42, 0.565, mt));
        const nP = casal ? 2 : 1;
        for (let i = 0; i < nP; i++) {
          if (m.trav === 'baixo' || m.trav === 'cima') {
            const tw = (w - 0.15 * (nP + 1)) / nP, px = x + 0.15 + i * (tw + 0.15);
            const py = m.trav === 'baixo' ? y + 0.1 : y + h - 0.45;
            add(B(px, px + tw, py, py + 0.35, 0.54, 0.66, M.lencol));
          } else {
            const th = (h - 0.15 * (nP + 1)) / nP, py = y + 0.15 + i * (th + 0.15);
            const px = m.trav === 'dir' ? x + w - 0.45 : x + 0.1;
            add(B(px, px + 0.35, py, py + th, 0.54, 0.66, M.lencol));
          }
        }
        void man;
        this.bloqueia(x, y, w, h); break;
      }
      case 'roupeiro': {
        add(B(x, x + w, y, y + h, 0, 2.2, M.marcenaria));
        const [nx, ny] = this.ladoLivre(x, y, w, h);
        const comp = Math.max(w, h), n = Math.max(2, Math.round(comp / 0.5));
        for (let i = 1; i < n; i++) {
          const s = i / n;
          if (nx === 0) { const xx = x + w * s, yy = ny < 0 ? y - 0.003 : y + h + 0.003; add(B(xx - 0.003, xx + 0.003, yy - 0.003, yy + 0.003, 0.05, 2.15, M.aluminio, false)); }
          else { const yy = y + h * s, xx = nx < 0 ? x - 0.003 : x + w + 0.003; add(B(xx - 0.003, xx + 0.003, yy - 0.003, yy + 0.003, 0.05, 2.15, M.aluminio, false)); }
        }
        this.bloqueia(x, y, w, h); break;
      }
      case 'bancada': {
        add(B(x, x + w, y, y + h, 0.1, 0.86, M.marcenaria));
        add(B(x, x + w, y, y + h, 0, 0.1, M.madeiraEsc));
        add(B(x - 0.02, x + w + 0.02, y, y + h, 0.86, 0.9, M.tampo));
        // armário aéreo junto à parede (lado oposto ao livre)
        const [nx, ny] = this.ladoLivre(x, y, w, h);
        if (nx !== 0) { const xa = nx > 0 ? x : x + w - 0.35; add(B(xa, xa + 0.35, y, y + h, 1.5, 2.2, M.marcenaria)); }
        else { const ya = ny > 0 ? y : y + h - 0.35; add(B(x, x + w, ya, ya + 0.35, 1.5, 2.2, M.marcenaria)); }
        this.bloqueia(x, y, w, h); break;
      }
      case 'pia': {
        add(B(x, x + w, y, y + h, 0.89, 0.905, M.inox));
        add(B(x + 0.03, x + w - 0.03, y + 0.03, y + h - 0.03, 0.9, 0.906, M.preto, false));
        const t = C(x + 0.06, y + h / 2, 0.015, 0.9, 1.2, M.inox, 10); add(t);
        const bico = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.02), M.inox);
        bico.position.set(x + 0.13, 1.19, -(y + h / 2)); add(bico);
        break;
      }
      case 'cooktop': {
        add(B(x, x + w, y, y + h, 0.9, 0.912, M.preto));
        const pos = m.bocas === 4 ? [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]] : [[0.5, 0.25], [0.5, 0.75]];
        for (const [a, b] of pos) {
          const r = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 6, 24), M.inox);
          r.rotation.x = Math.PI / 2;
          const cx = m.bocas === 4 ? x + w * a : x + w * (b < 0.5 ? 0.27 : 0.73), cy = m.bocas === 4 ? y + h * b : y + h / 2;
          r.position.set(cx, 0.915, -cy); add(r);
        }
        break;
      }
      case 'geladeira': {
        add(B(x + 0.02, x + w - 0.02, y + 0.02, y + h - 0.02, 0, 1.78, M.branco));
        const [nx, ny] = this.ladoLivre(x, y, w, h, true);
        const fx = nx > 0 ? x + w : nx < 0 ? x : x + w * 0.15, fy = ny > 0 ? y + h : ny < 0 ? y : y + h * 0.15;
        add(B(fx - 0.015, fx + 0.015, fy - 0.015, fy + 0.015, 0.9, 1.5, M.inox, false));
        add(B(nx ? fx - 0.01 : x + 0.02, nx ? fx + 0.01 : x + w - 0.02, ny ? fy - 0.01 : y + 0.02, ny ? fy + 0.01 : y + h - 0.02, 1.2, 1.205, M.aluminio, false));
        this.bloqueia(x, y, w, h); break;
      }
      case 'vaso': {
        const a = m.ang * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.4, 28), M.louca);
        bowl.scale.set(1, 1, 1.25); bowl.position.set(m.cx + ux * 0.05, 0.2, -(m.cy + uy * 0.05));
        bowl.rotation.y = -a + Math.PI / 2; bowl.castShadow = true; add(bowl);
        const tampa = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.025, 28), M.louca);
        tampa.scale.set(1, 1, 1.25); tampa.position.set(m.cx + ux * 0.05, 0.415, -(m.cy + uy * 0.05)); tampa.rotation.y = -a + Math.PI / 2; add(tampa);
        const cx = m.cx - ux * 0.25, cy = m.cy - uy * 0.25;
        const cx0 = Math.abs(ux) > 0.5 ? cx - 0.09 : cx - 0.2, cx1 = Math.abs(ux) > 0.5 ? cx + 0.09 : cx + 0.2;
        const cy0 = Math.abs(ux) > 0.5 ? cy - 0.2 : cy - 0.09, cy1 = Math.abs(ux) > 0.5 ? cy + 0.2 : cy + 0.09;
        add(B(cx0, cx1, cy0, cy1, 0.35, 0.8, M.louca));
        this.bloqueia(m.cx - 0.25, m.cy - 0.25, 0.5, 0.5); break;
      }
      case 'lavatorio': {
        add(B(x, x + w, y, y + h, 0.1, 0.8, M.marcenaria));
        add(B(x - 0.01, x + w + 0.01, y - 0.01, y + h + 0.01, 0.8, 0.86, M.louca));
        const [nx, ny] = this.ladoLivre(x, y, w, h, true);
        // espelho na parede de trás
        if (nx !== 0) { const xe = nx > 0 ? x + 0.005 : x + w - 0.005; add(B(xe - 0.006, xe + 0.006, y, y + h, 1.1, 1.8, M.espelho, false)); }
        else { const ye = ny > 0 ? y + 0.005 : y + h - 0.005; add(B(x, x + w, ye - 0.006, ye + 0.006, 1.1, 1.8, M.espelho, false)); }
        this.bloqueia(x, y, w, h); break;
      }
      case 'box': {
        add(B(x, x + w, y, y + h, 0, 0.03, M.louca));
        // vidro nas bordas que não estão encostadas em parede
        const bordas = [[x, y + h, x + w, y + h], [x, y, x + w, y], [x, y, x, y + h], [x + w, y, x + w, y + h]];
        for (const [a, b, c, d] of bordas) {
          if (this.distParedes((a + c) / 2, (b + d) / 2) < 0.12) continue;
          const vid = B(Math.min(a, c), Math.max(a, c) + (a === c ? 0.008 : 0), Math.min(b, d), Math.max(b, d) + (b === d ? 0.008 : 0), 0.03, 1.95, M.vidro, false);
          add(vid);
          add(B(Math.min(a, c), Math.max(a, c) + (a === c ? 0.02 : 0), Math.min(b, d), Math.max(b, d) + (b === d ? 0.02 : 0), 1.93, 1.96, M.aluminio, false));
        }
        add(C(x + 0.12, y + h / 2, 0.08, 2.08, 2.1, M.inox));
        add(B(x + 0.02, x + 0.12, y + h / 2 - 0.01, y + h / 2 + 0.01, 2.08, 2.1, M.inox, false));
        this.bloqueia(x, y, w, h); break;
      }
      case 'lavadora': {
        add(B(x, x + w, y, y + h, 0, 0.85, M.branco));
        const [nx, ny] = this.ladoLivre(x, y, w, h, true);
        const d = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 28), M.preto);
        d.rotation.z = nx ? Math.PI / 2 : 0; d.rotation.x = ny ? Math.PI / 2 : 0;
        d.position.set(nx ? (nx > 0 ? x + w : x) : x + w / 2, 0.42, -(ny ? (ny > 0 ? y + h : y) : y + h / 2)); add(d);
        this.bloqueia(x, y, w, h); break;
      }
      case 'tanque': {
        add(B(x, x + w, y, y + h, 0, 0.85, M.louca));
        add(B(x + 0.06, x + w - 0.06, y + 0.06, y + h - 0.06, 0.7, 0.852, M.preto, false));
        this.bloqueia(x, y, w, h); break;
      }
      case 'mesa': {
        const { cx, cy } = m, x0 = cx - w / 2, y0 = cy - h / 2;
        add(B(x0, x0 + w, y0, y0 + h, 0.72, 0.76, M.madeira));
        for (const [a, b] of [[0.04, 0.04], [w - 0.08, 0.04], [0.04, h - 0.08], [w - 0.08, h - 0.08]]) add(B(x0 + a, x0 + a + 0.04, y0 + b, y0 + b + 0.04, 0, 0.72, M.madeiraEsc));
        const pos = [[cx - w / 2 - 0.24, cy, 1, 0], [cx + w / 2 + 0.24, cy, -1, 0]];
        if (m.lugares >= 4) pos.push([cx, cy - h / 2 - 0.24, 0, 1], [cx, cy + h / 2 + 0.24, 0, -1]);
        for (const [px, py, fx, fy] of pos) this.cadeira(px, py, fx, fy);
        this.bloqueia(x0, y0, w, h); break;
      }
      case 'cadeira': {
        const f = { 'x+': [1, 0], 'x-': [-1, 0], 'y+': [0, 1], 'y-': [0, -1] }[m.frente];
        this.cadeira(x + w / 2, y + h / 2, ...f); break;
      }
      case 'sofa': {
        add(B(x, x + w, y, y + h, 0.08, 0.42, M.sofa));
        const enc = m.encosto === 'baixo' ? [y, y + 0.22] : [y + h - 0.22, y + h];
        add(B(x, x + w, ...enc, 0.08, 0.82, M.sofa));
        add(B(x, x + 0.18, y, y + h, 0.08, 0.6, M.sofa)); add(B(x + w - 0.18, x + w, y, y + h, 0.08, 0.6, M.sofa));
        const yc = m.encosto === 'baixo' ? [y + 0.22, y + 0.35] : [y + h - 0.35, y + h - 0.22];
        add(B(x + 0.3, x + 0.7, ...yc, 0.42, 0.8, M.almofada)); add(B(x + w - 0.7, x + w - 0.3, ...yc, 0.42, 0.8, M.almofada));
        this.bloqueia(x, y, w, h); break;
      }
      case 'criado': {
        add(B(x, x + w, y, y + h, 0.06, 0.55, M.madeira));
        add(C(x + w / 2, y + h / 2, 0.06, 0.55, 0.62, M.branco));
        const ab = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.18, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xf3ead8, emissive: 0xffe2b0, emissiveIntensity: 0.5, side: THREE.DoubleSide }));
        ab.position.set(x + w / 2, 0.82, -(y + h / 2)); add(ab);
        add(C(x + w / 2, y + h / 2, 0.01, 0.62, 0.75, M.inox, 8));
        this.bloqueia(x, y, w, h); break;
      }
      case 'escrivaninha': {
        add(B(x, x + w, y, y + h, 0.72, 0.755, M.madeira));
        const lado = w >= h ? [[x, x + 0.03, y, y + h], [x + w - 0.03, x + w, y, y + h]] : [[x, x + w, y, y + 0.03], [x, x + w, y + h - 0.03, y + h]];
        for (const l of lado) add(B(...l, 0, 0.72, M.marcenaria));
        const [nx, ny] = this.ladoLivre(x, y, w, h);
        const temCadeira = this.T.moveis.some((o) => o.tipo === 'cadeira' && Math.hypot(o.x - x, o.y - y) < 1.2);
        if (!temCadeira) this.cadeira(x + w / 2 + nx * (Math.abs(nx) ? w / 2 + 0.22 : 0), y + h / 2 + ny * (Math.abs(ny) ? h / 2 + 0.22 : 0), -nx, -ny);
        // luminária de mesa
        add(C(x + (w >= h ? 0.15 : w / 2), y + (w >= h ? h / 2 : 0.15), 0.05, 0.755, 0.77, M.preto, 12));
        this.bloqueia(x, y, w, h); break;
      }
      case 'rack': {
        add(B(x, x + w, y, y + h, 0.12, 0.5, M.madeira));
        const [nx, ny] = this.ladoLivre(x, y, w, h);
        const tvW = Math.min(1.1, Math.max(w, h) - 0.1);
        if (nx === 0) { const yy = ny > 0 ? y + 0.08 : y + h - 0.08; add(B(x + w / 2 - tvW / 2, x + w / 2 + tvW / 2, yy - 0.02, yy + 0.02, 0.62, 0.62 + tvW * 0.57, M.preto)); add(B(x + w / 2 - 0.12, x + w / 2 + 0.12, yy - 0.06, yy + 0.06, 0.5, 0.62, M.preto)); }
        else { const xx = nx > 0 ? x + 0.08 : x + w - 0.08; add(B(xx - 0.02, xx + 0.02, y + h / 2 - tvW / 2, y + h / 2 + tvW / 2, 0.62, 0.62 + tvW * 0.57, M.preto)); }
        this.bloqueia(x, y, w, h); break;
      }
      case 'estante': {
        add(B(x, x + w, y, y + 0.02, 0, 2.0, M.marcenaria)); add(B(x, x + w, y + h - 0.02, y + h, 0, 2.0, M.marcenaria));
        add(B(x, x + 0.02, y, y + h, 0, 2.0, M.marcenaria));
        for (let k = 0; k <= 5; k++) add(B(x, x + w, y, y + h, k * 0.4, k * 0.4 + 0.02, M.marcenaria));
        for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) {
          const yy = y + 0.1 + j * (h - 0.2) / 3, hh = 0.15 + ((k * 7 + j * 3) % 5) * 0.04;
          add(B(x + 0.05, x + w - 0.12, yy, yy + (h - 0.3) / 3, k * 0.4 + 0.02, k * 0.4 + 0.02 + hh, [M.almofada, M.manta2, M.branco][(k + j) % 3], false));
        }
        this.bloqueia(x, y, w, h); break;
      }
      default:
        add(B(x, x + w, y, y + h, 0, 0.75, M.marcenaria)); this.bloqueia(x, y, w, h);
    }
  }

  cadeira(cx, cy, fx, fy) {
    const g = this.g, s = 0.21;
    g.add(B(cx - s, cx + s, cy - s, cy + s, 0.43, 0.47, M.madeiraEsc));
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(B(cx + a * (s - 0.03) - 0.015, cx + a * (s - 0.03) + 0.015, cy + b * (s - 0.03) - 0.015, cy + b * (s - 0.03) + 0.015, 0, 0.43, M.madeiraEsc));
    // encosto do lado oposto à mesa
    const bx = cx - fx * (s - 0.02), by = cy - fy * (s - 0.02);
    if (fx !== 0) g.add(B(bx - 0.02, bx + 0.02, cy - s, cy + s, 0.47, 0.88, M.madeiraEsc));
    else g.add(B(cx - s, cx + s, by - 0.02, by + 0.02, 0.47, 0.88, M.madeiraEsc));
  }

  lampadas() {
    for (const a of this.T.ambientes) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 28), M.lampada);
      p.position.set(a.x, PD - 0.015, -a.y); this.teto.add(p);
      const pequeno = a.nome === 'Banho' || a.nome === 'Área de serviço' || a.nome === 'Despensa';
      const luz = new THREE.PointLight(0xffe7c7, pequeno ? 3 : 6, 0, 2);
      luz.position.set(a.x, PD - 0.12, -a.y); this.g.add(luz); this.luzes.push(luz);
      const div = document.createElement('div'); div.className = 'rot3d amb';
      div.innerHTML = `<b>${a.nome}</b>${a.area ? `<span>${a.area} m²</span>` : ''}`;
      const r = new CSS2DObject(div); r.position.set(a.x, 0.9, -a.y); this.g.add(r); this.rotulos.push(r);
    }
  }

  // colisão: empurra o ponto (px, py) para fora de paredes e móveis
  resolver(px, py) {
    for (let it = 0; it < 3; it++) {
      for (const s of this.colSeg) {
        const r = segDist(px, py, s), lim = RAIO + s[4] / 2;
        if (r.d < lim) { const k = (lim - r.d) / (r.d || 1e-6); px += (px - r.qx) * k; py += (py - r.qy) * k; }
      }
      for (const [x0, y0, x1, y1] of this.colRect) {
        const qx = Math.max(x0, Math.min(px, x1)), qy = Math.max(y0, Math.min(py, y1));
        const d = Math.hypot(px - qx, py - qy);
        if (d < RAIO) {
          if (d < 1e-6) { // dentro: sai pelo lado mais próximo
            const opts = [[x0 - RAIO, py, px - x0], [x1 + RAIO, py, x1 - px], [px, y0 - RAIO, py - y0], [px, y1 + RAIO, y1 - py]].sort((a, b) => a[2] - b[2]);
            px = opts[0][0]; py = opts[0][1];
          } else { const k = (RAIO - d) / d; px += (px - qx) * k; py += (py - qy) * k; }
        }
      }
    }
    // limites: galeria (guarda-corpo) e pontas
    px = Math.min(px, W + GAL - 0.08 - RAIO); px = Math.max(px, RAIO);
    py = Math.max(-2.6, Math.min(this.L + 2.6, py));
    if (px > W) { /* na galeria: ok */ } else { py = Math.max(RAIO, Math.min(this.L - RAIO, py)); }
    return [px, py];
  }

  // ponto de vista de um ambiente: logo após a porta mais próxima (com visada livre), olhando para o centro
  pontoDeVista(a) {
    let best = null, bd = Infinity;
    for (const v of this.T.vaos.filter((v) => v.tipo === 'porta')) {
      const mx = (v.p0[0] + v.p1[0]) / 2, my = (v.p0[1] + v.p1[1]) / 2;
      if (this.colSeg.some((s) => this.cruza(a.x, a.y, mx, my, s))) continue;
      const d = Math.hypot(a.x - mx, a.y - my);
      if (d < bd) { bd = d; best = { mx, my, v }; }
    }
    if (!best) { const [x, y] = this.resolver(a.x, a.y); return [x, y, Math.PI / 2]; }
    const { mx, my, v } = best;
    const dx = v.p1[0] - v.p0[0], dy = v.p1[1] - v.p0[1], L = Math.hypot(dx, dy);
    let nx = -dy / L, ny = dx / L;
    if ((a.x - mx) * nx + (a.y - my) * ny < 0) { nx = -nx; ny = -ny; }   // normal apontando para dentro do ambiente
    // cômodos pequenos: fica do lado de fora da porta, olhando para dentro
    const pequeno = ['Banho', 'Área de serviço', 'Despensa'].includes(a.nome);
    const off = pequeno ? -0.6 : 0.4;
    let [x, y] = this.resolver(mx + nx * off, my + ny * off);
    if (pequeno) return [x, y, Math.atan2(-(a.x - x), a.y - y)];
    // olha para o canto oposto do ambiente (passando pelo centro) para enquadrar o cômodo inteiro
    const tx = a.x + (a.x - mx) * 0.6 - x, ty = a.y + (a.y - my) * 0.6 - y;
    return [x, y, Math.atan2(-tx, ty)];
  }

  cruza(ax, ay, bx, by, s) {
    const [cx, cy, dx, dy] = s;
    const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
    if (Math.abs(d) < 1e-9) return false;
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
    return t > 0.001 && t < 0.999 && u > 0.001 && u < 0.999;
  }

  // ambiente "visível" mais próximo (sem parede no meio)
  ambienteEm(px, py) {
    if (px > W) return { nome: 'Galeria de acesso', area: null };
    const cruza = (ax, ay, bx, by, s) => {
      const [cx, cy, dx, dy] = s;
      const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
      if (Math.abs(d) < 1e-9) return false;
      const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
      return t > 0 && t < 1 && u > 0 && u < 1;
    };
    let best = null, bd = Infinity;
    for (const a of this.T.ambientes) {
      if (this.colSeg.some((s) => cruza(px, py, a.x, a.y, s))) continue;
      const d = Math.hypot(a.x - px, a.y - py);
      if (d < bd) { bd = d; best = a; }
    }
    return best || { nome: '—', area: null };
  }
}

// ---------------------------------------------------------------- app
const el = document.getElementById('cena');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, COARSE ? 1.5 : 2));
renderer.setSize(el.clientWidth, el.clientHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
el.appendChild(renderer.domElement);
const css = new CSS2DRenderer(); css.setSize(el.clientWidth, el.clientHeight); css.domElement.className = 'css2d'; el.appendChild(css.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfe0ea);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
const hemi = new THREE.HemisphereLight(0xeef4fb, 0xe6e0d6, 0.75); scene.add(hemi);
const sol = new THREE.DirectionalLight(0xfff0d8, 3.2);
sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 0.5, far: 60 });
sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.02;
scene.add(sol); scene.add(sol.target);

const camera = new THREE.PerspectiveCamera(72, el.clientWidth / el.clientHeight, 0.05, 200);
camera.rotation.order = 'YXZ';
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enabled = false; orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI / 2.05;

let composer = null, gtao = null;
if (!COARSE) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  gtao = new GTAOPass(scene, camera, el.clientWidth, el.clientHeight);
  gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1, scale: 1 });
  gtao.blendIntensity = 0.85;
  const orig = gtao.render.bind(gtao);
  gtao.render = (...a) => { // vidro/transparências fora do passe de AO (evita halos)
    const esc = []; scene.traverse((o) => { if (o.isMesh && o.material.transparent && o.visible) { o.visible = false; esc.push(o); } });
    orig(...a); esc.forEach((o) => (o.visible = true));
  };
  composer.addPass(gtao);
  composer.addPass(new OutputPass());
}

const st = { tipo: null, modo: 'andar', x: 0, y: 0, yaw: Math.PI / 2, pitch: -0.05, noite: false, alvo: null, keys: new Set() };
let atual = null;

function setTipo(k) {
  if (atual) { scene.remove(atual.g); atual.rotulos.forEach((r) => r.element.remove()); }
  atual = new Tipologia(k); st.tipo = k;
  scene.add(atual.g);
  const ent = atual.T.vaos.find((v) => v.tipo === 'porta' && Math.abs(v.p0[0] - W) < 0.02);
  st.x = W - 0.75; st.y = ent ? (ent.p0[1] + ent.p1[1]) / 2 : atual.L / 2; st.yaw = Math.PI / 2; st.pitch = -0.08;
  sol.target.position.set(W / 2, 0, -atual.L / 2);
  setNoite(st.noite); desenharMapa(); setModo(st.modo, true);
  document.querySelectorAll('[data-tipo]').forEach((b) => b.classList.toggle('on', b.dataset.tipo === k));
  document.getElementById('titulo-tipo').textContent = atual.T.titulo;
  document.getElementById('notas-tipo').innerHTML = atual.T.notas.map((n) => `<li>${n}</li>`).join('');
  const amb = document.getElementById('ambientes');
  amb.innerHTML = `<button data-ir="entrada">Entrada</button>` + atual.T.ambientes.map((a, i) => `<button data-ir="${i}">${a.nome}</button>`).join('');
  renderer.shadowMap.needsUpdate = true;
  history.replaceState(null, '', `?u=${k}`);
}

function setNoite(n) {
  st.noite = n;
  // sol da manhã vindo do SE (lado das janelas), ~9h
  sol.position.set(W + 7, 5.2, -(atual ? atual.L / 2 : 3) + 3.5);
  sol.intensity = n ? 0 : 3.2; sol.visible = !n;
  hemi.intensity = n ? 0.05 : 0.75;
  scene.environmentIntensity = n ? 0.06 : 0.35;
  scene.background.set(n ? 0x1c2433 : 0xcfe0ea);
  atual?.luzes.forEach((l) => { l.userData.base0 ??= l.intensity; l.intensity = l.userData.base0 * (n ? 2.0 : 0.8); });
  M.lampada.emissiveIntensity = n ? 3 : 1.2;
  renderer.toneMappingExposure = n ? 1.15 : 1.0;
  renderer.shadowMap.needsUpdate = true;
  document.querySelectorAll('[data-luz]').forEach((b) => b.classList.toggle('on', (b.dataset.luz === 'noite') === n));
}

function setModo(m, sem = false) {
  st.modo = m;
  const corte = m === 'corte';
  orbit.enabled = corte;
  // vista em corte: plano horizontal a 1,30 m (como numa planta baixa)
  renderer.clippingPlanes = corte ? [new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.3)] : [];
  atual.teto.visible = !corte;
  atual.rotulos.forEach((r) => (r.visible = corte));
  document.body.classList.toggle('modo-corte', corte);
  document.querySelectorAll('[data-modo]').forEach((b) => b.classList.toggle('on', b.dataset.modo === m));
  if (corte) {
    if (document.pointerLockElement) document.exitPointerLock();
    camera.fov = 45; camera.updateProjectionMatrix();
    camera.position.set(W / 2 + 3.8, 7.5 + atual.L * 0.45, -atual.L / 2 + 3.2 + atual.L * 0.35);
    orbit.target.set(W / 2, 0, -atual.L / 2); orbit.update();
  } else {
    camera.fov = Number(document.getElementById('fov').value); camera.updateProjectionMatrix();
  }
  renderer.shadowMap.needsUpdate = true;
  void sem;
}

// ---------------------------------------------------------------- entrada
const cv = renderer.domElement;
let arrasto = null;
cv.addEventListener('click', () => {
  if (st.modo === 'andar' && !COARSE && !document.pointerLockElement && !arrasto?.moveu) cv.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => document.body.classList.toggle('travado', !!document.pointerLockElement));
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== cv) return;
  st.yaw -= e.movementX * 0.0022; st.pitch -= e.movementY * 0.0022;
  st.pitch = Math.max(-1.3, Math.min(1.3, st.pitch));
});
// arrastar para olhar (sem pointer lock / toque) e toque duplo para andar até o ponto
cv.addEventListener('pointerdown', (e) => { if (st.modo !== 'andar' || document.pointerLockElement) return; arrasto = { x: e.clientX, y: e.clientY, moveu: false, t: performance.now() }; });
addEventListener('pointermove', (e) => {
  if (!arrasto) return;
  const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
  if (Math.abs(dx) + Math.abs(dy) > 3) arrasto.moveu = true;
  st.yaw += dx * 0.0045; st.pitch += dy * 0.0045; st.pitch = Math.max(-1.3, Math.min(1.3, st.pitch));
  arrasto.x = e.clientX; arrasto.y = e.clientY;
});
addEventListener('pointerup', (e) => {
  if (!arrasto) return;
  const toque = !arrasto.moveu && performance.now() - arrasto.t < 300;
  setTimeout(() => (arrasto = null), 0);
  if (toque && COARSE) irParaPonto(e);
});
cv.addEventListener('dblclick', (e) => { if (st.modo === 'andar') irParaPonto(e); });
function irParaPonto(e) {
  const r = cv.getBoundingClientRect();
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const hit = ray.intersectObjects(atual.g.children, false).find((h) => h.object.userData.piso || h.point.y < 0.05);
  if (hit) st.alvo = [hit.point.x, -hit.point.z];
}
const TECLAS = { KeyW: 'f', ArrowUp: 'f', KeyS: 't', ArrowDown: 't', KeyA: 'e', ArrowLeft: 'e', KeyD: 'd', ArrowRight: 'd', ShiftLeft: 'r', ShiftRight: 'r' };
addEventListener('keydown', (e) => {
  if (TECLAS[e.code]) { st.keys.add(TECLAS[e.code]); st.alvo = null; if (e.code.startsWith('Arrow')) e.preventDefault(); }
  if (e.code === 'KeyC') setModo(st.modo === 'corte' ? 'andar' : 'corte');
  if (e.code === 'KeyL') setNoite(!st.noite);
});
addEventListener('keyup', (e) => { if (TECLAS[e.code]) st.keys.delete(TECLAS[e.code]); });
addEventListener('blur', () => st.keys.clear());

// joystick de toque
const joy = document.getElementById('joy');
cv.addEventListener('pointerdown', () => document.querySelector('.ajuda')?.classList.add('some'), { once: true });
joy.addEventListener('pointerdown', () => document.querySelector('.ajuda')?.classList.add('some'), { once: true });
let joyV = null;
joy.addEventListener('pointerdown', (e) => { joy.setPointerCapture(e.pointerId); joyV = { cx: e.clientX, cy: e.clientY, x: 0, y: 0 }; });
joy.addEventListener('pointermove', (e) => {
  if (!joyV) return;
  joyV.x = Math.max(-1, Math.min(1, (e.clientX - joyV.cx) / 40)); joyV.y = Math.max(-1, Math.min(1, (e.clientY - joyV.cy) / 40));
  joy.querySelector('i').style.transform = `translate(${joyV.x * 22}px, ${joyV.y * 22}px)`;
});
const soltaJoy = () => { joyV = null; joy.querySelector('i').style.transform = ''; };
joy.addEventListener('pointerup', soltaJoy); joy.addEventListener('pointercancel', soltaJoy);

// ---------------------------------------------------------------- UI
document.querySelectorAll('[data-tipo]').forEach((b) => b.addEventListener('click', () => setTipo(b.dataset.tipo)));
document.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => setModo(b.dataset.modo)));
document.querySelectorAll('[data-luz]').forEach((b) => b.addEventListener('click', () => setNoite(b.dataset.luz === 'noite')));
document.getElementById('fov').addEventListener('input', (e) => { if (st.modo === 'andar') { camera.fov = Number(e.target.value); camera.updateProjectionMatrix(); } document.getElementById('fov-v').textContent = e.target.value + '°'; });
document.getElementById('ambientes').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (st.modo !== 'andar') setModo('andar');
  if (b.dataset.ir === 'entrada') { setTipo(st.tipo); return; }
  const a = atual.T.ambientes[Number(b.dataset.ir)];
  const [px, py, yaw] = atual.pontoDeVista(a);
  st.x = px; st.y = py; st.yaw = yaw; st.pitch = -0.12; st.alvo = null;
});

// minimapa
const svg = document.getElementById('mapa');
function desenharMapa() {
  const T = atual.T, L = atual.L, pad = 0.25;
  svg.setAttribute('viewBox', `${-pad} ${-pad} ${W + GAL + 2 * pad} ${L + 2 * pad}`);
  const yy = (y) => L - y; // norte da planta para cima (rua embaixo)
  let s = `<rect x="${W}" y="0" width="${GAL}" height="${L}" class="m-gal"/>`;
  s += `<rect x="0" y="0" width="${W}" height="${L}" class="m-piso"/>`;
  for (const m of T.moveis) {
    if (m.tipo === 'vaso') { s += `<circle cx="${m.cx}" cy="${yy(m.cy)}" r="0.2" class="m-mov"/>`; continue; }
    if (m.tipo === 'mesa') { s += `<rect x="${m.cx - m.w / 2}" y="${yy(m.cy + m.h / 2)}" width="${m.w}" height="${m.h}" class="m-mov"/>`; continue; }
    if (m.w) s += `<rect x="${m.x}" y="${yy(m.y + m.h)}" width="${m.w}" height="${m.h}" class="m-mov"/>`;
  }
  for (const [x0, y0, x1, y1, t] of atual.colSeg) s += `<line x1="${x0}" y1="${yy(y0)}" x2="${x1}" y2="${yy(y1)}" stroke-width="${t}" class="m-par"/>`;
  for (const v of T.vaos.filter((v) => v.tipo !== 'porta')) s += `<line x1="${v.p0[0]}" y1="${yy(v.p0[1])}" x2="${v.p1[0]}" y2="${yy(v.p1[1])}" class="m-jan"/>`;
  s += `<g id="m-eu"><path d="M0,-0.38 L0.2,0.18 L0,0.08 L-0.2,0.18 Z" class="m-eu"/><path d="M0,0 L-0.9,-1.6 A1.85,1.85 0 0 1 0.9,-1.6 Z" class="m-cone"/></g>`;
  svg.innerHTML = s;
  svg.onclick = (e) => {
    const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    if (st.modo !== 'andar') setModo('andar');
    const [px, py] = atual.resolver(q.x, L - q.y); st.x = px; st.y = py; st.alvo = null;
  };
}

function resize() {
  const w = el.clientWidth, h = el.clientHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h); css.setSize(w, h); composer?.setSize(w, h);
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- loop
const relogio = new THREE.Clock();
const hudAmb = document.getElementById('hud-amb');
let ultimoAmb = '';
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, relogio.getDelta());
  if (st.modo === 'andar' && atual) {
    let f = 0, s = 0;
    if (st.keys.has('f')) f += 1; if (st.keys.has('t')) f -= 1;
    if (st.keys.has('d')) s += 1; if (st.keys.has('e')) s -= 1;
    if (joyV) { f -= joyV.y; s += joyV.x; }
    const vel = (st.keys.has('r') ? 2.6 : 1.35) * dt;
    // direção de olhar em planta: mundo (-sin yaw, -cos yaw) em (X, Z) → planta (x, y) = (-sin yaw, cos yaw)
    const fx = -Math.sin(st.yaw), fy = Math.cos(st.yaw), rx = Math.cos(st.yaw), ry = Math.sin(st.yaw);
    let nx = st.x + (fx * f + rx * s) * vel, ny = st.y + (fy * f + ry * s) * vel;
    if (st.alvo && !f && !s) {
      const dx = st.alvo[0] - st.x, dy = st.alvo[1] - st.y, d = Math.hypot(dx, dy);
      if (d < 0.05) st.alvo = null; else { const k = Math.min(d, 1.35 * dt) / d; nx = st.x + dx * k; ny = st.y + dy * k; }
    }
    [st.x, st.y] = atual.resolver(nx, ny);
    camera.position.set(st.x, OLHO, -st.y);
    camera.rotation.set(st.pitch, st.yaw, 0);
    const eu = document.getElementById('m-eu');
    if (eu) eu.setAttribute('transform', `translate(${st.x} ${atual.L - st.y}) rotate(${-st.yaw * 180 / Math.PI})`);
    const a = atual.ambienteEm(st.x, st.y), txt = a.nome + (a.area ? ` · ${a.area} m²` : '');
    if (txt !== ultimoAmb) { hudAmb.textContent = txt; ultimoAmb = txt; }
  } else orbit.update();
  if (composer) composer.render(); else renderer.render(scene, camera);
  css.render(scene, camera);
}

const q = new URLSearchParams(location.search);
setTipo(D.tipos[q.get('u')] ? q.get('u') : 'kitnet');
if (q.get('modo') === 'corte') setModo('corte');
if (q.get('noite')) setNoite(true);
document.getElementById('carregando')?.remove();
loop();

window.__int = {
  st, camera, scene, setTipo, setModo, setNoite,
  olhar: (x, y, yaw, pitch = -0.08) => { st.x = x; st.y = y; st.yaw = yaw; st.pitch = pitch; },
  get atual() { return atual; },
};
