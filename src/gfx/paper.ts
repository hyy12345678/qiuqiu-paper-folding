import * as THREE from 'three';

/**
 * ---------------------------------------------------------------
 * 《耀西的手工世界》风格程序化材质与贴图系统
 * 核心法则（材质分工 + 真实微缩手工触感）：
 * 1. 场景地台 = 硬质手工材料：瓦楞纸板（纤维+瓦楞凹凸）、瓦楞波纹切面、和纸胶带、木质冰棒棍
 * 2. 角色与草皮 = 软绒材料：高密度纤维毛毡 + MeshPhysicalMaterial sheen 绒毛边缘光
 * 3. 收集品 = 贵重光亮材料：Clearcoat 光泽糖果/珐琅塑料 + 环境反射
 * 4. 纸张背面 = 露出灰纸板/牛皮纸 + 浅蓝铅笔草稿网格 + 胶带痕
 * ---------------------------------------------------------------
 */

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 暖光手工工作室程序化环境贴图（让光泽收集品、瓶盖、纽扣呈现真实玩具高光反射） */
export function createStudioEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xdaf0ff);

  // 顶部暖白台灯柔光箱
  const topLight = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff7e6, side: THREE.DoubleSide }),
  );
  topLight.position.set(2, 8, 3);
  topLight.rotation.x = Math.PI / 2;
  envScene.add(topLight);

  // 左侧天窗冷暖柔光
  const leftWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 10),
    new THREE.MeshBasicMaterial({ color: 0xdff5ff, side: THREE.DoubleSide }),
  );
  leftWindow.position.set(-10, 3, 2);
  leftWindow.rotation.y = Math.PI / 2;
  envScene.add(leftWindow);

  // 右侧暖黄台灯反射板
  const rightBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe4b8, side: THREE.DoubleSide }),
  );
  rightBounce.position.set(10, 2, 2);
  rightBounce.rotation.y = -Math.PI / 2;
  envScene.add(rightBounce);

  // 底部暖木桌漫反射
  const deskFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshBasicMaterial({ color: 0xd4ad7a, side: THREE.DoubleSide }),
  );
  deskFloor.position.set(0, -6, 0);
  deskFloor.rotation.x = -Math.PI / 2;
  envScene.add(deskFloor);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  envScene.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if (m.material) (m.material as THREE.Material).dispose();
  });
  return rt.texture;
}

/** 柔和折痕 + 细腻纸纤维法线贴图（光扫过时折痕呈现柔和纸面转折） */
let foldTex: THREE.CanvasTexture | null = null;
export function foldNormalTexture(): THREE.CanvasTexture {
  if (foldTex) return foldTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const rand = seededRandom(101);
  g.fillStyle = 'rgb(128,128,255)';
  g.fillRect(0, 0, 256, 256);

  // 柔和微粒纸面肌理
  for (let i = 0; i < 1800; i++) {
    const rx = 128 + ((rand() - 0.5) * 22) | 0;
    const ry = 128 + ((rand() - 0.5) * 22) | 0;
    g.fillStyle = `rgba(${rx},${ry},255,0.28)`;
    g.fillRect(rand() * 256, rand() * 256, 2 + rand() * 3, 1 + rand() * 2);
  }

  // 柔和折痕（渐变坡面，避免硬像素锯齿）
  const softCrease = (pos: number, vertical: boolean) => {
    const grad = vertical
      ? g.createLinearGradient(pos - 6, 0, pos + 6, 0)
      : g.createLinearGradient(0, pos - 6, 0, pos + 6);
    grad.addColorStop(0, 'rgba(128,128,255,0)');
    grad.addColorStop(0.35, vertical ? 'rgba(96,128,255,0.55)' : 'rgba(128,96,255,0.55)');
    grad.addColorStop(0.5, 'rgba(128,128,255,0.2)');
    grad.addColorStop(0.65, vertical ? 'rgba(162,128,255,0.55)' : 'rgba(128,162,255,0.55)');
    grad.addColorStop(1, 'rgba(128,128,255,0)');
    g.fillStyle = grad;
    if (vertical) g.fillRect(pos - 6, 0, 12, 256);
    else g.fillRect(0, pos - 6, 256, 12);
  };
  softCrease(64, true);
  softCrease(182, true);
  softCrease(112, false);

  foldTex = new THREE.CanvasTexture(c);
  foldTex.wrapS = foldTex.wrapT = THREE.RepeatWrapping;
  return foldTex;
}

/** 高细节瓦楞纸板漫反射贴图（纸浆纤维 + 再生纸斑点 + 柔和瓦楞肋条明暗） */
let corrTex: THREE.CanvasTexture | null = null;
export function corrugatedTexture(): THREE.CanvasTexture {
  if (corrTex) return corrTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const rand = seededRandom(202);

  g.fillStyle = '#faf6ee';
  g.fillRect(0, 0, 256, 256);

  // 柔和正弦瓦楞肋条（每 16px 一道肋）
  for (let x = 0; x < 256; x++) {
    const wave = Math.sin((x / 16) * Math.PI * 2);
    if (wave > 0) {
      g.fillStyle = `rgba(255,252,244,${wave * 0.14})`;
    } else {
      g.fillStyle = `rgba(92,62,28,${-wave * 0.14})`;
    }
    g.fillRect(x, 0, 1, 256);
  }

  // 横向纸浆纤维细丝
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const len = 4 + rand() * 14;
    const dark = rand() > 0.35;
    g.strokeStyle = dark
      ? `rgba(110,78,42,${0.03 + rand() * 0.06})`
      : `rgba(255,250,238,${0.08 + rand() * 0.12})`;
    g.lineWidth = 0.8 + rand() * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + len, y + (rand() - 0.5) * 2.5);
    g.stroke();
  }

  // 再生牛皮纸微粒小斑点
  for (let i = 0; i < 240; i++) {
    g.fillStyle = `rgba(88,58,28,${0.08 + rand() * 0.12})`;
    g.fillRect(rand() * 256, rand() * 256, 1.5 + rand() * 2, 1.5 + rand() * 2);
  }

  corrTex = new THREE.CanvasTexture(c);
  corrTex.colorSpace = THREE.SRGBColorSpace;
  corrTex.wrapS = corrTex.wrapT = THREE.RepeatWrapping;
  return corrTex;
}

/** 瓦楞纸板配套凹凸贴图（让台灯主光在瓦楞肋条上扫出立体受光面） */
let corrBumpTex: THREE.CanvasTexture | null = null;
export function corrugatedBumpTexture(): THREE.CanvasTexture {
  if (corrBumpTex) return corrBumpTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const rand = seededRandom(203);
  for (let x = 0; x < 256; x++) {
    const v = Math.round(128 + Math.sin((x / 16) * Math.PI * 2) * 58);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(x, 0, 1, 256);
  }
  for (let i = 0; i < 900; i++) {
    const v = Math.round(100 + rand() * 60);
    g.fillStyle = `rgba(${v},${v},${v},0.22)`;
    g.fillRect(rand() * 256, rand() * 256, 4 + rand() * 8, 1.5);
  }
  corrBumpTex = new THREE.CanvasTexture(c);
  corrBumpTex.wrapS = corrBumpTex.wrapT = THREE.RepeatWrapping;
  return corrBumpTex;
}

export function corrugatedClone(w: number, h: number): THREE.CanvasTexture {
  const t = corrugatedTexture().clone();
  t.needsUpdate = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(Math.max(1, w / 1.8), Math.max(1, h / 1.8));
  return t;
}

export function corrugatedBumpClone(w: number, h: number): THREE.CanvasTexture {
  const t = corrugatedBumpTexture().clone();
  t.needsUpdate = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(Math.max(1, w / 1.8), Math.max(1, h / 1.8));
  return t;
}

/** 瓦楞纸板切面纹理（招牌 S 形波浪夹心孔洞！） */
let corrEdgeTex: THREE.CanvasTexture | null = null;
export function corrugatedEdgeTexture(): THREE.CanvasTexture {
  if (corrEdgeTex) return corrEdgeTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;

  // 外层上下两层牛皮面纸
  g.fillStyle = '#d9b37c';
  g.fillRect(0, 0, 256, 64);

  // 中间暗腔背景
  g.fillStyle = '#6e4d29';
  g.fillRect(0, 10, 256, 44);

  // 中间 S 形波浪芯纸
  g.strokeStyle = '#c89b60';
  g.lineWidth = 7;
  g.beginPath();
  for (let x = 0; x <= 256; x += 2) {
    const y = 32 + Math.sin((x / 24) * Math.PI * 2) * 18;
    if (x === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();

  // 上下面纸亮边
  g.fillStyle = '#e8caa0';
  g.fillRect(0, 0, 256, 10);
  g.fillRect(0, 54, 256, 10);

  corrEdgeTex = new THREE.CanvasTexture(c);
  corrEdgeTex.colorSpace = THREE.SRGBColorSpace;
  corrEdgeTex.wrapS = corrEdgeTex.wrapT = THREE.RepeatWrapping;
  return corrEdgeTex;
}

/** 纸张背面纹理（翻面找宝用：灰白/牛皮背面 + 浅蓝铅笔方格草稿线 + 胶痕） */
let backBoardTex: THREE.CanvasTexture | null = null;
export function backCardboardTexture(): THREE.CanvasTexture {
  if (backBoardTex) return backBoardTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const rand = seededRandom(303);

  g.fillStyle = '#ebe7dc';
  g.fillRect(0, 0, 256, 256);

  // 纸浆斑驳
  for (let i = 0; i < 900; i++) {
    g.fillStyle = rand() > 0.5 ? 'rgba(130,120,105,0.06)' : 'rgba(255,255,255,0.12)';
    g.fillRect(rand() * 256, rand() * 256, 3 + rand() * 6, 2);
  }

  // 浅蓝色铅笔草稿方格线
  g.strokeStyle = 'rgba(98, 148, 198, 0.28)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 256; i += 32) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 256);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(256, i);
    g.stroke();
  }

  // 铅笔手绘对角辅助虚线
  g.setLineDash([8, 6]);
  g.strokeStyle = 'rgba(110, 125, 145, 0.22)';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(256, 256);
  g.stroke();
  g.setLineDash([]);

  backBoardTex = new THREE.CanvasTexture(c);
  backBoardTex.colorSpace = THREE.SRGBColorSpace;
  backBoardTex.wrapS = backBoardTex.wrapT = THREE.RepeatWrapping;
  return backBoardTex;
}

export function backCardboardClone(w: number, h: number): THREE.CanvasTexture {
  const t = backCardboardTexture().clone();
  t.needsUpdate = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(Math.max(1, w / 2.2), Math.max(1, h / 2.2));
  return t;
}

/** 高密度毛毡纤维漫反射贴图 */
let feltTex: THREE.CanvasTexture | null = null;
export function feltTexture(): THREE.CanvasTexture {
  if (feltTex) return feltTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const rand = seededRandom(404);

  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 256, 256);

  // 柔和织物斑驳底色
  for (let i = 0; i < 120; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 8 + rand() * 18;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, rand() > 0.5 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.08)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // 2800 根细密毛毡绒毛短纤维
  for (let i = 0; i < 2800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const a = rand() * Math.PI * 2;
    const len = 3 + rand() * 7;
    const isLight = rand() > 0.58;
    g.strokeStyle = isLight
      ? `rgba(255,255,255,${0.16 + rand() * 0.22})`
      : `rgba(35,28,18,${0.05 + rand() * 0.09})`;
    g.lineWidth = 0.8 + rand() * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(
      x + Math.cos(a + 0.35) * len * 0.5,
      y + Math.sin(a + 0.35) * len * 0.5,
      x + Math.cos(a) * len,
      y + Math.sin(a) * len,
    );
    g.stroke();
  }

  feltTex = new THREE.CanvasTexture(c);
  feltTex.colorSpace = THREE.SRGBColorSpace;
  feltTex.wrapS = feltTex.wrapT = THREE.RepeatWrapping;
  return feltTex;
}

/** 毛毡凹凸贴图 */
let feltBumpTex: THREE.CanvasTexture | null = null;
export function feltBumpTexture(): THREE.CanvasTexture {
  if (feltBumpTex) return feltBumpTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const rand = seededRandom(405);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const a = rand() * Math.PI * 2;
    const len = 3 + rand() * 6;
    const v = rand() > 0.5 ? 210 : 65;
    g.strokeStyle = `rgba(${v},${v},${v},0.4)`;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  feltBumpTex = new THREE.CanvasTexture(c);
  feltBumpTex.wrapS = feltBumpTex.wrapT = THREE.RepeatWrapping;
  return feltBumpTex;
}

export function feltClone(rx = 2, ry = 2): THREE.CanvasTexture {
  const t = feltTexture().clone();
  t.needsUpdate = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}

export function feltBumpClone(rx = 2, ry = 2): THREE.CanvasTexture {
  const t = feltBumpTexture().clone();
  t.needsUpdate = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}

/** 冰棒棍 / 手工木棒纹理 */
let woodTex: THREE.CanvasTexture | null = null;
export function woodStickTexture(): THREE.CanvasTexture {
  if (woodTex) return woodTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d')!;
  const rand = seededRandom(505);
  g.fillStyle = '#e7c896';
  g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 60; i++) {
    const x = rand() * 128;
    g.strokeStyle = `rgba(150,104,54,${0.06 + rand() * 0.1})`;
    g.lineWidth = 1 + rand() * 2.5;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + (rand() - 0.5) * 8, 85, x + (rand() - 0.5) * 8, 170, x, 256);
    g.stroke();
  }
  woodTex = new THREE.CanvasTexture(c);
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  return woodTex;
}

export function woodStickMaterial(tint = 0xffffff): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: tint,
    map: woodStickTexture(),
    roughness: 0.78,
    metalness: 0,
  });
}

/** 半透明和纸胶带 / 美纹纸胶带材质（手工世界的标志性粘合元素） */
export function washiTapeMaterial(
  baseHex = '#f7ebd0',
  stripeHex?: string,
): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d')!;
  const rand = seededRandom(606);

  g.fillStyle = baseHex;
  g.fillRect(0, 0, 128, 64);

  if (stripeHex) {
    g.fillStyle = stripeHex;
    for (let x = -64; x < 192; x += 22) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 10, 0);
      g.lineTo(x - 12, 64);
      g.lineTo(x - 22, 64);
      g.closePath();
      g.fill();
    }
  }

  // 美纹纸细微褶皱
  for (let i = 0; i < 160; i++) {
    g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(120,95,60,0.06)';
    g.fillRect(rand() * 128, rand() * 64, 2 + rand() * 10, 1.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.62,
    metalness: 0,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });
}

export interface PaperOpts {
  transparent?: boolean;
  opacity?: number;
  normalScale?: number;
  repeatX?: number;
  repeatY?: number;
}

/** 软绒毛毡材质（角色与草皮专用：MeshPhysicalMaterial + sheen 绒毛边缘柔光） */
export function feltMaterial(
  color: THREE.ColorRepresentation,
  opts: PaperOpts = {},
): THREE.MeshPhysicalMaterial {
  const base = new THREE.Color(color);
  const sheenCol = base.clone().lerp(new THREE.Color(0xffffff), 0.55);
  const rx = opts.repeatX ?? 2.2;
  const ry = opts.repeatY ?? 2.2;
  return new THREE.MeshPhysicalMaterial({
    color: base,
    map: feltClone(rx, ry),
    bumpMap: feltBumpClone(rx, ry),
    bumpScale: 0.032,
    roughness: 0.94,
    metalness: 0,
    sheen: 0.85,
    sheenRoughness: 0.7,
    sheenColor: sheenCol,
    side: THREE.DoubleSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

/** 光亮“贵重”玩具/珐琅材质（收集品、瓶盖、终点徽章专用：clearcoat 镜面高光） */
export function shinyMaterial(
  color: THREE.ColorRepresentation,
  opts: { transparent?: boolean; opacity?: number } = {},
): THREE.MeshPhysicalMaterial {
  const col = new THREE.Color(color);
  return new THREE.MeshPhysicalMaterial({
    color: col,
    roughness: 0.2,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    emissive: col.clone().multiplyScalar(0.14),
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

/** 统一厚卡纸 / 折纸材质（双面、细腻纸肌理、柔和折痕法线） */
export function paperMaterial(
  color: THREE.ColorRepresentation,
  opts: PaperOpts = {},
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.86,
    metalness: 0,
    side: THREE.DoubleSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
  m.normalMap = foldNormalTexture();
  const ns = opts.normalScale ?? 0.32;
  m.normalScale = new THREE.Vector2(ns, ns);
  return m;
}

/** 柔和渐变贴纸阴影贴图（羽化边缘，替代硬边圆形） */
let blobShadowTex: THREE.CanvasTexture | null = null;
export function softShadowTexture(): THREE.CanvasTexture {
  if (blobShadowTex) return blobShadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(58, 40, 18, 0.55)');
  grad.addColorStop(0.55, 'rgba(58, 40, 18, 0.22)');
  grad.addColorStop(1, 'rgba(58, 40, 18, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  blobShadowTex = new THREE.CanvasTexture(c);
  return blobShadowTex;
}

/**
 * Art spike #2：可折叠手工纸卡。
 * 正面为温暖卡纸+折痕阴影，背面为铅笔方格草稿纸，演示对折的真实纸张观感。
 */
export class FoldCard {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;

  constructor(color = '#fff8e8') {
    const geo = new THREE.PlaneGeometry(2.4, 1.7, 32, 1);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uFold: { value: 0 },
        uColor: { value: new THREE.Color(color) },
        uEdge: { value: new THREE.Color('#c8b694') },
        uBack: { value: new THREE.Color('#dfd7c4') },
      },
      vertexShader: /* glsl */ `
        uniform float uFold;
        varying vec2 vUv;
        varying float vX;
        void main() {
          vec3 p = position;
          float a = uFold * 3.14159265;
          if (p.x > 0.0) {
            p = vec3(p.x * cos(a), p.y, p.x * sin(a));
          }
          vUv = uv;
          vX = position.x;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform vec3 uEdge;
        uniform vec3 uBack;
        varying vec2 vUv;
        varying float vX;
        void main() {
          vec3 c = gl_FrontFacing ? uColor : uBack;
          // 背面淡蓝铅笔方格线
          if (!gl_FrontFacing) {
            vec2 grid = abs(fract(vUv * vec2(12.0, 8.0) - 0.5) - 0.5);
            float line = 1.0 - smoothstep(0.02, 0.05, min(grid.x, grid.y));
            c = mix(c, vec3(0.45, 0.62, 0.78), line * 0.28);
          } else {
            // 正面边缘白色裁纸边框感
            float border = step(0.04, vUv.x) * step(vUv.x, 0.96) * step(0.05, vUv.y) * step(vUv.y, 0.95);
            c = mix(vec3(1.0, 0.99, 0.96), c, border);
          }
          // 中间折痕处柔暗（AO 感）
          float crease = smoothstep(0.28, 0.0, abs(vX));
          c = mix(c, uEdge, crease * 0.42);
          gl_FragColor = vec4(c, 1.0);
        }
      `,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
  }

  set fold(t: number) {
    this.mat.uniforms.uFold.value = Math.max(0, Math.min(1, t));
  }
  get fold(): number {
    return this.mat.uniforms.uFold.value as number;
  }
}
