import * as THREE from 'three';
import type { CourseTheme } from '../types';
import { addFoldEdges, inkToonMaterial } from './inkMaterials';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * 水墨折纸远景系统（千里江山 × 立体折纸画卷）：
 * - 宣纸淡彩渐变天空穹顶 + 朱砂红日/水墨祥云
 * - 三层立体折纸远山（淡墨远峰 / 青黛中峰 / 青绿近峦，全部带折面硬边与水墨折线）
 * - 天空中悠然盘旋的折纸千纸鹤群
 * - 飘浮宣纸光点微尘
 */
export class InkScenery {
  readonly group = new THREE.Group();
  private clouds: { mesh: THREE.Object3D; baseX: number; speed: number; range: number; phase: number }[] = [];
  private cranes: {
    group: THREE.Group;
    wingL: THREE.Object3D;
    wingR: THREE.Object3D;
    cx: number;
    cy: number;
    cz: number;
    radius: number;
    speed: number;
    phase: number;
  }[] = [];
  private sunDisc: THREE.Object3D | null = null;
  private elapsed = 0;

  build(theme: CourseTheme, centerX: number, centerZ: number) {
    this.clear();
    const rand = seeded(theme.id === 'qinglu' ? 108 : 209);

    // 1. 宣纸水墨渐变天空球
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 64;
    skyCanvas.height = 512;
    const ctx = skyCanvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, theme.skyTop);
    grad.addColorStop(0.46, theme.skyMid);
    grad.addColorStop(0.70, theme.skyBottom);
    grad.addColorStop(1.0, theme.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 512);

    // 柔和宣纸横纹云气带
    ctx.fillStyle = 'rgba(255, 252, 242, 0.14)';
    for (let i = 0; i < 16; i++) {
      ctx.fillRect(0, 170 + i * 16, 64, 5);
    }
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(210, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    skyDome.position.set(centerX, 0, centerZ);
    this.group.add(skyDome);

    // 2. 朱砂红日（东方水墨画卷的标志性视觉锚点）
    const sunGroup = new THREE.Group();
    sunGroup.position.set(centerX + 46, 44, centerZ - 95);
    const sunCore = new THREE.Mesh(
      new THREE.CircleGeometry(10.5, 32),
      new THREE.MeshBasicMaterial({ color: theme.sunColor, fog: false }),
    );
    sunGroup.add(sunCore);

    // 淡晕光环
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 128;
    glowCanvas.height = 128;
    const gctx = glowCanvas.getContext('2d')!;
    const g2 = gctx.createRadialGradient(64, 64, 12, 64, 64, 62);
    g2.addColorStop(0, theme.sunGlow);
    g2.addColorStop(1, 'rgba(255,255,255,0)');
    gctx.fillStyle = g2;
    gctx.fillRect(0, 0, 128, 128);
    const glowTex = new THREE.CanvasTexture(glowCanvas);
    const sunHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 42),
      new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, fog: false, depthWrite: false }),
    );
    sunHalo.position.z = -0.3;
    sunGroup.add(sunHalo);
    this.group.add(sunGroup);
    this.sunDisc = sunGroup;

    // 3. 三层水墨折纸远山（远淡墨、中青黛、近青绿折纸峰峦）
    const layers = [
      { distZ: -78, baseY: -22, count: 14, hMin: 24, hMax: 46, rMin: 16, rMax: 28, color: theme.mountainFar, edgeOpacity: 0.22 },
      { distZ: -46, baseY: -20, count: 13, hMin: 18, hMax: 34, rMin: 11, rMax: 19, color: theme.mountainMid, edgeOpacity: 0.36 },
      { distZ: -25, baseY: -18, count: 11, hMin: 11, hMax: 22, rMin: 7, rMax: 13, color: theme.mountainNear, edgeOpacity: 0.5 },
    ];
    for (const L of layers) {
      const mMat = inkToonMaterial(L.color, { variant: 'inkCliff', flatShading: true });
      for (let i = 0; i < L.count; i++) {
        const px = centerX - 95 + (i / (L.count - 1)) * 210 + (rand() - 0.5) * 14;
        const pz = centerZ + L.distZ + (rand() - 0.5) * 14;
        const h = L.hMin + rand() * (L.hMax - L.hMin);
        const r = L.rMin + rand() * (L.rMax - L.rMin);
        const sides = rand() > 0.5 ? 5 : 4;

        const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, sides), mMat);
        peak.position.set(px, L.baseY + h * 0.5, pz);
        peak.rotation.y = rand() * Math.PI;
        addFoldEdges(peak, 15, 0x26353e, L.edgeOpacity);
        this.group.add(peak);

        // 山巅留白折纸雪/云顶（青绿山水点睛）
        if (rand() > 0.45) {
          const cap = new THREE.Mesh(
            new THREE.ConeGeometry(r * 0.34, h * 0.34, sides),
            inkToonMaterial(0xf8f3e6, { flatShading: true }),
          );
          cap.position.set(px, L.baseY + h * 0.84, pz);
          cap.rotation.y = peak.rotation.y;
          this.group.add(cap);
        }
      }
    }

    // 4. 远景与云谷下的折纸祥云（棱面宣纸白云）
    const cloudMat = inkToonMaterial(0xfbf7ec, { flatShading: true });
    for (let i = 0; i < 18; i++) {
      const cloud = new THREE.Group();
      const puffs = 2 + Math.floor(rand() * 3);
      for (let p = 0; p < puffs; p++) {
        const r = 1.6 + rand() * 1.9;
        const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), cloudMat);
        mesh.position.set((p - (puffs - 1) / 2) * 2.1, (rand() - 0.5) * 0.7, (rand() - 0.5) * 0.8);
        mesh.scale.set(1.45, 0.55, 0.85);
        addFoldEdges(mesh, 26, 0x7b8b94, 0.26);
        cloud.add(mesh);
      }
      const bx = centerX - 75 + rand() * 170;
      const by = rand() > 0.38 ? 14 + rand() * 20 : -10 - rand() * 6;
      const bz = centerZ - 14 - rand() * 52;
      cloud.position.set(bx, by, bz);
      this.group.add(cloud);
      this.clouds.push({
        mesh: cloud,
        baseX: bx,
        speed: 0.45 + rand() * 0.65,
        range: 14 + rand() * 14,
        phase: rand() * Math.PI * 2,
      });
    }

    // 5. 空中悠然滑翔的折纸千纸鹤群
    const craneMat = inkToonMaterial(0xfcf7eb, { flatShading: true });
    const redTipMat = inkToonMaterial(theme.accentRed, { flatShading: true });
    for (let i = 0; i < 7; i++) {
      const cg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), craneMat);
      body.scale.set(0.65, 0.5, 1.8);
      addFoldEdges(body, 20, 0x2a333c, 0.55);
      cg.add(body);

      const neck = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 3), craneMat);
      neck.position.set(0, 0.25, 0.65);
      neck.rotation.x = 0.65;
      cg.add(neck);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.6, 3), redTipMat);
      tail.position.set(0, 0.22, -0.68);
      tail.rotation.x = -0.8;
      cg.add(tail);

      const makeWing = (side: -1 | 1) => {
        const wp = new THREE.Group();
        const shape = new THREE.Shape();
        shape.moveTo(0, 0.2);
        shape.lineTo(side * 1.15, 0);
        shape.lineTo(0, -0.25);
        shape.closePath();
        const wm = new THREE.Mesh(new THREE.ShapeGeometry(shape), craneMat);
        wm.rotation.x = Math.PI / 2;
        wm.material.side = THREE.DoubleSide;
        wp.add(wm);
        return wp;
      };
      const wingL = makeWing(-1);
      const wingR = makeWing(1);
      cg.add(wingL, wingR);

      const scale = 0.65 + rand() * 0.55;
      cg.scale.setScalar(scale);
      this.group.add(cg);

      this.cranes.push({
        group: cg,
        wingL,
        wingR,
        cx: centerX - 35 + rand() * 90,
        cy: 11 + rand() * 12,
        cz: centerZ - 14 - rand() * 28,
        radius: 6 + rand() * 9,
        speed: 0.22 + rand() * 0.22,
        phase: rand() * Math.PI * 2,
      });
    }
  }

  update(dt: number, camPos: THREE.Vector3) {
    this.elapsed += dt;
    for (const c of this.clouds) {
      c.mesh.position.x = c.baseX + Math.sin(this.elapsed * c.speed * 0.12 + c.phase) * c.range;
    }
    for (const cr of this.cranes) {
      const ang = this.elapsed * cr.speed + cr.phase;
      const nx = cr.cx + Math.cos(ang) * cr.radius;
      const nz = cr.cz + Math.sin(ang) * cr.radius * 0.55;
      const ny = cr.cy + Math.sin(ang * 2) * 1.1;
      cr.group.position.set(nx, ny, nz);
      cr.group.rotation.y = Math.atan2(-Math.sin(ang) * cr.radius, Math.cos(ang) * cr.radius * 0.55);
      const flap = Math.sin(this.elapsed * 5.2 + cr.phase) * 0.45;
      cr.wingL.rotation.z = flap;
      cr.wingR.rotation.z = -flap;
    }
    if (this.sunDisc) {
      this.sunDisc.lookAt(camPos);
    }
  }

  clear() {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.clouds = [];
    this.cranes = [];
    this.sunDisc = null;
  }
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  vrx: number;
  vry: number;
  life: number;
  maxLife: number;
  gravity: number;
  growRing?: boolean;
}

/** 水墨笔触 + 折纸纸屑粒子系统 */
export class InkParticles {
  readonly group = new THREE.Group();
  private list: Particle[] = [];

  private geoTri = new THREE.ConeGeometry(0.14, 0.24, 3);
  private geoOrb = new THREE.DodecahedronGeometry(0.14, 0);
  private geoRing = new THREE.RingGeometry(0.32, 0.52, 20);

  constructor() {
    this.geoRing.rotateX(-Math.PI / 2);
  }

  /** 跑动/落地小水墨纸尘 */
  puff(x: number, y: number, z: number, count = 4, color = 0xf8f3e4) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const spd = 1.2 + Math.random() * 1.8;
      const m = new THREE.Mesh(this.geoOrb, mat.clone());
      m.position.set(x, y + 0.1, z);
      m.scale.setScalar(0.55 + Math.random() * 0.45);
      this.group.add(m);
      this.list.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 0.9 + Math.random() * 1.2,
        vz: Math.sin(ang) * spd,
        vrx: 3,
        vry: 4,
        life: 0.34,
        maxLife: 0.34,
        gravity: 3.5,
      });
    }
  }

  /** 折纸星屑 / 踩怪墨花 / 顶箱金箔爆发 */
  burst(x: number, y: number, z: number, color: number, count = 12, speed = 5.5) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfcf7eb : color,
        transparent: true,
        opacity: 1,
      });
      const m = new THREE.Mesh(i % 2 === 0 ? this.geoTri : this.geoOrb, mat);
      m.position.set(x, y, z);
      m.scale.setScalar(0.75 + Math.random() * 0.65);
      this.group.add(m);
      const ang = Math.random() * Math.PI * 2;
      const horiz = speed * (0.45 + Math.random() * 0.65);
      this.list.push({
        mesh: m,
        vx: Math.cos(ang) * horiz,
        vy: speed * (0.5 + Math.random() * 0.7),
        vz: Math.sin(ang) * horiz,
        vrx: (Math.random() - 0.5) * 14,
        vry: (Math.random() - 0.5) * 14,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
        gravity: 13.5,
      });
    }
  }

  /** 下压重印 / 开关触发 朱砂水墨波纹圆环 */
  shockwave(x: number, y: number, z: number, color = 0xe03e32) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.geoRing, mat);
    m.position.set(x, y + 0.06, z);
    m.scale.setScalar(0.5);
    this.group.add(m);
    this.list.push({
      mesh: m,
      vx: 0,
      vy: 0,
      vz: 0,
      vrx: 0,
      vry: 0,
      life: 0.42,
      maxLife: 0.42,
      gravity: 0,
      growRing: true,
    });
  }

  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.list.splice(i, 1);
        continue;
      }
      const ratio = p.life / p.maxLife;
      if (p.growRing) {
        const s = 0.6 + (1 - ratio) * 4.4;
        p.mesh.scale.setScalar(s);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.85;
      } else {
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += p.vrx * dt;
        p.mesh.rotation.y += p.vry * dt;
        p.mesh.scale.multiplyScalar(1 - dt * 1.2);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, ratio * 1.4);
      }
    }
  }

  clear() {
    for (const p of this.list) {
      this.group.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.list = [];
  }
}
