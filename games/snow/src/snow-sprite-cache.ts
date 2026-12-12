import type { Sprite } from './alpine-props';

type Bounds = { x:number; y:number; w:number; h:number };
type Texture = Bounds & { image:HTMLImageElement; bitmap?:HTMLCanvasElement };

export class SnowSpriteCache {
  private readonly textures = new Map<string,Texture>();
  private readonly vectors = new Map<string,Texture>();

  constructor(templates:SVGSVGElement) {
    for(const node of templates.querySelectorAll<SVGGElement>('[data-sprite]')){
      const [x,y,w,h]=node.dataset.bounds!.split(' ').map(Number);
      this.vectors.set(node.dataset.sprite!,this.vector(node,{x,y,w,h}));
    }
    const cloth=templates.querySelector('[data-windsock-cloth]')!;
    this.vectors.set('cloth',this.vector(cloth,{x:-1,y:-13,w:68,h:26}));
  }

  private vector(node:Element,bounds:Bounds):Texture {
    const {x,y,w,h}=bounds;
    const clone=node.cloneNode(true) as Element;
    clone.querySelector('[data-windsock-cloth]')?.remove();
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="'+[x,y,w,h].join(' ')+'" shape-rendering="crispEdges">'+clone.outerHTML+'</svg>';
    const image=new Image();
    const texture:Texture={...bounds,image};
    image.onload=()=>{
      const bitmap=document.createElement('canvas');
      bitmap.width=w;bitmap.height=h;
      bitmap.getContext('2d')!.drawImage(image,0,0);
      texture.bitmap=bitmap;
    };
    image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
    return texture;
  }

  drawVector(c:CanvasRenderingContext2D,id:string) {
    const texture=this.vectors.get(id);
    if(texture?.bitmap)c.drawImage(texture.bitmap,texture.x,texture.y);
  }

  private load(source:Sprite) {
    let sprite=this.textures.get(source.src);
    if(!sprite){
      const image=new Image();
      image.src=source.src;
      sprite={...source,image};
      this.textures.set(source.src,sprite);
    }
    return sprite;
  }

  preload(source:Sprite){
    void this.load(source).image.decode().catch(()=>{});
  }

  draw(c:CanvasRenderingContext2D,source:Sprite) {
    const sprite=this.load(source);
    if(sprite.image.complete&&sprite.image.naturalWidth)c.drawImage(sprite.image,sprite.x,sprite.y,sprite.w,sprite.h);
  }
}
