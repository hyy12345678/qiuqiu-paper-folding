import { describe, expect, it } from 'vitest';
import { findShadowSurfaceY, resolveMove3D, type Box3D } from './physics3d';

const makeBox = (overrides: Partial<Box3D> & { id: string }): Box3D => ({
  minX: -5,
  maxX: 5,
  minY: -2,
  maxY: 0,
  minZ: -5,
  maxZ: 5,
  active: true,
  tag: 'island',
  ...overrides,
});

describe('physics3d', () => {
  it('lands cleanly on top of an active platform', () => {
    const floor = makeBox({ id: 'floor', maxY: 0, minY: -2 });
    const res = resolveMove3D(0, 0.2, 0, 0, -10, 0, 0.05, 0.42, 1.48, [floor]);
    expect(res.grounded).toBe(true);
    expect(res.y).toBeCloseTo(0, 5);
    expect(res.vy).toBe(0);
    expect(res.groundBox?.id).toBe('floor');
  });

  it('blocks horizontal motion against solid walls on X and Z axes', () => {
    const wallX = makeBox({ id: 'wallX', minX: 2, maxX: 4, minY: 0, maxY: 4 });
    const resX = resolveMove3D(1.5, 0.5, 0, 10, 0, 0, 0.05, 0.42, 1.48, [wallX]);
    expect(resX.wallHit).toBe(true);
    expect(resX.x).toBeCloseTo(2 - 0.42, 5);
    expect(resX.vx).toBe(0);

    const wallZ = makeBox({ id: 'wallZ', minZ: 2, maxZ: 4, minY: 0, maxY: 4 });
    const resZ = resolveMove3D(0, 0.5, 1.5, 0, 0, 10, 0.05, 0.42, 1.48, [wallZ]);
    expect(resZ.wallHit).toBe(true);
    expect(resZ.z).toBeCloseTo(2 - 0.42, 5);
    expect(resZ.vz).toBe(0);
  });

  it('auto-steps smoothly over tiny origami bridge seams (<= 0.24)', () => {
    const seam = makeBox({ id: 'seam', minX: 1, maxX: 4, minY: -0.5, maxY: 0.18 });
    const res = resolveMove3D(0.5, 0, 0, 6, 0, 0, 0.05, 0.42, 1.48, [seam]);
    expect(res.grounded).toBe(true);
    expect(res.y).toBeCloseTo(0.18, 5);
    expect(res.wallHit).toBe(false);
  });

  it('detects ceiling head-bump on question blocks', () => {
    const qBlock = makeBox({
      id: 'blk_0',
      minX: -0.6,
      maxX: 0.6,
      minY: 2.3,
      maxY: 3.5,
      minZ: -0.6,
      maxZ: 0.6,
      tag: 'block',
      refIndex: 0,
    });
    const res = resolveMove3D(0, 0.7, 0, 0, 12, 0, 0.05, 0.42, 1.48, [qBlock]);
    expect(res.ceilingBox?.id).toBe('blk_0');
    expect(res.ceilingBox?.refIndex).toBe(0);
    expect(res.y).toBeCloseTo(2.3 - 1.48, 5);
    expect(res.vy).toBeLessThan(0);
  });

  it('passes through inactive boxes (folded bridges / flipped panels)', () => {
    const inactive = makeBox({ id: 'bridge_0', maxY: 0, minY: -0.4, active: false });
    const res = resolveMove3D(0, 0.1, 0, 0, -10, 0, 0.05, 0.42, 1.48, [inactive]);
    expect(res.grounded).toBe(false);
    expect(res.y).toBeLessThan(0);
  });

  it('finds the highest active surface directly below for drop-shadow projection', () => {
    const low = makeBox({ id: 'low', maxY: 0, minY: -2 });
    const mid = makeBox({ id: 'mid', maxY: 2.5, minY: 2.0 });
    const highAbove = makeBox({ id: 'high', maxY: 8.0, minY: 7.5 });
    const inactive = makeBox({ id: 'off', maxY: 4.0, minY: 3.5, active: false });

    expect(findShadowSurfaceY(0, 5.0, 0, [low, mid, highAbove, inactive])).toBe(2.5);
    expect(findShadowSurfaceY(20, 5.0, 0, [low, mid])).toBeNull();
  });
});
