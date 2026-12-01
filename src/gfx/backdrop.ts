import * as THREE from 'three';
import type { Palette } from '../levels';
import { feltMaterial, paperMaterial, woodStickMaterial, corrugatedTexture } from './paper';

/**
 * 《耀西的手工世界》风格 3D 桌面微缩立体书远景与前景：
 * - 带纸纹肌理的暖色天空卡纸背板
 * - 细白线垂吊的剪纸纸盘太阳 + 蓬松毛毡云 + 悬线纸星挂饰
 * - 中景巨型日常手工物件（斜条纹纸吸管柱、彩色三角纸旗拉花串、瓦楞小屋、旋转小风车）——一眼建立微缩玩具比例尺！
 * - 3 层白色裁纸描边 + 缝线虚线剪纸山丘
 * - 暖阳空气微尘浮游粒子 + 前景深色折纸草叶遮挡
 */
export class Backdrop {
  readonly group = new THREE.Group();
  private parallax: { obj: THREE.Object3D; baseX: number; factor: number }[] = [];
  private clouds: { obj: THREE.Object3D; baseX: number; baseY: number; speed: number; range: number; phase: number }[] = [];
  private swayItems: { obj: THREE.Object3D; phase: number; amp: number }[] = [];
  private sunRig: THREE.Group | null = null;
  private windmills: THREE.Object3D[] = [];
  private motes: { obj: THREE.Mesh; baseX: number; baseY: number; phase: number }[] = [];
  private elapsed = 0;

  build(p: Palette, width: number) {
    this.clear();

    // 1. 细腻纸纹渐变天空背板（不受场景雾影响，保持清澈亮蓝）
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 96),
      new THREE.MeshBasicMaterial({ map: skyPaperTexture(p.skyTop, p.skyBottom), depthWrite: false, fog: false }),
    );
    sky.position.set(width / 2, 11, -28);
    this.group.add(sky);
    this.parallax.push({ obj: sky, baseX: width / 2, factor: 0.08 });

    // 2. 悬线手工纸盘太阳
    const sunRig = new THREE.Group();
    const sunBaseX = width * 0.72;
    sunRig.position.set(sunBaseX, 16.5, -22);
    const sunString = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 7.2, 6),
      new THREE.MeshBasicMaterial({ color: 0xf7f2e4 }),
    );
    sunString.position.y = -3.6;
    sunRig.add(sunString);

    const sunBody = new THREE.Group();
    sunBody.position.y = -7.2;
    const sunWhite = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.35, 0.12, 24),
      paperMaterial(0xfffdf5),
    );
    sunWhite.rotation.x = Math.PI / 2;
    sunWhite.position.z = -0.06;
    sunBody.add(sunWhite);
    const sunCore = new THREE.Mesh(
      new THREE.CylinderGeometry(2.05, 2.05, 0.14, 24),
      feltMaterial(p.sun, { repeatX: 2, repeatY: 2 }),
    );
    sunCore.rotation.x = Math.PI / 2;
    sunBody.add(sunCore);
    const rayMat = paperMaterial(0xffc236);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.15, 3), rayMat);
      ray.position.set(Math.cos(a) * 2.58, Math.sin(a) * 2.58, -0.02);
      ray.rotation.z = a - Math.PI / 2;
      sunBody.add(ray);
    }
    // 暖阳柔和金色光晕（让太阳散发灿烂阳光感）
    const sunGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 13.5),
      new THREE.MeshBasicMaterial({
        map: sunGlowTexture(),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
      }),
    );
    sunGlow.position.z = -0.25;
    sunBody.add(sunGlow);
    sunRig.add(sunBody);
    this.group.add(sunRig);
    this.sunRig = sunRig;
    this.parallax.push({ obj: sunRig, baseX: sunBaseX, factor: 0.06 });

    // 3. 悬线蓬松毛毡云朵（纯白蓬松自提亮，阳光下不发灰）
    const cloudMat = feltMaterial(0xffffff, { repeatX: 1.8, repeatY: 1.8 });
    cloudMat.emissive.setHex(0xffffff);
    cloudMat.emissiveIntensity = 0.22;
    const stringMat = new THREE.MeshBasicMaterial({ color: 0xf5f0e2, transparent: true, opacity: 0.82 });
    const cloudCount = Math.max(7, Math.round(width / 6.5));
    for (let i = 0; i < cloudCount; i++) {
      const puff = new THREE.Group();
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 8.5, 5), stringMat);
      wire.position.y = 4.6;
      puff.add(wire);

      for (const [ox, oy, r] of [
        [-1.05, -0.05, 0.72],
        [-0.35, 0.34, 0.92],
        [0.45, 0.25, 0.85],
        [1.12, -0.08, 0.68],
      ] as const) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), cloudMat);
        b.position.set(ox, oy, (i % 2 === 0 ? 1 : -1) * 0.08);
        b.scale.set(1.05, 0.72, 0.65);
        puff.add(b);
      }
      const sc = 0.72 + (i % 3) * 0.28;
      puff.scale.setScalar(sc);
      const cx = (i / cloudCount) * (width + 24) - 12;
      const cy = 5.9 + (i % 3) * 1.45;
      puff.position.set(cx, cy, -16 - (i % 3) * 3.2);
      this.group.add(puff);
      this.clouds.push({
        obj: puff,
        baseX: cx,
        baseY: cy,
        speed: 0.09 + (i % 4) * 0.04,
        range: width + 26,
        phase: i * 1.3,
      });
    }

    // 4. 悬线剪纸小星星挂饰（穿插在云朵之间，教室手工挂饰氛围）
    const hangStarCols = [0xffd857, 0xffa6c4, 0x82d8f7];
    const hangCount = Math.max(4, Math.floor(width / 12));
    for (let i = 0; i < hangCount; i++) {
      const rig = new THREE.Group();
      const sx = 6 + i * 12.5;
      const sy = 13.5;
      const drop = 4.4 + (i % 3) * 1.2;
      rig.position.set(sx, sy, -13.5);
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, drop, 5), stringMat);
      wire.position.y = -drop / 2;
      rig.add(wire);
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        paperMaterial(hangStarCols[i % hangStarCols.length]),
      );
      star.scale.set(1, 1, 0.25);
      star.position.y = -drop;
      rig.add(star);
      this.group.add(rig);
      this.parallax.push({ obj: rig, baseX: sx, factor: 0.26 });
      this.swayItems.push({ obj: rig, phase: i * 1.7, amp: 0.065 });
    }

    // 5. 中景巨型彩色条纹纸吸管柱 + 空中彩旗拉花串（耀西手工世界最具代表性的“微缩玩具比例尺”！）
    const strawLayer = new THREE.Group();
    const strawCount = Math.max(3, Math.floor(width / 15));
    const strawColors = ['#e85850', '#58b8e0', '#62c458', '#f2a43c'];
    for (let i = 0; i < strawCount; i++) {
      const sx = 8 + i * 15.5;
      const col = strawColors[i % strawColors.length];
      const strawH = 7.2 + (i % 2) * 1.8;
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, strawH, 16),
        new THREE.MeshStandardMaterial({
          map: stripedStrawTexture(col),
          roughness: 0.65,
        }),
      );
      straw.position.set(sx, strawH / 2 - 4.8, 0);
      straw.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.05;
      strawLayer.add(straw);

      // 相邻吸管之间拉一条彩色三角纸旗拉花串！
      if (i < strawCount - 1) {
        const garland = makeBuntingGarland(15.5, 1.35);
        garland.position.set(sx + 7.75, 2.2 + (i % 2) * 0.6, 0.3);
        strawLayer.add(garland);
      }
    }
    strawLayer.position.set(0, 0, -11.8);
    this.group.add(strawLayer);
    this.parallax.push({ obj: strawLayer, baseX: 0, factor: 0.42 });

    // 6. 三层剪纸白边山丘（带迷你纸艺小屋、剪纸树与旋转风车）
    const hillSpecs = [
      { color: p.hillFar, y: -3.6, z: -21, factor: 0.2, h: 12.5, deco: false },
      { color: p.hillMid, y: -4.2, z: -14.5, factor: 0.34, h: 10.5, deco: true },
      { color: p.hillNear, y: -4.8, z: -9.5, factor: 0.5, h: 8.6, deco: true },
    ];
    for (let li = 0; li < hillSpecs.length; li++) {
      const hl = hillSpecs[li];
      const layer = new THREE.Group();
      const hillW = width + 54;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(hillW, hl.h),
        new THREE.MeshStandardMaterial({
          map: craftHillTexture(hl.color, li + 1),
          emissive: new THREE.Color(hl.color),
          emissiveIntensity: 0.24,
          transparent: true,
          roughness: 0.9,
          metalness: 0,
        }),
      );
      layer.add(m);

      if (hl.deco) {
        const count = Math.max(4, Math.floor(width / 9));
        for (let k = 0; k < count; k++) {
          const rx = -hillW * 0.38 + (k / count) * hillW * 0.76 + li * 3.5;
          const ry = hl.h * 0.14 + Math.sin(k * 2.1 + li) * 0.9;
          if ((k + li) % 3 === 0) {
            const house = makeMiniPaperHouse(k);
            house.position.set(rx, ry, 0.35);
            house.scale.setScalar(li === 1 ? 0.95 : 1.15);
            layer.add(house);
          } else if ((k + li) % 3 === 1) {
            const mill = makeMiniWindmill();
            mill.position.set(rx, ry, 0.35);
            mill.scale.setScalar(li === 1 ? 0.9 : 1.1);
            layer.add(mill);
            this.windmills.push(mill.userData.blades as THREE.Object3D);
          } else {
            const miniTree = makeBgCardTree(hl.color);
            miniTree.position.set(rx, ry, 0.3);
            miniTree.scale.setScalar(li === 1 ? 0.85 : 1.05);
            layer.add(miniTree);
          }
        }
      }

      layer.position.set(width / 2, hl.y, hl.z);
      this.group.add(layer);
      this.parallax.push({ obj: layer, baseX: width / 2, factor: hl.factor });
    }

    // 7. 极细微暖阳微尘光点（放在中后景，绝不遮挡游玩层视线）
    const moteGeo = new THREE.CircleGeometry(0.032, 8);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0xfff8dc,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const moteCount = Math.min(20, Math.max(10, Math.floor(width * 0.3)));
    for (let i = 0; i < moteCount; i++) {
      const mx = (i / moteCount) * width;
      const my = 1.2 + ((i * 29) % 10) * 0.55;
      const mz = -5.5 - ((i * 13) % 4) * 1.2;
      const m = new THREE.Mesh(moteGeo, moteMat);
      m.position.set(mx, my, mz);
      this.group.add(m);
      this.motes.push({ obj: m, baseX: mx, baseY: my, phase: i * 1.1 });
    }

    // 8. 前景立体书盒遮挡：深色折纸草叶（强视差 > 1，柔和框住画面下沿）
    const bladeTex = foldedBladeTexture();
    const bladeMat = new THREE.MeshBasicMaterial({
      map: bladeTex,
      transparent: true,
      color: 0x2a7a36,
      depthWrite: false,
      opacity: 0.82,
    });
    const fgCount = Math.ceil(width / 3.4);
    for (let i = 0; i < fgCount; i++) {
      const hgt = 1.8 + ((i * 37) % 10) * 0.15;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, hgt), bladeMat);
      const bx = (i / fgCount) * (width * 1.2) - 6;
      m.position.set(bx, hgt / 2 - 2.95, 4.6);
      m.rotation.z = ((i % 5) - 2) * 0.14;
      this.group.add(m);
      this.parallax.push({ obj: m, baseX: bx, factor: 1.14 });
    }
  }

  update(camX: number, dt: number) {
    this.elapsed += dt;
    for (const l of this.parallax) {
      l.obj.position.x = l.baseX + camX * l.factor;
    }
    for (const c of this.clouds) {
      c.baseX += c.speed * dt;
      if (c.baseX > c.range) c.baseX = -16;
      c.obj.position.x = c.baseX + camX * 0.18;
      c.obj.position.y = c.baseY + Math.sin(this.elapsed * 0.9 + c.phase) * 0.16;
      c.obj.rotation.z = Math.sin(this.elapsed * 0.6 + c.phase) * 0.03;
    }
    for (const sw of this.swayItems) {
      sw.obj.rotation.z = Math.sin(this.elapsed * 1.1 + sw.phase) * sw.amp;
    }
    if (this.sunRig) {
      this.sunRig.rotation.z = Math.sin(this.elapsed * 0.65) * 0.045;
    }
    for (const b of this.windmills) {
      b.rotation.z -= dt * 1.1;
    }
    for (const mt of this.motes) {
      mt.obj.position.x = mt.baseX + Math.sin(this.elapsed * 0.45 + mt.phase) * 0.35;
      mt.obj.position.y = mt.baseY + Math.cos(this.elapsed * 0.65 + mt.phase) * 0.25;
    }
  }

  clear() {
    for (const child of [...this.group.children]) {
      this.group.remove(child);
      child.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else (m.material as THREE.Material).dispose();
        }
      });
    }
    this.parallax = [];
    this.clouds = [];
    this.swayItems = [];
    this.windmills = [];
    this.motes = [];
    this.sunRig = null;
  }
}

/** 空中彩旗拉花串（悬链弧线 + 11 面三角彩纸旗） */
function makeBuntingGarland(span: number, sag: number): THREE.Group {
  const g = new THREE.Group();
  const pts: THREE.Vector3[] = [];
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs - 0.5;
    const x = t * span;
    const y = (t * t * 4 - 1) * sag;
    pts.push(new THREE.Vector3(x, y, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const rope = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 20, 0.025, 6, false),
    new THREE.MeshBasicMaterial({ color: 0xf6efdc }),
  );
  g.add(rope);

  const flagCols = [0xe84d46, 0xffd24a, 0x56bce8, 0xf59ec0, 0x62c458];
  const flagCount = 11;
  for (let i = 1; i <= flagCount; i++) {
    const u = i / (flagCount + 1);
    const pos = curve.getPoint(u);
    const flag = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.42, 3),
      paperMaterial(flagCols[i % flagCols.length]),
    );
    flag.position.set(pos.x, pos.y - 0.2, 0.02);
    flag.rotation.z = Math.PI + (u - 0.5) * 0.35;
    g.add(flag);
  }
  return g;
}

/** 斜条纹纸吸管纹理 */
function stripedStrawTexture(stripeHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fffdf7';
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = stripeHex;
  for (let y = -128; y < 384; y += 44) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(128, y + 64);
    g.lineTo(128, y + 86);
    g.lineTo(0, y + 22);
    g.closePath();
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 2.5);
  return t;
}

/** 迷你瓦楞纸小房子 */
function makeMiniPaperHouse(idx: number): THREE.Group {
  const h = new THREE.Group();
  const roofColors = [0xe5534b, 0x5ab8e0, 0xf29f3d];
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.95, 0.7),
    new THREE.MeshStandardMaterial({ color: 0xf7ecd6, map: corrugatedTexture(), roughness: 0.92 }),
  );
  wall.position.y = 0.48;
  h.add(wall);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(0.92, 0.72, 4),
    paperMaterial(roofColors[idx % roofColors.length]),
  );
  roof.position.y = 1.28;
  roof.rotation.y = Math.PI / 4;
  h.add(roof);

  const win = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.28),
    new THREE.MeshBasicMaterial({ color: 0xffe484 }),
  );
  win.position.set(0.24, 0.56, 0.36);
  const door = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.46),
    paperMaterial(0xa46b3c),
  );
  door.position.set(-0.22, 0.24, 0.36);
  h.add(win, door);
  return h;
}

/** 迷你手工旋转小风车 */
function makeMiniWindmill(): THREE.Group {
  const m = new THREE.Group();
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.38, 1.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xfaf0dc, map: corrugatedTexture(), roughness: 0.9 }),
  );
  tower.position.y = 0.75;
  m.add(tower);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.32, 8), paperMaterial(0xe5434b));
  cap.position.y = 1.65;
  m.add(cap);

  const blades = new THREE.Group();
  blades.position.set(0, 1.32, 0.28);
  const stickMat = woodStickMaterial();
  const sailMat = paperMaterial(0xfff8e6);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.85, 0.03), stickMat);
    stick.position.y = 0.42;
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.58), sailMat);
    sail.position.set(0.11, 0.52, 0.01);
    arm.add(stick, sail);
    blades.add(arm);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10), paperMaterial(0xe5434b));
  hub.rotation.x = Math.PI / 2;
  blades.add(hub);
  m.add(blades);
  m.userData.blades = blades;
  return m;
}

/** 远景剪纸白边小树 */
function makeBgCardTree(hillHex: string): THREE.Group {
  const t = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.08), woodStickMaterial(0xc99c68));
  trunk.position.y = 0.35;
  t.add(trunk);

  const col = new THREE.Color(hillHex).offsetHSL(0.01, 0.05, -0.1);
  const whiteBack = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.35, 6), paperMaterial(0xfffdf6));
  whiteBack.position.set(0, 1.15, -0.05);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.54, 1.24, 6), feltMaterial(col, { repeatX: 1, repeatY: 1 }));
  crown.position.set(0, 1.16, 0.02);
  t.add(whiteBack, crown);
  return t;
}

/** 带细腻水彩纸肌理的渐变天空 */
function skyPaperTexture(top: string, bottom: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, top);
  grad.addColorStop(0.72, bottom);
  grad.addColorStop(1, '#fffaf0');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 600; i++) {
    g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(60,90,110,0.025)';
    g.fillRect((i * 73) % 256, (i * 139) % 256, 6, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 剪纸白边 + 白色缝线虚线 + 瓦楞纹理的远景丘陵 */
function craftHillTexture(color: string, variant: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 512, 192);

  const tracePath = (yOffset: number) => {
    g.beginPath();
    g.moveTo(0, 192);
    const peaks = variant === 1 ? [60, 190, 320, 445] : variant === 2 ? [95, 240, 390] : [75, 210, 345, 470];
    const baseY = 128 + yOffset;
    g.lineTo(0, baseY);
    for (let i = 0; i < peaks.length; i++) {
      const px = peaks[i];
      const nextX = i === peaks.length - 1 ? 512 : (px + peaks[i + 1]) / 2;
      const h = 44 + ((i + variant) % 2) * 32;
      g.quadraticCurveTo(px, baseY - h, nextX, baseY);
    }
    g.lineTo(512, 192);
    g.closePath();
  };

  tracePath(-6);
  g.fillStyle = '#fffdf7';
  g.fill();

  tracePath(0);
  g.fillStyle = color;
  g.fill();

  g.save();
  g.clip();
  for (let x = 0; x < 512; x += 10) {
    g.fillStyle = x % 20 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)';
    g.fillRect(x, 0, 4, 192);
  }
  g.restore();

  g.save();
  tracePath(10);
  g.setLineDash([8, 8]);
  g.strokeStyle = 'rgba(255, 253, 244, 0.65)';
  g.lineWidth = 2.5;
  g.stroke();
  g.restore();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = 3;
  return t;
}

/** 带中折线明暗的前景折纸草叶 */
function foldedBladeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(32, 0);
  g.quadraticCurveTo(16, 128, 4, 256);
  g.lineTo(32, 256);
  g.closePath();
  g.fill();
  g.fillStyle = '#d4d4d4';
  g.beginPath();
  g.moveTo(32, 0);
  g.lineTo(32, 256);
  g.lineTo(60, 256);
  g.quadraticCurveTo(48, 128, 32, 0);
  g.closePath();
  g.fill();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 暖阳辐射光晕贴图 */
function sunGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255, 240, 148, 0.95)');
  grad.addColorStop(0.4, 'rgba(255, 224, 110, 0.36)');
  grad.addColorStop(1, 'rgba(255, 232, 140, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
