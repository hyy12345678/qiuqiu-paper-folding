import * as THREE from 'three';
import type { CourseTheme, EnemyKind, IslandDef } from '../types';
import {
  addFoldEdges,
  addInkOutline,
  getQuestionBlockTexture,
  getSealStampTexture,
  getUsedBlockTexture,
  inkToonMaterial,
} from './inkMaterials';

const INK = 0x1d232a;

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 折纸青松（三层棱面折纸树冠 + 墨木树干） */
export function makeOrigamiPine(theme: CourseTheme, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = inkToonMaterial(0x523b2c, { variant: 'wood', flatShading: true });
  const leafMat = inkToonMaterial(theme.grassTrim, { variant: 'meadow', flatShading: true });
  const topLeafMat = inkToonMaterial(theme.grassTop, { variant: 'meadow', flatShading: true });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.95, 5), trunkMat);
  trunk.position.y = 0.47;
  trunk.castShadow = true;
  addFoldEdges(trunk, 24, INK, 0.55);
  g.add(trunk);

  const tiers: [number, number, number][] = [
    [1.05, 0.95, 1.05],
    [0.82, 0.85, 1.62],
    [0.54, 0.72, 2.15],
  ];
  tiers.forEach(([r, h, y], idx) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), idx === 2 ? topLeafMat : leafMat);
    cone.position.y = y;
    cone.rotation.y = idx * 0.4;
    cone.castShadow = true;
    addFoldEdges(cone, 18, INK, 0.62);
    g.add(cone);
  });

  g.scale.setScalar(scale);
  return g;
}

/** 折纸墨竹丛 */
export function makeOrigamiBamboo(theme: CourseTheme): THREE.Group {
  const g = new THREE.Group();
  const stalkMat = inkToonMaterial(theme.grassTrim, { flatShading: true });
  const leafMat = inkToonMaterial(theme.grassTop, { flatShading: true });

  const stalks: [number, number, number, number][] = [
    [0, 0, 2.5, 0.05],
    [0.28, -0.18, 2.0, -0.06],
    [-0.22, 0.16, 1.7, 0.08],
  ];
  for (const [sx, sz, h, tilt] of stalks) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, h, 5), stalkMat);
    stalk.position.set(sx, h / 2, sz);
    stalk.rotation.z = tilt;
    stalk.castShadow = true;
    addFoldEdges(stalk, 28, INK, 0.45);
    g.add(stalk);

    for (let k = 0; k < 2; k++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 3), leafMat);
      leaf.position.set(sx + (k === 0 ? 0.22 : -0.2), h * (0.65 + k * 0.25), sz);
      leaf.rotation.z = k === 0 ? -1.1 : 1.1;
      addFoldEdges(leaf, 25, INK, 0.45);
      g.add(leaf);
    }
  }
  return g;
}

/** 水墨石灯笼（带暖金宣纸灯窗） */
export function makeStoneLantern(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = inkToonMaterial(0xd8d2c3, { variant: 'stone', flatShading: true });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffdf7a });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.22, 6), stoneMat);
  base.position.y = 0.11;
  addFoldEdges(base, 20, INK, 0.6);
  g.add(base);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.72, 6), stoneMat);
  post.position.y = 0.58;
  post.castShadow = true;
  addFoldEdges(post, 20, INK, 0.55);
  g.add(post);

  const windowBox = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.34, 6), glowMat);
  windowBox.position.y = 1.08;
  addFoldEdges(windowBox, 20, INK, 0.75);
  g.add(windowBox);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.30, 6), stoneMat);
  roof.position.y = 1.38;
  roof.castShadow = true;
  addFoldEdges(roof, 18, INK, 0.75);
  g.add(roof);

  return g;
}

/** 朱砂折纸小鸟居/牌坊装饰 */
export function makeOrigamiTorii(theme: CourseTheme, width = 3.2, height = 3.3): THREE.Group {
  const g = new THREE.Group();
  const redMat = inkToonMaterial(theme.accentRed, { variant: 'vermilion', flatShading: true });
  const inkMat = inkToonMaterial(0x283038, { flatShading: true });
  const goldMat = inkToonMaterial(theme.accentGold, { variant: 'gold', flatShading: true });

  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, height, 6), redMat);
    col.position.set(s * (width / 2), height / 2, 0);
    col.castShadow = true;
    addFoldEdges(col, 24, INK, 0.65);
    g.add(col);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.26, 0.42, 6), inkMat);
    plinth.position.set(s * (width / 2), 0.21, 0);
    g.add(plinth);
  }

  // 主横梁 + 翘角屋脊
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 1.35, 0.28, 0.42), redMat);
  topBeam.position.y = height + 0.06;
  topBeam.castShadow = true;
  addFoldEdges(topBeam, 20, INK, 0.75);
  g.add(topBeam);

  const capRoof = new THREE.Mesh(new THREE.BoxGeometry(width + 1.65, 0.18, 0.56), inkMat);
  capRoof.position.y = height + 0.26;
  addFoldEdges(capRoof, 20, INK, 0.8);
  g.add(capRoof);

  const subBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.2, 0.26), redMat);
  subBeam.position.y = height - 0.58;
  addFoldEdges(subBeam, 20, INK, 0.7);
  g.add(subBeam);

  // 中央金印匾额
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.52, 0.30), goldMat);
  plaque.position.y = height - 0.26;
  addFoldEdges(plaque, 20, INK, 0.85);
  g.add(plaque);

  return g;
}

/**
 * 构建水墨折纸浮空岛屿（核心 3D 地台）
 * - 顶面：明快青绿/石青宣纸步面（带清晰折痕与边界线，极易判断起跳边缘）
 * - 侧壁：宣纸白与淡墨灰交错的折纸岩体
 * - 底部：棱面折纸倒锥山体（告别呆板长方体，营造悬浮立体画卷感！）
 */
export function makeOrigamiIsland(def: IslandDef, theme: CourseTheme): THREE.Group {
  const g = new THREE.Group();
  g.position.set(def.x, def.y, def.z);
  const style = def.style ?? 'meadow';
  const rand = seeded(Math.floor(def.x * 71 + def.z * 131 + def.w * 19));

  const capH = Math.min(0.42, def.h * 0.42);
  const bodyH = Math.max(0.35, def.h - capH);

  // 1. 顶面可踩层（精确对齐 Y=0 为顶面！）
  let topColor = theme.grassTop;
  let topVariant: 'meadow' | 'stone' | 'wood' | 'vermilion' = 'meadow';
  if (style === 'stone') {
    topColor = 0xdce4e0;
    topVariant = 'stone';
  } else if (style === 'wood') {
    topColor = 0xe4b87c;
    topVariant = 'wood';
  } else if (style === 'pagoda') {
    topColor = theme.accentRed;
    topVariant = 'vermilion';
  } else if (style === 'stairs') {
    topColor = 0xefe7d5;
    topVariant = 'stone';
  }

  const capMat = inkToonMaterial(topColor, {
    variant: topVariant,
    repeatX: Math.max(1, Math.round(def.w / 3)),
    repeatY: Math.max(1, Math.round(def.d / 3)),
    flatShading: true,
  });
  const capMesh = new THREE.Mesh(new THREE.BoxGeometry(def.w, capH, def.d), capMat);
  capMesh.position.y = -capH / 2;
  capMesh.receiveShadow = true;
  capMesh.castShadow = true;
  addFoldEdges(capMesh, 22, INK, 0.72);
  g.add(capMesh);

  // 2. 宣纸折面地台主体
  const bodyMat = inkToonMaterial(style === 'pagoda' ? 0xf5ecd8 : theme.paperBody, {
    variant: 'inkCliff',
    repeatX: Math.max(1, Math.round(def.w / 4)),
    repeatY: 1,
    flatShading: true,
  });
  const bodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(def.w * 0.96, bodyH, def.d * 0.96),
    bodyMat,
  );
  bodyMesh.position.y = -capH - bodyH / 2;
  bodyMesh.receiveShadow = true;
  bodyMesh.castShadow = true;
  addFoldEdges(bodyMesh, 22, 0x303d46, 0.65);
  g.add(bodyMesh);

  // 3. 下垂水墨折纸浮岛尖底（让浮空岛像立体折纸山石！）
  if (style !== 'stairs' && def.w >= 2.2 && def.d >= 2.2) {
    const cliffMat = inkToonMaterial(theme.cliffInk, { variant: 'inkCliff', flatShading: true });
    const spireCount = Math.max(1, Math.min(4, Math.floor((def.w * def.d) / 22)));
    for (let i = 0; i < spireCount; i++) {
      const ox = spireCount === 1 ? 0 : (i / (spireCount - 1) - 0.5) * (def.w * 0.56);
      const oz = (rand() - 0.5) * (def.d * 0.36);
      const r = Math.min(def.w, def.d) * (0.42 + rand() * 0.14);
      const sh = 1.4 + Math.min(def.w, def.d) * 0.42 + rand() * 1.1;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(r, sh, 4), cliffMat);
      spire.rotation.x = Math.PI;
      spire.rotation.y = Math.PI / 4 + (rand() - 0.5) * 0.35;
      spire.position.set(ox, -def.h - sh * 0.45, oz);
      addFoldEdges(spire, 18, INK, 0.55);
      g.add(spire);
    }
  }

  // 4. 自动点缀边缘微缩折纸布景（仅放在后排角落，绝不挡路）
  const decor = def.decor ?? [];
  if (decor.length > 0 && def.w >= 3.6 && def.d >= 3.2) {
    const backZ = -def.d / 2 + 0.68;
    const spots: [number, number][] = [
      [-def.w / 2 + 0.78, backZ],
      [def.w / 2 - 0.78, backZ],
      [0, backZ],
    ];
    decor.forEach((kind, idx) => {
      const [dx, dz] = spots[idx % spots.length];
      let prop: THREE.Group | null = null;
      if (kind === 'pine') prop = makeOrigamiPine(theme, 0.85 + rand() * 0.32);
      else if (kind === 'bamboo') prop = makeOrigamiBamboo(theme);
      else if (kind === 'lantern') prop = makeStoneLantern();
      else if (kind === 'torii') {
        prop = makeOrigamiTorii(theme, Math.min(3.4, def.w * 0.58), 3.2);
        prop.position.set(0, 0, -def.d * 0.25);
        g.add(prop);
        return;
      }
      if (prop) {
        prop.position.set(dx, 0, dz);
        g.add(prop);
      }
    });
  }

  return g;
}

/** 移动水墨折纸画舟/云筏 */
export function makeMovingPlatformMesh(
  w: number,
  h: number,
  d: number,
  style: 'ferry' | 'raft' | 'cloud',
  theme: CourseTheme,
): THREE.Group {
  const g = new THREE.Group();
  const deckColor = style === 'cloud' ? 0xfbf7ec : style === 'ferry' ? 0xf7eed8 : 0xdcb47a;
  const deckMat = inkToonMaterial(deckColor, { variant: style === 'raft' ? 'wood' : 'cream', flatShading: true });
  const redMat = inkToonMaterial(theme.accentRed, { variant: 'vermilion', flatShading: true });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), deckMat);
  deck.position.y = -h / 2;
  deck.receiveShadow = true;
  deck.castShadow = true;
  addFoldEdges(deck, 20, INK, 0.75);
  g.add(deck);

  if (style === 'ferry') {
    // 折纸小船前后翘起船头 + 朱砂船舷条
    for (const s of [-1, 1]) {
      const prow = new THREE.Mesh(new THREE.ConeGeometry(d * 0.5, 0.9, 4), redMat);
      prow.rotation.z = s * -Math.PI / 2;
      prow.rotation.x = Math.PI / 4;
      prow.position.set(s * (w / 2 + 0.36), -h * 0.3, 0);
      addFoldEdges(prow, 18, INK, 0.72);
      g.add(prow);
    }
  } else {
    // 四角朱砂折纸边条提示可踩
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.10, d + 0.08), redMat);
    trim.position.y = -h + 0.08;
    addFoldEdges(trim, 24, INK, 0.6);
    g.add(trim);
  }
  return g;
}

/** 朱砂印章机关开关（踩下后沿折痕展开 3D 折纸桥！） */
export function makeSealSwitch(): { group: THREE.Group; cap: THREE.Mesh } {
  const group = new THREE.Group();
  const baseMat = inkToonMaterial(0x3a4650, { variant: 'stone', flatShading: true });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.12, 0.24, 8), baseMat);
  base.position.y = 0.12;
  base.receiveShadow = true;
  addFoldEdges(base, 20, INK, 0.75);
  group.add(base);

  const sealMat = new THREE.MeshToonMaterial({
    map: getSealStampTexture(),
    color: 0xffffff,
  });
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.28, 1.32), sealMat);
  cap.position.y = 0.34;
  cap.castShadow = true;
  addFoldEdges(cap, 20, INK, 0.85);
  group.add(cap);

  return { group, cap };
}

/** 3D 翻折纸桥的单节桥板（轴心位于折叠折痕边缘） */
export function makeFoldBridgeTile(
  segLen: number,
  width: number,
  dir: '+x' | '-x' | '+z' | '-z',
  index: number,
  theme: CourseTheme,
): THREE.Group {
  const pivot = new THREE.Group();
  const isOdd = index % 2 === 1;
  const mat = inkToonMaterial(isOdd ? 0xf8f0dc : 0xefe1c2, { variant: 'cream', flatShading: true });
  const trimMat = inkToonMaterial(theme.accentRed, { variant: 'vermilion', flatShading: true });

  const isX = dir === '+x' || dir === '-x';
  const sign = dir === '+x' || dir === '+z' ? 1 : -1;
  const bx = isX ? segLen : width;
  const bz = isX ? width : segLen;

  const plank = new THREE.Mesh(new THREE.BoxGeometry(bx - 0.05, 0.28, bz - 0.05), mat);
  plank.position.set(isX ? sign * (segLen / 2) : 0, -0.14, isX ? 0 : sign * (segLen / 2));
  plank.receiveShadow = true;
  plank.castShadow = true;
  addFoldEdges(plank, 20, INK, 0.75);
  pivot.add(plank);

  // 两侧朱红纸边
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(isX ? segLen - 0.06 : 0.16, 0.32, isX ? 0.16 : segLen - 0.06),
      trimMat,
    );
    rail.position.set(
      isX ? sign * (segLen / 2) : s * (width / 2 - 0.08),
      -0.12,
      isX ? s * (width / 2 - 0.08) : sign * (segLen / 2),
    );
    pivot.add(rail);
  }
  return pivot;
}

/** 节拍红蓝翻折板（经典马力欧3D大陆机制：红/青双色交替翻转） */
export function makeFlipPanelMesh(w: number, d: number, group: 0 | 1): THREE.Group {
  const root = new THREE.Group();
  const color = group === 0 ? 0xe0483c : 0x2f8e96;
  const mat = inkToonMaterial(color, { variant: 'cream', flatShading: true });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(w, 0.32, d), mat);
  plate.receiveShadow = true;
  plate.castShadow = true;
  addFoldEdges(plate, 20, INK, 0.8);
  root.add(plate);

  // 中心折纸棱标
  const mark = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    inkToonMaterial(0xfcf7eb, { flatShading: true }),
  );
  mark.scale.set(1, 0.25, 1);
  mark.position.y = 0.18;
  root.add(mark);
  return root;
}

/** 折纸莲花弹簧垫（踩上时花瓣张开高高弹起） */
export function makeLotusBouncePad(theme: CourseTheme): { group: THREE.Group; petals: THREE.Group } {
  const group = new THREE.Group();
  const leafMat = inkToonMaterial(theme.grassTop, { flatShading: true });
  const petalMat = inkToonMaterial(0xf26b6b, { variant: 'vermilion', flatShading: true });
  const coreMat = inkToonMaterial(theme.accentGold, { variant: 'gold', flatShading: true });

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.0, 0.2, 8), leafMat);
  pad.position.y = 0.1;
  pad.receiveShadow = true;
  addFoldEdges(pad, 20, INK, 0.72);
  group.add(pad);

  const petals = new THREE.Group();
  petals.position.y = 0.22;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.78, 3), petalMat);
    p.position.set(Math.cos(a) * 0.65, 0.18, Math.sin(a) * 0.65);
    p.rotation.y = -a + Math.PI / 2;
    p.rotation.x = 0.68;
    addFoldEdges(p, 20, INK, 0.68);
    petals.add(p);
  }
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.22, 8), coreMat);
  core.position.y = 0.14;
  addFoldEdges(core, 20, INK, 0.7);
  petals.add(core);

  group.add(petals);
  return { group, petals };
}

/** 朱金问号箱 / 可破坏折纸墨砖 */
export function makeQuestionBlockMesh(brick = false): THREE.Mesh {
  const mat = brick
    ? inkToonMaterial(0xc98b54, { variant: 'wood', flatShading: true })
    : new THREE.MeshToonMaterial({
        map: getQuestionBlockTexture(),
        color: 0xffffff,
      });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.18, 1.18), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  addFoldEdges(mesh, 20, INK, 0.85);
  return mesh;
}

export function setBlockUsedVisual(mesh: THREE.Mesh) {
  mesh.material = new THREE.MeshToonMaterial({
    map: getUsedBlockTexture(),
    color: 0xffffff,
  });
}

/** 折纸金珠 / 铜钱收集品 */
export function makeOrigamiCoin(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = inkToonMaterial(0xf7c33c, {
    variant: 'gold',
    emissive: 0x704900,
    emissiveIntensity: 0.24,
    flatShading: true,
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 8), goldMat);
  disc.rotation.x = Math.PI / 2;
  disc.castShadow = true;
  addFoldEdges(disc, 20, 0x5c360c, 0.78);
  g.add(disc);

  // 中央方孔（国风铜钱折纸细节）
  const hole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.17), new THREE.MeshBasicMaterial({ color: 0x5c360c }));
  g.add(hole);
  return g;
}

/** 3D 大陆核心收集品：大型金色折纸星印（Star Medal，每关 3 枚） */
export function makeStarMedal(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = inkToonMaterial(0xffcf40, {
    variant: 'gold',
    emissive: 0x8a5800,
    emissiveIntensity: 0.34,
    flatShading: true,
  });
  const redMat = inkToonMaterial(0xe03e32, { variant: 'vermilion', flatShading: true });

  // 立体折纸五角星
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? 0.92 : 0.42;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 1,
  });
  geo.center();
  const star = new THREE.Mesh(geo, goldMat);
  star.castShadow = true;
  addInkOutline(star, 1.07, 0x522e08);
  addFoldEdges(star, 24, 0x522e08, 0.7);
  g.add(star);

  // 中心朱砂小印珠
  const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), redMat);
  centerGem.scale.set(1, 1, 1.5);
  g.add(centerGem);

  return g;
}

/** 纸鹤强化羽（顶出问号箱获得：增加护盾与超强滑翔） */
export function makeCraneFeatherItem(): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = inkToonMaterial(0xfcf7eb, { flatShading: true });
  const goldMat = inkToonMaterial(0xffcf40, {
    variant: 'gold',
    emissive: 0x8a5800,
    emissiveIntensity: 0.32,
    flatShading: true,
  });

  const plume = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), whiteMat);
  plume.scale.set(0.55, 1.45, 0.28);
  plume.rotation.z = -0.25;
  addInkOutline(plume, 1.1, INK);
  g.add(plume);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 4), goldMat);
  tip.position.set(0.14, 0.56, 0);
  tip.rotation.z = -0.25;
  addFoldEdges(tip, 20, INK, 0.7);
  g.add(tip);

  return g;
}

/** 中途朱印存档旗（经过后旗帜翻转为朱砂印红） */
export function makeCheckpointFlag(): { group: THREE.Group; banner: THREE.Mesh } {
  const group = new THREE.Group();
  const poleMat = inkToonMaterial(0x3a2c24, { variant: 'wood' });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 6), poleMat);
  pole.position.y = 1.6;
  pole.castShadow = true;
  addFoldEdges(pole, 24, INK, 0.6);
  group.add(pole);

  const finial = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    inkToonMaterial(0xf5bc38, { variant: 'gold', flatShading: true }),
  );
  finial.position.y = 3.32;
  group.add(finial);

  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.85, 0.08),
    inkToonMaterial(0xfaf5e6, { variant: 'cream', flatShading: true }),
  );
  banner.position.set(0.68, 2.62, 0);
  banner.castShadow = true;
  addFoldEdges(banner, 20, INK, 0.75);
  group.add(banner);

  return { group, banner };
}

/** 终点折纸牌坊旗杆（经典马力欧 3D 大陆终点冲刺！） */
export function makeGoalFlagpole(theme: CourseTheme): {
  group: THREE.Group;
  flag: THREE.Group;
  poleHeight: number;
} {
  const group = new THREE.Group();
  const poleHeight = 7.6;

  // 底座石坛
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.65, 1.6),
    inkToonMaterial(0xdcd4c2, { variant: 'stone', flatShading: true }),
  );
  base.position.y = 0.325;
  base.receiveShadow = true;
  base.castShadow = true;
  addFoldEdges(base, 20, INK, 0.8);
  group.add(base);

  // 高耸朱漆旗杆
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, poleHeight, 8),
    inkToonMaterial(0xf8f1e0, { variant: 'cream' }),
  );
  pole.position.y = 0.65 + poleHeight / 2;
  pole.castShadow = true;
  addInkOutline(pole, 1.12, INK);
  group.add(pole);

  // 旗杆顶端金色折纸太阳星
  const topStar = makeStarMedal();
  topStar.scale.setScalar(0.75);
  topStar.position.y = 0.65 + poleHeight + 0.45;
  group.add(topStar);

  // 可滑动的朱砂印旗帜
  const flag = new THREE.Group();
  flag.position.set(0, 0.65 + poleHeight - 0.8, 0);
  const flagCloth = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 1.18, 0.08),
    new THREE.MeshToonMaterial({ map: getSealStampTexture(), color: 0xffffff }),
  );
  flagCloth.position.x = 1.02;
  flagCloth.castShadow = true;
  addFoldEdges(flagCloth, 20, INK, 0.82);
  flag.add(flagCloth);
  group.add(flag);

  // 旗杆后方庄重朱砂折纸牌坊（极具仪式感的终点构图）
  const arch = makeOrigamiTorii(theme, 4.4, 4.2);
  arch.position.set(2.4, 0, -2.8);
  group.add(arch);

  return { group, flag, poleHeight };
}

/** 可爱任天堂风折纸敌人建造器（3 种鲜明折纸敌人） */
export interface EnemyVisual {
  root: THREE.Group;
  body: THREE.Group;
  partA?: THREE.Object3D;
  partB?: THREE.Object3D;
}

export function makeOrigamiEnemy(kind: EnemyKind): EnemyVisual {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  if (kind === 'goomba') {
    // 墨团小妖：圆滚滚折纸墨包 + 威风八字怒眉大眼 + 小短脚
    const inkMat = inkToonMaterial(0x313c47, { variant: 'inkCliff', flatShading: true });
    const bellyMat = inkToonMaterial(0xf7efe0, { variant: 'cream', flatShading: true });
    const footMat = inkToonMaterial(0xe03e32, { variant: 'vermilion', flatShading: true });

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), inkMat);
    head.position.y = 0.62;
    head.scale.set(1.08, 0.94, 1.0);
    head.castShadow = true;
    addInkOutline(head, 1.07, INK);
    addFoldEdges(head, 24, 0x12171c, 0.5);
    body.add(head);

    // 两侧俏皮折纸尖耳
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 3), inkMat);
      ear.position.set(s * 0.42, 1.05, 0);
      ear.rotation.z = -s * 0.45;
      addInkOutline(ear, 1.1, INK);
      body.add(ear);
    }

    // 大白怒眼 + 墨瞳
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x15191f });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), whiteMat);
      eye.position.set(s * 0.21, 0.68, 0.48);
      eye.scale.set(0.95, 1.2, 0.45);
      body.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), pupilMat);
      pupil.position.set(s * 0.19, 0.67, 0.54);
      body.add(pupil);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), bellyMat);
      brow.position.set(s * 0.21, 0.85, 0.51);
      brow.rotation.z = s * 0.35;
      body.add(brow);
    }

    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.34), footMat);
    footL.position.set(-0.22, 0.09, 0.06);
    addFoldEdges(footL, 20, INK, 0.7);
    const footR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.34), footMat);
    footR.position.set(0.22, 0.09, 0.06);
    addFoldEdges(footR, 20, INK, 0.7);
    body.add(footL, footR);

    return { root, body, partA: footL, partB: footR };
  }

  if (kind === 'beetle') {
    // 折纸甲虫（类似诺库龟：踩一次变滑行龟壳！）
    const shellMat = inkToonMaterial(0x2c6f8a, { variant: 'cream', flatShading: true });
    const goldMat = inkToonMaterial(0xf5bc38, { variant: 'gold', flatShading: true });
    const headMat = inkToonMaterial(0xfbf3df, { variant: 'cream' });

    const shell = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), shellMat);
    shell.position.y = 0.54;
    shell.scale.set(1.05, 0.78, 1.25);
    shell.castShadow = true;
    addInkOutline(shell, 1.08, INK);
    addFoldEdges(shell, 20, INK, 0.75);
    body.add(shell);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 1.05), goldMat);
    ridge.position.set(0, 0.86, 0);
    addFoldEdges(ridge, 20, INK, 0.7);
    body.add(ridge);

    const headGroup = new THREE.Group();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), headMat);
    head.position.set(0, 0.44, 0.68);
    addInkOutline(head, 1.1, INK);
    headGroup.add(head);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x15191f });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), eyeMat);
      e.position.set(s * 0.11, 0.50, 0.91);
      headGroup.add(e);
    }
    body.add(headGroup);

    return { root, body, partA: headGroup, partB: shell };
  }

  // 巡逻折纸鹤（可踩在背上做空中垫脚跳板！）
  const whiteMat = inkToonMaterial(0xfdf8ec, { variant: 'cream', flatShading: true });
  const redMat = inkToonMaterial(0xe03e32, { variant: 'vermilion', flatShading: true });
  const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), whiteMat);
  torso.scale.set(0.85, 0.65, 1.65);
  torso.position.y = 0.52;
  torso.castShadow = true;
  addInkOutline(torso, 1.08, INK);
  addFoldEdges(torso, 20, INK, 0.65);
  body.add(torso);

  const neck = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.62, 4), redMat);
  neck.position.set(0, 0.76, 0.68);
  neck.rotation.x = 0.55;
  addFoldEdges(neck, 20, INK, 0.65);
  body.add(neck);

  const mkWing = (s: -1 | 1) => {
    const wp = new THREE.Group();
    wp.position.set(s * 0.25, 0.56, 0);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.35);
    shape.lineTo(s * 1.05, 0);
    shape.lineTo(0, -0.35);
    shape.closePath();
    const wMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false }),
      whiteMat,
    );
    wMesh.rotation.x = Math.PI / 2;
    wMesh.castShadow = true;
    addFoldEdges(wMesh, 20, INK, 0.72);
    wp.add(wMesh);
    return wp;
  };
  const wingL = mkWing(-1);
  const wingR = mkWing(1);
  body.add(wingL, wingR);

  return { root, body, partA: wingL, partB: wingR };
}
