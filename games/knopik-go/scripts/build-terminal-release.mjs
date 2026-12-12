import "../tests/helpers/tsx-loader.mjs";
import {createElement as h} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {writeFileSync} from "node:fs";
const {PixelDog}=await import("../app/pixel-artwork.tsx");
const dog=renderToStaticMarkup(h(PixelDog,{ears:true})).replace(/^<svg[^>]*>|<\/svg>$/g,"");
const rows=Array.from({length:4},(_,j)=>Array.from({length:j===3?4:14},(_,i)=>
  "M"+(48+i*7-j)+" "+(179+j*5)+"h6v4h-6Z").join("")).join("");
const stars=Array.from({length:64},(_,i)=>"M"+(i*73%216)+" "+(i*i*31%151)+"h1v1h-1Z").join("");
const svg=`<svg xmlns="http://www.w3.org/2000/svg" data-release-art="terminal-080" data-pixel-grid="360" width="2160" height="2160" viewBox="0 0 1080 1080" shape-rendering="crispEdges">
<title>Кнопик за компьютером · 0.8.0 · 12.12.26</title>
<g transform="scale(3)"><g transform="scale(1.666667)">
<path fill="#19213e" d="M0 0H216V216H0Z"/>
<path fill="#313963" d="M0 53h216v85H0Z"/>
<path fill="#655089" d="M0 95h216v50H0Z"/>
<path fill="#bc6583" d="M0 122h216v40H0Z"/>
<path fill="#ffc388" d="M0 134h216v28H0Z"/>
<path fill="#ffe5ae" d="${stars}M18 45h2v4h4v2h-4v4h-2v-4h-4v-2h4zM189 11h2v4h4v2h-4v4h-2v-4h-4v-2h4z"/>
<path fill="#332b54" d="M0 110h12v17h9v-8h14v38H0ZM181 119h12v12h6v-8h5v-17h9v13h3v38h-35Z"/>
<path fill="#ec9879" d="M4 116h2v4H4zm0 7h2v4H4zm20 2h3v3h-3zm182-14h3v3h-3zm0 9h3v3h-3z"/>
<path fill="#764458" d="M0 155h216v61H0Z"/>
<path fill="#a96162" d="M0 157h216v4H0ZM0 184h216v3H0ZM0 210h216v3H0Z"/>
<path fill="#33243f" d="M14 163h184v7H14zM35 196h122v9H35zM166 195h28v6h-28z"/>
<path fill="#161629" d="M28 22h160v4h5v123h-5v7h-19v12H46v-12H28v-7h-5V26h5Z"/>
<path fill="#8f7164" d="M26 27h164v120h-4v5H30v-5h-4Z M49 153h117v12H49Z"/>
<path fill="#e1c59c" d="M30 25h155v121H30zM49 156h117v4H49Z"/>
<path fill="#fff1cd" d="M30 25h155v3H30zM26 28h4v116h-4zM35 127h145v3H35z"/>
<path fill="#70535b" d="M35 32h145v95H35ZM40 135h26v7H40ZM125 134h34v8h-34Z"/>
<path fill="#212238" d="M38 35h140v90H38ZM128 136h29v2h-29ZM164 134h15v9h-15Z"/>
<path fill="#345461" d="M43 40h130v80H43Z"/>
<path fill="#88d3af" d="M43 40h130v7H43ZM47 51h9v2h-9zm0 4h6v2h-6zm14 3h7v2h-7zm91-5h17v2h-17zm0 4h12v2h-12zm0 4h14v2h-14zm0 4h9v2h-9z"/>
<path fill="#233548" d="M46 42h5v3h-5zm8 0h5v3h-5zm8 0h5v3h-5zm94 0h13v3h-13z"/>
<path fill="#ffcc78" d="M46 105h22v2H46zm0 5h14v2H46zm106-26h13v3h-13v5h-3V79h3Z"/>
<g transform="translate(73 49) scale(.55)">${dog}</g>
<path fill="#e2a249" d="M41 136h7v5h-7Z"/>
<path fill="#b14337" d="M48 136h7v5h-7Z"/>
<path fill="#457674" d="M55 136h10v5H55Z"/>
<path fill="#483944" d="${Array.from({length:13},(_,i)=>"M"+(72+i*3)+" 134h2v8h-2Z").join("")}"/>
<path fill="#7cf89e" d="M166 136h4v4h-4Z"/>
<path fill="#ffebbc" d="M173 135h4v5h-4Z"/>
<path fill="#211e33" d="M99 164h4v12h-4ZM41 174h108v8h3v10h3v11H36v-11h2v-10h3zM182 153h15v16h-16v7h8v4h3v16h-24v-16h4v-4h6v-10h16v-10h-12z"/>
<path fill="#9d7f6d" d="M43 177h104v6h2v10h3v7H39v-7h2v-10h2zM171 180h18v14h-18Z"/>
<path fill="#f3d9ac" d="${rows}M74 194h45v4H74ZM121 194h8v4h-8ZM131 194h13v4h-13ZM171 178h8v7h-8ZM181 178h7v7h-7ZM171 187h17v5h-17Z"/>
<path fill="#b94d42" d="M138 179h7v4h-7zM131 189h11v4h-11Z"/>
</g></g></svg>`;
const logo=renderToStaticMarkup(h((await import("../app/pixel-artwork.tsx")).PixelLogo))
  .replace(/^<svg[^>]*>|<\/svg>$/g,"").replaceAll("currentColor","#fff1d2");
const portrait=svg.replace('width="2160" height="2160" viewBox="0 0 1080 1080"',
  'width="1080" height="1920" viewBox="0 0 360 640"')
  .replace('<g transform="scale(3)">',`<path fill="#19213e" d="M0 0h360v640H0Z"/>
    <path fill="#ffcc78" d="${stars}"/>
    <g transform="translate(40 101) scale(5)">${logo}</g>
    <g transform="translate(0 167)">`)
  .replace("</svg>",`<path fill="#764458" d="M0 526h360v114H0Z"/>
    <path fill="#a96162" d="M0 558h360v6H0ZM0 608h360v6H0Z"/></svg>`);
writeFileSync(new URL("../public/release-artwork/terminal-080-portrait.svg",import.meta.url),portrait+"\n");
writeFileSync(new URL("../public/release-artwork/terminal-080.svg",import.meta.url),svg+"\n");

