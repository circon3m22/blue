import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { GlassLayer } from './vendor/glass-layer';

const selector = 'button[data-glass-host]';
const controls = Array.from(document.querySelectorAll<HTMLButtonElement>(selector));
const launcher = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const canAnimate = () => !reducedMotion.matches && !launcher.classList.contains('calm');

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

  return controls.map(control => createPortal(
    <GlassLayer material="clear" tint={.12} except={selector} swell={animate} pull={false} />,
    control,
    control.id,
  ));
}

createRoot(document.createDocumentFragment()).render(<ButtonSurfaces />);
