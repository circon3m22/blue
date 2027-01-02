import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';

// Four legacy authoring PNGs have exact active WebP replacements. Keep both
// the source originals and the hosted URLs; exclude only proven-unused
// bytes from the launcher installation manifest. Existing pinned releases
// still use their original full pack.
export const TAP_LEGACY_PNGS = Object.freeze([
  [
    "knopik-calm-earless.png",
    3280705,
    "bde0574a8728309b55baf43dc991627abb70c72e6a62999e0b93dac3c08095d7"
  ],
  [
    "knopik-joy-sprite-earless.png",
    5539921,
    "1d0f1b8d9601dee6e607cf886b48e2d4d2b28d44c65701c5fe9bedd3c8280c85"
  ],
  [
    "knopik-rage-sprite-earless.png",
    5510475,
    "49a0ce78137d599f17f214786793c5bccc423f280391f4c16dd1ca55eb58f428"
  ],
  [
    "knopik-warning-earless.png",
    3253088,
    "b37d367d208b8b9ab13608bee50b83070a830421568e3afec8cca1e796fe6b01"
  ]
]);
// Re-audited against Tap 1.2.0 (navigation, free/paid arcade, and glass
// renderer changes). This is an audited closed Next runtime source graph. The publicAsset
// helper only prefixes literal paths; reward icons select a fixed map of
// literal paths, and liquid-glass snapshots use existing DOM image sources.
// A new/changed loader, import, route, package, manifest or runtime source
// invalidates the snapshot and retains all four PNGs pending re-audit.
export const TAP_AUDITED_RUNTIME = Object.freeze([
  [
    "app/admin-panel.css",
    "d7ec4fa6a355b4af73cc21adc770c22704aeb451b115f31e9bb83495e3016175"
  ],
  [
    "app/arcade-rules.ts",
    "6208da9da29ee94ce59c3de43a420bbacb8f535ae9e4d26e625962457dacb4f6"
  ],
  [
    "app/arcade.tsx",
    "f7f8ec084fc3c71289fcaafabb5b092330113b1cde6d821ff9258a7b27c3be34"
  ],
  [
    "app/aurora.tsx",
    "ed5b17d5d0e30e3436bdae860af64cd33c4cc18b756855282f3dcf40971e17e2"
  ],
  [
    "app/branch-journal.ts",
    "1a6b15796abdffdf4924a59f01c7494979c219d207f7542036f6bb4d80c95003"
  ],
  [
    "app/branch-save-ui.css",
    "8b1dfe8750fcecb7d63038d005d09dcae4f97e90943a3203b987355f23b2396f"
  ],
  [
    "app/branch-save-ui.tsx",
    "29a0d883eeadf2e5c1f0735521188de115860ff90ca5ca964f0f86461a24e056"
  ],
  [
    "app/case-engine.ts",
    "2927748f5c11486adcb4b45ebb6f819688c12f2f2cd1190774921d45ce646848"
  ],
  [
    "app/chatgpt-auth.ts",
    "1407f614cc83d7049fdb08cd713d2516866ba58e24e820f7f4fd9d718b9d3007"
  ],
  [
    "app/cloud-account.tsx",
    "25571ed661f942ee316cc41784192ba56184f7d8a978a063fa2f0ae111c98fae"
  ],
  [
    "app/cloud-save-warning.css",
    "e0fc2abb2ab323362706298efe6ace8a43d5d6ee7c0c8f774fed419ecf7609e6"
  ],
  [
    "app/deadline-clock.ts",
    "d9703595f3762e01536567c453f82ec55c350832386d34347ed1bab4a450ffa7"
  ],
  [
    "app/desktop-workspace.css",
    "31372cb86f0d4c4e72fdeac3cf6fa916c8da4253a619974239d23ba5e3916760"
  ],
  [
    "app/difficulty-engine.ts",
    "3cdb06cdf45095021e21325d581fb3b1eac4787c31d4518b888ceb420e5671d5"
  ],
  [
    "app/exit-game.tsx",
    "03e0ec328de7f129d81c1a96620bffbd581ae12473225045ad2abef7dacfa030"
  ],
  [
    "app/final-polish.css",
    "980afa2db9fa669ea8400728c5cd5be1af558881cb046b5e08e13564128f949f"
  ],
  [
    "app/game-logic.ts",
    "4d6073274a8ac688ab6c0f933e50bfa9f6620602f655741b85b3034250258dba"
  ],
  [
    "app/globals.css",
    "ad607832e7d77591cb9face4c73ca04341f1f4ee7be767e9957742e46881a596"
  ],
  [
    "app/idle-rest-clock.ts",
    "569504c1a3e657b88d02815bfc004210fdb420f387d6b6c4d443ed5eba1c8445"
  ],
  [
    "app/interface-v2.css",
    "e59e107e951caaac8b6ada2d4c4ec50ea7f32748fa2f6a0c8f7af7c7ddb1b1f4"
  ],
  [
    "app/layout.tsx",
    "8831d8a2a4fc5fc19804238531675b74d3df3198484b4751cf941abab9dd306a"
  ],
  [
    "app/level-engine.ts",
    "55e0feabeb4f9a50f31ccd238595113d7e2ab1e33f38ec8a5a7c160da8e5e14d"
  ],
  [
    "app/mini-game-engine.ts",
    "39bed899d64887392b1fc3f81ebd788f8585bf3cdf1f6b24c06c61f8f55e0bf4"
  ],
  [
    "app/mini-game-panel.tsx",
    "babc0779eae6b523c1c3d8b0df305b4ef7eae391cd425724f1001a3d5a771e2f"
  ],
  [
    "app/mobile-performance-lifecycle.tsx",
    "3a72907e24921e287c1da0b5b8f69f6b77aa9464eae4f07975922863fe15c7fa"
  ],
  [
    "app/mobile-performance-policy.ts",
    "d125186170019f413bd721aad9e79ef02e398b957b52816957a3b648e5f9d6a1"
  ],
  [
    "app/mobile-performance.css",
    "24fb7c942839c1624228d4055bbe28dfd642a06b65f28b343793f8fe61092abf"
  ],
  [
    "app/modal-focus.ts",
    "476ccaa0ab7d5b5cef8c7b7f38341266af7f234eead0e4794b72a20fcf178d98"
  ],
  [
    "app/navigation.tsx",
    "2f8e0edb7e22a76b6b83e2572d074b8197430864aff535f37ecb481d6124f60d"
  ],
  [
    "app/page.tsx",
    "b9904363c2ab46c5bcffd26683caebe2a76d4e13c2c3a06578e9d5598f686481"
  ],
  [
    "app/prism.css",
    "fff237f75be53fb152c547a8d252a5554101fef02d05098a368cc86a47af0270"
  ],
  [
    "app/release-notes.js",
    "5453fd47ca03b19a9e3132aab92850fb02ead3c5196b5531ade553d3d1719f48"
  ],
  [
    "app/risk-engine.ts",
    "c3ca2c89191eab44676fec5804ecc4fd5903cc67a4ab0c39b1e25cf31965ad60"
  ],
  [
    "app/save-queue-policy.ts",
    "a3f78a26b1a25f8cec4a1fbd49ce58a1069b3ca58ccc6c0709b98acaeda9f8cc"
  ],
  [
    "app/save-sync-protocol.ts",
    "515ff64cf2bfad98fe2e3a8d3efef1e58eebfc82a7e4cd5efd32e0381ec06329"
  ],
  [
    "app/settings-panel.css",
    "b27d153e09d997133141b6ccdc160f8f26976932952af0ea332a34a65e9c565f"
  ],
  [
    "app/sound-engine.ts",
    "5c3a47daae5225781aba31ee8e3baa2b77b1877ac8d960ecff0ce671b23274d0"
  ],
  [
    "app/supabase-client.ts",
    "bef2c10898924c36c691382823d19fd1b6b1ec95e8d4eecc54616b278725c40a"
  ],
  [
    "app/tempo-engine.ts",
    "fc491af09cb8fd688c6bf1d87f1ec9f1897aa87d8cd31e01afb77bc6c7a7c40f"
  ],
  [
    "app/update-center.css",
    "14a2fc831791856fd30302cf96de89cc0f9f219863eda5762d317f8dd05117df"
  ],
  [
    "app/update-center.tsx",
    "b124671788742d96db41d80ff845cbc810379717c8d965cc9643068434f19925"
  ],
  [
    "build/sites-vite-plugin.ts",
    "abd6bc3a592961e978ab72fceb8ee7647824d9a2321ee5b5777b2a05d69526cc"
  ],
  [
    "components/liquid-glass/dom-snapshot.ts",
    "06d3fde2cf1e9450a0f80a1a8953b4a59b6e09b92e3d244d2d5ac90748d15292"
  ],
  [
    "components/liquid-glass/engine.ts",
    "39d68cf775bdbf4ba091ace99547eb4b67fddee2913ce7583abdffc0dbf5a45d"
  ],
  [
    "components/liquid-glass/glass-adapt.ts",
    "568180d16ff7cb20806bc43903e2e930cfe49b3b69d4f7fe0e17ab422bb538b6"
  ],
  [
    "components/liquid-glass/glass-button.tsx",
    "f23ea0d428e5795762a3732a5bcd8ffb4aebb95bcc3cfecbf46b31794d81af45"
  ],
  [
    "components/liquid-glass/glass-layer.tsx",
    "6f82ac8790566b2a9f18a6748c185de0279bac47b2a51a5921bfa468b74bfd4f"
  ],
  [
    "components/liquid-glass/glass-lens.tsx",
    "523e4659cf591ec359b53fb95e03907f68b6738e5b3db215f14566cf3faf3927"
  ],
  [
    "components/liquid-glass/glass-surface.tsx",
    "42f5d19f47fca7072c5a8fb3f1ae89a888f51178609a18ca018256538b058ae6"
  ],
  [
    "components/liquid-glass/glass-tab-bar-motion.ts",
    "bee25ebbcf567b4dc642a88bb39466cb083cd46033c631ee297789a91465acb6"
  ],
  [
    "components/liquid-glass/glass-tab-bar.tsx",
    "2808f6dd869bc414932a22cbb6f9b93040602d789963f5a0c774103fa9e300c1"
  ],
  [
    "components/liquid-glass/performance.ts",
    "9ed84b7bdad4933edbccd6d23fe744ccfe69fca992117392b745971ba8dbae3d"
  ],
  [
    "drizzle.config.ts",
    "73d0807c58e541dc3eaf175909fb5acc966faed61f74ff659d9d55027bf3e25b"
  ],
  [
    "eslint.config.mjs",
    "d95f16fc233d6b0d39d707dc99a72ee2ea8d3dd15aa3f4633df96f21eec65eb1"
  ],
  [
    "next.config.ts",
    "411e7fbbbaacc8d483d6b30104cbdc68d35eda379d525d8ee4fca2544ba76c54"
  ],
  [
    "package-lock.json",
    "cbbaff040511045e4931dc6cdbad472719f1e4306269eba254575aaaf4b4d42c"
  ],
  [
    "package.json",
    "a20c5ba7a7556fcf4cdc34e20bc010f41b49ec80c0915dca17bcfb1702fb3f77"
  ],
  [
    "postcss.config.mjs",
    "7b299d3d3b16699ddda397c0b2373b3af4f25f8fc9ccc9b3d9e64ef083bc1c21"
  ],
  [
    "public/favicon.svg",
    "d080b77b2e83eeb663dabf0277190010718ca0490a828369b87e696a62b38c4d"
  ],
  [
    "public/file.svg",
    "2b67812c325c199a02536cdbeea0c593a72f707d323b72ee3e08dbab06753bd4"
  ],
  [
    "public/globe.svg",
    "b614b9bf183925957661ac851498fe1d8029fd43a62fbfed86f9e2624a57e7cf"
  ],
  [
    "public/manifest.webmanifest",
    "ceb5acdac6aafdc3f48d1ed05146d2995dc78dc6e06f6ca253dc8f8962ec3751"
  ],
  [
    "public/sw.js",
    "8224227d87d9fdf54e26c24e7077a15d5b8f099f9f26ad25a8b3423299f5318a"
  ],
  [
    "public/window.svg",
    "644768c4aaeb4767bce293344eeb0c125fb804a94d801440424072202d85e3a1"
  ],
  [
    "tsconfig.json",
    "70f5a699bb618c0283b3b5d3da564c536dd3fe85084b6a30b9fc90fee051cde4"
  ],
  [
    "vite.config.ts",
    "fba42e1d2837149ae9c1b6ec6d8edb5ded7996699e684594fed77bb9f1a30cbc"
  ]
]);
const sourceSkip=new Set(['node_modules','.next','out','dist','coverage','build-cache','tests','docs','scripts','source-assets','supabase','db','drizzle','examples','worker']);
const sourceExt=new Set(['.js','.mjs','.cjs','.ts','.tsx','.jsx','.css','.html','.json','.svg','.webmanifest','.xml','.yaml','.yml']);
const shipExt=new Set([...sourceExt,'.htm','.txt','.md','.map']);
const digest=b=>createHash('sha256').update(b).digest('hex');
const allowed=/^knopik-(?:calm|warning|joy-sprite|rage-sprite)-earless\.png$/;
async function runtimeSnapshot(root){
  const actual=[];
  async function visit(dir){
    for(const entry of await readdir(dir,{withFileTypes:true})){
      if(entry.name.startsWith('.')||sourceSkip.has(entry.name))continue;
      const p=join(dir,entry.name),rel=relative(root,p).split(sep).join('/');
      if(entry.isSymbolicLink())throw Error('Unknown Tap runtime symlink');
      if(entry.isDirectory())await visit(p);
      else if(entry.isFile()&&rel!=='next-env.d.ts'&&sourceExt.has(extname(entry.name).toLowerCase()))actual.push([rel,digest(await readFile(p))]);
    }
  }
  await visit(root);return actual.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
}
export async function tapLegacyPackExclusions(destination,{referenceRoots,auditedSourceRoot,extraText=[],allowlist=TAP_LEGACY_PNGS,auditedRuntime=allowlist===TAP_LEGACY_PNGS?TAP_AUDITED_RUNTIME:null}={}){
  const valid=allowlist.filter(([path,n,h])=>allowed.test(path)&&Number.isSafeInteger(n)&&n>0&&/^[0-9a-f]{64}$/.test(h));
  const keep=()=>({files:0,bytesSaved:0,excluded:[],retained:valid.map(([p])=>p),guarded:false});
  if(!Array.isArray(referenceRoots)||!referenceRoots.length||valid.length!==allowlist.length||!valid.length)return keep();
  try{if(auditedRuntime&&JSON.stringify(await runtimeSnapshot(auditedSourceRoot))!==JSON.stringify(auditedRuntime))return keep();}catch{return keep();}
  const roots=new Set(),referenced=new Set();
  const scan=s=>{const text=s.toLowerCase();for(const [path]of valid)if(text.includes(path.toLowerCase()))referenced.add(path.toLowerCase());};
  async function walk(root,source=false){
    root=resolve(root);const key=(source?'source:':'ship:')+root;if(roots.has(key))return;roots.add(key);
    async function visit(dir){for(const entry of await readdir(dir,{withFileTypes:true})){
      if(entry.name.startsWith('.')||entry.name==='node_modules'||(source&&sourceSkip.has(entry.name)))continue;
      const p=join(dir,entry.name);if(entry.isSymbolicLink())throw Error('Unknown reference symlink');
      if(entry.isDirectory())await visit(p);
      else if(entry.isFile()&&(source?sourceExt:shipExt).has(extname(entry.name).toLowerCase()))scan(await readFile(p,'utf8'));
    }}await visit(root);
  }
  try{
    for(const s of extraText)scan(String(s));
    if(auditedSourceRoot)await walk(auditedSourceRoot,true);
    for(const root of [destination,...referenceRoots])await walk(root);
  }catch{return keep();}
  const excluded=[],retained=[];let bytesSaved=0;
  for(const [path,n,h] of valid){
    if(referenced.has(path.toLowerCase())){retained.push(path);continue;}
    const p=join(destination,path),info=await stat(p,{throwIfNoEntry:false});
    if(!info?.isFile()||info.size!==n||digest(await readFile(p))!==h){retained.push(path);continue;}
    // Never unlink the hosted legacy file; only the pack manifest omits it.
    excluded.push(path);bytesSaved+=n;
  }
  return {files:excluded.length,bytesSaved,excluded,retained,guarded:true};
}
