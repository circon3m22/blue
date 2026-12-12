import {useRef,useState,type ReactNode} from "react";

const sections = [
  ["display","Графика","M2 3h20v14H2zm3 3v8h14V6zM9 17h6v2h4v2H5v-2h4z"],
  ["system","Система","M3 4h18v2H3zm0 7h18v2H3zm0 7h18v2H3zM6 2h4v6H6zm9 7h4v6h-4zM8 16h4v6H8z"],
  ["player","Профиль","M8 2h8v2h2v7h-2v2H8v-2H6V4h2zM5 15h14v2h3v5H2v-5h3z"]
] as const;

export function SettingsDesk({children}:{children:ReactNode}){
 const [section,select]=useState<typeof sections[number][0]>("display");
 const pane=useRef<HTMLDivElement>(null);
 return <div className="settings-desk">
   <nav aria-label="Разделы настроек">{sections.map(([key,title,path])=>
     <button type="button" key={key} aria-pressed={section===key} onClick={()=>{
       select(key);
       if(pane.current)pane.current.scrollTop=0;
     }}>
       <svg viewBox="0 0 24 24" aria-hidden="true" shapeRendering="crispEdges">
         <path d={path} fill="currentColor" fillRule={key==="display"?"evenodd":"nonzero"}/>
       </svg>
       {title}
     </button>
   )}</nav>
   <div ref={pane} className="settings-workspace" data-section={section}>{children}</div>
 </div>;
}
