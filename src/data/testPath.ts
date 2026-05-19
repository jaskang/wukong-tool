import type { Coordinate3D } from '../types';
import rawTestPathPoints from './testPathPoints.json';

export const POINT_COUNT = 1000;
export const COORDINATE_MIN = -10000;
export const COORDINATE_MAX = 10000;
export const MAX_STEP_DISTANCE = 420;

export const testPathPoints = rawTestPathPoints satisfies Coordinate3D[];
