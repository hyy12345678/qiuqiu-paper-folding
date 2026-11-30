import * as THREE from 'three';
import type { Palette } from '../levels';

/** 分层视差远景：渐变天空 → 云 → 远山 → 近山（“桌面上的立体书”观感） */
export class Backdrop {
  readonly group = new THREE.Group();
  private parallax: { obj: THREE.Object3D; baseX: number; factor: number }[] = [];
  private clouds: { obj: THREE.Mesh; baseX: number; speed: number; range: number }[] = [];

  build(p: Palette, width: number) {
    this.clear();

    // 天空（竖向渐变）
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 90),
      new THREE.MeshBasicMaterial({ map: gradientTexture(p.skyTop, p.skyBottom), depthWrite: false }),
    );
    sky.position.set(width / 2, 10, -26);
    this.group.add(sky);
    this.parallax.push({ obj: sky, baseX: width / 2, factor: 0.1 });

    // 远山 / 近山（丘陵剪影）
    const hills = [
      { color: p.hillFar, y: -2.2, z: -20, factor: 0.28, h: 15 },
      { color: p.hillNear, y: -3.4, z: -16, factor: 0.45, h: 12 },
    ];
    for (const hl of hills) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(width + 60, hl.h),
        new THREE.MeshBasicMaterial({ map: hillTexture(hl.color), transparent: true, depthWrite: false }),
      );
      m.position.set(width / 2, hl.y, hl.z);
      this.group.add(m);
      this.parallax.push({ obj: m, baseX: width / 2, factor: hl.factor });
    }

    // 纸云
    const cloudTex = cloudTexture();
    for (let i = 0; i < Math.max(6, Math.round(width / 7)); i++) {
      const s = 0.8 + Math.random() * 1.2;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4 * s, 1.7 * s),
        new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.92 }),
      );
      m.position.set(Math.random() * (width + 20) - 10, 5.5 + Math.random() * 3.5, -22);
      this.group.add(m);
      this.clouds.push({ obj: m, baseX: m.position.x, speed: 0.12 + Math.random() * 0.18, range: width + 30 });
    }
  }

  update(camX: number, dt: number) {
    for (const l of this.parallax) {
      l.obj.position.x = l.baseX + camX * l.factor;
    }
    for (const c of this.clouds) {
      c.baseX += c.speed * dt;
      if (c.baseX > c.range) c.baseX = -20;
      c.obj.position.x = c.baseX + camX * 0.2;
    }
  }

  clear() {
    for (const child of [...this.group.children]) {
      this.group.remove(child);
      const m = child as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | undefined;
      mat?.dispose();
    }
    this.parallax = [];
    this.clouds = [];
  }
}

function gradientTexture(top: string, bottom: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function hillTexture(color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, 128);
  const bumps = [64, 160, 256, 352, 448];
  for (let i = 0; i < bumps.length; i++) {
    const r = 46 + (i % 2) * 22;
    g.quadraticCurveTo(bumps[i], 128 - r * 1.7, bumps[i] + 44, 128 - r * 0.4);
  }
  g.lineTo(512, 128);
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = 3;
  return t;
}

function cloudTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  const blob = (x: number, y: number, r: number) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  blob(34, 42, 18);
  blob(64, 34, 24);
  blob(96, 42, 17);
  g.fillRect(34, 42, 62, 16);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
