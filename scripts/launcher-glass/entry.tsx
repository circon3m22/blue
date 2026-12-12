import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { GlassLayer } from './vendor/glass-layer';

const controls = Array.from(document.querySelectorAll<HTMLElement>('[data-glass-host]'));
const reflectionsExcluded = 'button[data-glass-host], summary[data-glass-host], .drawer > canvas';
const launcher = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const canAnimate = () => !reducedMotion.matches && !launcher.classList.contains('calm');
const panelOptics = { borderColor: '#fff', borderAlpha: .36, refraction: .72, shadow: 0 };
const compactOptics = { shadow: 0, mirror: 0 };

function ButtonSurfaces() {
  const [animate, setAnimate] = useState(canAnimate);

  useLayoutEffect(() => {
    // The official surface uses the button as its host and sits before its existing content.
    for (const control of controls) {
      const canvas = control.querySelector(':scope > canvas');
      if (canvas) control.prepend(canvas);
    }

    const updateMotion = () => setAnimate(canAnimate());
    const observer = new MutationObserver(updateMotion);
    observer.observe(launcher, { attributes: true, attributeFilter: ['class'] });
    reducedMotion.addEventListener('change', updateMotion);
    return () => {
      observer.disconnect();
      reducedMotion.removeEventListener('change', updateMotion);
    };
  }, []);

  return controls.map((control, index) => {
    const panel = control.id === 'drawer';
    const compact = control.matches('.dots button, .tile, .sw');
    return createPortal(
      <GlassLayer
        material="clear"
        tint={panel ? .20 : .06}
        blur={panel ? 10 : 0}
        restHeight={panel ? 96 : control.matches('.tile') ? 44 : undefined}
        optics={panel ? panelOptics : compact ? compactOptics : undefined}
        except={reflectionsExcluded}
        swell={animate && !panel && !compact}
        pull={false}
      />,
      control,
      index.toString(),
    );
  });
}

createRoot(document.createDocumentFragment()).render(<ButtonSurfaces />);
