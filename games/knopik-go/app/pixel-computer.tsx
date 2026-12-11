"use client";

import { createContext } from "react";

export const PixelComputerContext = createContext(false);

export function ComputerBezel() {
  return <div className="go-computer-bezel" aria-hidden="true">
    <svg viewBox="0 0 116 22" shapeRendering="crispEdges">
      <path fill="#3e3639" d="M0 0h116v22H0z" />
      <path fill="#80706a" d="M0 0h116v2H0zM2 4h54v1H2z" />
      <path fill="#27242a" d="M2 9h52v6H2zm65 1h32v5H67zm36-3h10v10h-10z" />
      <path fill="#85756a" d="M5 10h45v1H5zm0 2h45v1H5zm65 0h26v1H70z" />
      <path fill="#c4e39e" d="M106 10h4v4h-4z" />
      <path fill="#201d25" d="M0 20h116v2H0z" />
    </svg>
  </div>;
}
