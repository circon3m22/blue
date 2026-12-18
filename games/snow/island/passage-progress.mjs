// Viewing the real winter-to-island transition is separate from making an
// island save. Shortcuts, test-route previews and replay never consume it.
const key='knopik-snow-crossing-film-v1';

export function createPassageProgress(storage){
 let completed=false;
 return {
  forCrossing(preview=false){
   if(preview)return 'preview';
   try{completed ||= storage().getItem(key)==='completed';}catch{/* This tab still remembers. */}
   return completed?null:'arrival';
  },
  finish(mode){
   if(mode!=='arrival')return;
   completed=true;
   try{storage().setItem(key,'completed');}catch{/* This tab still remembers. */}
  },
 };
}
