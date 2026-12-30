// The local photo album is independent of every campaign/account save.
const KordaPhotoGallery=(()=>{
  const DB='blue.go2.photo-gallery',VERSION=1,MAX_PHOTOS=80,
    MAX_BYTES=128*1024*1024,MAX_FILE=32*1024*1024;
  let opening=null,dialog,grid,info,notice,details,confirmBox,previousFocus;
  let revision=0,current=null,thumbObserver=null;
  const urls=new Set();
  const by=id=>document.getElementById(id);
  const el=(tag,cls)=>{const node=document.createElement(tag);if(cls)node.className=cls;return node};
  const text=(node,value)=>node.textContent=value;
  const failure=(error,fallback='Не удалось открыть хранилище снимков.')=>
    new Error(error?.name==='QuotaExceededError'?'На устройстве недостаточно места. Скачайте снимок в PNG или освободите место в галерее.':
      error?.name==='SecurityError'||error?.name==='NotSupportedError'?'Браузер не разрешает локальное хранилище снимков.':fallback);
  function openDB(){
    if(opening)return opening;
    opening=new Promise((resolve,reject)=>{
      let request;
      try{request=indexedDB.open(DB,VERSION)}catch(error){reject(failure(error));return}
      let settled=false;
      const fail=error=>{if(settled)return;settled=true;reject(error)};
      request.onupgradeneeded=()=>{
        const db=request.result;
        if(!db.objectStoreNames.contains('photos'))db.createObjectStore('photos',{keyPath:'id'});
        if(!db.objectStoreNames.contains('entries'))db.createObjectStore('entries',{keyPath:'id'});
      };
      request.onerror=()=>fail(failure(request.error));
      request.onblocked=()=>fail(new Error('Галерея занята другой вкладкой. Закройте её и попробуйте снова.'));
      request.onsuccess=()=>{
        const db=request.result;
        if(settled){db.close();return}
        settled=true;
        db.onversionchange=()=>{db.close();opening=null};
        db.onclose=()=>{opening=null};
        resolve(db);
      };
    }).catch(error=>{opening=null;throw error});
    return opening;
  }
  async function read(store,id,all=false){
    const db=await openDB();
    return new Promise((resolve,reject)=>{
      try{
        const tx=db.transaction(store,'readonly'),table=tx.objectStore(store);
        const request=all?table.getAll():table.get(id);
        let value;
        request.onsuccess=()=>{value=request.result};
        tx.oncomplete=()=>resolve(value);
        tx.onabort=()=>reject(failure(tx.error,'Не удалось прочитать галерею.'));
        tx.onerror=()=>{};
      }catch(error){reject(failure(error,'Не удалось прочитать галерею.'))}
    });
  }
  // Inspect the PNG itself rather than trusting caller dimensions. A tiny
  // thumbnail is an optional cache, never a substitute for the original PNG.
  async function pngDimensions(blob){
    if(!(blob instanceof Blob)||blob.size<33)throw new Error('Снимок не получен.');
    if(blob.size>MAX_FILE)throw new Error('Снимок больше 32 МБ. Скачайте PNG напрямую.');
    const bytes=new Uint8Array(await blob.slice(0,24).arrayBuffer());
    if(![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)||
       bytes[12]!==73||bytes[13]!==72||bytes[14]!==68||bytes[15]!==82)
      throw new Error('Снимок не является PNG.');
    const data=new DataView(bytes.buffer),width=data.getUint32(16),height=data.getUint32(20);
    if(!width||!height||width>16384||height>16384||width*height>32e6)
      throw new Error('Недопустимый размер снимка. Скачайте PNG напрямую.');
    return {width,height};
  }
  async function thumbnail(blob,width,height){
    let image,url;
    try{
      // Decode once, scale on a small CPU canvas, release the full image.
      if(typeof createImageBitmap==='function'){
        try{image=await createImageBitmap(blob)}catch{}
      }
      if(!image){
        url=URL.createObjectURL(blob);
        image=await new Promise((resolve,reject)=>{
          const img=new Image();
          img.onload=()=>resolve(img);img.onerror=reject;img.src=url;
        });
      }
      const scale=Math.min(1,320/width,216/height);
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(width*scale));
      canvas.height=Math.max(1,Math.round(height*scale));
      const ctx=canvas.getContext('2d',{alpha:false});
      if(!ctx)return null;
      ctx.fillStyle='#140f28';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      return await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.82));
    }catch{return null}
    finally{if(url)URL.revokeObjectURL(url);image?.close?.()}
  }
  function uid(){
    if(crypto.randomUUID)return crypto.randomUUID();
    return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  }
  const clean=(value,limit)=>typeof value==='string'?value.trim().slice(0,limit):'';
  async function save(blob,metadata={}){
    const {width,height}=await pngDimensions(blob);
    if(blob.type!=='image/png')blob=blob.slice(0,blob.size,'image/png');
    const thumb=await thumbnail(blob,width,height);
    const db=await openDB(),id=uid();
    const date=Number(metadata.createdAt);
    const entry={id,width,height,bytes:blob.size+(thumb?.size||0),size:blob.size,
      createdAt:Number.isFinite(date)&&date>=0&&date<=8.64e15?date:Date.now(),
      quality:clean(metadata.quality,32)||'Игровая',location:clean(metadata.location,100),thumb};
    return new Promise((resolve,reject)=>{
      try{
        const tx=db.transaction(['entries','photos'],'readwrite'),list=tx.objectStore('entries'),files=tx.objectStore('photos');
        let reason;
        tx.oncomplete=()=>resolve(id);
        tx.onabort=()=>reject(reason||failure(tx.error,'Не удалось сохранить снимок. Скачайте PNG напрямую.'));
        tx.onerror=()=>{};
        const count=list.getAll();
        count.onsuccess=()=>{
          const records=count.result,total=records.reduce((sum,item)=>sum+item.bytes,0);
          // Both stores and both limits are in one serializable transaction:
          // two tabs cannot overflow the policy and partial files never appear.
          if(records.length>=MAX_PHOTOS||total+entry.bytes>MAX_BYTES){
            reason=new Error('Галерея заполнена (80 снимков или 128 МБ). Удалите ненужные снимки или скачайте PNG.');
            tx.abort();return;
          }
          try{list.add(entry);files.add({id,blob})}
          catch(error){reason=failure(error,'Не удалось сохранить снимок. Скачайте PNG напрямую.');tx.abort()}
        };
      }catch(error){reject(failure(error,'Не удалось сохранить снимок. Скачайте PNG напрямую.'))}
    });
  }
  async function remove(id){
    const db=await openDB();
    return new Promise((resolve,reject)=>{
      try{
        const tx=db.transaction(['entries','photos'],'readwrite');
        tx.oncomplete=resolve;
        tx.onabort=()=>reject(failure(tx.error,'Не удалось удалить снимок.'));
        tx.onerror=()=>{};
        tx.objectStore('entries').delete(id);tx.objectStore('photos').delete(id);
      }catch(error){reject(failure(error,'Не удалось удалить снимок.'))}
    });
  }
  function urlFor(blob){const url=URL.createObjectURL(blob);urls.add(url);return url}
  function release(){thumbObserver?.disconnect();thumbObserver=null;for(const url of urls)URL.revokeObjectURL(url);urls.clear()}
  function size(bytes){return bytes>=1024*1024?(bytes/(1024*1024)).toFixed(1)+' МБ':Math.ceil(bytes/1024)+' КБ'}
  const time=new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeStyle:'short'});
  const date=entry=>time.format(new Date(entry.createdAt));
  const filename=entry=>'KNOPIK_GO_2_'+new Date(entry.createdAt).toISOString().slice(0,19).replace(/[T:]/g,'-')+'_'+entry.id.slice(0,6)+'.png';
  function message(value,error=false){text(notice,value);notice.classList.toggle('photo-error',error)}
  function ensure(){
    if(dialog)return;
    document.body.insertAdjacentHTML('beforeend',`<dialog id="go2PhotoGallery" aria-labelledby="photoAlbumTitle">
      <div class="photo-album-head">
        <div><h2 id="photoAlbumTitle">ГАЛЕРЕЯ</h2><p id="photoAlbumInfo" aria-live="polite">Снимки на этом устройстве</p></div>
        <button id="photoAlbumClose" type="button" aria-label="Закрыть галерею"><svg aria-hidden="true" viewBox="0 0 12 12" width="21" height="21" fill="currentColor"><path d="M1 1h2v2h2v2h2V3h2V1h2v2H9v2H7v2h2v2h2v2H9V9H7V7H5v2H3v2H1V9h2V7h2V5H3V3H1Z"/><path d="M4 4h4v4H4Z"/></svg></button>
      </div>
      <section id="photoAlbumGrid" aria-label="Сохранённые снимки"></section>
      <section id="photoAlbumDetail" hidden aria-label="Просмотр снимка">
        <div class="photo-album-preview"><img id="photoAlbumOriginal" alt="Сохранённый снимок игры"></div>
        <div class="photo-album-actions">
          <button type="button" id="photoAlbumBack">К снимкам</button>
          <p id="photoAlbumMetadata"></p>
          <a id="photoAlbumDownload" class="photo-primary" download>Скачать PNG</a>
          <a id="photoAlbumFull" target="_blank" rel="noopener">Оригинал</a>
          <button type="button" id="photoAlbumShare" hidden>Поделиться</button>
          <button type="button" id="photoAlbumDelete" class="photo-danger">Удалить</button>
          <div id="photoAlbumConfirm" hidden role="group" aria-label="Подтверждение удаления">
            <p>Удалить этот снимок без возможности восстановления?</p>
            <button type="button" id="photoAlbumCancel">Отмена</button>
            <button type="button" id="photoAlbumYes" class="photo-danger">Удалить навсегда</button>
          </div>
        </div>
      </section>
      <p id="photoAlbumStatus" role="status" aria-live="polite"></p>
      <p class="photo-album-local">Снимки остаются в этом браузере. В облако не загружаются.</p>
    </dialog>`);
    dialog=by('go2PhotoGallery');grid=by('photoAlbumGrid');info=by('photoAlbumInfo');notice=by('photoAlbumStatus');
    details=by('photoAlbumDetail');confirmBox=by('photoAlbumConfirm');
    by('photoAlbumClose').onclick=()=>dialog.close();
    by('photoAlbumBack').onclick=()=>showList();
    by('photoAlbumDelete').onclick=()=>{
      confirmBox.hidden=false;by('photoAlbumDelete').hidden=true;by('photoAlbumCancel').focus();
    };
    by('photoAlbumCancel').onclick=()=>endConfirm();
    by('photoAlbumYes').onclick=async()=>{
      if(!current)return;
      const item=current,token=revision;
      by('photoAlbumYes').disabled=by('photoAlbumCancel').disabled=true;
      try{await remove(item.entry.id);if(token===revision&&dialog.open){await showList();message('Снимок удалён.');}}
      catch(error){if(token===revision&&dialog.open)message(error.message||'Не удалось удалить снимок.',true)}
      finally{by('photoAlbumYes').disabled=by('photoAlbumCancel').disabled=false}
    };
    by('photoAlbumShare').onclick=async()=>{
      if(!current?.file)return;
      try{await navigator.share({files:[current.file],title:'KNOPIK GO 2'})}
      catch(error){if(error?.name!=='AbortError'&&dialog.open)message('Поделиться не удалось. Скачайте PNG.',true)}
    };
    dialog.addEventListener('cancel',e=>{
      if(!confirmBox.hidden){e.preventDefault();endConfirm();}
    });
    dialog.addEventListener('close',()=>{
      // A queued close from a previous opening must not clear a newly reopened album.
      if(dialog.open)return;
      document.documentElement.classList.remove('go2-album-open');
      revision++;current=null;grid.replaceChildren();by('photoAlbumOriginal').removeAttribute('src');
      by('photoAlbumDownload').removeAttribute('href');by('photoAlbumFull').removeAttribute('href');release();
      if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    });
  }
  function endConfirm(focus=true){
    confirmBox.hidden=true;by('photoAlbumDelete').hidden=false;
    if(focus)by('photoAlbumDelete').focus();
  }
  async function showList(){
    const token=++revision;current=null;endConfirm(false);release();
    by('photoAlbumOriginal').removeAttribute('src');by('photoAlbumDownload').removeAttribute('href');by('photoAlbumFull').removeAttribute('href');
    details.hidden=true;grid.hidden=false;grid.replaceChildren();
    message('Загружаем снимки…');
    try{
      const items=(await read('entries',null,true)).sort((a,b)=>b.createdAt-a.createdAt||b.id.localeCompare(a.id));
      if(token!==revision||!dialog.open)return;
      text(info,items.length+' / '+MAX_PHOTOS+' · '+size(items.reduce((sum,item)=>sum+item.bytes,0)));
      if(!items.length){
        const empty=el('div','photo-empty');const title=el('strong');text(title,'Здесь пока нет снимков');
        const hint=el('p');text(hint,'Нажмите на значок камеры, чтобы сохранить первый кадр.');
        empty.append(title,hint);grid.append(empty);
      }
      const pendingThumbs=new WeakMap();
      if(typeof IntersectionObserver==='function'){
        thumbObserver=new IntersectionObserver(entries=>{
          if(token!==revision||!dialog.open)return;
          for(const observed of entries)if(observed.isIntersecting){
            const pending=pendingThumbs.get(observed.target);
            if(pending)pending.img.src=urlFor(pending.blob);
            thumbObserver?.unobserve(observed.target);
            pendingThumbs.delete(observed.target);
          }
        },{root:grid,rootMargin:'160px'});
      }
      for(const entry of items){
        const button=el('button','photo-album-tile');button.type='button';
        button.setAttribute('aria-label','Открыть снимок от '+date(entry));
        const picture=el('div','photo-album-thumb');
        if(entry.thumb){
          const img=el('img');img.alt='';img.loading='lazy';picture.append(img);
          if(thumbObserver){pendingThumbs.set(picture,{blob:entry.thumb,img});thumbObserver.observe(picture)}
          else img.src=urlFor(entry.thumb);
        }
        else{text(picture,entry.width+' × '+entry.height)}
        const caption=el('span','photo-album-caption'),timeNode=el('span'),tag=el('small');
        text(timeNode,date(entry));text(tag,entry.quality);
        caption.append(timeNode,tag);button.append(picture,caption);button.onclick=()=>showPhoto(entry);grid.append(button);
      }
      message('');
    }catch(error){if(token===revision&&dialog.open){text(info,'Снимки на этом устройстве');message(error.message||'Не удалось прочитать галерею.',true)}}
  }
  async function showPhoto(entry){
    const token=++revision;message('Открываем оригинал…');
    try{
      const record=await read('photos',entry.id);
      if(token!==revision||!dialog.open)return;
      if(!record?.blob)throw new Error('Файл снимка недоступен. Возможно, он был удалён.');
      const original=record.blob;
      release();grid.replaceChildren();grid.hidden=true;details.hidden=false;endConfirm(false);
      const url=urlFor(original),name=filename(entry);
      by('photoAlbumOriginal').src=url;
      const download=by('photoAlbumDownload');download.href=url;download.download=name;by('photoAlbumFull').href=url;
      text(by('photoAlbumMetadata'),[entry.width+' × '+entry.height,'PNG · '+size(entry.size),entry.quality,date(entry),entry.location].filter(Boolean).join('\n'));
      let file=null,share=false;
      try{
        if(typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
          file=new File([original],name,{type:'image/png'});share=navigator.canShare({files:[file]});
        }
      }catch{}
      current={entry,file:share?file:null};by('photoAlbumShare').hidden=!share;
      message('');by('photoAlbumBack').focus();
    }catch(error){if(token===revision&&dialog.open)message(error.message||'Не удалось открыть снимок.',true)}
  }
  async function open(){
    ensure();
    if(dialog.open)return;
    previousFocus=document.activeElement;
    dialog.showModal();
    document.documentElement.classList.add('go2-album-open');
    by('photoAlbumClose').focus();
    await showList();
  }
  return {save,open,get isOpen(){return !!dialog?.open}};
})();

// Only an explicit PHOTO capture event creates this transient status overlay.
// A completed file that cannot be persisted remains available to the player;
// no download starts before they press its link.
;(()=>{
  let panel,link,label,close,timer=null,url=null;
  document.body.insertAdjacentHTML('beforeend',`<nav id="go2PhotoTools" aria-label="Фоторежим">
    <button id="go2OpenAlbum" type="button" aria-haspopup="dialog" aria-keyshortcuts="G" title="Открыть галерею (G)">
      <svg aria-hidden="true" viewBox="0 0 16 16" width="23" height="23" fill="currentColor"><path fill-rule="evenodd" d="M2 1h14v12H2ZM4 3v8h10V3ZM5 10V9h1V7h2V6h1v2h2V7h1v2h1v1ZM11 4h2v2h-2ZM0 4h1v10h12v1H0Z"/></svg>ГАЛЕРЕЯ<kbd aria-hidden="true">G</kbd>
    </button>
    <div id="go2PhotoHint">
      <span class="photo-hint-desktop">Мышь · ракурс　 Колесо · зум　 Shift / Пробел · высота</span>
      <span class="photo-hint-touch">Свайп · ракурс　 Щипок · зум</span>
    </div>
    <button id="go2Shutter" type="button" aria-label="Сделать снимок (F)" title="Сделать снимок (F)">
      <svg aria-hidden="true" viewBox="0 0 16 16" width="26" height="26" fill="currentColor"><path fill-rule="evenodd" d="M1 4h4V2h6v2h4v10H1ZM6 6v1H5v4h1v1h4v-1h1V7h-1V6ZM7 8h2v2H7ZM12 5h2v1h-2Z"/></svg>
    </button>
    <button id="go2ExitPhoto" type="button" aria-label="Выйти из фоторежима (Esc)"><svg aria-hidden="true" viewBox="0 0 12 12" width="21" height="21" fill="currentColor"><path d="M1 1h2v2h2v2h2V3h2V1h2v2H9v2H7v2h2v2h2v2H9V9H7V7H5v2H3v2H1V9h2V7h2V5H3V3H1Z"/><path d="M4 4h4v4H4Z"/></svg></button>
  </nav>`);
  const album=document.getElementById('go2OpenAlbum');
  album.onclick=()=>{album.focus({preventScroll:true});KordaPhotoGallery.open()};
  document.getElementById('go2Shutter').onclick=()=>document.dispatchEvent(new Event('go2capture'));
  document.getElementById('go2ExitPhoto').onclick=()=>document.dispatchEvent(new Event('go2exitphoto'));
  // Keep the native dialog's Escape and keyboard navigation local to the album.
  window.addEventListener('keydown',e=>{
    if(KordaPhotoGallery.isOpen)e.stopImmediatePropagation();
  },true);
  function reset(){
    if(timer!==null){clearTimeout(timer);timer=null}
    if(link){link.hidden=true;link.removeAttribute('href')}
    if(url){URL.revokeObjectURL(url);url=null}
  }
  function hide(){
    reset();if(panel)panel.hidden=true;
  }
  function ensure(){
    if(panel)return;
    document.body.insertAdjacentHTML('beforeend',`<aside id="go2PhotoStatus" hidden role="status" aria-live="polite">
      <span class="photo-status-indicator" aria-hidden="true"></span>
      <span id="go2PhotoMessage"></span>
      <a id="go2PhotoDownload" hidden download>Скачать PNG</a>
      <button id="go2PhotoDismiss" type="button" aria-label="Закрыть сообщение">×</button>
    </aside>`);
    panel=document.getElementById('go2PhotoStatus');link=document.getElementById('go2PhotoDownload');
    label=document.getElementById('go2PhotoMessage');close=document.getElementById('go2PhotoDismiss');
    close.onclick=hide;
  }
  document.addEventListener('go2capturestatus',event=>{
    const detail=event.detail;
    if(!detail||!['busy','saved','error'].includes(detail.state))return;
    ensure();reset();
    panel.dataset.state=detail.state;panel.hidden=false;
    label.textContent=String(detail.message||'').slice(0,320);
    close.hidden=detail.state==='busy';
    if(detail.state==='error'&&detail.blob instanceof Blob&&detail.blob.size&&detail.blob.type==='image/png'){
      url=URL.createObjectURL(detail.blob);
      link.href=url;link.download='KNOPIK_GO_2_'+new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')+'.png';link.hidden=false;
    }
    if(detail.state==='saved')timer=setTimeout(hide,4200);
  });
  // Clearing the page (including a normal "reload" recovery) never retains
  // a session URL; durable photos have their own committed IDB records.
  addEventListener('pagehide',hide);
})();
