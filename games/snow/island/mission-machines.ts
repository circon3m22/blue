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
