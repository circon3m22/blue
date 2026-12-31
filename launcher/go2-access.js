/* One GO2 release switch for BLUE and the game's own authenticated entry.
   "preview": install/play Gazan only.
   "preload": every registered BLUE account may install; Gazan alone plays.
   "blue-accounts": every registered BLUE account may install and play.
   Opening the game is an explicit release action, never a timer. */
(function(root){
  'use strict';
  const audience='preload';
  const signedIn=account=>typeof account?.id==='string'&&account.id.length>0;
  const isReviewer=account=>signedIn(account)&&typeof account.email==='string'&&account.email.toLowerCase()==='gazan@knopik.local';
  const canInstall=account=>signedIn(account)&&(['preload','blue-accounts'].includes(audience)||(audience==='preview'&&isReviewer(account)));
  const canPlay=account=>signedIn(account)&&(audience==='blue-accounts'||(['preview','preload'].includes(audience)&&isReviewer(account)));
  const api=Object.freeze({audience,isReviewer,canInstall,canPlay});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.BlueGo2Access=api;
})(typeof window!=='undefined'?window:globalThis);
