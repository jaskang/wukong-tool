export const POINT_COUNT = 1000;
export const COORDINATE_MIN = -10000;
export const COORDINATE_MAX = 10000;
export const MAX_STEP_DISTANCE = 420;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const roundCoordinate = (value) => Math.round(value * 100) / 100;

const createSeededRandom = (seed) => {
  let state = seed >>> 0;

  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
};

const keepInsideBounds = (point) => {
  point.x = clamp(point.x, COORDINATE_MIN, COORDINATE_MAX);
  point.y = clamp(point.y, COORDINATE_MIN, COORDINATE_MAX);
  point.z = clamp(point.z, COORDINATE_MIN, COORDINATE_MAX);

  const edgePadding = 900;
  const nearXEdge = point.x < COORDINATE_MIN + edgePadding || point.x > COORDINATE_MAX - edgePadding;
  const nearZEdge = point.z < COORDINATE_MIN + edgePadding || point.z > COORDINATE_MAX - edgePadding;

  if (nearXEdge || nearZEdge) {
    point.heading += Math.PI * 0.72;
  }
};

export const createTestPath = (count = POINT_COUNT) => {
  const random = createSeededRandom(20260519);
  const cursor = {
    x: -7600,
    y: -180,
    z: -6800,
    heading: 0.54,
  };
  const points = [];

  for (let index = 0; index < count; index += 1) {
    points.push({
      x: roundCoordinate(cursor.x),
      y: roundCoordinate(cursor.y),
      z: roundCoordinate(cursor.z),
    });

    const wideBend = Math.sin(index / 28) * 0.075;
    const localTurn = (random() - 0.5) * 0.28;
    const roadCurve = Math.sin(index / 93) * 0.04;
    cursor.heading += wideBend + localTurn + roadCurve;

    const stride = 115 + random() * 135 + Math.sin(index / 17) * 38;
    const lateralDrift = (random() - 0.5) * 54;
    const climb = Math.sin(index / 21) * 54 + (random() - 0.5) * 36;

    cursor.x += Math.cos(cursor.heading) * stride + Math.cos(cursor.heading + Math.PI / 2) * lateralDrift;
    cursor.z += Math.sin(cursor.heading) * stride + Math.sin(cursor.heading + Math.PI / 2) * lateralDrift;
    cursor.y += climb;

    keepInsideBounds(cursor);
  }

  return points;
};
