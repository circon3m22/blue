import type { SahurKind } from './sahur-journal';
export type SahurView='front'|'quarter'|'side'|'away'|'back';
export type SahurPart='body'|'legFar'|'legNear'|'armFar'|'weapon';
export type SahurArtProps={kind:SahurKind;view:SahurView;part:SahurPart;zone:number};
export type SahurAction='idle'|'walk'|'windup'|'strike'|'recoil'|'reset';
