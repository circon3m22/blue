import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
await import('./bake-snow-props.mjs');
const {bundle}=await import('./lab.mjs');
await bundle(true);
