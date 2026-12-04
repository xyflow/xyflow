import test from 'node:test';
import assert from 'node:assert/strict';

import { getSmoothStepPath, Position } from '../../packages/system/dist/index.js';

const BORDER_RADIUS = 20;
const OFFSET = 40;
const EPSILON = 1e-6;

function parsePath(path) {
  return path.match(/[MLQ][^MLQ]*/g).map((command) => {
    const type = command[0];
    // The path generator uses both whitespace and commas to separate coordinates.
    const values = command
      .slice(1)
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    assert.equal(values.length, type === 'Q' ? 4 : 2, `Invalid path command: ${command}`);
    assert.ok(values.every(Number.isFinite), `Invalid path coordinates: ${command}`);
    return { type, values };
  });
}

function direction(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  return length <= EPSILON ? null : [dx / length, dy / length];
}

function assertRoundedPath(path, radius) {
  let current;
  let previousDirection;
  let bends = 0;

  const assertTangent = (nextDirection) => {
    if (previousDirection && nextDirection) {
      assert.ok(
        previousDirection.every((value, index) => Math.abs(value - nextDirection[index]) < EPSILON),
        `Found a sharp corner in path: ${path}`
      );
    }
  };

  for (const { type, values } of parsePath(path)) {
    const point = { x: values[0], y: values[1] };
    if (type === 'M') {
      current = point;
      continue;
    }

    const entryDirection = direction(current, point);
    assertTangent(entryDirection);

    if (type === 'L') {
      // A zero-length line must not hide a direction change at the next segment.
      previousDirection = entryDirection ?? previousDirection;
      current = point;
      continue;
    }

    const end = { x: values[2], y: values[3] };
    const exitDirection = direction(point, end);
    const entrySize = Math.hypot(point.x - current.x, point.y - current.y);
    const exitSize = Math.hypot(end.x - point.x, end.y - point.y);
    assert.ok(entrySize > 0 && entrySize <= radius + EPSILON, `Invalid bend radius in: ${path}`);
    assert.ok(Math.abs(entrySize - exitSize) < EPSILON, `Unequal bend sizes in: ${path}`);
    assert.ok(Math.abs(entryDirection[0] * exitDirection[0] + entryDirection[1] * exitDirection[1]) < EPSILON);
    previousDirection = exitDirection;
    current = end;
    bends++;
  }

  return bends;
}

// checks that p lies on the orthogonal segment from a to b
const isOnSegment = (a, b, p) =>
  (a.x === b.x && p.x === a.x && Math.min(a.y, b.y) <= p.y && p.y <= Math.max(a.y, b.y)) ||
  (a.y === b.y && p.y === a.y && Math.min(a.x, b.x) <= p.x && p.x <= Math.max(a.x, b.x));

// For an aligned same-side detour the path must leave the baseline before either handle, never visit
// the opposite handle early, and never overlap itself along the baseline axis.
function assertDetour(path, position, { sourceX, sourceY, targetX, targetY }) {
  const horizontal = position === Position.Left || position === Position.Right;
  const endpoints = parsePath(path)
    .filter(({ type }) => type !== 'M')
    .map(({ type, values }) => (type === 'L' ? { x: values[0], y: values[1] } : { x: values[2], y: values[3] }));

  const baseline = [];
  let current = { x: sourceX, y: sourceY };
  for (const [index, point] of endpoints.entries()) {
    if (index !== 0) {
      assert.ok(!isOnSegment(current, point, { x: sourceX, y: sourceY }), `Path revisits the source in: ${path}`);
    }
    if (index !== endpoints.length - 1) {
      assert.ok(!isOnSegment(current, point, { x: targetX, y: targetY }), `Path hits the target early in: ${path}`);
    }
    if (horizontal ? current.y === sourceY && point.y === sourceY : current.x === sourceX && point.x === sourceX) {
      const a = horizontal ? current.x : current.y;
      const b = horizontal ? point.x : point.y;
      baseline.push([Math.min(a, b), Math.max(a, b)]);
    }
    current = point;
  }

  baseline.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < baseline.length; i++) {
    assert.ok(baseline[i][0] >= baseline[i - 1][1] - EPSILON, `Baseline segments overlap in: ${path}`);
  }
}

function params(position, distance, perpendicular = false) {
  const horizontal = position === Position.Left || position === Position.Right;
  return {
    sourceX: 100,
    sourceY: 100,
    targetX: 100 + (horizontal !== perpendicular ? distance : 0),
    targetY: 100 + (horizontal !== perpendicular ? 0 : distance),
    sourcePosition: position,
    targetPosition: position,
    borderRadius: BORDER_RADIUS,
    offset: OFFSET,
  };
}

for (const position of Object.values(Position)) {
  for (const distance of [-300, -10, 10, 300]) {
    test(`rounds aligned ${position}/${position} handles separated by ${distance}`, () => {
      const options = params(position, distance);
      const [path, labelX, labelY] = getSmoothStepPath(options);
      assert.equal(assertRoundedPath(path, BORDER_RADIUS), 4);

      const commands = parsePath(path);
      assert.deepEqual(commands[0].values, [options.sourceX, options.sourceY]);
      assert.deepEqual(commands.at(-1).values, [options.targetX, options.targetY]);

      const horizontal = position === Position.Left || position === Position.Right;
      const labelOffset = Math.abs((horizontal ? labelY : labelX) - 100);
      assert.equal(labelOffset, OFFSET, 'Keep the label on the perpendicular detour');
    });
  }

  for (const distance of [-200, 200]) {
    test(`preserves rounding for perpendicular alignment of ${position}/${position} handles (${distance})`, () => {
      const [path] = getSmoothStepPath(params(position, distance, true));
      assert.equal(assertRoundedPath(path, BORDER_RADIUS), 2);
    });
  }

  // A detour whose endpoints are closer than the offset must not route its inner corner onto or past
  // the opposite handle, and the outgoing and returning baseline segments must not overlap.
  for (const distance of [-10, -1, -0.5, -0.25, 0.25, 0.5, 1, 10]) {
    test(`routes aligned ${position}/${position} handles separated by ${distance} around the detour`, () => {
      const options = params(position, distance);
      const [path] = getSmoothStepPath(options);
      assert.equal(assertRoundedPath(path, BORDER_RADIUS), 4);
      assertDetour(path, position, options);
    });
  }

  // Sub-pixel offsets used to produce a negative gapOffset: the inner corner collapsed into a sharp
  // hairpin or reversed the detour and overlapped the baseline.
  for (const [offset, distance] of [
    [0.5, 0.5],
    [0.5, -0.5],
    [0.75, 0.25],
    [0.75, -0.25],
    [0.9, 0.1],
    [0.9, -0.1],
    [0.5, 0.25],
    [0.8, 0.5],
    [0.2, 0.2],
  ]) {
    test(`routes aligned ${position}/${position} handles at offset ${offset} separated by ${distance}`, () => {
      const options = { ...params(position, distance), offset };
      const [path] = getSmoothStepPath(options);
      assert.equal(assertRoundedPath(path, BORDER_RADIUS), 4);
      assertDetour(path, position, options);
    });
  }

  test(`supports zero borderRadius for aligned ${position}/${position} handles`, () => {
    const options = { ...params(position, 300), borderRadius: 0 };
    const [path] = getSmoothStepPath(options);
    const commands = parsePath(path);
    for (const { type, values } of commands) {
      if (type === 'Q') {
        assert.deepEqual(values.slice(0, 2), values.slice(2));
      }
    }
    assert.deepEqual(commands.at(-1).values, [options.targetX, options.targetY]);
  });

  test(`keeps degenerate ${position}/${position} inputs finite`, () => {
    for (const options of [{ ...params(position, 300), offset: 0 }, params(position, 0)]) {
      const [path, ...coordinates] = getSmoothStepPath(options);
      parsePath(path);
      assert.ok(coordinates.every(Number.isFinite));
    }
  });
}

test('preserves a straight path between opposite facing handles', () => {
  const [path] = getSmoothStepPath({ ...params(Position.Right, 300), targetPosition: Position.Left });
  assert.equal(path, 'M100 100L400 100');
});
