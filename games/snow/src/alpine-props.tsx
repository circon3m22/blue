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

export function WindsockArt() {
  return <g shapeRendering="crispEdges" data-city-material="weather-station">
    <path d="M-12-2H8v2h20v3h12v2H12v2h-27V3h-6V0h9Z" fill="#617b8a" opacity=".35"/>
    <path d="M-10-12h20v8h6v6h-30v-6h4Z" fill="#596275"/>
    <path d="M-12-10h15v-3h6v3h4v4H-7v3h-8v-4h3Z" fill="#e1e6db"/>
    <path d="M-4-114h8V-7h-8Z" fill="#364552"/>
    <path d="M-2-111H2V-8h-4Z" fill="#859294"/>
    <path d="M-2-105h2v94h-2Z" fill="#b9c9c4"/>
    <path d="M-3-76h6v13h-6Zm0 40h6v14h-6Z" fill="#b26650"/>
    <path d="M-6-114h12v6h-12Zm2-6h6v4h-6Z" fill="#415360"/>
    <path d="M-5-115h9v2h-9Zm2-5h5v2h-5Z" fill="#e9e9d8"/>
    <g transform="translate(2 -112)">
      <g data-windsock-cloth="">
        <path d="M0-1h5v-5h5v-3h3v2h-2v4H7v3H3v2h4v3h4v4H9V7H5V4H0Z" fill="#546570"/>
        <path d="M11-11h14v2h10v3h13v-2h10v-2h6v8h-9v4H43v3H30v4H16v4h-6V8H8V-5h3Z" fill="#704e49"/>
        <path d="M12-9h12v2h11v3h14v-2h9v-2h4v4h-9v4H42v3H29v4H16v3h-4Z" fill="#cd7856"/>
        <path d="M13-8h10v2h9v4H22v-2H13Zm19 4h13v2h-9v1h-4Z" fill="#e8a878"/>
        <path d="M23-7h6v1h4V4h-4v3h-6Z" fill="#e4d7b6"/>
        <path d="M23-7h6v1h4v3h-6v-2h-4Z" fill="#f3e8cc"/>
        <path d="M44-3h5v-2h5v4h-3v2h-7Z" fill="#e2d7bd"/>
        <path d="M12 5h10v3h-6v2h-4Zm21-7h7v2h-7Z" fill="#a76b53"/>
        <path d="M10-9h3v2h-1V7h1v4h-3V8H9V-5h1Z" fill="#e8ccaa"/>
      </g>
    </g>
  </g>;
}
