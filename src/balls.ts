import * as THREE from 'three';
import { CFG } from './config';
import { clamp } from './util';
import type { Solid } from './physics';
import { sweep, overlap } from './physics';
import { foldNormalTexture } from './gfx/paper';

/**
 * 纸团系统：抛物线投掷 + 弹跳 + 手工贴纸虚线瞄准弧。
 */
export class BallSystem {
  readonly group = new THREE.Group();
  private balls: {
    pos: THREE.Vector2;
    vel: THREE.Vector2;
    life: number;
    mesh: THREE.Mesh;
  }[] = [];

  private dots: THREE.Mesh[] = [];

  constructor() {
    const dotTex = aimDotTexture();
    const dotGeo = new THREE.PlaneGeometry(0.24, 0.24);
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: dotTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const d = new THREE.Mesh(dotGeo, mat);
      d.visible = false;
      d.userData.idx = i;
      this.group.add(d);
      this.dots.push(d);
    }
  }

  throwBall(x: number, y: number, angle: number, power: number) {
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(CFG.ballSize / 2, 1),
      new THREE.MeshStandardMaterial({
        color: 0xfff9ec,
        normalMap: foldNormalTexture(),
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.9,
        flatShading: true,
      }),
    );
    mesh.position.set(x, y, 0.3);
    mesh.castShadow = true;
    this.group.add(mesh);
    const speed = CFG.ballSpeed * power;
    this.balls.push({
      pos: new THREE.Vector2(x, y),
      vel: new THREE.Vector2(Math.cos(angle) * speed, Math.sin(angle) * speed),
      life: CFG.ballLife,
      mesh,
    });
  }

  showAim(x: number, y: number, angle: number, power: number) {
    const speed = CFG.ballSpeed * power;
    let px = x;
    let py = y;
    let vx = Math.cos(angle) * speed;
    let vy = Math.sin(angle) * speed;
    const step = 1 / 14;
    for (let i = 0; i < this.dots.length; i++) {
      px += vx * step;
      py += vy * step;
      vy += CFG.ballGravity * step;
      const d = this.dots[i];
      d.visible = py > y - 3;
      d.position.set(px, py, 0.45);
      const t = 1 - i / this.dots.length;
      d.scale.setScalar(0.65 + t * 0.5);
      (d.material as THREE.MeshBasicMaterial).opacity = 0.85 * t + 0.15;
    }
  }

  hideAim() {
    for (const d of this.dots) d.visible = false;
  }

  /** 返回被纸团吃到的收集品索引（由 game 通过 pick 回调判定） */
  update(dt: number, solids: Solid[], pick: (x: number, y: number, r: number) => void): boolean {
    let anyBounce = false;
    for (const b of this.balls) {
      b.life -= dt;
      const box = { x: b.pos.x - CFG.ballSize / 2, y: b.pos.y - CFG.ballSize / 2, w: CFG.ballSize, h: CFG.ballSize };
      const hit = sweep(box, b.vel.x * dt, b.vel.y * dt, solids);
      b.pos.set(box.x + CFG.ballSize / 2, box.y + CFG.ballSize / 2);
      if (hit.left || hit.right) b.vel.x *= -0.5;
      if (hit.up) b.vel.y = -Math.abs(b.vel.y) * 0.3;
      if (hit.down) {
        if (Math.abs(b.vel.y) > 2.2) {
          b.vel.y = -b.vel.y * CFG.ballRestitution;
          anyBounce = true;
        } else {
          b.vel.y = 0;
          b.vel.x *= Math.exp(-6 * dt);
        }
      }
      b.vel.y += CFG.ballGravity * dt;
      b.mesh.position.set(b.pos.x, b.pos.y, 0.3);
      b.mesh.rotation.x += dt * 9;
      b.mesh.rotation.y += dt * 7;
      pick(b.pos.x, b.pos.y, CFG.ballSize / 2 + 0.32);
      const mat = b.mesh.material as THREE.MeshStandardMaterial;
      if (b.life < 0.4) {
        mat.transparent = true;
        mat.opacity = clamp(b.life / 0.4, 0, 1);
      }
    }
    const alive = this.balls.filter((b) => {
      if (b.life <= 0) {
        this.group.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        return false;
      }
      return true;
    });
    this.balls = alive;
    return anyBounce;
  }

  clearAll() {
    for (const b of this.balls) {
      this.group.remove(b.mesh);
      b.mesh.geometry.dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    this.balls = [];
  }
}

function aimDotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fffdf7';
  g.beginPath();
  g.arc(32, 32, 26, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e5434b';
  g.beginPath();
  g.arc(32, 32, 16, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function ballHitsBox(bx: number, by: number, r: number, box: { x: number; y: number; w: number; h: number }): boolean {
  return overlap({ x: bx - r, y: by - r, w: r * 2, h: r * 2 }, box);
}
