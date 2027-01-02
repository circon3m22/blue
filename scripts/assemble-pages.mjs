import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { optimizeLauncherArt, versionBlueTile, versionGoTile, versionTapTile } from './optimize-launcher-art.mjs';
import { buildGo2Offline } from './go2-offline.mjs';
import { tapDesktopEntry, tapPhonePage } from './tap-phone.mjs';
import { optimizeIrbisAudio, optimizeKnopikGoAudio } from './optimize-irbis-audio.mjs';
import { pruneIrbisUnusedVisuals } from './irbis-visual-prune.mjs';
import { tapLegacyPackExclusions } from './tap-install-legacy-art.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const target = join(root, '_site');
const authSource = await readFile(join(root, 'games/knopik-tap/app/supabase-client.ts'), 'utf8');
const authUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? authSource.match(/DEFAULT_SUPABASE_URL = "([^"]+)"/)[1];
const authKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? authSource.match(/DEFAULT_PUBLISHABLE_KEY = "([^"]+)"/)[1];
if (!authKey.startsWith('sb_publishable_')) throw new Error('BLUE requires a Supabase publishable key');
const authStorageKey = `sb-${new URL(authUrl).hostname.split('.')[0]}-auth-token`;
const gate = await readFile(join(root, 'scripts/game-gate.js'), 'utf8');
const playtime = await readFile(join(root, 'launcher/playtime.js'), 'utf8');
const aura = await readFile(join(root, 'launcher/aura.js'), 'utf8');
const one = await readFile(join(root, 'launcher/blue-one/achievements.js'), 'utf8');
const oneCloud = await readFile(join(root, 'launcher/blue-one/cloud.js'), 'utf8');
const goAccess = await readFile(join(root, 'games/knopik-go/app/go-access.ts'), 'utf8');
const goUsers = [...goAccess.matchAll(/"([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})"/g)].map(match => match[1]);
if (!goUsers.length) throw new Error('Missing Knopik GO access list');
const games = {
  'knopik-tap': { exportDir: 'out' },
  'knopik-go': { exportDir: 'out' },
  'irbis-game': { version: '3.2.4 BETA' },
  ottisk: { version: '0.2.7' },
  'blue-game': { version: '0.1.10' },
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
// The original Daylight master exceeds GitHub's single-blob limit.
const daylightParts = join(root, 'media/daylight');
const partNames = (await readdir(daylightParts)).filter(name => /^part-\d{2}$/.test(name)).sort();
const daylight = Buffer.concat(await Promise.all(partNames.map(name => readFile(join(daylightParts, name)))));
if (digest(daylight) !== '53bbb458beb9b8c1059bd9c2bf684896a13508a7c8566b78aa76c595fa86c2bd') {
  throw new Error('Invalid KNOPIK GO2 Daylight trailer');
}
await writeFile(join(target, 'tiser/daylight/KNOPIK_GO2_Daylight.mp4'), daylight);
await optimizeLauncherArt(target);
await versionBlueTile(target);
await versionGoTile(target);
await versionTapTile(target);
const cachedSupabase = join(root, '.blue-build/supabase.js');
const supabaseBundle = (await stat(cachedSupabase, { throwIfNoEntry: false }))?.isFile()
  ? cachedSupabase
  : join(root, 'games/knopik-tap/node_modules/@supabase/supabase-js/dist/umd/supabase.js');
await cp(supabaseBundle, join(target, 'supabase.js'));
await mkdir(join(target, 'games'), { recursive: true });
// SNOW opens directly by URL, outside the launcher catalog and installation gate.
await cp(join(root, 'games/snow/dist'), join(target, 'games/snow'), { recursive: true });
await cp(join(root, 'games/goat/index.html'), join(target, 'games/goat/index.html'));
await cp(join(root, 'games/goat/map/index.html'), join(target, 'games/goat/map/index.html'));
await cp(join(root, 'korda'), join(target, 'korda'), { recursive: true });
await cp(join(root, 'go2'), join(target, 'go2'), { recursive: true });
const go2Offline=await buildGo2Offline(target);
console.log(`GO2 launcher offline pack: ${go2Offline.entries.length} files, ${go2Offline.bytes} bytes, ${go2Offline.release}`);
// GO2 is served by its own scoped worker. Keep the release and canonical
// resource paths in the launcher catalog, but not in the root worker's games/
// packs, so scope and storage remain independent.
const catalog = { go2: {
  version: '1.0.0', release: go2Offline.release, bytes: go2Offline.bytes,
  paths: go2Offline.entries.map(([path]) => path),
  launch: './go2/landscape.html?query=launch%3Dblue',
} };
const packs = {};
for (const [id, build] of Object.entries(builds)) {
  const destination = join(target, 'games', id);
  await cp(build.source, destination, { recursive: true });
  const phonePath = id === 'knopik-tap' ? join(destination, 'phone.html') : null;
  let legacyTapFiles = new Set();
  if (phonePath) {
    await writeFile(phonePath,tapPhonePage({launcher:'../../',authStorageKey}));
    const legacy = await tapLegacyPackExclusions(destination, {
      referenceRoots: [target, ...Object.values(builds).map(game => game.source)],
      auditedSourceRoot: join(root, 'games', id),
      extraText: [gate, aura, one, oneCloud, playtime, tapDesktopEntry],
    });
    legacyTapFiles = new Set(legacy.excluded);
    console.log(`Tap legacy art omitted from installation manifest (hosted URLs retained): ${legacy.files} files, ${legacy.bytesSaved} bytes saved, guarded=${legacy.guarded}`);
  }
  if (id === 'knopik-go') {
    // BLUE owns the offline pack here. The standalone worker and its pre-gate
    // HTML hashes do not describe the final launcher-managed export.
    await Promise.all(['sw.js', 'offline-pack.json'].map(file => rm(join(destination, file), { force: true })));
    const { tracks, bytesSaved } = await optimizeKnopikGoAudio(destination, join(root, '.blue-build/knopik-go-audio'));
    console.log(`Optimized Knopik GO audio: ${tracks} tracks, ${bytesSaved} bytes saved`);
  }
  if (id === 'irbis-game') {
    const { tracks, bytesSaved } = await optimizeIrbisAudio(destination, join(root, '.blue-build/irbis-audio'));
    console.log(`Optimized Irbis audio: ${tracks} tracks, ${bytesSaved} bytes saved`);
    const visual = await pruneIrbisUnusedVisuals(destination, {
      referenceRoots: [target, ...Object.values(builds).map(game => game.source)],
      auditedSourceRoot: build.source,
      extraText: [gate, aura, one, oneCloud, playtime],
    });
    console.log(`Pruned unreachable Irbis export art: ${visual.files} files, ${visual.bytesSaved} bytes saved, guarded=${visual.guarded}`);
  }
  const entries = [];
  for (const file of await files(destination)) {
    if (legacyTapFiles.has(relative(destination, file).split(sep).join('/'))) continue;
    if (file.endsWith('.html') && file !== phonePath) {
      const body = await readFile(file, 'utf8');
      const launcher = relative(join(file, '..'), target).split(sep).join('/') + '/';
      const config = JSON.stringify({ id, launcher, authStorageKey, authUrl, authKey }).replaceAll('<', '\\u003c');
      const phoneEntry = phonePath && file === join(destination, 'index.html') ? tapDesktopEntry : '';
      const injected = `${phoneEntry}<script src="${launcher}supabase.js"></script><script>${phoneEntry ? 'if (!window.BLUE_TAP_LEAVING) {\n' : ''}${aura}\n${one}\n${oneCloud}\n${playtime}\nconst blueGameConfig=${config};\n${gate}\n${phoneEntry ? '}\n' : ''}</script>`;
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
  packs[id] = { release, entries, auraProtocol: 2 };
}
const musicPath = 'assets/library/launcher-music.mp3';
const hasMusic = (await stat(join(target, musicPath), { throwIfNoEntry: false }))?.isFile() ?? false;
await writeFile(join(target, 'game-builds.js'), `window.BLUE_GAME_BUILDS = ${JSON.stringify(catalog)};\nwindow.BLUE_LAUNCHER_MUSIC = ${JSON.stringify(hasMusic ? musicPath : null)};\n`);
await writeFile(join(target, 'auth-config.js'),
  `window.BLUE_AUTH = ${JSON.stringify({ url: authUrl, key: authKey, storageKey: authStorageKey })};\n`);
await writeFile(join(target, '.nojekyll'), '');
// Keep the versioned app shell independent of game-only releases and optional media.
const catalogPath = 'game-builds.js';
const shell = [
  'playtime.js', 'sounds.js', 'console.css',
  'index.html', 'auth-config.js', 'supabase.js', 'go2-access.js', 'go2-install.js', 'platform.js', 'music.js', 'aura.js', 'play-shader.js',
  'blue-one/index.html', 'blue-one/achievements.js', 'blue-one/cloud.js', 'blue-one/one.js', 'blue-one/style.css',
  'blue-one/art.js',
  'aura-icon.svg', 'aura-icon.png', 'manifest.webmanifest', 'assets/icon-32.png', 'assets/icon-180.png',
  'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png',
  ...(await files(join(target, 'assets', 'fonts'))).map(sitePath)
    .filter(path => /\.(?:css|woff2?)$/.test(path)),
];
const hasThree = (await stat(join(target, 'three.min.js'), { throwIfNoEntry: false }))?.isFile();
const optional = [
  ...(await files(join(target, 'assets', 'library'))).map(sitePath)
    .filter(path => /\.(?:webp|jpg)$/.test(path)),
  'frog-orb.html', ...(hasThree ? ['three.min.js'] : []),
];
const shellVersion = await versionFor(shell);
const mediaVersion = await versionFor(optional);
const catalogVersion = await versionFor([catalogPath]);
await writeFile(join(target, 'blue-manifest.js'),
  `self.BLUE_MANIFEST = ${JSON.stringify({ shell, shellVersion, catalogPath, catalogVersion, optional, mediaVersion, packs })};\n`);

async function versionFor(paths) {
  const digests = await Promise.all(paths.map(async path =>
    [path, digest(await readFile(join(target, decodeURIComponent(path))))]));
  return digest(JSON.stringify(digests)).slice(0, 20);
}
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
