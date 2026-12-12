import {LOG} from './snow-route';

export const GORGE_SLOPE={x:LOG.x+223,y:LOG.y+124,scale:1.04};
export const AVALANCHE_CREST={x:GORGE_SLOPE.x+6,y:GORGE_SLOPE.y,above:214};
export const AVALANCHE_TRIGGER={x:LOG.x,y:LOG.y+160,halfWidth:173,halfDepth:41};
export const AVALANCHE_DURATION=4.46;
export const AVALANCHE_BREAK=.46;

export const AVALANCHE_BANKS=[
  {at:1.30,x:LOG.x+107,y:LOG.y+103,radiusX:55,radiusY:24,depth:16},
  {at:1.65,x:LOG.x+55,y:LOG.y+90,radiusX:55,radiusY:25,depth:19},
  {at:1.99,x:LOG.x+11,y:LOG.y+84,radiusX:45,radiusY:23,depth:9},
] as const;
