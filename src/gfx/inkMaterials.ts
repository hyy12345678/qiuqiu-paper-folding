import * as THREE from 'three';

/**
 * 水墨折纸 × 任天堂卡通材质系统
 * 核心视觉语言：
 * 1. 宣纸基底与水墨笔触贴图（程序化高细腻纤维 + 淡墨晕染 + 折痕暗线）
 * 2. 明快 4 阶任天堂卡通赛璐璐 Toon 光照梯级（保证色彩清透、绝不发灰脏乱）
 * 3. 双重墨线勾边：有机卡通角色用反向法线墨线壳（Inverted-Hull），折纸地形/建筑用锐利折痕线（EdgesGeometry）
 */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cachedToonRamp: THREE.DataTexture | null = null;
/** 4阶柔和任天堂水墨赛璐璐光照渐变贴图 */
export function getInkToonRamp(): THREE.DataTexture {
  if (cachedToonRamp) return cachedToonRamp;
  // Bright, crisp Nintendo-style cel ramp (keeps shadows lively, never muddy black)
  const values = [140, 198, 236, 255];
  const data = new Uint8Array(values.length * 4);
  for (let i = 0; i < values.length; i++) {
    data[i * 4 + 0] = values[i];
    data[i * 4 + 1] = values[i];
    data[i * 4 + 2] = values[i];
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, values.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonRamp = tex;
  return tex;
}

const textureCache = new Map<string, THREE.CanvasTexture>();

/** 程序化宣纸肌理 + 细腻水墨折痕纹理 */
export function getXuanPaperTexture(
  variant: 'cream' | 'meadow' | 'inkCliff' | 'wood' | 'vermilion' | 'gold' | 'stone',
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const key = `${variant}_${repeatX}_${repeatY}`;
  const hit = textureCache.get(key);
  if (hit) return hit;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(variant.length * 1337 + variant.charCodeAt(0) * 97);

  // Clean bright base (color tint is applied by material.color so texture stays versatile)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  if (variant === 'meadow') {
    // Soft ink-wash dappled jade-grass brushstrokes on Xuan paper
    for (let i = 0; i < 42; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 14 + rand() * 34;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      const bright = rand() > 0.45;
      grad.addColorStop(0, bright ? 'rgba(255,255,235,0.22)' : 'rgba(30,72,62,0.13)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle folded paper grid lines (like origami crease squares)
    ctx.strokeStyle = 'rgba(24, 52, 46, 0.12)';
    ctx.lineWidth = 1.5;
    for (let p = 64; p < size; p += 64) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    // Delicate ink grass tufts
    ctx.strokeStyle = 'rgba(22, 64, 52, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 36; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 6);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 3, gy - 7);
      ctx.stroke();
    }
  } else if (variant === 'inkCliff') {
    // Ink-wash rocky paper facets with calligraphy dry-brush (飞白) strokes
    for (let i = 0; i < 28; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 18 + rand() * 44;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, rand() > 0.5 ? 'rgba(28,36,46,0.16)' : 'rgba(255,250,238,0.16)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Diagonal origami valley/mountain crease lines
    ctx.strokeStyle = 'rgba(25, 32, 40, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(size, size);
    ctx.moveTo(size, 0);
    ctx.lineTo(0, size);
    ctx.stroke();
  } else if (variant === 'wood') {
    // Lacquered timber / warm Xuan bamboo slats
    ctx.strokeStyle = 'rgba(72, 42, 22, 0.14)';
    ctx.lineWidth = 2;
    for (let y = 16; y < size; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(92,56,28,${0.04 + rand() * 0.06})`;
      ctx.fillRect(rand() * size, rand() * size, 24 + rand() * 48, 2);
    }
  } else if (variant === 'stone') {
    // Pale celadon-ink carved courtyard tiles
    ctx.strokeStyle = 'rgba(30, 44, 52, 0.18)';
    ctx.lineWidth = 2;
    for (let p = 0; p <= size; p += 64) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    for (let i = 0; i < 20; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 16 + rand() * 30;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, 'rgba(36,48,58,0.09)');
      g.addColorStop(1, 'rgba(36,48,58,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'gold') {
    // Gold leaf paper foil shimmer flecks
    for (let i = 0; i < 50; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,252,220,0.34)' : 'rgba(184,116,18,0.18)';
      ctx.beginPath();
      const x = rand() * size;
      const y = rand() * size;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 8 + rand() * 14, y + rand() * 8);
      ctx.lineTo(x + 4, y + 10 + rand() * 12);
      ctx.closePath();
      ctx.fill();
    }
  } else if (variant === 'vermilion') {
    // Chinese vermilion seal ink grain (朱砂印泥质感)
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,244,230,0.16)' : 'rgba(110,16,12,0.12)';
      ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 5, 2 + rand() * 4);
    }
  }

  // Universal fine Xuan paper silk fibers on every texture!
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 260; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 11;
    const ang = rand() * Math.PI * 2;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(130, 114, 88, 0.08)' : 'rgba(255, 255, 248, 0.12)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  textureCache.set(key, tex);
  return tex;
}

/** 创建水墨折纸赛璐璐材质 */
export function inkToonMaterial(
  color: number,
  opts: {
    variant?: 'cream' | 'meadow' | 'inkCliff' | 'wood' | 'vermilion' | 'gold' | 'stone';
    repeatX?: number;
    repeatY?: number;
    emissive?: number;
    emissiveIntensity?: number;
    flatShading?: boolean;
    side?: THREE.Side;
    transparent?: boolean;
    opacity?: number;
  } = {},
): THREE.MeshToonMaterial {
  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap: getInkToonRamp(),
    map: opts.variant ? getXuanPaperTexture(opts.variant, opts.repeatX ?? 1, opts.repeatY ?? 1) : null,
    emissive: opts.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
  if (opts.flatShading) {
    // MeshToonMaterial supports flatShading via define/property
    (mat as unknown as { flatShading: boolean }).flatShading = true;
  }
  return mat;
}

const outlineMatCache = new Map<number, THREE.MeshBasicMaterial>();
function getOutlineMat(color: number): THREE.MeshBasicMaterial {
  let m = outlineMatCache.get(color);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color,
      side: THREE.BackSide,
    });
    outlineMatCache.set(color, m);
  }
  return m;
}

/** 为角色或卡通道具添加经典任天堂/水墨风格墨线描边（反向法线壳） */
export function addInkOutline(
  mesh: THREE.Mesh,
  thickness = 1.07,
  color = 0x1e252c,
): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, getOutlineMat(color));
  outline.scale.setScalar(thickness);
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return outline;
}

const edgeMatCache = new Map<string, THREE.LineBasicMaterial>();
function getEdgeMat(color: number, opacity: number): THREE.LineBasicMaterial {
  const key = `${color}_${opacity}`;
  let m = edgeMatCache.get(key);
  if (!m) {
    m = new THREE.LineBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
    });
    edgeMatCache.set(key, m);
  }
  return m;
}

/** 为折纸多面体/平台添加清晰锐利的水墨折痕描边线 */
export function addFoldEdges(
  mesh: THREE.Mesh,
  thresholdAngle = 22,
  color = 0x243038,
  opacity = 0.72,
): THREE.LineSegments {
  const geo = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const lines = new THREE.LineSegments(geo, getEdgeMat(color, opacity));
  lines.scale.setScalar(1.002);
  mesh.add(lines);
  return lines;
}

/** 生成水墨圆晕落点影贴图（马力欧3D大陆精准判断落点的灵魂） */
let dropShadowTex: THREE.CanvasTexture | null = null;
export function getInkShadowTexture(): THREE.CanvasTexture {
  if (dropShadowTex) return dropShadowTex;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);

  // Soft ink center disc
  const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.08, s / 2, s / 2, s * 0.44);
  g.addColorStop(0, 'rgba(22, 28, 34, 0.62)');
  g.addColorStop(0.75, 'rgba(22, 28, 34, 0.42)');
  g.addColorStop(1, 'rgba(22, 28, 34, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.44, 0, Math.PI * 2);
  ctx.fill();

  // Crisp subtle brush ring for 3D depth readability
  ctx.strokeStyle = 'rgba(22, 28, 34, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.36, 0, Math.PI * 2);
  ctx.stroke();

  dropShadowTex = new THREE.CanvasTexture(c);
  dropShadowTex.colorSpace = THREE.SRGBColorSpace;
  return dropShadowTex;
}

/** 生成朱印问号箱图案贴图（正反四面：折纸框 + 朱砂/金色“？”纹章） */
let qBlockTex: THREE.CanvasTexture | null = null;
export function getQuestionBlockTexture(): THREE.CanvasTexture {
  if (qBlockTex) return qBlockTex;
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  // Warm gold-leaf paper background
  const g = ctx.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, '#ffd966');
  g.addColorStop(1, '#efb134');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Crisp ink frame + corner seal motifs
  ctx.strokeStyle = '#3c2414';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, s - 24, s - 24);

  // Inner vermilion paper border
  ctx.strokeStyle = '#d93d32';
  ctx.lineWidth = 5;
  ctx.strokeRect(26, 26, s - 52, s - 52);

  // Corner origami fold dots
  ctx.fillStyle = '#3c2414';
  for (const [cx, cy] of [
    [40, 40],
    [s - 40, 40],
    [40, s - 40],
    [s - 40, s - 40],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bold Nintendo-style '?' with ink shadow
  ctx.font = '900 148px "PingFang SC", "Hiragino Sans GB", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#3c2414';
  ctx.fillText('?', s / 2 + 6, s / 2 + 12);
  ctx.fillStyle = '#fff9e8';
  ctx.fillText('?', s / 2, s / 2 + 6);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#3c2414';
  ctx.strokeText('?', s / 2, s / 2 + 6);

  qBlockTex = new THREE.CanvasTexture(c);
  qBlockTex.colorSpace = THREE.SRGBColorSpace;
  return qBlockTex;
}

/** 已顶空的墨木纸箱贴图 */
let usedBlockTex: THREE.CanvasTexture | null = null;
export function getUsedBlockTexture(): THREE.CanvasTexture {
  if (usedBlockTex) return usedBlockTex;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b49e7e';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#4e3c2a';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, s - 16, s - 16);
  ctx.strokeStyle = 'rgba(78,60,42,0.38)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(16, 16);
  ctx.lineTo(s - 16, s - 16);
  ctx.moveTo(s - 16, 16);
  ctx.lineTo(16, s - 16);
  ctx.stroke();

  usedBlockTex = new THREE.CanvasTexture(c);
  usedBlockTex.colorSpace = THREE.SRGBColorSpace;
  return usedBlockTex;
}

/** 朱砂印章纹理（用于折纸机关开关顶部与通关旗帜） */
let sealStampTex: THREE.CanvasTexture | null = null;
export function getSealStampTexture(): THREE.CanvasTexture {
  if (sealStampTex) return sealStampTex;
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e03e32';
  ctx.fillRect(0, 0, s, s);

  // Carved white seal border
  ctx.strokeStyle = '#fff5e4';
  ctx.lineWidth = 12;
  ctx.strokeRect(20, 20, s - 40, s - 40);

  // Stylized origami star/fold glyph inside seal
  ctx.strokeStyle = '#fff5e4';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 74 : 30;
    const px = s / 2 + Math.cos(ang) * r;
    const py = s / 2 + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Subtle paper stamp distress
  const rand = mulberry32(4242);
  ctx.fillStyle = 'rgba(255, 245, 228, 0.18)';
  for (let i = 0; i < 90; i++) {
    ctx.fillRect(rand() * s, rand() * s, 3 + rand() * 5, 2 + rand() * 4);
  }

  sealStampTex = new THREE.CanvasTexture(c);
  sealStampTex.colorSpace = THREE.SRGBColorSpace;
  return sealStampTex;
}
