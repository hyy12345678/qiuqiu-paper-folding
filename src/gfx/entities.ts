import * as THREE from 'three';
import { COLORS } from '../config';
import {
  paperMaterial,
  corrugatedClone,
  corrugatedBumpClone,
  corrugatedEdgeTexture,
  backCardboardClone,
  feltMaterial,
  shinyMaterial,
  woodStickMaterial,
  washiTapeMaterial,
} from './paper';

/**
 * 《耀西的手工世界》风格手工实体系统：
 * - 瓦楞纸板地台 + 瓦楞波纹切面条 + 波浪裁边毛毡草皮 + 白色手缝虚线 + 美纹纸胶带贴角
 * - 真实微缩手工小道具：剪纸白边树、冰棒棍篱笆、带 X 缝线的四孔纽扣、压纹汽水瓶盖、纸牛奶盒、风车
 * - 贵重光亮收集品：立体折纸五角星（白边贴纸底）、多层笑脸手工纸花、麻绳捆扎彩纸卷
 * - 手工立体拱门终点（彩旗拉花 + 胶带固定 + 旋转折纸星）
 */

export interface PlatformTint {
  grass: number;
  dirt: number;
}

function seededRandom(seed: number): () => number {
  let s = (Math.floor(seed * 9301) ^ 0x5bd1e995) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 白色手缝针脚纹理（缝在毛毡草皮前缘） */
let stitchTex: THREE.CanvasTexture | null = null;
function stitchTexture(): THREE.CanvasTexture {
  if (stitchTex) return stitchTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 16;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 16);
  g.strokeStyle = 'rgba(255, 252, 240, 0.92)';
  g.lineWidth = 4;
  g.lineCap = 'round';
  for (let x = 6; x < 128; x += 22) {
    g.beginPath();
    g.moveTo(x, 8);
    g.lineTo(x + 12, 8);
    g.stroke();
  }
  stitchTex = new THREE.CanvasTexture(c);
  stitchTex.colorSpace = THREE.SRGBColorSpace;
  stitchTex.wrapS = THREE.RepeatWrapping;
  return stitchTex;
}

/** 笑脸纸花花蕊表情贴图（耀西微笑花同款温暖手工感） */
let flowerFaceTex: THREE.CanvasTexture | null = null;
function flowerFaceTexture(): THREE.CanvasTexture {
  if (flowerFaceTex) return flowerFaceTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffd94a';
  g.fillRect(0, 0, 128, 128);
  // 微笑圆眼
  g.fillStyle = '#3b2814';
  for (const cx of [44, 84]) {
    g.beginPath();
    g.ellipse(cx, 54, 7, 10, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(cx + 2.5, 50, 2.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3b2814';
  }
  // 腮红
  g.fillStyle = 'rgba(244, 118, 134, 0.65)';
  for (const cx of [28, 100]) {
    g.beginPath();
    g.ellipse(cx, 72, 9, 6, 0, 0, Math.PI * 2);
    g.fill();
  }
  // 甜甜笑嘴
  g.strokeStyle = '#3b2814';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(64, 68, 15, Math.PI * 0.16, Math.PI * 0.84);
  g.stroke();

  flowerFaceTex = new THREE.CanvasTexture(c);
  flowerFaceTex.colorSpace = THREE.SRGBColorSpace;
  return flowerFaceTex;
}

/** 波浪边毛毡草皮前裙形状 */
function scallopedSkirtGeometry(w: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const half = w / 2;
  const scallops = Math.max(3, Math.round(w * 2.2));
  const step = w / scallops;
  shape.moveTo(-half, 0.08);
  shape.lineTo(half, 0.08);
  shape.lineTo(half, -0.05);
  for (let i = scallops; i > 0; i--) {
    const x1 = -half + i * step;
    const x0 = x1 - step;
    const mid = (x0 + x1) / 2;
    shape.quadraticCurveTo(mid, -0.17, x0, -0.05);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
}

export function makePlatform(
  w: number,
  h: number,
  tint: PlatformTint,
  opts: { isBack?: boolean; seed?: number } = {},
): THREE.Group {
  const g = new THREE.Group();
  const isBack = !!opts.isBack;
  const rand = seededRandom((opts.seed ?? 1) + w * 13.7 + h * 7.3);

  // 1. 瓦楞纸板主体（正面：暖牛皮瓦楞+凹凸；背面：灰白铅笔方格草稿纸板）
  const bodyMat = isBack
    ? new THREE.MeshStandardMaterial({
        color: tint.dirt,
        map: backCardboardClone(w, h),
        roughness: 0.92,
        metalness: 0,
        side: THREE.DoubleSide,
        transparent: true,
      })
    : new THREE.MeshStandardMaterial({
        color: tint.dirt,
        map: corrugatedClone(w, h),
        bumpMap: corrugatedBumpClone(w, h),
        bumpScale: 0.04,
        roughness: 0.88,
        metalness: 0,
        side: THREE.DoubleSide,
        transparent: true,
      });

  const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.3), bodyMat);
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // 2. 底部瓦楞波纹切面条（清晰露出 S 形瓦楞芯，一眼识别手工瓦楞纸箱！）
  if (!isBack) {
    const edgeTex = corrugatedEdgeTexture().clone();
    edgeTex.needsUpdate = true;
    edgeTex.repeat.set(Math.max(1, w * 1.4), 1);
    const edgeStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(w, 0.14),
      new THREE.MeshStandardMaterial({
        map: edgeTex,
        roughness: 0.9,
        transparent: true,
      }),
    );
    edgeStrip.position.set(0, -h / 2 + 0.08, 0.655);
    edgeStrip.receiveShadow = true;
    g.add(edgeStrip);
  }

  // 3. 厚实软绒毛毡草皮顶（带 sheen 绒毛边缘高光）
  const grassMat = feltMaterial(tint.grass, {
    transparent: true,
    repeatX: Math.max(1, w / 0.9),
    repeatY: 1.4,
  });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.22, 1.44), grassMat);
  slab.position.y = h / 2 - 0.08;
  slab.castShadow = true;
  slab.receiveShadow = true;
  g.add(slab);

  // 4. 波浪手剪毛毡草皮前裙 + 下缘接触阴影 AO 条（草皮压在瓦楞纸板上的立体夹缝阴影）
  const skirt = new THREE.Mesh(scallopedSkirtGeometry(w + 0.14), grassMat);
  skirt.position.set(0, h / 2 - 0.18, 0.68);
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  g.add(skirt);

  const aoStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(w + 0.02, 0.24),
    new THREE.MeshBasicMaterial({ map: skirtAoTexture(), transparent: true, opacity: 0.48, depthWrite: false }),
  );
  aoStrip.position.set(0, h / 2 - 0.3, 0.654);
  g.add(aoStrip);

  // 大纸箱正面加一枚复古快递箱印刷印章（向上双箭头，耀西手工世界标志性旧纸箱细节！）
  if (!isBack && w >= 5 && h >= 0.8) {
    const stamp = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.42),
      new THREE.MeshBasicMaterial({ map: boxStampTexture(), transparent: true, opacity: 0.34, depthWrite: false }),
    );
    stamp.position.set(-w * 0.22, -h * 0.08, 0.656);
    g.add(stamp);
  }

  // 5. 白色手缝线沿草皮前缘
  const stTex = stitchTexture().clone();
  stTex.needsUpdate = true;
  stTex.repeat.set(Math.max(2, w * 1.3), 1);
  const stitch = new THREE.Mesh(
    new THREE.PlaneGeometry(w + 0.06, 0.08),
    new THREE.MeshBasicMaterial({ map: stTex, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  stitch.position.set(0, h / 2 - 0.14, 0.76);
  g.add(stitch);

  // 6. 纸箱角落美纹纸胶带 / 和纸胶带贴条（手工粘合真实感）
  const tapeMat = isBack
    ? washiTapeMaterial('#f2ead4')
    : washiTapeMaterial(rand() > 0.5 ? '#f9eed2' : '#ffe4e6', rand() > 0.5 ? 'rgba(229,67,75,0.22)' : undefined);
  const tapeW = Math.min(0.46, w * 0.25);
  const tapeL = new THREE.Mesh(new THREE.PlaneGeometry(tapeW, 0.15), tapeMat);
  tapeL.position.set(-w / 2 + tapeW * 0.42, -h / 2 + 0.2, 0.662);
  tapeL.rotation.z = 0.52;
  g.add(tapeL);

  if (w >= 4.5) {
    const tapeR = new THREE.Mesh(new THREE.PlaneGeometry(tapeW, 0.15), tapeMat);
    tapeR.position.set(w / 2 - tapeW * 0.42, -h / 2 + 0.22, 0.662);
    tapeR.rotation.z = -0.45;
    g.add(tapeR);
  }

  // 7. 浮空平台下方加手工木栓/纸板三角支架（立体书层架感）
  if (h <= 0.6) {
    const legMat = woodStickMaterial();
    for (const sx of [-w * 0.34, w * 0.34]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), legMat);
      bracket.position.set(sx, -h / 2 - 0.1, -0.35);
      bracket.rotation.z = sx < 0 ? 0.35 : -0.35;
      bracket.castShadow = true;
      g.add(bracket);
    }
  }

  // 8. 毛毡立体小草簇
  const tuftGeo = new THREE.ConeGeometry(0.065, 0.2, 5);
  const tuftMat = feltMaterial(new THREE.Color(tint.grass).offsetHSL(0.01, 0.08, -0.1), {
    transparent: true,
    repeatX: 1,
    repeatY: 1,
  });
  const count = Math.max(1, Math.floor(w / 1.5));
  for (let i = 0; i < count; i++) {
    const t = new THREE.Mesh(tuftGeo, tuftMat);
    t.position.set((rand() - 0.5) * (w - 0.5), h / 2 + 0.1, (rand() - 0.5) * 0.75);
    t.rotation.z = (rand() - 0.5) * 0.45;
    t.castShadow = true;
    g.add(t);
  }

  // 9. 手工微缩道具（剪纸白边树、冰棒棍篱笆、纽扣、瓶盖、牛奶盒、毛毡灌木）
  addProps(g, w, h, tint, isBack, rand);
  return g;
}

const PROP_COLORS = [0xe5434b, 0xffcf48, 0x5ab8e0, 0xf7a2c2, 0x89d678];

/** 剪纸白边小树（多层卡纸树冠 + 瓦楞树干 + 冰棒棍支架） */
function makeCardboardTree(grassHex: number, rand: () => number): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.65, 0.08),
    woodStickMaterial(0xdcb480),
  );
  trunk.position.y = 0.32;
  trunk.castShadow = true;
  tree.add(trunk);

  const canopyCol = new THREE.Color(grassHex).offsetHSL(rand() * 0.04 - 0.02, 0.06, -0.04);
  const whiteMat = paperMaterial(0xfffdf8, { transparent: true });
  const leafMat = feltMaterial(canopyCol, { transparent: true, repeatX: 1.5, repeatY: 1.5 });

  // 白色裁纸底边 + 绿色毛毡树冠（3 团叠加）
  for (const [ox, oy, r] of [[0, 0.92, 0.34], [-0.22, 0.74, 0.25], [0.22, 0.74, 0.25]] as const) {
    const back = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.045, r + 0.045, 0.06, 12), whiteMat);
    back.rotation.x = Math.PI / 2;
    back.position.set(ox, oy, -0.02);
    tree.add(back);

    const front = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.07, 12), leafMat);
    front.rotation.x = Math.PI / 2;
    front.position.set(ox, oy, 0.01);
    front.castShadow = true;
    tree.add(front);
  }
  return tree;
}

/** 冰棒棍小篱笆 */
function makePopsicleFence(): THREE.Group {
  const f = new THREE.Group();
  const mat = woodStickMaterial();
  for (const sx of [-0.36, -0.12, 0.12, 0.36]) {
    const post = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.34, 4, 8), mat);
    post.position.set(sx, 0.22, 0);
    post.scale.z = 0.45;
    post.castShadow = true;
    f.add(post);
  }
  for (const sy of [0.14, 0.3]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.03), mat);
    rail.position.set(0, sy, 0.03);
    rail.castShadow = true;
    f.add(rail);
  }
  return f;
}

/** 四孔手工纽扣（带十字缝线！） */
function makeButton(color: number): THREE.Group {
  const b = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.055, 18),
    shinyMaterial(color, { transparent: true }),
  );
  disc.castShadow = true;
  disc.receiveShadow = true;
  b.add(disc);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.022, 8, 18),
    shinyMaterial(color, { transparent: true }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.025;
  b.add(rim);
  // 十字白线
  const threadMat = new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.9, transparent: true });
  for (const rot of [Math.PI / 4, -Math.PI / 4]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.016, 0.018), threadMat);
    st.position.y = 0.034;
    st.rotation.y = rot;
    b.add(st);
  }
  return b;
}

/** 迷你折纸牛奶盒 */
function makeMilkCarton(color: number): THREE.Group {
  const m = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.34, 0.24),
    paperMaterial(0xfffcf4, { transparent: true }),
  );
  body.position.y = 0.17;
  body.castShadow = true;
  m.add(body);
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(0.246, 0.12, 0.246),
    paperMaterial(color, { transparent: true }),
  );
  band.position.y = 0.16;
  m.add(band);
  // 尖顶
  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.17, 0.14, 4),
    paperMaterial(color, { transparent: true }),
  );
  roof.position.y = 0.41;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  m.add(roof);
  return m;
}

function addProps(
  g: THREE.Group,
  w: number,
  h: number,
  tint: PlatformTint,
  isBack: boolean,
  rand: () => number,
) {
  if (w < 2.2) return;
  const py = h / 2 + 0.03;

  // 大平台后排放置 1~2 棵剪纸白边小树或冰棒棍篱笆（不挡玩家视线，z < -0.38）
  if (!isBack && w >= 5.5) {
    const treeCount = Math.min(2, Math.floor(w / 5.5));
    for (let i = 0; i < treeCount; i++) {
      const tx = -w / 2 + 1.4 + i * (w - 2.8) * (0.45 + rand() * 0.45);
      const tree = makeCardboardTree(tint.grass, rand);
      const sc = 0.85 + rand() * 0.35;
      tree.scale.setScalar(sc);
      tree.position.set(tx, py, -0.48);
      tree.rotation.y = (rand() - 0.5) * 0.28;
      g.add(tree);
    }
  }

  if (!isBack && w >= 4.0 && rand() > 0.35) {
    const fence = makePopsicleFence();
    fence.position.set((rand() - 0.5) * (w - 2.4), py, -0.44);
    g.add(fence);
  }

  // 散落小手工件：红白波点蘑菇、彩色纸风车、纽扣、瓶盖、迷你牛奶盒、毛毡灌木
  const n = Math.min(5, Math.floor(w / 3.0) + 1);
  for (let i = 0; i < n; i++) {
    const kind = Math.floor(rand() * 6);
    const color = PROP_COLORS[Math.floor(rand() * PROP_COLORS.length)];
    const px = (rand() - 0.5) * (w - 1.2);
    const pz = -0.32 - rand() * 0.24;
    if (kind === 0) {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.18, 0.08, 16),
        shinyMaterial(color, { transparent: true }),
      );
      cap.position.set(px, py + 0.04, pz);
      cap.castShadow = true;
      g.add(cap);
    } else if (kind === 1) {
      const btn = makeButton(color);
      btn.position.set(px, py + 0.025, pz);
      btn.rotation.y = rand() * Math.PI;
      g.add(btn);
    } else if (kind === 2) {
      const carton = makeMilkCarton(color);
      carton.position.set(px, py, pz);
      carton.rotation.y = (rand() - 0.5) * 0.8;
      g.add(carton);
    } else if (kind === 3) {
      const mush = makeCraftMushroom();
      mush.position.set(px, py, pz);
      mush.scale.setScalar(0.85 + rand() * 0.35);
      g.add(mush);
    } else if (kind === 4) {
      const pin = makePinwheel(color);
      pin.position.set(px, py, pz);
      g.add(pin);
    } else {
      const bush = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.18, 1),
        feltMaterial(new THREE.Color(tint.grass).offsetHSL(0, 0.06, -0.06), {
          transparent: true,
          repeatX: 1.5,
          repeatY: 1.5,
        }),
      );
      bush.position.set(px, py + 0.13, pz);
      bush.scale.set(1.1, 0.82, 0.9);
      bush.castShadow = true;
      g.add(bush);
    }
  }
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

/** 立体折纸五角星（圆润倒角光泽珐琅主体 + 白色裁纸贴纸描边） */
export function makeStar(): THREE.Group {
  const g = new THREE.Group();
  const outlineGeo = new THREE.ExtrudeGeometry(starShape(0.4, 0.185), {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  outlineGeo.center();
  const outline = new THREE.Mesh(outlineGeo, paperMaterial(0xfffdf7, { transparent: true }));
  outline.position.z = -0.04;
  outline.castShadow = true;

  const starGeo = new THREE.ExtrudeGeometry(starShape(0.31, 0.14), {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  starGeo.center();
  const star = new THREE.Mesh(starGeo, shinyMaterial(COLORS.star, { transparent: true }));
  star.position.z = 0.02;
  star.castShadow = true;

  g.add(outline, star);
  return g;
}

/** 手工微笑纸花（白色贴纸背板 + 5 片光泽立体花瓣 + 微笑表情纽扣花蕊 + 两片毛毡小叶） */
export function makeFlower(): THREE.Group {
  const g = new THREE.Group();
  const haloGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24);
  const halo = new THREE.Mesh(haloGeo, paperMaterial(0xfffdf7, { transparent: true }));
  halo.rotation.x = Math.PI / 2;
  halo.position.z = -0.05;
  halo.castShadow = true;
  g.add(halo);

  const petalGeo = new THREE.SphereGeometry(0.185, 14, 10);
  const petalMat = shinyMaterial(COLORS.flowerPetal, { transparent: true });
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(petalGeo, petalMat);
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    p.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.01);
    p.scale.set(1, 1, 0.42);
    p.castShadow = true;
    g.add(p);
  }

  // 立体光泽花蕊 + 微笑表情贴图
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.165, 0.175, 0.09, 20),
    shinyMaterial(COLORS.flowerCore, { transparent: true }),
  );
  core.rotation.x = Math.PI / 2;
  core.position.z = 0.04;
  core.castShadow = true;
  g.add(core);

  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.155, 20),
    new THREE.MeshBasicMaterial({ map: flowerFaceTexture(), transparent: true }),
  );
  face.position.z = 0.092;
  g.add(face);

  // 底部两片嫩绿毛毡小叶
  const leafMat = feltMaterial(0x5cc94c, { transparent: true, repeatX: 1, repeatY: 1 });
  for (const s of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), leafMat);
    leaf.scale.set(1.3, 0.6, 0.3);
    leaf.position.set(s * 0.22, -0.34, -0.02);
    leaf.rotation.z = s * -0.45;
    g.add(leaf);
  }
  return g;
}

/** 彩纸卷筒与折纸堆（麻绳捆扎彩色纸卷，视觉语义清晰） */
export function makePile(): THREE.Group {
  const g = new THREE.Group();
  const colors = [0xffd966, 0xf4a4c0, 0x74c7e8];
  const positions: [number, number, number, number][] = [
    [-0.14, 0.12, 0, 0.06],
    [0.14, 0.12, 0.02, -0.05],
    [0, 0.31, -0.02, 0.12],
  ];
  for (let i = 0; i < 3; i++) {
    const [x, y, z, rz] = positions[i];
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.62, 14),
      paperMaterial(colors[i], { transparent: true }),
    );
    roll.rotation.z = Math.PI / 2 + rz;
    roll.rotation.y = (i - 1) * 0.16;
    roll.position.set(x, y, z);
    roll.castShadow = true;
    roll.receiveShadow = true;
    g.add(roll);

    // 纸卷空心内芯
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.635, 10),
      new THREE.MeshStandardMaterial({ color: 0x6b5336, roughness: 1, transparent: true }),
    );
    hole.rotation.copy(roll.rotation);
    hole.position.copy(roll.position);
    g.add(hole);
  }
  // 捆扎麻绳环
  const twine = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.026, 8, 18),
    woodStickMaterial(0xb07d4b),
  );
  twine.rotation.y = Math.PI / 2;
  twine.position.set(0, 0.2, 0);
  g.add(twine);
  return g;
}

/** 终点手工立体拱门（厚纸板白边双层拱门 + 彩色三角纸旗拉花 + 顶部旋转折纸星 + 底座胶带） */
export function makeGoal(): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const w = 0.85;
  const h = 1.25;
  shape.moveTo(-w, 0);
  shape.lineTo(-w, h * 0.55);
  shape.absarc(0, h * 0.55, w, Math.PI, 0, false);
  shape.lineTo(w, 0);
  shape.closePath();

  const hole = new THREE.Path();
  const iw = 0.52;
  const ih = 1.05;
  hole.moveTo(-iw, 0);
  hole.lineTo(-iw, ih * 0.55);
  hole.absarc(0, ih * 0.55, iw, Math.PI, 0, false);
  hole.lineTo(iw, 0);
  hole.closePath();
  shape.holes.push(hole);

  // 白色厚纸板外框
  const frame = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 }),
    paperMaterial(0xfffdf6),
  );
  frame.position.set(0, 0, -0.1);
  frame.scale.setScalar(1.09);
  frame.castShadow = true;
  frame.receiveShadow = true;

  // 翠绿/薄荷手工门面
  const door = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015 }),
    feltMaterial(COLORS.goal, { repeatX: 2, repeatY: 2 }),
  );
  door.position.set(0, 0, -0.02);
  door.castShadow = true;
  door.receiveShadow = true;

  // 门内暖光纸幕
  const inner = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.45),
    new THREE.MeshBasicMaterial({ color: 0xfff5d4, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  inner.position.set(0, 0.72, -0.06);

  // 门楣三角彩纸旗
  const flagCols = [0xe5434b, 0xffcf48, 0x5ab8e0, 0xf4a4c0, 0xff9f43];
  for (let i = 0; i < 5; i++) {
    const t = i / 4 - 0.5;
    const flag = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.2, 3),
      paperMaterial(flagCols[i]),
    );
    flag.position.set(t * 1.15, 1.32 - Math.abs(t) * 0.28, 0.18);
    flag.rotation.z = Math.PI + t * 0.25;
    flag.castShadow = true;
    g.add(flag);
  }

  // 拱门顶部光泽折纸星
  const star = makeStar();
  star.scale.setScalar(0.62);
  star.position.set(0, 1.72, 0.14);

  // 底座和纸胶带固定
  const tapeMat = washiTapeMaterial('#f8ecd0', 'rgba(229,67,75,0.28)');
  for (const sx of [-0.76, 0.76]) {
    const tp = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.14), tapeMat);
    tp.position.set(sx, 0.12, 0.16);
    tp.rotation.z = sx < 0 ? 0.35 : -0.35;
    g.add(tp);
  }

  g.add(frame, door, inner, star);
  return g;
}

/** 折痕点标记：红线缝合折痕虚线 + 立体折纸菱形徽章 */
export function makeFoldMarker(type: 'flip' | 'fold'): THREE.Group {
  const g = new THREE.Group();
  const lineH = type === 'fold' ? 4.3 : 3.3;
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(0.11, lineH),
    new THREE.MeshBasicMaterial({ map: dashTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false }),
  );
  line.position.y = lineH / 2;

  const badge = new THREE.Group();
  badge.position.y = type === 'fold' ? 4.65 : 3.65;
  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.25, 0),
    shinyMaterial(COLORS.foldLine),
  );
  diamond.castShadow = true;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.032, 8, 20),
    paperMaterial(0xfffdf7),
  );
  badge.add(diamond, ring);

  g.add(line, badge);
  g.userData.diamond = badge;
  return g;
}

/** 红白波点手工折纸小蘑菇 */
function makeCraftMushroom(): THREE.Group {
  const m = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.085, 0.2, 10),
    paperMaterial(0xfff5e4, { transparent: true }),
  );
  stem.position.y = 0.1;
  stem.castShadow = true;
  m.add(stem);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    shinyMaterial(0xe84842, { transparent: true }),
  );
  cap.position.y = 0.18;
  cap.castShadow = true;
  m.add(cap);

  const dotMat = paperMaterial(0xfffdf7, { transparent: true });
  for (const [dx, dy, dz] of [[0, 0.34, 0.03], [-0.1, 0.27, 0.1], [0.1, 0.27, 0.1], [0.02, 0.28, -0.12]] as const) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), dotMat);
    d.position.set(dx, dy, dz);
    m.add(d);
  }
  return m;
}

/** 彩色折纸小风车（插在木棒上的 4 叶折纸风车） */
function makePinwheel(color: number): THREE.Group {
  const p = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 6), woodStickMaterial());
  stick.position.y = 0.26;
  stick.castShadow = true;
  p.add(stick);

  const wheel = new THREE.Group();
  wheel.position.set(0, 0.5, 0.025);
  const c1 = paperMaterial(color, { transparent: true });
  const c2 = paperMaterial(0xfffdf5, { transparent: true });
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.19, 3), i % 2 === 0 ? c1 : c2);
    const a = (i * Math.PI) / 2;
    blade.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0);
    blade.rotation.z = a + 0.6;
    blade.castShadow = true;
    wheel.add(blade);
  }
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), shinyMaterial(0xffcf48, { transparent: true }));
  pin.position.z = 0.02;
  wheel.add(pin);
  p.add(wheel);
  return p;
}

/** 草皮前裙下缘柔和接触阴影贴图 */
let skirtAoTex: THREE.CanvasTexture | null = null;
function skirtAoTexture(): THREE.CanvasTexture {
  if (skirtAoTex) return skirtAoTex;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(62, 38, 12, 0.85)');
  grad.addColorStop(0.45, 'rgba(62, 38, 12, 0.28)');
  grad.addColorStop(1, 'rgba(62, 38, 12, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 64);
  skirtAoTex = new THREE.CanvasTexture(c);
  return skirtAoTex;
}

/** 复古瓦楞纸箱印刷印章（向上双箭头 + 底座横线） */
let boxStampTex: THREE.CanvasTexture | null = null;
function boxStampTexture(): THREE.CanvasTexture {
  if (boxStampTex) return boxStampTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#5c3c1e';
  g.fillStyle = '#5c3c1e';
  g.lineWidth = 4;
  g.strokeRect(8, 8, 112, 80);
  for (const x of [44, 84]) {
    g.beginPath();
    g.moveTo(x, 62);
    g.lineTo(x, 26);
    g.stroke();
    g.beginPath();
    g.moveTo(x, 20);
    g.lineTo(x - 10, 34);
    g.lineTo(x + 10, 34);
    g.closePath();
    g.fill();
  }
  g.fillRect(28, 68, 72, 5);
  boxStampTex = new THREE.CanvasTexture(c);
  boxStampTex.colorSpace = THREE.SRGBColorSpace;
  return boxStampTex;
}

function dashTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 16, 128);
  for (let y = 0; y < 128; y += 26) {
    // 白色贴纸外描边 + 红线虚线
    g.fillStyle = '#fffdf7';
    g.fillRect(2, y - 1, 12, 17);
    g.fillStyle = '#e5434b';
    g.fillRect(4, y + 1, 8, 13);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.y = 3;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
