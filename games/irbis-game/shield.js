"use strict";

// Circular SVG lens adapted from @tomagranate/liquid-glass,
// src/core/liquid-glass.ts (blob 21ff1a959f51cc54b6ad6ffc052ea8c63a3796b4).
// Copyright (c) 2026 Tom. See liquid-glass-license.txt.
window.createIrbisRefraction = (() => {
  const radius=46;
  const margin=32;
  const extent=(radius+margin)*2;
  const displacement=43;
  const rimDepth=32;
  let mapUrl;

  const smoothstep=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const circleDistance=(x,y)=>Math.hypot(x,y)-radius;

  function opticalMap() {
    if(mapUrl)return mapUrl;
    const resolution=192;
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=resolution;
    const context=canvas.getContext("2d");
    if(!context)return;
    const pixels=context.createImageData(resolution,resolution);
    const step=extent/resolution;
    for(let y=0;y<resolution;y++){
      for(let x=0;x<resolution;x++){
        const px=(x+.5)/resolution*extent-extent/2;
        const py=(y+.5)/resolution*extent-extent/2;
        const distance=circleDistance(px,py);
        const i=(y*resolution+x)*4;
        if(distance>=0)continue;
        const gx=circleDistance(px+step,py)-circleDistance(px-step,py);
        const gy=circleDistance(px,py+step)-circleDistance(px,py-step);
        const normalLength=Math.hypot(gx,gy)||1;
        const bend=1-smoothstep(-distance/rimDepth);
        pixels.data[i]=Math.round(255*(.5+.5*gx/normalLength*bend));
        pixels.data[i+1]=Math.round(255*(.5+.5*gy/normalLength*bend));
        pixels.data[i+3]=Math.round(255*smoothstep(-distance/4));
      }
    }
    context.putImageData(pixels,0,0);
    mapUrl=canvas.toDataURL("image/png");
    return mapUrl;
  }

  return (svg,stage,artwork,uid) => {
    const map=opticalMap();
    if(!map)return;
    const defs=svg("defs",{},stage);
    const filter=svg("filter",{id:`${uid}-refraction`,filterUnits:"userSpaceOnUse",
      primitiveUnits:"userSpaceOnUse",width:extent,height:extent,"color-interpolation-filters":"sRGB"},defs);
    const field=svg("feImage",{href:map,width:extent,height:extent,preserveAspectRatio:"none",result:"optic"},filter);
    const channels=[
      ["red",.72,"1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"],
      ["green",1,"0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"],
      ["blue",1.38,"0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"],
    ];
    for(const [color,factor,values] of channels){
      svg("feDisplacementMap",{in:"SourceGraphic",in2:"optic",scale:displacement*factor,
        xChannelSelector:"R",yChannelSelector:"G"},filter);
      svg("feColorMatrix",{type:"matrix",values,result:color},filter);
    }
    svg("feComposite",{in:"red",in2:"green",operator:"arithmetic",k2:1,k3:1,result:"redGreen"},filter);
    svg("feComposite",{in:"redGreen",in2:"blue",operator:"arithmetic",k2:1,k3:1,result:"bent"},filter);
    svg("feComposite",{in:"bent",in2:"optic",operator:"in"},filter);
    const layer=svg("g",{class:"cursor-refraction","aria-hidden":"true",display:"none"},stage);
    svg("use",{href:`#${artwork.id}`,filter:`url(#${uid}-refraction)`},layer);
    let showing=false, lastX, lastY;

    return {
      show(x,y) {
        if(!showing){
          layer.removeAttribute("display");
          showing=true;
        }
        if(x===lastX && y===lastY)return;
        lastX=x;
        lastY=y;
        const left=x-extent/2;
        const top=y-extent/2;
        filter.setAttribute("x",left);
        filter.setAttribute("y",top);
        field.setAttribute("x",left);
        field.setAttribute("y",top);
      },
      hide() {
        if(!showing)return;
        layer.setAttribute("display","none");
        showing=false;
      }
    };
  };
})();
