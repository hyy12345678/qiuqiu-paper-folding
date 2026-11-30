import * as THREE from 'three';
import { COLORS } from '../config';
import { paperMaterial } from './paper';

/** 灰盒实体外观（低模 + 纸材质词表），逻辑坐标由 game 管理 */

export function makePlatform(w: number, h: number, back: boolean): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, 1.2);
  const color = back ? COLORS.groundBack : COLORS.groundFront;
  const mat = paperMaterial(color, { transparent: true, opacity: 1 });
  return new THREE.Mesh(geo, mat);
}

export function makeStar(): THREE.Mesh {
  const shape = new THREE.Shape();
  const R = 0.3;
  const r = 0.13;
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? R : r;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
  const mat = paperMaterial(COLORS.star, { transparent: true, normalScale: 0.2 });
  return new THREE.Mesh(geo, mat);
}

export function makeFlower(): THREE.Group {
  const g = new THREE.Group();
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
    paperMaterial(0xd9d0b8, { transparent: true }),
  );
  top.position.set(0.06, 0.42, 0.04);
  top.rotation.y = 0.35;
  g.add(base, top);
  return g;
}

/** 终点折纸门 */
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
  const door = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }),
    paperMaterial(COLORS.goal, { transparent: true }),
  );
  door.position.set(0, 0, -0.06);
  const star = makeStar();
  star.scale.setScalar(0.55);
  star.position.set(0, 0.62, 0.12);
  g.add(door, star);
  return g;
}

/** 折痕点标记：红色折线 + 悬浮钻石（靠近时 HUD 再给大红按钮） */
export function makeFoldMarker(type: 'flip' | 'fold'): THREE.Group {
  const g = new THREE.Group();
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(0.07, type === 'fold' ? 4.2 : 3.2),
    new THREE.MeshBasicMaterial({ color: COLORS.foldLine, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
  );
  line.position.y = type === 'fold' ? 2.1 : 1.6;
  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.2, 0),
    paperMaterial(COLORS.foldLine, { transparent: true }),
  );
  diamond.position.y = type === 'fold' ? 4.6 : 3.6;
  g.add(line, diamond);
  g.userData.diamond = diamond;
  return g;
}
