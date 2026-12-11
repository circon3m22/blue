import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const target = join(root, '_site');
const authSource = await readFile(join(root, 'games/knopik-tap/app/supabase-client.ts'), 'utf8');
const authUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? authSource.match(/DEFAULT_SUPABASE_URL = "([^"]+)"/)[1];
const authKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? authSource.match(/DEFAULT_PUBLISHABLE_KEY = "([^"]+)"/)[1];
if (!authKey.startsWith('sb_publishable_')) throw new Error('BLUE requires a Supabase publishable key');
const authStorageKey = `sb-${new URL(authUrl).hostname.split('.')[0]}-auth-token`;
const gate = await readFile(join(root, 'scripts/game-gate.js'), 'utf8');
const aura = await readFile(join(root, 'launcher/aura.js'), 'utf8');
const goAccess = await readFile(join(root, 'games/knopik-go/app/go-access.ts'), 'utf8');
const goUsers = [...goAccess.matchAll(/"([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})"/g)].map(match => match[1]);
if (!goUsers.length) throw new Error('Missing Knopik GO access list');
const games = {
  'knopik-tap': { exportDir: 'out' },
  'knopik-go': { exportDir: 'out' },
  'irbis-game': { version: '3.1.2 BETA' },
  ottisk: { version: '0.1.0' },
  'blue-game': { version: '0.1.0' },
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
  if (!version) throw new Error('Missing version for '+id);
  builds[id] = { source, version };
}

await rm(target, { recursive: true, force: true });
await cp(join(root, 'launcher'), target, { recursive: true });
const glassProject = join(root, 'scripts', 'launcher-glass');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
execFileSync(npm, ['ci', '--no-audit', '--no-fund'], { cwd: glassProject, stdio: 'inherit', shell: process.platform === 'win32' });
execFileSync(npm, ['run', 'build'], { cwd: glassProject, stdio: 'inherit', shell: process.platform === 'win32' });
await cp(join(glassProject, 'vendor', 'LICENSE'), join(target, 'launcher-glass-LICENSE.txt'));
const cachedSupabase = join(root, '.blue-build/supabase.js');
const supabaseBundle = (await stat(cachedSupabase, { throwIfNoEntry: false }))?.isFile()
  ? cachedSupabase
  : join(root, 'games/knopik-tap/node_modules/@supabase/supabase-js/dist/umd/supabase.js');
await cp(supabaseBundle, join(target, 'supabase.js'));
await mkdir(join(target, 'games'), { recursive: true });
const catalog = {};
const packs = {};
for (const [id, build] of Object.entries(builds)) {
  const destination = join(target, 'games', id);
  await cp(build.source, destination, { recursive: true });
  const entries = [];
  for (const file of await files(destination)) {
    if (file.endsWith('.html')) {
      const body = await readFile(file, 'utf8');
      const launcher = relative(join(file, '..'), target).split(sep).join('/') + '/';
      const config = JSON.stringify({ id, launcher, authStorageKey });
      const injected = `<script>${aura}\nconst blueGameConfig=${config};\n${gate}\n</script>`;
      // Ottisk has an implicit head; inject before its first game script too.
      const html = /<head\b[^>]*>/i.test(body)
        ? body.replace(/<head\b[^>]*>/i, head => head + injected)
        : body.replace(/<html\b[^>]*>/i, head => head + injected);
      if (html === body) throw new Error('Cannot inject BLUE gate: '+file);
      await writeFile(file,html);
    }
    const bytes = await readFile(file);
    entries.push([sitePath(file), bytes.length, digest(bytes)]);
  }
  const release = digest(JSON.stringify(entries)).slice(0, 20);
  catalog[id] = {
    version: build.version,
    release,
    bytes: entries.reduce((sum, entry) => sum + entry[1], 0),
    ...(id === 'knopik-go' && { allowedUsers: goUsers }),
  };
  packs[id] = { release, entries };
}
const musicPath = 'assets/library/launcher-music.mp3';
const hasMusic = (await stat(join(target, musicPath), { throwIfNoEntry: false }))?.isFile() ?? false;
await writeFile(join(target, 'game-builds.js'), `window.BLUE_GAME_BUILDS = ${JSON.stringify(catalog)};\nwindow.BLUE_LAUNCHER_MUSIC = ${JSON.stringify(hasMusic ? musicPath : null)};\n`);
await writeFile(join(target, 'auth-config.js'),
  `window.BLUE_AUTH = ${JSON.stringify({ url: authUrl, key: authKey, storageKey: authStorageKey })};\n`);
await writeFile(join(target, '.nojekyll'), '');
const shell = (await files(target)).map(sitePath).filter(file =>
  !file.startsWith('games/') && !file.startsWith('.') && file !== 'sw.js');
const shellDigests = await Promise.all(shell.map(async file =>
  digest(await readFile(join(target, decodeURIComponent(file))))));
const shellVersion = digest(JSON.stringify(shellDigests)).slice(0, 20);
await writeFile(join(target, 'blue-manifest.js'),
  `self.BLUE_MANIFEST = ${JSON.stringify({ shell, shellVersion, packs })};\n`);
console.log(`Prepared ${Object.keys(builds).length} games in ${target}`);

function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

function sitePath(file) {
  return relative(target, file).split(sep).map(encodeURIComponent).join('/');
}

async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  // The Pages artifact excludes hidden files, including Next's .nojekyll.
  const paths = await Promise.all(entries.filter(entry => !entry.name.startsWith('.')).map(entry => {
    const file = join(dir, entry.name);
    return entry.isDirectory() ? files(file) : file;
  }));
  return paths.flat().sort();
}
