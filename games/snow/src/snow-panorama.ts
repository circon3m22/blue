import { projectAdventureY } from '../go/app/adventure-projection';
import { cityCameraTarget } from '../go/app/neighborhood-outskirts';
import { SPAWN, ridgeY } from './snow-map';
import sky from './panorama/sky.png';
import far from './panorama/far.png';
import peaks from './panorama/peaks.png';
import foothills from './panorama/foothills.png';

type View = { x: number; y: number; w: number; h: number };
const PIXEL = 2;
const OVERSCAN = 64;
const HORIZON = projectAdventureY(.70 * ridgeY(SPAWN.x) + .15 * (ridgeY(SPAWN.x - 120) + ridgeY(SPAWN.x + 120)));
const ranges = [
  { art: far, drift: .14, heightDrift: .075, rise: 272, margin: .08, minSky: 14, foot: '#a1b7c3' },
  { art: peaks, drift: .29, heightDrift: .13, rise: 198, margin: .22, minSky: 24, foot: '#8ba3b2' },
  { art: foothills, drift: .54, heightDrift: .19, rise: 126, margin: .44, minSky: 30, foot: '#647f8e' },
];

class PanoramaStrip {
  private readonly canvas = document.createElement('canvas');
  private readonly image = new Image();
  private readonly brush: CanvasRenderingContext2D;
  private chunk = 0;
  private stamp = '';
  private x = 0;
  private y = 0;
  private scale = 1;

  constructor(url: string, private foot: string, private opaque = false) {
    this.brush = this.canvas.getContext('2d', {alpha: !opaque})!;
    this.image.src = url;
  }

  paint(visibleW:number,w:number,h:number,scale:number,offset:number,top:number) {
    if (Math.abs(offset - this.chunk) > OVERSCAN * .75) {
      this.chunk = Math.round(offset / OVERSCAN) * OVERSCAN;
    }
    const chunk = this.chunk;
    const sourceWidth = this.image.complete ? this.image.naturalWidth : 0;
    const stamp = [w,h,chunk,sourceWidth].join('/');
    if (stamp !== this.stamp) {
      this.stamp = stamp;
      this.redraw(w, h, chunk, sourceWidth);
    }
    this.x = (chunk - OVERSCAN - offset +(visibleW-w)*.5)*scale;
    this.y = top;
    this.scale = scale;
  }

  compose(c:CanvasRenderingContext2D) {
    c.drawImage(this.canvas,this.x,this.y,this.canvas.width*this.scale,this.canvas.height*this.scale);
  }

  private redraw(w: number, h: number, chunk: number, sourceWidth: number) {
    const width = w + 2 * OVERSCAN;
    const {canvas, brush, image} = this;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== h) canvas.height = h;
    brush.clearRect(0, 0, width, h);
    brush.imageSmoothingEnabled = false;
    if (!sourceWidth) {
      if (this.opaque) {
        brush.fillStyle = '#59728b';
        brush.fillRect(0, 0, width, h);
      }
      return;
    }
    const visible = Math.min(image.naturalHeight, h);
    const start = Math.floor((sourceWidth - w) / 2) + chunk - OVERSCAN;
    let source = ((start % sourceWidth) + sourceWidth) % sourceWidth;
    for (let dest = 0; dest < width;) {
      const span = Math.min(sourceWidth - source, width - dest);
      brush.drawImage(image, source, 0, span, visible, dest, 0, span, visible);
      dest += span;
      source = 0;
    }
    if (visible < h) {
      brush.fillStyle = this.foot;
      brush.fillRect(0, visible, width, h - visible);
    }
  }
}

export class SnowPanorama {
  private readonly sky: PanoramaStrip;
  private readonly mountains: PanoramaStrip[];
  private width=0;
  private height=0;

  constructor() {
    this.sky = new PanoramaStrip(sky, '#c0cccb', true);
    this.mountains = ranges.map(layer => new PanoramaStrip(layer.art, layer.foot));
  }

  compose(c:CanvasRenderingContext2D){
    this.sky.compose(c);
    for(const layer of this.mountains)layer.compose(c);
  }

  paint(view: View, box: { y: number; width: number; height: number }, fit: number) {
    const visibleW=view.w/PIXEL;
    const w=this.width=Math.max(this.width,Math.ceil(visibleW/64)*64);
    const h=this.height=Math.max(this.height,Math.ceil(view.h/PIXEL/64)*64);
    const scale = fit * PIXEL;
    const offset = (view.x + view.w / 2 - SPAWN.x) / PIXEL;
    const reference = cityCameraTarget(SPAWN, box.width, box.height).y + (view.y - box.y);
    const skySpace = Math.max(0, Math.min(view.h, HORIZON - reference));
    const pitch = reference - view.y;
    this.sky.paint(visibleW,w,h,scale,offset*.065,0);
    ranges.forEach((layer, i) => {
      // Frame the ridges around the starting horizon for this aspect ratio.
      // The nearby terrain profile cannot pull them up and down as we walk.
      const base = Math.max(layer.minSky + 6, skySpace * layer.margin, HORIZON - layer.rise - reference);
      const headroom = base - layer.minSky;
      const offsetY = headroom * Math.tanh(pitch * layer.heightDrift / headroom);
      this.mountains[i].paint(visibleW,w,h,scale,offset*layer.drift,(base+offsetY)*fit);
    });
  }
}
