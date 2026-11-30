import * as THREE from 'three';
import { COLORS } from '../config';
import { paperMaterial } from './paper';

/** 灰盒→美术版实体：草地顶平台（卡纸侧面 + 草皮顶 + 小草）、贴纸描边收集品 */

export interface PlatformTint {
  grass: number;
  dirt: number;
}

export function makePlatform(w: number, h: number, tint: PlatformTint): THREE.Group {
  const g = new THREE.Group();
  // 卡纸主体
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 1.2),
    paperMaterial(tint.dirt, { transparent: true }),
  );
  g.add(base);
  // 草皮顶（略宽于主体 = 纸的“盖贴”，顶面与碰撞顶对齐）
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.16, 0.2, 1.34),
    paperMaterial(tint.grass, { transparent: true, normalScale: 0.5 }),
  );
  slab.position.y = h / 2 - 0.1;
  g.add(slab);
  // 小草簇
  const tuftGeo = new THREE.ConeGeometry(0.06, 0.18, 4);
  const tuftMat = paperMaterial(new THREE.Color(tint.grass).offsetHSL(0, 0.1, -0.12), { transparent: true });
  const count = Math.max(1, Math.floor(w / 1.4));
  for (let i = 0; i < count; i++) {
    const t = new THREE.Mesh(tuftGeo, tuftMat);
    t.position.set((Math.random() - 0.5) * (w - 0.4), h / 2 + 0.06, (Math.random() - 0.5) * 0.9);
    t.rotation.z = (Math.random() - 0.5) * 0.5;
    g.add(t);
  }
  return g;
}

function starShape(R: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? R : r;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function starMesh(R: number, r: number, color: number, normalScale = 0.2): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.ExtrudeGeometry(starShape(R, r), { depth: 0.1, bevelEnabled: false }),
    paperMaterial(color, { transparent: true, normalScale }),
  );
}

/** 贴纸风：白描边 + 红星 */
export function makeStar(): THREE.Group {
  const g = new THREE.Group();
  const outline = starMesh(0.38, 0.165, 0xffffff, 0);
  outline.position.z = -0.06;
  const star = starMesh(0.3, 0.13, COLORS.star);
  star.position.z = 0.02;
  g.add(outline, star);
  return g;
}

export function makeFlower(): THREE.Group {
  const g = new THREE.Group();
  // 白描边底
  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 20),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }),
  );
  halo.position.z = -0.06;
  g.add(halo);
  const petalGeo = new THREE.CircleGeometry(0.2, 12);
  const petalMat = paperMaterial(COLORS.flowerPetal, { transparent: true });
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(petalGeo, petalMat);
    const a = (i / 5) * Math.PI * 2;
    p.position.set(Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0);
    g.add(p);
  }
  const core = new THREE.Mesh(
    new THREE.CircleGeometry(0.13, 12),
    paperMaterial(COLORS.flowerCore, { transparent: true }),
  );
  core.position.z = 0.01;
  g.add(core);
  return g;
}

/** 彩纸卷筒（吞卷补纸团） */
export function makePile(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.34, 0.6),
    paperMaterial(COLORS.pile, { transparent: true }),
  );
  base.position.y = 0.17;
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.2, 0.34),
    paperMaterial(0xf3c8d8, { transparent: true }),
  );
  top.position.set(0.06, 0.42, 0.04);
  top.rotation.y = 0.35;
  g.add(base, top);
  return g;
}

/** 终点折纸门（贴纸描边 + 门上小星） */
export function makeGoal(): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const w = 0.8;
  const h = 1.15;
  shape.moveTo(-w, 0);
  shape.lineTo(-w, h * 0.5);
  shape.absarc(0, h * 0.5, w, Math.PI, 0, false);
  shape.lineTo(w, 0);
  shape.closePath();
  const frame = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false }),
    paperMaterial(0xffffff, { transparent: true, normalScale: 0 }),
  );
  frame.position.set(0, 0, -0.08);
  frame.scale.setScalar(1.12);
  const door = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }),
    paperMaterial(COLORS.goal, { transparent: true }),
  );
  door.position.set(0, 0, -0.02);
  const star = makeStar();
  star.scale.setScalar(0.5);
  star.position.set(0, 0.62, 0.12);
  g.add(frame, door, star);
  return g;
}

/** 折痕点标记：红色虚线折痕 + 悬浮钻石 */
export function makeFoldMarker(type: 'flip' | 'fold'): THREE.Group {
  const g = new THREE.Group();
  const lineH = type === 'fold' ? 4.2 : 3.2;
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(0.09, lineH),
    new THREE.MeshBasicMaterial({ map: dashTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false }),
  );
  line.position.y = lineH / 2;
  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    paperMaterial(COLORS.foldLine, { transparent: true }),
  );
  diamond.position.y = type === 'fold' ? 4.6 : 3.6;
  g.add(line, diamond);
  g.userData.diamond = diamond;
  return g;
}

function dashTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 8, 128);
  for (let y = 0; y < 128; y += 26) {
    g.fillStyle = '#e5434b';
    g.fillRect(0, y, 8, 15);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.y = 3;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
