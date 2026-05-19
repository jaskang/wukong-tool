import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createTestPath } from './path-generator.mjs';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const outputPath = resolve(scriptDir, '../src/data/testPathPoints.json');
const points = createTestPath();

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(points, null, 2)}\n`, 'utf8');

console.log(`Generated ${points.length} path points at ${outputPath}`);
