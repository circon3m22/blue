import { useLayoutEffect, useRef } from "react";
import type { ApartmentDestination } from "./apartment-interactions";

type Props = { destination: ApartmentDestination; label: string; disabled: boolean; onChoose: (destination: ApartmentDestination) => void };
type TouchPress = { id: number; x: number; y: number; width: number; height: number; eligible: boolean };
const TOUCH_SLOP = 16;

export function ApartmentDestinationButton(props: Props) {
  const { destination, label, disabled, onChoose } = props;
  if (destination === "basement") return <BasementDestinationButton {...props}/>;
  return <button type="button" className="apartment-hotspot" data-apartment-destination={destination} aria-label={label} title={label} disabled={disabled}
    onPointerDown={event=>{if(disabled || event.button!==0)return;event.preventDefault();onChoose(destination);}}
    onClick={event=>{if(!disabled && event.detail===0)onChoose(destination);}}/>;
}

function BasementDestinationButton({ destination, label, disabled, onChoose }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const latest = useRef({ disabled, onChoose });
  useLayoutEffect(() => { latest.current = { disabled, onChoose }; }, [disabled, onChoose]);

  useLayoutEffect(() => {
    const element = button.current;
    if (!element || destination !== "basement") return;

    let press: TouchPress | null = null;
    const reset = () => { press = null; };
    const withinButton = (touch: Touch) => {
      const area = element.getBoundingClientRect();
      return touch.clientX >= area.left && touch.clientX <= area.right && touch.clientY >= area.top && touch.clientY <= area.bottom;
    };
    const moved = (touch: Touch, from: TouchPress) => Math.hypot(touch.clientX - from.x, touch.clientY - from.y) > TOUCH_SLOP;
    const start = (event: TouchEvent) => {
      if (latest.current.disabled || event.touches.length !== 1 || event.changedTouches.length !== 1 || document.hidden) { reset(); return; }
      const touch = event.changedTouches[0];
      press = { id: touch.identifier, x: touch.clientX, y: touch.clientY, width: innerWidth, height: innerHeight, eligible: withinButton(touch) };
    };
    const move = (event: TouchEvent) => {
      if (!press) return;
      const current = press;
      const touch = Array.from(event.changedTouches).find(touch => touch.identifier === current.id);
      if (event.touches.length !== 1 || (touch && (!withinButton(touch) || moved(touch, current)))) current.eligible = false;
    };
    const multipleTouches = (event: TouchEvent) => { if (press && event.touches.length > 1) press.eligible = false; };
    const finish = (event: TouchEvent) => {
      const current = press;
      if (!current) return;
      const touch = Array.from(event.changedTouches).find(touch => touch.identifier === current.id);
      if (!touch) return;
      reset();
      if (!event.cancelable) return;
      // Do not let this touch's generated click select a level under the old button.
      event.preventDefault();
      if (!current.eligible || !withinButton(touch) || moved(touch, current) || event.touches.length !== 0 || latest.current.disabled || document.hidden || innerWidth !== current.width || innerHeight !== current.height) return;
      const hit = document.elementFromPoint(touch.clientX, touch.clientY);
      const competing = hit?.closest("button,a,input,select,textarea,[role=button],[data-game-control],[data-level]");
      // WebKit can hit a decorative SVG rectangle below the foreignObject at release.
      if (!(event.target instanceof Node) || !element.contains(event.target) || (competing && !element.contains(competing))) return;
      latest.current.onChoose(destination);
    };

    element.addEventListener("touchstart", start, { passive: true });
    element.addEventListener("touchmove", move, { passive: true });
    element.addEventListener("touchend", finish, { passive: false });
    element.addEventListener("touchcancel", reset);
    window.addEventListener("touchstart", multipleTouches, { passive: true, capture: true });
    window.addEventListener("blur", reset);
    window.addEventListener("resize", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      element.removeEventListener("touchstart", start);
      element.removeEventListener("touchmove", move);
      element.removeEventListener("touchend", finish);
      element.removeEventListener("touchcancel", reset);
      window.removeEventListener("touchstart", multipleTouches, true);
      window.removeEventListener("blur", reset);
      window.removeEventListener("resize", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [destination]);

  return <button ref={button} type="button" className="apartment-hotspot" data-apartment-destination={destination} aria-label={label} title={label} disabled={disabled}
    onPointerDown={event=>{if(disabled || event.button!==0 || (destination==="basement" && event.pointerType==="touch"))return;event.preventDefault();onChoose(destination);}}
    onClick={event=>{if(!disabled && event.detail===0)onChoose(destination);}}/>;
}
