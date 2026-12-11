import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const target = join(root, '_site');
const games = {
  'knopik-tap': { exportDir: 'out' },
  'knopik-go': { exportDir: 'out' },
  'irbis-game': { version: '3.1.2 BETA' },
  ottisk: {},
  'blue-game': {},
};

const builds = {};
for (const [id, game] of Object.entries(games)) {
  const project = join(root, 'games', id);
  const source = game.exportDir ? join(project, game.exportDir) : project;
  const entry = join(source, 'index.html');
  if (!(await stat(entry, { throwIfNoEntry: false }))?.isFile()) {
    throw new Error(`Missing game entry: ${entry}`);
  }
  const version = game.exportDir
    ? JSON.parse(await readFile(join(project, 'package.json'), 'utf8')).version
    : game.version;
  builds[id] = { source, version };
}

await rm(target, { recursive: true, force: true });
await cp(join(root, 'launcher'), target, { recursive: true });
await mkdir(join(target, 'games'), { recursive: true });
for (const [id, build] of Object.entries(builds)) {
  await cp(build.source, join(target, 'games', id), { recursive: true });
}
const catalog = Object.fromEntries(
  Object.entries(builds).map(([id, { version }]) => [id, { version }]),
);
await writeFile(join(target, 'game-builds.js'), `window.BLUE_GAME_BUILDS = ${JSON.stringify(catalog)};\n`);
await writeFile(join(target, '.nojekyll'), '');
console.log(`Prepared ${Object.keys(builds).length} games in ${target}`);
