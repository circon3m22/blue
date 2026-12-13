import {KnopikSoundEngine} from '../go/app/sound-engine';

import {AudioScene} from './sound';

export class ForestSound extends KnopikSoundEngine {
  readonly layer=new AudioScene(true);
  private left=false;
  constructor(options?:{enabled?:boolean;volume?:number}){
    super(options);
    this.layer.mute(options?.enabled===false);
  }
  override unlock(){super.unlock();this.layer.start()}
  override setEnabled(enabled:boolean){super.setEnabled(enabled);this.layer.mute(!enabled)}
  override close(){this.layer.close();super.close()}
  override snowAmbience(wind:number,inside:boolean,playing:boolean,whiteout=0,cover=0,creek=0,ice=0,underwater=0){
    this.layer.forest(wind,cover,inside,underwater,playing);
    super.snowAmbience(wind*.33,inside,playing,whiteout,cover,creek,ice,underwater);
  }
  override snowFootfall(depth:number,inside:boolean,type:'step'|'land'|'roll'='step'){
    if(inside){super.snowFootfall(depth,inside,type);return}
    this.left=!this.left;
    this.layer.play('snow',this.left?-9:9,0,type==='land'?.54:.31,
      (type==='step'?1.06:type==='land'?.81:.71)-Math.min(.15,depth*.004));
  }
}
