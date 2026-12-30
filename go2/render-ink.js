// A print cell is a CSS-pixel square, independent of working framebuffer DPR,
// lighting profile, render-resolution slider, and actor/detail samplers.
;(function(global){
  'use strict';
  function plan(w,h){
    w=Math.max(1,w|0);h=Math.max(1,h|0);
    // Aim for the 640×360 authored pixel plate; deliberately choose a whole
    // cell instead of filtering or interpolating. A narrow edge may clip a
    // partial cell on non-divisible viewports, never stretch interior cells.
    const cell=Math.max(1,Math.round(Math.min(w/640,h/360)));
    return {cell,columns:Math.ceil(w/cell),rows:Math.ceil(h/cell),px:[cell/w,cell/h],grid:[w/cell,h/cell]};
  }
  function pixelAt(x,y,w,h){const {cell}=plan(w,h);return [Math.floor(x/cell),Math.floor(y/cell)]}
  global.KordaInk=Object.freeze({plan,pixelAt});
})(globalThis);
