/** 层：纸的正面 / 纸的背面 */
export type Layer = 'front' | 'back';

export interface Box {
  /** 左下角 x */
  x: number;
  /** 左下角 y */
  y: number;
  w: number;
  h: number;
}

/** 静态碰撞体（平台等） */
export interface Solid extends Box {
  layer: Layer;
  oneWay: boolean;
}

export interface SweepHit {
  left: boolean;
  right: boolean;
  down: boolean;
  up: boolean;
}

export function overlap(a: Box, b: Box): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function boxAt(x: number, y: number, r: number): Box {
  return { x: x - r, y: y - r, w: r * 2, h: r * 2 };
}

export function pointNear(px: number, py: number, x: number, y: number, r: number): boolean {
  return overlap(boxAt(px, py, r * 0.5), boxAt(x, y, r * 0.5));
}

/**
 * 轴分离 + 微步扫掠的 AABB 移动（自写物理核心）。
 * 每步 ≤0.2 单位，杜绝高速穿透；oneWay 平台只在下落且脚在台面上方时生效。
 * 就地修改 box，返回碰撞信息。
 */
export function sweep(box: Box, dx: number, dy: number, solids: Solid[]): SweepHit {
  const hit: SweepHit = { left: false, right: false, down: false, up: false };
  const dist = Math.max(Math.abs(dx), Math.abs(dy));
  const steps = Math.max(1, Math.ceil(dist / 0.2));
  let sx = dx / steps;
  let sy = dy / steps;
  for (let i = 0; i < steps; i++) {
    if (sx !== 0) {
      box.x += sx;
      for (const s of solids) {
        if (s.oneWay) continue;
        if (overlap(box, s)) {
          if (sx > 0) {
            box.x = s.x - box.w;
            hit.right = true;
          } else {
            box.x = s.x + s.w;
            hit.left = true;
          }
          sx = 0;
          break;
        }
      }
    }
    if (sy !== 0) {
      const bottomBefore = box.y;
      box.y += sy;
      for (const s of solids) {
        const solidNow = !s.oneWay || (sy < 0 && bottomBefore >= s.y + s.h - 0.05);
        if (solidNow && overlap(box, s)) {
          if (sy > 0) {
            box.y = s.y - box.h;
            hit.up = true;
          } else {
            box.y = s.y + s.h;
            hit.down = true;
          }
          sy = 0;
          break;
        }
      }
    }
    if (sx === 0 && sy === 0) break;
  }
  return hit;
}

/** 脚下 0.03 探测是否着地 */
export function grounded(box: Box, solids: Solid[]): boolean {
  const probe: Box = { x: box.x, y: box.y - 0.03, w: box.w, h: box.h };
  for (const s of solids) {
    if (s.oneWay && box.y < s.y + s.h - 0.05) continue;
    if (overlap(probe, s)) return true;
  }
  return false;
}

/** 在 [x0,x1] 范围内找到不高于 maxY 的最高台面（用于贴纸阴影 / 翻面落地） */
export function groundTopAt(x0: number, x1: number, maxY: number, solids: Solid[]): number {
  let best = -Infinity;
  for (const s of solids) {
    const top = s.y + s.h;
    if (top > maxY + 0.01) continue;
    if (s.x + s.w < x0 || s.x > x1) continue;
    if (top > best) best = top;
  }
  return best;
}
