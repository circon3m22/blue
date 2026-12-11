import { createRoot } from 'react-dom/client';
import { GlassLayer } from './vendor/glass-layer';

// Keep the launcher's existing buttons and their event handlers. Each island
// paints only an aria-hidden surface under the button's label or icon.
const surfaces = document.querySelectorAll<HTMLElement>('[data-launcher-glass]');
for (const control of surfaces) {
  const surface = document.createElement('span');
  surface.className = 'launcher-glass-surface';
  surface.dataset.glassHost = '';
  surface.setAttribute('aria-hidden', 'true');
  control.prepend(surface);
  const root = createRoot(surface);
  const primary = control.dataset.launcherGlass === 'primary';
  root.render(<GlassLayer
    trigger="[data-launcher-glass]"
    except="[data-launcher-glass]"
    blur={primary ? 3 : 2}
    tint={primary ? .64 : .43}
    optics={{ tintColor: primary ? '#244cb1' : '#182c50', borderColor:'#cfddff', borderAlpha:.46, borderWidth:.8 }}
    pull={false}
  />);
}

// Closed panels become measurable after their existing CSS transition.
for (const panel of document.querySelectorAll('#drawer, #detail, #aura-dialog')) {
  const refresh = (event: Event) => {
    if (event.target !== panel) return;
    for (const control of surfaces) {
      if (panel.contains(control)) control.firstElementChild?.dispatchEvent(new Event('glass-measure'));
    }
  };
  panel.addEventListener('transitionend', refresh);
}
