'use strict';

(() => {
  const duration = 340;
  const active = new WeakMap();
  const vertexSource = `
    attribute vec2 aPosition;
    void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
  `;
  // A refracted light band crosses the glass; separate wavelengths peel away at its rim.
  const fragmentSource = `
    precision mediump float;
    uniform vec2 uSize;
    uniform float uTime;
    float band(float distance, float width) {
      float d = distance * width;
      return exp(-d * d);
    }
    void main() {
      vec2 p = gl_FragCoord.xy / uSize;
      float t = uTime;
      float ease = t * t * (3.0 - 2.0 * t);
      float y = p.y - .5;
      float bend = .035 * sin(p.y * 15.0 - 4.2 * t) + .075 * y * y;
      float d = p.x + y * .21 + bend - mix(-.19, 1.21, ease);
      float core = band(d + .012, 28.0);
      float cold = band(d - .034, 19.0);
      float warm = band(d + .063, 17.0);
      float bloom = band(d + .015, 6.5);
      float edge = 1.0 - smoothstep(.5, 5.0, min(p.y, 1.0 - p.y) * uSize.y);
      float fade = smoothstep(0.0, .13, t) * (1.0 - smoothstep(.81, 1.0, t));
      vec3 color = (
        vec3(.36, .51, .95) * bloom * .36 +
        vec3(.28, .90, 1.00) * cold * .56 +
        vec3(.92, .50, .98) * warm * .54 +
        vec3(.82, .96, 1.00) * core * .93
      ) / max(.001, bloom * .36 + cold * .56 + warm * .54 + core * .93);
      float alpha = min(.43, .105 * bloom + .16 * core + .07 * (cold + warm) + edge * .19 * bloom);
      gl_FragColor = vec4(color, alpha * fade);
    }
  `;

  function makeShaderRenderer(canvas) {
    const gl = canvas.getContext('webgl', {
      alpha: true, antialias: false, depth: false, stencil: false,
      premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power',
      failIfMajorPerformanceCaveat: true
    });
    if (!gl) return null;
    const shaders = [];
    let program, buffer;
    function dispose() {
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
      for (const shader of shaders) gl.deleteShader(shader);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    function compile(type, source) {
      const shader = gl.createShader(type);
      if (!shader) throw Error('Could not allocate shader');
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error('Could not compile shader');
      return shader;
    }
    try {
      program = gl.createProgram();
      buffer = gl.createBuffer();
      if (!program || !buffer) throw Error('Could not allocate canvas state');
      gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('Could not link shader');
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, 'aPosition');
      const size = gl.getUniformLocation(program, 'uSize');
      const time = gl.getUniformLocation(program, 'uTime');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width, canvas.height);
      return {
        draw(progress) {
          gl.uniform1f(time, progress);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        dispose,
      };
    } catch {
      dispose();
      return null;
    }
  }

  function runPulse(button, bounds) {
    return new Promise(resolve => {
      const start = performance.now();
      const host = document.createElement('span');
      host.className = 'blue-play-fx';
      host.setAttribute('aria-hidden', 'true');
      Object.assign(host.style, {
        position: 'absolute', inset: '0', zIndex: '-1', overflow: 'hidden',
        borderRadius: 'inherit', pointerEvents: 'none',
      });
      const restored = [];
      const computed = getComputedStyle(button);
      function setTemporary(key, value) {
        const previous = button.style[key];
        button.style[key] = value;
        restored.push(() => { if (button.style[key] === value) button.style[key] = previous; });
      }
      if (computed.position === 'static') setTemporary('position', 'relative');
      if (computed.isolation !== 'isolate') setTemporary('isolation', 'isolate');

      const canvas = document.createElement('canvas');
      const scale = Math.min(window.devicePixelRatio || 1, 1.5, 512 / bounds.width, 128 / bounds.height);
      canvas.width = Math.max(1, Math.round(bounds.width * scale));
      canvas.height = Math.max(1, Math.round(bounds.height * scale));
      Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' });

      let renderer, animation, frame, timeout, done = false;
      function finish() {
        if (done) return;
        done = true;
        clearTimeout(timeout);
        if (frame !== undefined) cancelAnimationFrame(frame);
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('pagehide', finish);
        canvas.removeEventListener('webglcontextlost', finish);
        try { animation?.cancel(); } catch {}
        try { renderer?.dispose(); } catch {}
        host.remove();
        for (const restore of restored) restore();
        resolve();
      }
      function onVisibility() { if (document.hidden) finish(); }
      timeout = setTimeout(finish, duration + 24);
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('pagehide', finish, { once: true });
      try {
        try { renderer = makeShaderRenderer(canvas); } catch {}
        if (renderer) {
          host.append(canvas);
          button.prepend(host);
          canvas.addEventListener('webglcontextlost', finish, { once: true });
          function draw(now) {
            if (document.hidden || !button.isConnected) { finish(); return; }
            const progress = Math.max(0, Math.min(1, (now - start) / duration));
            if (progress === 1) { finish(); return; }
            try { renderer.draw(progress); } catch { finish(); return; }
            frame = requestAnimationFrame(draw);
          }
          frame = requestAnimationFrame(draw);
        } else {
          const sheen = document.createElement('span');
          Object.assign(sheen.style, {
            position: 'absolute', inset: '0',
            background: 'linear-gradient(104deg, transparent 22%, rgba(196,123,246,.23) 38%, rgba(211,250,255,.39) 50%, rgba(65,218,250,.27) 57%, transparent 76%)',
          });
          if (typeof sheen.animate !== 'function') { finish(); return; }
          const remaining = Math.max(0, duration - (performance.now() - start));
          if (remaining < 45) { finish(); return; }
          host.append(sheen);
          button.prepend(host);
          animation = sheen.animate([
            { transform: 'translateX(-96%)', opacity: 0 },
            { opacity: 1, offset: .19 },
            { opacity: 1, offset: .79 },
            { transform: 'translateX(96%)', opacity: 0 },
          ], { duration: remaining, easing: 'cubic-bezier(.22,.65,.36,1)' });
          animation.onfinish = finish;
          animation.oncancel = finish;
        }
      } catch {
        finish();
      }
    });
  }

  function pulse(button, { reduced = false } = {}) {
    if (!button?.isConnected || document.hidden || reduced ||
        document.documentElement.classList.contains('calm') ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
    if (active.has(button)) return active.get(button);
    const bounds = button.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return Promise.resolve();
    const completion = runPulse(button, bounds).catch(() => {}).then(() => { active.delete(button); });
    active.set(button, completion);
    return completion;
  }

  window.BluePlayFX = { pulse };
})();
