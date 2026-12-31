/* One GO2 release switch for BLUE and the game's own authenticated entry.
   "preview": install/play Gazan only.
   "preload": every registered BLUE account may install; Gazan alone plays.
   "blue-accounts": every registered BLUE account may install and play.
   "scheduled": preload until the authorized 31 December 17:00 Khabarovsk release, then blue-accounts. */
(function(root){
  'use strict';
  const audience='scheduled';
  const releaseAt=Date.parse('2026-12-31T17:00:00+10:00');
  const currentAudience=()=>audience==='scheduled'?(Date.now()>=releaseAt?'blue-accounts':'preload'):audience;
  const signedIn=account=>typeof account?.id==='string'&&account.id.length>0;
  const isReviewer=account=>signedIn(account)&&typeof account.email==='string'&&account.email.toLowerCase()==='gazan@knopik.local';
  const canInstall=account=>{const mode=currentAudience();return signedIn(account)&&(['preload','blue-accounts'].includes(mode)||(mode==='preview'&&isReviewer(account)))};
  const canPlay=account=>{const mode=currentAudience();return signedIn(account)&&(mode==='blue-accounts'||(['preview','preload'].includes(mode)&&isReviewer(account)))};
  const api=Object.freeze({get audience(){return currentAudience()},isReviewer,canInstall,canPlay});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.BlueGo2Access=api;
})(typeof window!=='undefined'?window:globalThis);
