import {LOG} from './snow-route';

function clamp01(n) { return Math.min(1, Math.max(0, n)); }

function smooth(from, to, n) {
  const x = clamp01((n - from) / (to - from));
  return x * x * (3 - 2 * x);
}

export function windAt(t, x = 1280, y = 590, storm = 1) {
  // A front crosses the slope before the denser snow and slower ground drift follow.
  const phase = t - (x - 1280) / 520 - (y - 590) / 1100;
  const front = Math.sin(phase * .37 + .95 * Math.sin(phase * .096));
  const gust = .15 + .72 * smooth(-.72, .82, front) + .13 * smooth(.05, 1, Math.sin(phase * 1.21));
  const strength = gust * storm;
  const channel=(1-smooth(25,190,Math.abs(x-LOG.x)))*smooth(740,920,y)*(1-smooth(1140,1380,y));
  const crosswind=-.08+.20*Math.sin(phase*.18)+.06*Math.sin(phase*.85);
  const bearing=crosswind-channel*(.56+.21*gust);
  const speed=8+storm*(32+202*gust)*(1+.12*channel);
  return {x: Math.cos(bearing) * speed, y: Math.sin(bearing) * speed, strength};
}

export function shelterWind(x, y, hut, wind) {
  const width = hut.w / 2;
  const cy = hut.y - hut.d * .5;
  if (Math.abs(x - hut.x) < width && Math.abs(y - cy) < hut.d * .5) return .08;
  const downwind = x - hut.x - width;
  if (downwind < 0 || downwind > 235) return 1;
  const lateral = Math.abs(y - cy - downwind * wind.y / wind.x);
  return 1 - .83 * (1 - smooth(2, 235, downwind)) * (1 - smooth(hut.d * .35, hut.d * .72, lateral));
}

export class SnowBudget {
  constructor(compact, reduced) {
    this.compact = compact;
    this.reduced = reduced;
    this.scale = reduced ? .46 : 1;
    this.slow = 0;
    this.fast = 0;
  }
  observe(dt, drawMs = 0) {
    if (dt <= 0 || dt > .18 || this.reduced) return;
    if (dt > .034 || drawMs > 8) {
      this.slow += dt;
      this.fast = 0;
    } else if (dt < .027 && drawMs < 5) {
      this.fast += dt;
      this.slow = Math.max(0, this.slow - dt);
    } else {
      this.fast = Math.max(0, this.fast - dt * .5);
    }
    if (this.slow > .75) {
      this.scale = Math.max(.40, this.scale - .16);
      this.slow = 0;
    }
    if (this.fast > 4) {
      this.scale = Math.min(1, this.scale + .07);
      this.fast = 0;
    }
  }
  get frequency() { return this.reduced ? 15 : this.scale < .57 ? 24 : this.compact ? 30 : 40; }
  count(area,storm,whiteout=0) {
    const calmCap = this.compact ? 108 : 150;
    const stormCap = this.compact ? 490 : 710;
    const cap=calmCap+(stormCap-calmCap)*storm+(this.compact?170:190)*whiteout;
    return Math.max(20,Math.round(Math.min(cap,area/(3300-2450*storm-244*whiteout))*this.scale));
  }
}
