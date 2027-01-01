import { softwareRendering } from "../components/liquid-glass/performance";
import { useEffect, useRef } from "react";

// Two overlapping bands of light. Render at low resolution because the field
// has no hard edges. The CSS gradients remain on low-power devices.
const fragment = `#version 300 es
precision highp float;
uniform float time;
in vec2 uv;
out vec4 color;
void main(){
  vec2 p = uv * 2. - 1.;
  float t = time * .24;
  float y = p.y + .28*sin(p.x*3. + t) + .13*cos(p.x*4. - t*1.6);
  float a = exp(-7.*y*y);
  float b = exp(-16.*pow(abs(y-.46+.22*cos(t+p.x*2.)),2.));
  color = vec4(mix(vec3(.54,.42,1.),vec3(.16,.91,.94),smoothstep(-.7,.8,p.x+.4*sin(t))),.36*a+.28*b);
}`;

export function Aurora() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const gl = ref.current?.getContext("webgl2", { antialias: false, failIfMajorPerformanceCaveat: true, premultipliedAlpha: false });
    if (!gl || softwareRendering(gl)) return;
    const program = gl.createProgram();
    if (!program) return;
    function attach(type: number, source: string) {
      if (!gl || !program) return;
      const shader = gl.createShader(type);
      if (!shader) return;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, `#version 300 es
      out vec2 uv;
      void main(){
        uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
        gl_Position=vec4(uv*2.-1.,0.,1.);
      }`);
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }
    gl.useProgram(program);
    const time = gl.getUniformLocation(program, "time");
    let frame = 0, last = -Infinity;
    const render = (now: number) => {
      if (motion.matches || gl.isContextLost()) return;
      if (now - last >= 50) {
        gl.uniform1f(time, now / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        last = now;
      }
      frame = requestAnimationFrame(render);
    };
    frame = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frame);
      gl.deleteProgram(program);
    };
  }, []);
  return <canvas aria-hidden="true" className="aurora" ref={ref} width={280} height={280} />;
}
