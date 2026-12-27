'use strict';

// Expand from the actual launch control.
window.BluePlayFX = {
  async pulse(button, { reduced } = {}) {
    if (reduced || !button.isConnected) return;
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth-x), Math.max(y, innerHeight-y));
    const curtain = document.createElement('div');
    curtain.setAttribute('aria-hidden', 'true');
    curtain.style.cssText = 'position:fixed;inset:0;z-index:20;pointer-events:none;display:grid;place-items:center';
    const mark = document.querySelector('.brand svg').cloneNode(true);
    mark.style.cssText = 'position:relative;width:14vmin;height:14vmin';
    const waves = ['#915bff','#000'].map((background, index) => {
      const wave = document.createElement('div');
      wave.style.cssText = 'position:absolute;inset:0';
      wave.style.background = background;
      curtain.append(wave);
      return wave.animate([0, radius].map(r => ({
        clipPath: `circle(${r}px at ${x}px ${y}px)`
      })), { duration: 285, delay: index * 75, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'both' });
    });
    curtain.append(mark);
    document.body.append(curtain);
    try {
      const jump = mark.animate([
        { opacity: 0, transform: 'translateY(25%) scale(1.3,.5)' },
        { opacity: 1, transform: 'translateY(-8%) scale(.88,1.12)', offset: .7 },
        { opacity: 1, transform: 'none' }
      ], { duration: 195, delay: 165, fill: 'both' });
      await Promise.all([...waves, jump].map(animation => animation.finished));
    } finally {
      // Keep the last frame during navigation and fade back if the launch is cancelled.
      curtain.animate([{opacity:1},{opacity:0}], {delay:120, duration:180})
        .finished.then(() => curtain.remove(), () => curtain.remove());
    }
  }
};
