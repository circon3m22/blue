'use strict';

(() => {
  const duration = 2500, speed = 2;
  const firstChange = 800, beat = 640;
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const easeOut = x => 1 - (1 - clamp(x)) ** 3;
  const svgNS = 'http://www.w3.org/2000/svg';
  let active = null;

  // A low-resolution field behind the sharp SVG artwork. Each new face sends
  // a refracted wave through the previous colour, with a split spectral edge.
  function createRipples(canvas) {
    const gl = canvas.getContext('webgl', { alpha:false, antialias:false, depth:false });
    if (!gl) return null;
    const program = gl.createProgram();
    function attach(type, code) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, `
      attribute vec2 position;
      varying vec2 uv;
      void main() {
        uv = position;
        gl_Position = vec4(position, 0., 1.);
      }`);
    attach(gl.FRAGMENT_SHADER, `
      precision mediump float;
      varying vec2 uv;
      uniform float time, phase, strength;
      uniform vec3 tint, previous;
      void main() {
        float r = length(uv);
        float a = atan(uv.y, uv.x + .0001);
        float fold = sin(3.*a + time*3.) + .48*sin(5.*a - time*4. + r*6.);
        float d = r - .035*fold - .013*sin(9.*a + time*5.);
        float radius = .22 + .59*phase*(2.-phase);
        float edge = d - radius;
        float falloff = 1.-smoothstep(.54,.99,r);
        float arc = .5 + .5*cos(a*3. + time*3.5 + fold);
        float silk = edge + .044*sin(a*4. - time*5. + edge*14.);
        vec3 col = mix(previous, tint, smoothstep(-.1,.15,-edge));
        vec3 light = tint*.21*exp(-5.*abs(d-.24));
        light += col*(.06+.32*arc)*exp(-17.*abs(edge));
        light += mix(tint,vec3(1.),.38)*(.24+.76*arc)*exp(-175.*abs(edge));
        light += previous*(.15+.68*(1.-arc))*exp(-115.*abs(silk));
        light += tint*.40*exp(-195.*abs(silk+.018));
        gl_FragColor = vec4(light*falloff*strength,1.);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const vertex = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(vertex);
    gl.vertexAttribPointer(vertex, 2, gl.FLOAT, false, 0, 0);
    const uniform = key => gl.getUniformLocation(program, key);
    const time = uniform('time'), phase = uniform('phase'), strength = uniform('strength');
    const tint = uniform('tint'), previous = uniform('previous');
    return (ms, progress, energy, color, last) => {
      gl.uniform1f(time, ms / 1000);
      gl.uniform1f(phase, progress);
      gl.uniform1f(strength, energy);
      gl.uniform3fv(tint, color);
      gl.uniform3fv(previous, last);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  function buildScene() {
    const screen = document.createElement('dialog');
    screen.className = 'play-intro';
    screen.setAttribute('aria-label', 'Запуск игры');
    screen.innerHTML = `
      <div class="play-iris"></div>
      <canvas width="640" height="640"></canvas>
      <svg class="play-sparks" viewBox="-200 -200 400 400" aria-hidden="true"></svg>
      <div class="play-forms"></div>
      <span>BLUE</span>`;
    const sparks = screen.querySelector('svg');
    const particles = Array.from({length:28}, (_, i) => {
      const star = document.createElementNS(svgNS,'path');
      star.setAttribute('d', i%4 ? 'M-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' :
        'M0 -6Q.6 -.6 5 0Q.6 .6 0 6Q-.6 .6 -5 0Q-.6 -.6 0 -6');
      sparks.append(star);
      return star;
    });
    const logo = document.querySelector('.brand svg').cloneNode(true);
    // Reuse the exact colours and poses from the welcome screen.
    const crew = [...document.querySelectorAll('.crew > g')].map(group => {
      const frog = document.createElementNS(svgNS,'svg');
      frog.setAttribute('viewBox','-120 -90 240 180');
      frog.style.color = group.getAttribute('color');
      for (const part of group.querySelectorAll('use')) frog.append(part.cloneNode(true));
      return frog;
    });
    const forms = [logo, ...crew, logo.cloneNode(true)];
    const colors = forms.map(form => (form.style.color.match(/\d+/g) || [255,255,255]).map(c => c/255));
    screen.querySelector('.play-forms').append(...forms);
    const canvas = screen.querySelector('canvas');
    const iris = screen.querySelector('.play-iris');
    const title = screen.querySelector('span');
    let ripple;
    try { ripple = createRipples(canvas); } catch { /* SVG remains fully animated without WebGL. */ }

    function draw(ms, origin) {
      const reach = Math.hypot(Math.max(origin.x,innerWidth-origin.x), Math.max(origin.y,innerHeight-origin.y));
      const circle = t => `circle(${smooth(t)*reach}px at ${origin.x}px ${origin.y}px)`;
      screen.style.clipPath = ms < 330 ? circle(ms/330) : 'none';
      iris.style.clipPath = ms < 420 ? circle((ms-85)/330) : 'none';
      canvas.style.opacity = smooth((ms-350)/90);
      const index = Math.min(forms.length-1, Math.max(0, 1+Math.floor((ms-firstChange)/beat)));
      const start = index ? firstChange + (index-1)*beat : 200;
      const end = index === forms.length-1;
      const t = clamp((ms-start)/beat);
      const pop = easeOut(t/.35);
      const tuck = end ? 0 : smooth((ms-start-(index ? beat : firstChange-start)+125)/125);
      const tilt = [0,-15,9,-10,14,-13,0][index];
      const jump = Math.sin(Math.PI * clamp(t/.73));
      const bounce = Math.sin(Math.PI * clamp(t/.34));
      const scale = (.21+.79*pop+.19*bounce)*(1-.68*tuck);
      const angle = tilt*(1.9-pop-.72*t)+24*tuck;
      const lift = (end ? -19*smooth(t/.65) : -12*jump) + 9*(1-pop+tuck);
      const stretch = .34*bounce-.48*tuck;
      const form = forms[index];
      for (const item of forms) item.style.visibility = item===form ? 'visible' : 'hidden';
      form.style.opacity = index ? 1 : smooth((ms-190)/90);
      form.style.transform = `translateY(${lift}%) rotate(${angle}deg) scale(${scale*(1-stretch*.4)},${scale*(1+stretch)})`;
      const reveal = easeOut((ms-4150)/460);
      title.style.opacity = reveal;
      title.style.transform = `translateY(${30*(1-reveal)}%) scale(${.78+.22*reveal})`;

      const energy = smooth(t*5)*(1-smooth((t-.45)/.55));
      const color = colors[index], last = colors[Math.max(0,index-1)];
      ripple?.(ms, t, energy, color, last);
      sparks.style.opacity = energy;
      sparks.style.color = form.style.color || 'white';
      particles.forEach((star, i) => {
        const a = i*2.4 + index*.65 + t*.25;
        const r = 43 + easeOut(t)*(42+(i*37)%95);
        const size = .64 + (i*13)%7*.16;
        star.setAttribute('transform', `translate(${r*Math.cos(a)} ${r*Math.sin(a)}) rotate(${35*Math.sin(a)}) scale(${size})`);
      });
    }
    return {screen, draw};
  }

  let scene, held;
  function release(){
    if(!held)return;
    const screen=held;
    held=null;
    clearTimeout(screen.recovery);
    screen.close();
    screen.remove();
  }
  window.addEventListener('pageshow',release);

  async function pulse(button, { reduced } = {}) {
    if (reduced || !button?.isConnected || active || held) return;
    scene ??= buildScene();
    const {screen, draw} = scene;
    const rect = button.getBoundingClientRect();
    const origin = {x:rect.left+rect.width/2, y:rect.top+rect.height/2};
    let frame, timeout, completed=false;
    document.body.append(screen);
    try {
      screen.showModal();
      const start = performance.now();
      return await new Promise(resolve => {
        const finish = (ok=true) => {
          completed=ok;
          resolve(ok);
        };
        active = {cancel:()=>finish(false)};
        screen.oncancel = event => {event.preventDefault();finish(false)};
        timeout = setTimeout(finish, duration+200);
        let lastBeat = 0;
        function tick(now) {
          const ms = speed*Math.max(0, now-start);
          if (ms>=duration*speed || document.documentElement.classList.contains('calm')) return finish();
          try {
            draw(ms, origin);
            const current = 1+Math.floor((ms-firstChange)/beat);
            if (current>lastBeat && current<=6) {
              lastBeat=current;
              window.BlueSounds?.play(current===6?'success':'step',0,[1,.75,.9,1,1.125,1.34,1][current]);
            }
            frame=requestAnimationFrame(tick);
          } catch { finish(); }
        }
        tick(start);
      });
    } finally {
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      screen.oncancel=null;
      if(completed){
        // Keep the last frame in the top layer until navigation commits.
        held=screen;
        try{draw(duration*speed,origin)}catch{}
        screen.oncancel=event=>event.preventDefault();
        screen.recovery=setTimeout(release,30000);
      }else{
        screen.close();
        screen.remove();
      }
      active=null;
    }
  }
  window.BluePlayFX = {pulse, release, get active(){return !!active||!!held}, cancel(){active?.cancel()}};
})();
