import type { PointerEventHandler, Ref } from "react";

type Props = { disabled: boolean; nubRef: Ref<SVGSVGElement>; stickRef?: Ref<HTMLButtonElement>; onDown: PointerEventHandler<HTMLButtonElement>; onMove: PointerEventHandler<HTMLButtonElement>; onRelease: PointerEventHandler<HTMLButtonElement> };
export function GameMovementStick({ disabled, nubRef, stickRef, onDown, onMove, onRelease }: Props) {
  return <div className="adventure-stick-wrap"><button ref={stickRef} data-game-control="stick" className="adventure-stick" type="button" aria-label="Джойстик движения. WASD или стрелки" disabled={disabled} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onRelease} onPointerCancel={onRelease} onLostPointerCapture={onRelease}>
    <StickFace nubRef={nubRef}/>
  </button></div>;
}

export function StickFace({nubRef}:{nubRef?:Ref<SVGSVGElement>}){
  return <>
    <svg className="adventure-stick-arrows" viewBox="0 0 100 100" aria-hidden="true" shapeRendering="crispEdges"><path d="M46 12h8v4h4v4h4v4H38v-4h4v-4h4ZM12 46h4v-4h4v-4h4v24h-4v-4h-4v-4h-4ZM46 88v-4h-4v-4h-4v-4h24v4h-4v4h-4v4ZM88 46v8h-4v4h-4v4h-4V38h4v4h4v4Z" fill="currentColor"/></svg>
    <svg className="adventure-stick-nub" ref={nubRef} width="46" height="46" viewBox="0 0 24 24" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M4 0h16v2h2v2h2v16h-2v2h-2v2H4v-2H2v-2H0V4h2V2h2Z" fill="#171c30"/>
      <path d="M4 2h16v2h2v16h-2v2H4v-2H2V4h2Z" fill="#fff1cd"/>
      <path d="M2 16h2v2h16v-2h2v4h-2v2H4v-2H2Z" fill="#c59d76"/>
      <path d="M5 4h14v2H5Z" fill="#fffefa"/>
    </svg>
  </>;
}
