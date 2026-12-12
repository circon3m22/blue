/** Keep the original Tap export in a real mobile-sized viewport, with no second game session. */
export function shouldFrameTap(topLevel, fineHover, device, coarsePointer = false) {
  if (!topLevel || (coarsePointer && !fineHover) || device.userAgentData?.mobile) return false;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(device.userAgent || '')) return false;
  if (device.platform === 'MacIntel' && device.maxTouchPoints > 1) return false;
  return fineHover || /Windows NT|Macintosh|X11|CrOS/i.test(device.userAgent || '');
}

const desktop = `(${shouldFrameTap.toString()})(window.top===window,window.matchMedia('(any-pointer: fine) and (any-hover: hover)').matches,navigator,window.matchMedia('(pointer: coarse)').matches)`;

export const tapDesktopEntry = `<script>(()=>{if(${desktop}){
  window.BLUE_TAP_LEAVING = true;
  document.documentElement.style.visibility='hidden';
  location.replace(new URL('./phone.html',location.href).href);
}})();</script>`;

function bootTapPhone(config, desktop) {
  if (window.top !== window) return;
  if (!desktop) { location.replace(new URL('./', location.href).href); return; }
  const launcher = new URL(config.launcher, location.href);
  const marker = `blue:installed:${launcher.pathname}:knopik-tap`;
  const fallback = new URL(launcher.href);
  fallback.searchParams.set('game', 'knopik-tap');
  let authorized = false;
  try {
    authorized = Boolean(JSON.parse(localStorage.getItem(config.authStorageKey))?.user?.id &&
      localStorage.getItem(marker) &&
      navigator.serviceWorker?.controller?.scriptURL === new URL('sw.js', launcher.href).href);
  } catch { /* The in-game gate also checks the session before booting. */ }
  if (!authorized) { location.replace(fallback.href); return; }

  const slot = document.getElementById('tap-phone');
  const fit = () => {
    const scale = Math.min(1, Math.max(.1, Math.min((innerWidth - 36) / 404, (innerHeight - 24) / 858)));
    slot.style.setProperty('--phone-scale', String(scale));
    slot.style.width = `${404 * scale}px`;
    slot.style.height = `${858 * scale}px`;
  };
  fit();
  addEventListener('resize', fit, {passive:true});
  const screen = document.createElement('iframe');
  screen.id = 'tap-phone-screen';
  screen.title = 'Knopik Tap';
  // If an older game path or the worker sends the frame back to BLUE, do
  // not show another copy of the launcher inside the device.
  screen.addEventListener('load', () => {
    try {
      const shown = new URL(screen.contentWindow.location.href);
      if (shown.origin === launcher.origin &&
          (shown.pathname === launcher.pathname || shown.pathname === launcher.pathname + 'index.html')) {
        const exit = new URL(launcher.href);
        if (shown.searchParams.get('game') === 'knopik-tap') exit.searchParams.set('game', 'knopik-tap');
        if (shown.searchParams.get('repair') === '1') exit.searchParams.set('repair', '1');
        location.replace(exit.href);
      }
    } catch { /* No top navigation for cross-origin frame content. */ }
  });
  screen.src = './';
  document.querySelector('.phone-glass').append(screen);
}

export function tapPhonePage(config) {
  const serialized = JSON.stringify(config).replaceAll('<', '\\u003c');
  return `<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#111622"><title>Knopik Tap</title>
<link rel="icon" href="icon-192-v2.png">
<style>
*{box-sizing:border-box}
html,body{margin:0;width:100%;height:100%;overflow:hidden}
body{display:grid;place-items:center;min-height:100dvh;background:#101521 radial-gradient(ellipse at 50% 42%,#26364f,#121826 57%,#0b111c 95%);color-scheme:dark}
#tap-phone{position:relative;width:0;height:0;isolation:isolate}
.phone-body{position:absolute;inset:0 auto auto 0;width:404px;height:858px;padding:6px;border:1px solid #868d98;border-radius:49px;transform:scale(var(--phone-scale,0));transform-origin:top left;background:linear-gradient(145deg,#676e7a 0%,#252a31 10%,#111419 50%,#363d46 86%,#777f8a 100%);box-shadow:0 36px 68px #04070da0,0 7px 20px #0006,inset 0 0 0 1px #23262c}
.phone-body::before,.phone-body::after{content:"";position:absolute;width:3px;background:linear-gradient(#6f7683,#30363e);border-radius:3px 0 0 3px;z-index:-1}
.phone-body::before{height:78px;left:-3px;top:174px}.phone-body::after{height:82px;right:-3px;top:205px;border-radius:0 3px 3px 0}
.phone-glass{width:390px;height:844px;overflow:hidden;border-radius:42px;background:#0c1118;isolation:isolate}
#tap-phone-screen{display:block;width:100%;height:100%;border:0;background:#f7f9fc;color-scheme:normal}
#tap-phone-screen:focus-visible{outline:2px solid #94b9fe;outline-offset:-3px}
</style></head>
<body><main id="tap-phone" aria-label="Knopik Tap"><div class="phone-body"><div class="phone-glass"></div></div></main>
<script>(${bootTapPhone.toString()})(${serialized},${desktop});</script>
</body></html>\n`;
}
