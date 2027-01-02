import { createHash } from 'node:crypto';
import { readFile, readdir, rm, stat } from 'node:fs/promises';
import { extname, join, resolve, relative, sep } from 'node:path';

// Audited, unreachable presentation-export images, not current game resources.
// Keep the originals in the repository. Only prune this exact visual content
// from the published artifact; future references or changed bytes retain it.
export const IRBIS_ORPHAN_VISUALS = Object.freeze([
  [
    "assets/15d913446be7b3d501fb.png",
    281767,
    "15d913446be7b3d501fbd38a2bad4222788392ae0c2d44d42606decb8685fb9e"
  ],
  [
    "assets/25e7396698aef25a8e44.png",
    25624,
    "25e7396698aef25a8e444847435e37d32046404094cc3ad5a28ce1ce9703c3c7"
  ],
  [
    "assets/36564bfc52c8ad5a4c39.png",
    295635,
    "36564bfc52c8ad5a4c39397df7c517770db9034702be9251047405e6f6ae0bb4"
  ],
  [
    "assets/48427dde4158603faa73.png",
    25650,
    "48427dde4158603faa7307061fb07c01380f25566406f605b2d7479ef0842a46"
  ],
  [
    "assets/4feda2086f2e0ac657d9.png",
    3890120,
    "4feda2086f2e0ac657d9b40a6811d95eb8ccbe894f6fd847ec00cd87b0917aa7"
  ],
  [
    "assets/5090f32f5ce6ae808ed0.png",
    634665,
    "5090f32f5ce6ae808ed0f20e0ca17602aa3a95ca561928d8a617d240992b8a38"
  ],
  [
    "assets/54626aece01e6c4b8607.png",
    18991,
    "54626aece01e6c4b860778171848bbc9cb1b8b58aee2bc5f226bbdb8f1221b5d"
  ],
  [
    "assets/587b0e26abd48f7139bc.png",
    20509,
    "587b0e26abd48f7139bc912928d6217ee65b9954899e3fc10076e1acd9c86324"
  ],
  [
    "assets/59a3f8beff42e853232a.jpg",
    37878,
    "59a3f8beff42e853232a54e66e0c23791b155ebdaa71b0be5c1e757a9eaf2009"
  ],
  [
    "assets/66a923ab59991232b15e.png",
    807271,
    "66a923ab59991232b15ece234876747bdee213b93eb6a2e59cd02804a19fe8f7"
  ],
  [
    "assets/67d370315da4a12587e9.png",
    14142,
    "67d370315da4a12587e9e99d201a04719cce17b6320f1909cc30290aaf2ed7c5"
  ],
  [
    "assets/7cda132c4f39352f590a.png",
    754805,
    "7cda132c4f39352f590afa8a7a57d59a8e17feaed0e24fd062dd4055f006d4c4"
  ],
  [
    "assets/87897ad028ef80bb3a35.png",
    565451,
    "87897ad028ef80bb3a3546663665a5250eb166c92c6d026bf3940b54f3ffb40a"
  ],
  [
    "assets/8a1a5507caa280429e41.png",
    384526,
    "8a1a5507caa280429e4182fbbdcfe110aead7426eb2b628600d6d465f7b012d0"
  ],
  [
    "assets/8a62945cf22d1e962fd4.png",
    91502,
    "8a62945cf22d1e962fd44902969a1188c8866e592d79aed9de9890bd99e8c7ee"
  ],
  [
    "assets/a2916743cee5c3564768.jpg",
    15485,
    "a2916743cee5c356476857f7ac1d7a141af7efc7b6e66b88fcf1fbf43a743a5b"
  ],
  [
    "assets/abd7a8ffb0cec95d6699.png",
    21114,
    "abd7a8ffb0cec95d66990c5bf869c7fd4a82a54cdc40dbba61b0a22ced1d66b6"
  ],
  [
    "assets/aea0ae918e5a1fdee804.jpg",
    8378,
    "aea0ae918e5a1fdee8042ba9505b7d50d3680cf46c76cee9c043cc135f292432"
  ],
  [
    "assets/b388baab5cc0502f2aaf.png",
    304129,
    "b388baab5cc0502f2aaf246da6d6c4c5e361f5daf2536a4b025212720d74d409"
  ],
  [
    "assets/b3ff476175cf12c1e69e.png",
    3006926,
    "b3ff476175cf12c1e69e33300190a4d8582ad43db3e83c455badc3ba76b70cb8"
  ],
  [
    "assets/b69f5e245ed3c86b64b3.png",
    371499,
    "b69f5e245ed3c86b64b34b756ac068514ff5a1adcf5d9634dd36a365216b1b23"
  ],
  [
    "assets/c893eab9f254e5ed130b.png",
    287457,
    "c893eab9f254e5ed130b90f5e30848fa4588855cde031fd0d5ff45b299c580b0"
  ],
  [
    "assets/d6974a27ab2f4abe1ab2.png",
    787324,
    "d6974a27ab2f4abe1ab2c2791eaa6c312a9f217c0b066059a4c114f670f6c179"
  ],
  [
    "assets/d74898e6e19fc6719435.png",
    371280,
    "d74898e6e19fc67194354c3c65cc455fc92c7eb5f6a356f2951af1f405442ada"
  ],
  [
    "assets/db92a9c21f6a6b60b6c2.jpg",
    4188,
    "db92a9c21f6a6b60b6c2caba460e8519b440e3ceb33b573e2462ca6e1964d85a"
  ],
  [
    "assets/def3751f7be07565e6ac.png",
    294193,
    "def3751f7be07565e6ac583c1a0b80e357f2ef0780fc65e184c551316a3439ed"
  ],
  [
    "assets/dfd3d014921f3f6e283d.jpg",
    94119,
    "dfd3d014921f3f6e283d60bebed7354336b61adc88359400c305075a756ba803"
  ],
  [
    "assets/e0ca077353cd177046d8.png",
    19543,
    "e0ca077353cd177046d80ce5354c42d5e77995da4bbdeb7cd948b229868fb4ce"
  ],
  [
    "assets/e3a594a993de7b9d8115.jpg",
    1557,
    "e3a594a993de7b9d811549c27e4a21e8419276b97f410919042af8e45c382e99"
  ],
  [
    "assets/f28018c01b0acd0716d7.png",
    32260,
    "f28018c01b0acd0716d7f530765bb9567fca1b9c07cec8c6bbfeaf7ac93a40ce"
  ],
  [
    "assets/f7745179f7d2e645a316.jpg",
    39059,
    "f7745179f7d2e645a3169cfa35e3deefde8d60c66738fdcb720b3c1e348c83fb"
  ],
  [
    "assets/fd8cc95209ae81f494f1.png",
    345327,
    "fd8cc95209ae81f494f1a67a705c1524365c49a1a91b96992a44079839bc8f6d"
  ]
]);
const visual = /^assets\/[0-9a-f]{20}\.(?:png|jpg)$/;
const textExt = new Set(['.html','.htm','.js','.mjs','.cjs','.ts','.tsx','.jsx','.css','.json','.svg','.txt','.md','.webmanifest','.map','.xml']);
const digest = value => createHash('sha256').update(value).digest('hex');
// The audited Irbis runtime is a closed graph: the base/lite/hard data and
// typography are explicit tables, the only dynamic script loads are fixed
// lite.js/hard.js, and raster/background references come directly from those
// tables. Lock the executable/text closure too: if a future runtime or loader
// changes, retain the art until its dynamic address resolution is re-audited.
// This is deliberately fail-closed, not a forever-unused claim.
export const IRBIS_AUDITED_RUNTIME = Object.freeze([
  [
    "game.css",
    "96102f56436106446bc2b47c485eb01796a45ac241f09511d3729b2d8695fe45"
  ],
  [
    "game.js",
    "f633759c5edab004e149bee29e722ecc586d1bbdd074b1385dc9a34f592eba12"
  ],
  [
    "hard.js",
    "c3ba88a17bdbd121443f6abbf21fda611865ef005dc39eceed237afe5b1f65e0"
  ],
  [
    "index.html",
    "365253b8937d1103303068dc20983e6272fba7392cefadcdcf0abbcad4f1932e"
  ],
  [
    "level-11.js",
    "a3b1ecf523300dfc109988ef940696e2322983a158f8aed74da80de596e43d97"
  ],
  [
    "lite.js",
    "3ccfb993d8f69c5821cca21532c67e2661e7cc6a65c22b0746e784748d02badb"
  ],
  [
    "profile.js",
    "c98e14a26c8338bc9be7a541a482b65e6714be2340bd049caa814c1fa7b0d7d0"
  ],
  [
    "shell.js",
    "3d6e1eb205344b9d30f8978e88520064451958fff30f9ff15a97addfa78f69ef"
  ],
  [
    "shield.js",
    "b0ca6d52b15f05a18c2b9cd5589eb6507016fe26574a049f1d20ce8e49992823"
  ],
  [
    "slide-type.js",
    "afd91eb23e2c6c36da21ede8e1e1cff8d3569305faa4a3189618c1473b581d81"
  ],
  [
    "slides.js",
    "7f3841f1f6e73fe421ca119f9c5730944d463a1bafafbcd0d0484273c793c96b"
  ],
  [
    "timeline.js",
    "ec025f868bddaa75fd9ddfc47b174c4c0095fa6b5d6bc862b1c60939dd12d60c"
  ],
  [
    "touch-course.js",
    "1f37d1488e9ce49351bf09b84aa1ff284e5cabaf6a47a28838008c63cbdb5da1"
  ]
]);
async function matchesAuditedRuntime(root, expected) {
  const actual=[];
  async function visit(dir) {
    for(const entry of await readdir(dir,{withFileTypes:true})) {
      if(entry.name.startsWith('.') || entry.name==='node_modules')continue;
      const p=join(dir,entry.name);
      if(entry.isSymbolicLink())throw Error('Unverified runtime symlink');
      if(entry.isDirectory())await visit(p);
      else if(entry.isFile()&&textExt.has(extname(entry.name).toLowerCase())&&!/\.(?:txt|md)$/i.test(entry.name))actual.push([relative(root,p).split(sep).join('/'),digest(await readFile(p))]);
    }
  }
  try { await visit(root); actual.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0); return JSON.stringify(actual)===JSON.stringify(expected); }
  catch { return false; }
}


/** Fail closed: retain the known files if any reference root cannot be scanned.
 * Audit all shipped game/launcher texts and injected gate strings, not just
 * exact local filenames. Audio/video are never read by this dependency guard. */
export async function pruneIrbisUnusedVisuals(destination, { referenceRoots, extraText = [], allowlist = IRBIS_ORPHAN_VISUALS, auditedSourceRoot, auditedRuntime = allowlist===IRBIS_ORPHAN_VISUALS?IRBIS_AUDITED_RUNTIME:null } = {}) {
  const valid = allowlist.filter(([path,bytes,sha]) => visual.test(path) && Number.isSafeInteger(bytes) && bytes > 0 && /^[0-9a-f]{64}$/.test(sha) && path.slice(7,27) === sha.slice(0,20));
  if (!Array.isArray(referenceRoots) || !referenceRoots.length || valid.length !== allowlist.length) return { files: 0, bytesSaved: 0, retained: valid.map(([p])=>p), guarded: false };
  if(auditedRuntime && !await matchesAuditedRuntime(auditedSourceRoot,auditedRuntime)) return {files:0,bytesSaved:0,retained:valid.map(([p])=>p),guarded:false};
  const referenced = new Set();
  const stems = valid.map(([path])=>path.slice(7,27));
  const matcher = new RegExp(stems.join('|'), 'gi');
  const scanText = text => { for(const match of text.matchAll(matcher)) referenced.add(match[0].toLowerCase()); };
  const visited = new Set();
  async function walk(root) {
    root=resolve(root);if(visited.has(root))return;visited.add(root);
    for (const entry of await readdir(root,{withFileTypes:true})) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const p=join(root,entry.name);
      if(entry.isDirectory())await walk(p);
      else if(entry.isSymbolicLink())throw new Error('Unverified runtime symlink: '+p);
      else if(entry.isFile() && textExt.has(extname(entry.name).toLowerCase()))scanText(await readFile(p,'utf8'));
    }
  }
  try {
    for(const text of extraText)scanText(String(text));
    for(const root of [destination,...referenceRoots])await walk(root);
  } catch { return {files:0,bytesSaved:0,retained:valid.map(([p])=>p),guarded:false}; }
  const retained=[], removed=[];let bytesSaved=0;
  for(const [path,size,sha] of valid) {
    const absolute=join(destination,path);
    if(referenced.has(path.slice(7,27))) {retained.push(path);continue;}
    const info=await stat(absolute,{throwIfNoEntry:false});
    if(!info?.isFile() || info.size!==size || digest(await readFile(absolute))!==sha){retained.push(path);continue;}
    await rm(absolute);removed.push(path);bytesSaved+=size;
  }
  return {files:removed.length,bytesSaved,retained,removed,guarded:true};
}
