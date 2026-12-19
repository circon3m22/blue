type Rect={x:number;y:number;w:number;h:number};
type IndexedRect={rect:Rect;index:number};
type Cell={floors:Rect[];solids:IndexedRect[];gates:IndexedRect[];tasks:IndexedRect[]};
type Layer=keyof Cell;
const SIZE=192,PADDING=64;
/** Broad phase only: this index describes where objects can be, never
 * whether a gate is open, a task is complete or a cover is destroyed. */
export class WorldCollisionIndex{
 private cells=new Map<string,Cell>();
 private lastX=NaN;private lastY=NaN;private lastCell:Cell|undefined;
 constructor(floors:readonly Rect[],solids:readonly Rect[],gates:readonly Rect[]=[],tasks:readonly {x:number;y:number}[]=[]){
  const put=(rect:Rect,index:number,layer:Layer)=>{
   const {x,y,w,h}=rect;
   const entry={rect,index};
   for(let cy=Math.floor((y-PADDING)/SIZE);cy<=Math.floor((y+h+PADDING)/SIZE);cy++)for(let cx=Math.floor((x-PADDING)/SIZE);cx<=Math.floor((x+w+PADDING)/SIZE);cx++){
    const key=`${cx}:${cy}`;let cell=this.cells.get(key);if(!cell){cell={floors:[],solids:[],gates:[],tasks:[]};this.cells.set(key,cell);}
    if(layer==="floors")cell.floors.push(rect);else cell[layer].push(entry);
   }
  };
  floors.forEach((r,i)=>put(r,i,"floors"));solids.forEach((r,i)=>put(r,i,"solids"));
  gates.forEach((r,i)=>put(r,i,"gates"));
  tasks.forEach((t,i)=>put({x:t.x-21,y:t.y-16,w:42,h:25},i,"tasks"));
 }
 at(x:number,y:number){
  const cx=Math.floor(x/SIZE),cy=Math.floor(y/SIZE);
  if(cx===this.lastX&&cy===this.lastY)return this.lastCell;
  this.lastX=cx;this.lastY=cy;this.lastCell=this.cells.get(`${cx}:${cy}`);return this.lastCell;
 }
}
