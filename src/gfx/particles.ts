import * as THREE from 'three';

/** 3D 翻滚彩纸屑与棉絮落尘粒子（三角/方形折纸片三轴翻滚 + 轻盈飘落空气阻力） */
export class Particles {
  readonly group = new THREE.Group();
  private pool: {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    rx: number;
    ry: number;
    rz: number;
    isPuff: boolean;
  }[] = [];
  private readonly cap = 120;

  private spawnConfetti(x: number, y: number, color: number, size: number, vx: number, vy: number, life: number) {
    if (this.pool.length >= this.cap) {
      const old = this.pool.shift()!;
      this.group.remove(old.mesh);
      old.mesh.geometry.dispose();
      (old.mesh.material as THREE.Material).dispose();
    }
    const geo =
      Math.random() > 0.45
        ? new THREE.PlaneGeometry(size, size * 0.72)
        : new THREE.CircleGeometry(size * 0.65, 3);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.78,
        metalness: 0,
        transparent: true,
        opacity: 1,
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(x, y, 0.45 + (Math.random() - 0.5) * 0.35);
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    this.group.add(mesh);
    this.pool.push({
      mesh,
      vx,
      vy,
      vz: (Math.random() - 0.5) * 1.4,
      life,
      maxLife: life,
      rx: (Math.random() - 0.5) * 14,
      ry: (Math.random() - 0.5) * 14,
      rz: (Math.random() - 0.5) * 12,
      isPuff: false,
    });
  }

  private spawnPuff(x: number, y: number, size: number, vx: number, vy: number, life: number) {
    if (this.pool.length >= this.cap) {
      const old = this.pool.shift()!;
      this.group.remove(old.mesh);
      old.mesh.geometry.dispose();
      (old.mesh.material as THREE.Material).dispose();
    }
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(size, 8, 6),
      new THREE.MeshStandardMaterial({
        color: 0xfffdf5,
        roughness: 1,
        transparent: true,
        opacity: 0.85,
      }),
    );
    mesh.position.set(x, y + 0.04, 0.35);
    this.group.add(mesh);
    this.pool.push({
      mesh,
      vx,
      vy,
      vz: (Math.random() - 0.5) * 0.4,
      life,
      maxLife: life,
      rx: 0,
      ry: 0,
      rz: 0,
      isPuff: true,
    });
  }

  burst(x: number, y: number, colors: number[], n = 16, speed = 3.8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.45 + Math.random() * 0.75);
      this.spawnConfetti(
        x,
        y,
        colors[Math.floor(Math.random() * colors.length)],
        0.12 + Math.random() * 0.11,
        Math.cos(a) * s,
        Math.sin(a) * s + 1.9,
        0.65 + Math.random() * 0.4,
      );
    }
  }

  puff(x: number, y: number) {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + Math.random() * Math.PI;
      const s = 0.7 + Math.random() * 1.1;
      this.spawnPuff(
        x + (Math.random() - 0.5) * 0.25,
        y,
        0.075 + Math.random() * 0.055,
        Math.cos(a) * s * 0.85,
        Math.abs(Math.sin(a)) * s * 0.55 + 0.35,
        0.34 + Math.random() * 0.18,
      );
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
      if (p.isPuff) {
        p.vx *= Math.exp(-3.5 * dt);
        p.vy *= Math.exp(-2.5 * dt);
        p.mesh.scale.addScalar(dt * 1.5);
      } else {
        // 彩纸片空气阻力与轻盈飘落
        p.vy -= 4.8 * dt;
        p.vx *= Math.exp(-1.2 * dt);
        p.mesh.rotation.x += p.rx * dt;
        p.mesh.rotation.y += p.ry * dt;
        p.mesh.rotation.z += p.rz * dt;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      (p.mesh.material as THREE.MeshStandardMaterial).opacity = Math.min(1, (p.life / p.maxLife) * 1.6);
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
