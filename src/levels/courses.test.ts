import { describe, expect, it } from 'vitest';
import { COURSES } from './courses';
import type { IslandDef, Vec3 } from '../types';

function isSupportedByIsland(pt: Vec3, islands: IslandDef[]): boolean {
  return islands.some(
    (isl) =>
      pt.x >= isl.x - isl.w / 2 &&
      pt.x <= isl.x + isl.w / 2 &&
      pt.z >= isl.z - isl.d / 2 &&
      pt.z <= isl.z + isl.d / 2 &&
      pt.y >= isl.y - 0.1 &&
      pt.y <= isl.y + 1.5,
  );
}

describe('courses integrity', () => {
  it('defines at least 2 playable courses with unique IDs', () => {
    expect(COURSES.length).toBeGreaterThanOrEqual(2);
    const ids = new Set(COURSES.map((c) => c.id));
    expect(ids.size).toBe(COURSES.length);
  });

  for (const course of COURSES) {
    describe(`${course.code} ${course.title}`, () => {
      it('has exactly 3 golden star medals', () => {
        expect(course.starMedals).toHaveLength(3);
      });

      it('places spawn, checkpoint, and goal on valid islands', () => {
        expect(isSupportedByIsland(course.spawn, course.islands)).toBe(true);
        expect(isSupportedByIsland(course.checkpoint, course.islands)).toBe(true);
        expect(isSupportedByIsland(course.goal, course.islands)).toBe(true);
      });

      it('links every folding bridge to a valid switch', () => {
        const switchIds = new Set(course.switches.map((s) => s.id));
        for (const bridge of course.foldBridges) {
          expect(switchIds.has(bridge.switchId)).toBe(true);
          expect(bridge.segments).toBeGreaterThan(0);
        }
      });

      it('keeps fallY safely below every island', () => {
        for (const isl of course.islands) {
          expect(course.fallY).toBeLessThan(isl.y - isl.h);
        }
      });
    });
  }
});
