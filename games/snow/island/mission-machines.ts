/** Two linked sluice chambers, a swinging carriage latch and a double-light sight.
 * Positions used by the story, art and physical interaction tests are shared here. */
export const pumps=[{x:2955,y:2237,label:'Маховик · наполнить верхний бак'},{x:3010,y:2321,label:'Канал · перелить в нижний'},{x:3065,y:2237,label:'Сток · опустошить нижний бак'}];
export const cleats=[{x:3882,y:1194,label:'Старая чугунная тумба'}, {x:4006,y:1263,label:'Зарубка паводка'}];
export const towSigns=[{x:4490,y:1460,label:'Сухой серпантин'},{x:4790,y:1460,label:'Короткая коса'}];
export const sortingPost={x:4994,y:2040,label:'Указатель старого склада'};
export const service={x:5196,y:2548,label:'Навес у ручного насоса'};
export const rangePegs=[{x:5228,y:3337,label:'Стойка у рифа'}, {x:5253,y:3377,label:'Стойка у прохода'}, {x:5290,y:3404,label:'Стойка у старого буя'}];
export function sluice(upper:number,lower:number,handle:number):[number,number]{
 if(handle===0)return [4,lower];if(handle===2)return [upper,0];if(handle!==1)return [upper,lower];
 const water=Math.min(upper,3-lower);return [upper-water,lower+water];
}

// A cargo mark is on the quay (0) or on the port/starboard rack (1, 2).
// The mail chest balances the breadbasket and yeast; both mirror solutions are useful.
export const freight=[
 {x:2130,y:3015,label:'Почтовый сундук',weight:3},
 {x:2180,y:3005,label:'Корзина хлеба',weight:2},
 {x:2230,y:3015,label:'Банка дрожжей',weight:1}
];
export const racks=[{x:2120,y:3080,label:'Левый борт'},{x:2240,y:3080,label:'Правый борт'}];
export const freightPoint=(slots:number[],i:number)=>slots[i]?
 {x:racks[slots[i]-1].x+(i-1)*23,y:racks[slots[i]-1].y,label:freight[i].label}:freight[i];
export const rackWeight=(slots:number[],side:number)=>slots.reduce((n,s,i)=>n+(s===side?freight[i].weight:0),0);
export const pilotCharts={
 float_market:['S..P..D','.#####.','..H....','.#..#..','.......'],
 salt_steps:['S.#...D','..#.H#.','.#...#.','.P.##..','.......']
} as const;
export type ChartDock=keyof typeof pilotCharts;
export const compass=[{dx:0,dy:-1,label:'Север ↑'},{dx:1,dy:0,label:'Восток →'},{dx:0,dy:1,label:'Юг ↓'},{dx:-1,dy:0,label:'Запад ←'}];
export const pilotPads=(dock:{x:number,y:number})=>compass.map(d=>({x:dock.x+d.dx*38,y:dock.y+d.dy*38,label:d.label}));
export function soundChannel(dock:ChartDock,cell:number,direction:number,call:'P'|'H',picked:boolean){
 const d=compass[direction],x=cell%7+(d?.dx??0),y=Math.floor(cell/7)+(d?.dy??0);
 const tile=pilotCharts[dock][y]?.[x];
 if(!d||!tile||tile==='#')return {cell,picked,event:'shoal'} as const;
 if(tile==='D'&&!picked)return {cell,picked,event:'early'} as const;
 return {cell:y*7+x,picked:picked||tile===call,event:tile==='D'?'dock':tile===call&&!picked?'pickup':'sail'} as const;
}
