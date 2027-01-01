// Some hosts expose WebGL2 even when every shader runs on the CPU.
// Avoid compiling the lens shaders on these renderers.
export function softwareRendering(gl: WebGL2RenderingContext) {
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  if (!info) return false;
  return /SwiftShader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
}
