import * as THREE from 'three';

/** 彩纸屑粒子（收集/对折/落地反馈——纸做的世界，粒子也是小纸片） */
export class Particles {
  readonly group = new THREE.Group();
  private pool: {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    spin: number;
  }[] = [];
  private readonly cap = 90;

  private spawn(x: number, y: number, color: number, size: number, vx: number, vy: number, life: number) {
    let mesh: THREE.Mesh;
    if (this.pool.length >= this.cap) {
      const old = this.pool.shift()!;
      mesh = old.mesh;
      this.group.remove(mesh);
      (mesh.material as THREE.Material).dispose();
    }
    mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false }),
    );
    mesh.position.set(x, y, 0.4);
    mesh.rotation.z = Math.random() * Math.PI;
    this.group.add(mesh);
    this.pool.push({ mesh, vx, vy, life, maxLife: life, spin: (Math.random() - 0.5) * 12 });
  }

  burst(x: number, y: number, colors: number[], n = 14, speed = 3.6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.spawn(
        x,
        y,
        colors[Math.floor(Math.random() * colors.length)],
        0.1 + Math.random() * 0.12,
        Math.cos(a) * s,
        Math.sin(a) * s + 1.6,
        0.55 + Math.random() * 0.35,
      );
    }
  }

  puff(x: number, y: number) {
    for (let i = 0; i < 6; i++) {
      const a = Math.PI + Math.random() * Math.PI; // 向上半圈
      const s = 0.6 + Math.random() * 1.2;
      this.spawn(x, y, 0xffffff, 0.09 + Math.random() * 0.08, Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.4, 0.3 + Math.random() * 0.2);
    }
  }

  update(dt: number) {
    for (const p of [...this.pool]) {
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.pool.splice(this.pool.indexOf(p), 1);
        continue;
      }
      p.vy -= 5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.rotation.z += p.spin * dt;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, p.life / p.maxLife * 1.6);
    }
  }

  clear() {
    for (const p of this.pool) {
      this.group.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    }
    this.pool = [];
  }
}
