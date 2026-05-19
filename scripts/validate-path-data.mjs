import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COORDINATE_MAX,
  COORDINATE_MIN,
  MAX_STEP_DISTANCE,
  POINT_COUNT,
} from './path-generator.mjs';

const distanceBetween = (current, next) => {
  const dx = next.x - current.x;
  const dy = next.y - current.y;
  const dz = next.z - current.z;
  return Math.hypot(dx, dy, dz);
};

const scriptDir = dirname(fileURLToPath(import.meta.url));
const dataPath = resolve(scriptDir, '../src/data/testPathPoints.json');
const points = JSON.parse(await readFile(dataPath, 'utf8'));
const failures = [];

if (points.length !== POINT_COUNT) {
  failures.push(`Expected ${POINT_COUNT} points, got ${points.length}.`);
}

points.forEach((point, index) => {
  for (const axis of ['x', 'y', 'z']) {
    if (point[axis] < COORDINATE_MIN || point[axis] > COORDINATE_MAX) {
      failures.push(`Point ${index + 1} ${axis}=${point[axis]} is out of range.`);
    }
  }

  if (index > 0) {
    const distance = distanceBetween(points[index - 1], point);

    if (distance > MAX_STEP_DISTANCE) {
      failures.push(`Point ${index} -> ${index + 1} jumps ${distance.toFixed(2)} units.`);
    }
  }
});

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log(
  `Validated ${POINT_COUNT} path points in [${COORDINATE_MIN}, ${COORDINATE_MAX}] with max step <= ${MAX_STEP_DISTANCE}.`,
);
