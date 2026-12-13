import art from './snow-sprites.json';
import type {PaintedBranch} from './alpine-materials';

export type Sprite = { x:number; y:number; w:number; h:number; src:string };
export type BranchShape = Omit<PaintedBranch, 'materials'>;
type Crown = { rest:Sprite; core:Sprite; top:Sprite; limbs:(BranchShape & {sprite:Sprite})[] };
export type TreeKind = 'fir' | 'tree' | 'shrub' | 'tallFir' | 'tallTree';
export const isTallTree=(kind:string):kind is 'tallFir'|'tallTree'=>kind==='tallFir'||kind==='tallTree';
export const isSnowTree=(kind:string):kind is TreeKind=>kind==='fir'||kind==='tree'||kind==='shrub'||isTallTree(kind);
const crowns = art.trees as unknown as Record<TreeKind, Crown[]>;
const variantIndex = (variant:number, count:number) => ((Math.trunc(variant) % count) + count) % count;
export const treeCrown = (kind:TreeKind, index:number) => crowns[kind][variantIndex(index, crowns[kind].length)];

export const rockSprite = (variant:number) => art.crags[variantIndex(variant, art.crags.length)];
export const rockSpriteCount=art.crags.length;
export const gorgeWallSprite=(variant:number)=>art.walls[variantIndex(variant,art.walls.length)];
export type ForestDetail=keyof typeof art.details;
export const forestDetailSprite=(kind:ForestDetail,variant:number)=>art.details[kind][variantIndex(variant,art.details[kind].length)];
