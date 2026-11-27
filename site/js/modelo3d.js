// Visualizador 3D do estudo — gera o volume a partir de data/modelo.json
// (mesma geometria das plantas, exportada por exportar_modelo.py).
// Convenção: planta (x = largura a partir da divisa NO, y = profundidade a partir da rua)
// → mundo Three.js (X = x, Y = altura, Z = -y). A rua fica em Z > 0.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const H_PAREDE = 2.76;          // pé-direito + parede até a laje
const ALT = { porta: [0, 2.10], janela: [1.00, 2.20], basculante: [1.60, 2.20] };

const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);

const MAT = {
  parede: new THREE.MeshStandardMaterial({ color: 0xf1ede5, roughness: 0.92 }),
  paredeExt: new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.9 }),
  laje: new THREE.MeshStandardMaterial({ color: 0xd9d4ca, roughness: 0.95 }),
  vidro: new THREE.MeshPhysicalMaterial({ color: 0x9fc3dc, roughness: 0.05, transparent: true, opacity: 0.42, metalness: 0.1 }),
  escada: new THREE.MeshStandardMaterial({ color: 0xc9c3b8, roughness: 0.9 }),
  pilar: new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.9 }),
  gradil: new THREE.MeshStandardMaterial({ color: 0x3a3a3a, transparent: true, opacity: 0.16, side: THREE.DoubleSide, roughness: 0.6, depthWrite: false }),
  brise: new THREE.MeshStandardMaterial({ color: 0x7b5a40, roughness: 0.8 }),
  marquise: new THREE.MeshStandardMaterial({ color: 0xcfc8b9, roughness: 0.9 }),
  corrimao: new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.4 }),
  muro: new THREE.MeshStandardMaterial({ color: 0xe3dccf, roughness: 0.95 }),
  grama: new THREE.MeshStandardMaterial({ color: 0x9cbc78, roughness: 1 }),
  jardim: new THREE.MeshStandardMaterial({ color: 0x86ad63, roughness: 1 }),
  piso: new THREE.MeshStandardMaterial({ color: 0xdedbd4, roughness: 0.95 }),
  rua: new THREE.MeshStandardMaterial({ color: 0xc8b391, roughness: 1 }),
  entorno: new THREE.MeshStandardMaterial({ color: 0xd8d0bf, roughness: 1 }),
  vizinho: new THREE.MeshStandardMaterial({ color: 0xb8b4ad, transparent: true, opacity: 0.55, roughness: 1 }),
  reservatorio: new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.9 }),
  terracota: new THREE.MeshStandardMaterial({ color: 0xc9825b, roughness: 0.85 }),
  pedra: new THREE.MeshStandardMaterial({ color: 0xb9ad9b, roughness: 0.95 }),
  lixo: new THREE.MeshStandardMaterial({ color: 0xcbc3b3, roughness: 0.95 }),
};

function box(x0, x1, y0, y1, h0, h1, mat, cast = true) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), h1 - h0, Math.abs(y1 - y0));
  const m = new THREE.Mesh(g, mat);
  m.position.set((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2);
  m.castShadow = cast; m.receiveShadow = true;
  return m;
}

function plano(x, y, w, h, z, mat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x + w / 2, z, -(y + h / 2));
  m.receiveShadow = true;
  return m;
}

// ---------- paredes com vãos
function paredeComVaos(grp, seg, vaos, base, matOverride) {
  const [x0, y0, x1, y1, t] = seg;
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
  const ux = dx / L, uy = dy / L;
  const proj = (p) => (p[0] - x0) * ux + (p[1] - y0) * uy;
  const dist = (p) => Math.abs((p[0] - x0) * uy - (p[1] - y0) * ux);
  const ints = [];
  for (const v of vaos) {
    if (dist(v.p0) > 0.03 || dist(v.p1) > 0.03) continue;
    let s0 = proj(v.p0), s1 = proj(v.p1);
    if (s0 > s1) [s0, s1] = [s1, s0];
    if (s1 < -0.01 || s0 > L + 0.01) continue;
    ints.push({ s0: Math.max(0, s0), s1: Math.min(L, s1), tipo: v.tipo });
  }
  ints.sort((a, b) => a.s0 - b.s0);
  const mat = matOverride || MAT.parede;
  const peca = (sa, sb, h0, h1, m = mat) => {
    if (sb - sa < 0.005 || h1 - h0 < 0.005) return;
    const ext0 = sa <= 0.001 ? t / 2 : 0, ext1 = sb >= L - 0.001 ? t / 2 : 0;
    const len = sb - sa + ext0 + ext1;
    const mid = (sa - ext0 + sb + ext1) / 2;
    const g = new THREE.BoxGeometry(len, h1 - h0, t);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x0 + ux * mid, base + (h0 + h1) / 2, -(y0 + uy * mid));
    mesh.rotation.y = Math.atan2(dy, dx);
    mesh.castShadow = true; mesh.receiveShadow = true;
    grp.add(mesh);
  };
  let s = 0;
  for (const it of ints) {
    peca(s, it.s0, 0, H_PAREDE);
    const [a, b] = ALT[it.tipo];
    peca(it.s0, it.s1, 0, a);
    peca(it.s0, it.s1, b, H_PAREDE);
    if (it.tipo !== 'porta') {
      const g = new THREE.BoxGeometry(it.s1 - it.s0, b - a, 0.02);
      const v = new THREE.Mesh(g, MAT.vidro);
      const mid = (it.s0 + it.s1) / 2;
      v.position.set(x0 + ux * mid, base + (a + b) / 2, -(y0 + uy * mid));
      v.rotation.y = Math.atan2(dy, dx);
      grp.add(v);
    }
    s = it.s1;
  }
  peca(s, L, 0, H_PAREDE);
}

// revestimento aplicado na face da fachada (y = yf), recortado nos vãos
function revestimento(grp, x0, x1, z0, z1, yf, vaos, base, mat) {
  const furos = vaos.filter((v) => Math.abs(v.p0[1] - yf) < 0.01 && Math.abs(v.p1[1] - yf) < 0.01)
    .map((v) => { const [a, b] = ALT[v.tipo]; return [Math.min(v.p0[0], v.p1[0]), Math.max(v.p0[0], v.p1[0]), base + a, base + b]; })
    .filter(([a, b, c, d]) => b > x0 && a < x1 && d > z0 && c < z1);
  const ys = [yf - 0.095, yf - 0.075];
  // fatias horizontais definidas pelas cotas dos furos
  const cortes = [...new Set([z0, z1, ...furos.flatMap((f) => [Math.max(z0, f[2]), Math.min(z1, f[3])])])].sort((a, b) => a - b);
  for (let i = 0; i < cortes.length - 1; i++) {
    const za = cortes[i], zb = cortes[i + 1];
    const ativos = furos.filter((f) => f[2] < zb - 1e-6 && f[3] > za + 1e-6).sort((a, b) => a[0] - b[0]);
    let x = x0;
    for (const f of ativos) {
      if (f[0] > x) grp.add(box(x, Math.min(f[0], x1), ys[0], ys[1], za, zb, mat, false));
      x = Math.max(x, f[1]);
    }
    if (x < x1) grp.add(box(x, x1, ys[0], ys[1], za, zb, mat, false));
  }
}

function rotulo(texto, sub, cor) {
  const div = document.createElement('div');
  div.className = 'rot3d';
  div.innerHTML = `<b>${texto}</b><span>${sub}</span>`;
  div.style.setProperty('--c', cor);
  return new CSS2DObject(div);
}

// ---------- cálculo solar (NOAA simplificado)
export function posicaoSolar(data, horaLocal, lat, lon, tz = -3) {
  const rad = Math.PI / 180;
  const ini = Date.UTC(data.getFullYear(), 0, 1);
  const n = Math.floor((Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()) - ini) / 864e5) + 1;
  const g = 2 * Math.PI / 365 * (n - 1 + (horaLocal - 12) / 24);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const tst = horaLocal * 60 + eqt + 4 * lon - 60 * tz;
  const ha = (tst / 4 - 180) * rad;
  const phi = lat * rad;
  const cz = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha);
  const el = 90 - Math.acos(Math.min(1, Math.max(-1, cz))) / rad;
  let az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / rad + 180;
  az = (az + 360) % 360;
  return { az, el };
}

export class Visualizador {
  constructor(el, modelo) {
    this.el = el; this.m = modelo;
    this.estado = { opcao: 'A', cobertura: true, superior: true, muros: true, vizinhos: false, rotulos: true, explodir: false };
    const w = el.clientWidth, h = el.clientHeight;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    el.appendChild(this.renderer.domElement);
    this.css = new CSS2DRenderer();
    this.css.setSize(w, h);
    this.css.domElement.className = 'css2d';
    el.appendChild(this.css.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdfe7ec);
    this.scene.fog = new THREE.Fog(0xdfe7ec, 70, 160);
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 400);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;
    this.controls.minDistance = 4; this.controls.maxDistance = 120;

    this.hemi = new THREE.HemisphereLight(0xeef4ff, 0xb9a98c, 0.9);
    this.scene.add(this.hemi);
    this.sol = new THREE.DirectionalLight(0xfff3df, 2.6);
    this.sol.castShadow = true;
    this.sol.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sol.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 140 });
    this.sol.shadow.bias = -0.0004; this.sol.shadow.normalBias = 0.02;
    this.alvo = new THREE.Object3D(); this.alvo.position.set(4.5, 0, -13.5);
    this.scene.add(this.alvo); this.sol.target = this.alvo;
    this.scene.add(this.sol);

    this.construirEntorno();
    this.grupo = new THREE.Group(); this.scene.add(this.grupo);
    this.setOpcao('A');
    this.setVista('3d', false);
    this.setSol(new Date(new Date().getFullYear(), 5, 21), 15);

    new ResizeObserver(() => this.resize()).observe(el);
    const loop = () => {
      requestAnimationFrame(loop);
      if (this.tween) this.passoTween();
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.css.render(this.scene, this.camera);
    };
    loop();
  }

  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h); this.css.setSize(w, h);
  }

  // ---------- entorno: chão, rua, lote, muros, vizinhos, norte
  construirEntorno() {
    const { w: LW, d: LD } = this.m.lote;
    const s = this.scene;
    const chao = plano(-40, -20, 90, 90, -0.02, MAT.entorno); s.add(chao);
    s.add(plano(-40, -8, 90, 8, -0.01, MAT.rua));
    s.add(plano(0, 0, LW, LD, 0.0, MAT.grama));
    this.muros = new THREE.Group(); s.add(this.muros);
    const mu = this.muros;
    // muro frontal: mureta 0,45 + gradil até 2,00
    mu.add(box(0, LW, -0.15, 0, 0, 0.45, MAT.muro));
    const grad = new THREE.Mesh(new THREE.PlaneGeometry(LW, 1.55), MAT.gradil);
    grad.position.set(LW / 2, 0.45 + 0.775, 0.075); mu.add(grad);
    mu.add(box(0, LW, -0.1, -0.05, 1.97, 2.0, MAT.corrimao, false));
    // divisas
    mu.add(box(LW, LW + 0.15, 0, LD, 0, 2.2, MAT.muro));
    mu.add(box(0, LW + 0.15, LD, LD + 0.15, 0, 2.2, MAT.muro));
    mu.add(box(-0.15, 0, 0, this.m.edificio.y0, 0, 2.2, MAT.muro));
    mu.add(box(-0.15, 0, this.m.edificio.y1, LD + 0.15, 0, 2.2, MAT.muro));
    // vizinhos hipotéticos (T+1, mesmo padrão de recuo)
    this.vizinhos = new THREE.Group(); s.add(this.vizinhos);
    this.vizinhos.add(box(-7.5, -1.5, 5, 21, 0, 6.2, MAT.vizinho));
    this.vizinhos.add(box(10.5, 16.5, 5, 21, 0, 6.2, MAT.vizinho));
    this.vizinhos.visible = false;
    // seta do norte no chão
    const az = this.m.lote.az_cima * Math.PI / 180;
    const nx = -Math.sin(az), ny = Math.cos(az);
    const seta = new THREE.Shape();
    seta.moveTo(0, 1.6); seta.lineTo(0.55, -0.9); seta.lineTo(0, -0.45); seta.lineTo(-0.55, -0.9); seta.closePath();
    const sm = new THREE.Mesh(new THREE.ShapeGeometry(seta), new THREE.MeshBasicMaterial({ color: 0x222222 }));
    sm.rotation.x = -Math.PI / 2;
    sm.rotation.z = Math.atan2(-nx, ny) * 1;           // gira a seta para o norte real
    sm.position.set(-2.8, 0.03, -2.5);
    s.add(sm);
    const n = rotulo('N', 'norte', '#222'); n.element.classList.add('norte');
    n.position.set(-2.8 + nx * 2.4, 0.2, -2.5 - ny * 2.4); s.add(n);
    const rua = rotulo(this.m.lote.rua, 'via de terra · frente SO', '#8a6a3f'); rua.element.classList.add('rua');
    rua.position.set(LW / 2, 0.2, 4.5); s.add(rua);
  }

  // ---------- edifício
  setOpcao(k) {
    this.estado.opcao = k;
    const g = this.grupo;
    g.traverse((o) => { if (o.element) o.element.remove(); });
    g.clear();
    const op = this.m.opcoes[k], E = this.m.edificio, cores = this.m.cores;
    const PE = E.pe, LAJE = E.laje, W = E.W, XB = E.W + E.gal;
    this.gTerreo = new THREE.Group(); this.gSuperior = new THREE.Group(); this.gCobertura = new THREE.Group();
    g.add(this.gTerreo, this.gSuperior, this.gCobertura);

    // áreas externas
    for (const a of op.areas_externas) {
      if (a.tipo === 'jardim') this.gTerreo.add(plano(a.x, a.y, a.w, a.h, 0.012, MAT.jardim));
      else if (a.tipo === 'piso') this.gTerreo.add(plano(a.x, a.y, a.w, a.h, 0.015, MAT.piso));
      else if (a.tipo === 'lixo') this.gTerreo.add(box(a.x, a.x + a.w, a.y, a.y + a.h, 0, 1.35, MAT.lixo));
      else if (a.tipo === 'vaga') {
        const pts = [[a.x, a.y], [a.x + a.w, a.y], [a.x + a.w, a.y + a.h], [a.x, a.y + a.h], [a.x, a.y]].map(([x, y]) => P(x, y, 0.03));
        this.gTerreo.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff })));
        this.gTerreo.add(plano(a.x, a.y, a.w, a.h, 0.02, MAT.piso));
      }
    }

    const pav = (grp, dados, base) => {
      for (const u of dados.unidades) {
        const piso = plano(0, u.y0, W, u.L, base + 0.02,
          new THREE.MeshStandardMaterial({ color: new THREE.Color(cores[u.tipo]).lerp(new THREE.Color(0xffffff), 0.35), roughness: 0.9 }));
        grp.add(piso);
        const r = rotulo(u.codigo, `${u.nome} · ${String(u.area).replace('.', ',')} m²`, cores[u.tipo]);
        r.position.set(W / 2, base + 1.5, -(u.y0 + u.L / 2));
        grp.add(r);
      }
      for (const seg of dados.paredes) paredeComVaos(grp, seg, dados.vaos, base);
    };
    // térreo
    this.gTerreo.add(box(0, W, E.y0, E.y1, -0.02, 0.02, MAT.laje, false));
    pav(this.gTerreo, op.terreo, 0);
    // embasamento em pedra na fachada (frente)
    revestimento(this.gTerreo, 0, W, 0, 0.9, E.y0, op.terreo.vaos, 0, MAT.pedra);
    // escada (maciça, 15 pisos de 0,28 / 16 espelhos de 0,18)
    const nP = 15, passo = (E.esc_y1 - E.esc_y0) / nP;
    for (let i = 0; i < nP; i++) {
      this.gTerreo.add(box(W, XB, E.esc_y0 + i * passo, E.esc_y0 + (i + 1) * passo, 0, 0.18 * (i + 1), MAT.escada));
    }
    // pilares da galeria
    for (const y of [E.y0, E.esc_y1, (E.esc_y1 + E.y1) / 2, E.y1 - 0.15]) {
      this.gTerreo.add(box(XB - 0.15, XB, y, y + 0.15, 0, PE * 2, MAT.pilar));
    }
    // laje do superior (com furo da escada)
    const sup = this.gSuperior;
    sup.add(box(0, W, E.y0, E.y1, PE - LAJE, PE, MAT.laje));
    sup.add(box(W, XB, E.esc_y1, E.y1, PE - LAJE, PE, MAT.laje));
    pav(sup, op.superior, PE);
    // painel terracota na fachada do superior
    const t1 = op.superior.unidades[0].tipo === '2Q' ? 3.2 : 2.9;
    revestimento(sup, 0, t1, PE + 0.05, PE + H_PAREDE, E.y0, op.superior.vaos, PE, MAT.terracota);
    // brise vertical na janela do quarto da frente + marquise do térreo (iguais à fachada 2D)
    const [bx0, bx1] = t1 === 3.2 ? [3.75, 5.85] : [3.45, 5.75];
    for (let i = 0; i < 8; i++) {
      const x = bx0 + (bx1 - bx0) * (i + 0.5) / 8;
      sup.add(box(x - 0.035, x + 0.035, E.y0 - 0.32, E.y0 - 0.08, PE + 0.15, PE + 2.45, MAT.brise));
    }
    sup.add(box(bx0 - 0.05, bx1 + 0.05, E.y0 - 0.34, E.y0 - 0.08, PE + 2.45, PE + 2.51, MAT.brise));
    this.gTerreo.add(box(1.3, 6.15, E.y0 - 0.6, E.y0 - 0.075, 2.32, 2.42, MAT.marquise));
    // guarda-corpo da galeria
    const gc = (x0, y0, x1, y1) => {
      const L = Math.hypot(x1 - x0, y1 - y0);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.0), MAT.gradil);
      pl.position.set((x0 + x1) / 2, PE + 0.55, -(y0 + y1) / 2);
      pl.rotation.y = Math.atan2(y1 - y0, x1 - x0);
      sup.add(pl);
      const c = new THREE.Mesh(new THREE.BoxGeometry(L, 0.05, 0.06), MAT.corrimao);
      c.position.set((x0 + x1) / 2, PE + 1.08, -(y0 + y1) / 2);
      c.rotation.y = Math.atan2(y1 - y0, x1 - x0);
      sup.add(c);
    };
    gc(XB - 0.03, E.y0, XB - 0.03, E.y1);
    gc(W, E.y1 - 0.03, XB, E.y1 - 0.03);
    gc(W, E.y0 + 0.03, XB, E.y0 + 0.03);

    // cobertura: laje, platibanda, reservatório
    const cob = this.gCobertura, top = 2 * PE;
    cob.add(box(0, XB, E.y0, E.y1, top - LAJE, top, MAT.laje));
    const pl = E.platibanda;
    cob.add(box(0, XB, E.y0, E.y0 + 0.15, top, pl, MAT.paredeExt));
    cob.add(box(0, XB, E.y1 - 0.15, E.y1, top, pl, MAT.paredeExt));
    cob.add(box(0, 0.15, E.y0, E.y1, top, pl, MAT.paredeExt));
    cob.add(box(XB - 0.15, XB, E.y0, E.y1, top, pl, MAT.paredeExt));
    const [rx0, rx1, ry0, ry1, rtop] = E.reservatorio;
    cob.add(box(rx0, rx1, ry0, ry1, top, rtop, MAT.reservatorio));
    this.aplicarEstado();
  }

  aplicarEstado() {
    const e = this.estado;
    this.gSuperior.visible = e.superior;
    this.gCobertura.visible = e.cobertura && e.superior;
    this.muros.visible = e.muros;
    this.vizinhos.visible = e.vizinhos;
    const off = e.explodir ? 3.2 : 0;
    this.gSuperior.position.y = off;
    this.gCobertura.position.y = off * 2;
    // CSS2DRenderer reaplica style.display a cada quadro a partir de object.visible
    const vis = (grp, v) => grp.traverse((o) => { if (o.isCSS2DObject) o.visible = v; });
    vis(this.gTerreo, e.rotulos);
    vis(this.gSuperior, e.rotulos && e.superior);
    this.renderer.shadowMap.needsUpdate = true;
  }

  set(k, v) { this.estado[k] = v; this.aplicarEstado(); }

  // ---------- sol
  setSol(data, hora) {
    this.data = data; this.hora = hora;
    const { lat, lon, az_cima } = this.m.lote;
    const { az, el } = posicaoSolar(data, hora, lat, lon);
    const a = (az - az_cima) * Math.PI / 180, e = Math.max(el, 0.5) * Math.PI / 180;
    const dx = Math.sin(a) * Math.cos(e), dy = Math.cos(a) * Math.cos(e), dz = Math.sin(e);
    this.sol.position.set(4.5 + dx * 60, dz * 60, -13.5 - dy * 60);
    const dia = el > 0;
    this.sol.intensity = dia ? 0.6 + 2.2 * Math.min(1, el / 25) : 0;
    this.sol.color.setHSL(0.1, 0.6 + 0.3 * (1 - Math.min(1, el / 30)), 0.85);
    this.hemi.intensity = dia ? 0.55 + 0.45 * Math.min(1, el / 30) : 0.35;
    this.renderer.shadowMap.needsUpdate = true;
    return { az, el };
  }

  // ---------- câmera
  setVista(nome, animar = true) {
    const V = {
      '3d': [[24, 17, 11], [4.2, 2.0, -12.5]],
      fachada: [[4.5, 2.6, 21], [4.5, 3.0, -5]],
      lateral: [[31, 5, -13.5], [4.5, 3, -13.5]],
      fundos: [[-10, 13, -42], [4.5, 2, -13.5]],
      topo: [[4.5, 46, -13.4], [4.5, 0, -13.5]],
    }[nome];
    const pos = new THREE.Vector3(...V[0]), tgt = new THREE.Vector3(...V[1]);
    this.vista = nome;
    this.onVista?.(nome);
    if (!animar) { this.camera.position.copy(pos); this.controls.target.copy(tgt); this.controls.update(); return; }
    this.tween = { t0: performance.now(), p0: this.camera.position.clone(), q0: this.controls.target.clone(), p1: pos, q1: tgt };
  }

  passoTween() {
    const T = this.tween, k = Math.min(1, (performance.now() - T.t0) / 900);
    const s = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    this.camera.position.lerpVectors(T.p0, T.p1, s);
    this.controls.target.lerpVectors(T.q0, T.q1, s);
    if (k >= 1) this.tween = null;
  }
}
