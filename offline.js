// Offline reading: the Bible text, the study pages and the New Testament audio for the days ahead,
// kept on this device. Both pages play the saved audio; the window and the saving are on the plan page.
(()=>{
const ROOT=new URL('./',document.currentScript.src).href;
const PAGES='offline-pages', DATA='offline-data', AUDIO='offline-audio';
const days=()=>+localStorage.getItem('offline_days')||0;          // 0: off on this device
const full=src=>new URL(src,location.href).href;
const ready=new Map();   // recording address -> the saved copy, ready to play at once
async function prepare(srcs){
  if(!days()||!window.caches) return;
  const cache=await caches.open(AUDIO);
  await Promise.all(srcs.map(full).filter(u=>!ready.has(u)).map(async u=>{
    const r=await cache.match(u); if(r) ready.set(u,URL.createObjectURL(await r.blob()));
  }));
}
window.offlineAudio={prepare,url:src=>ready.get(full(src))||src};
const register=()=>navigator.serviceWorker?.register(ROOT+'sw.js').catch(()=>{});
if(days()) register();

document.addEventListener('DOMContentLoaded',()=>{
  const box=document.getElementById('offline'); if(!box) return;   // the reader has no window
  const firstDay=()=>{ const t=PLAN.findIndex(d=>d.date>=today); return t<0?PLAN.length-1:t; };

  // The English New Testament recordings a day can call for: its own chapters and the next day's,
  // which its listen button plays. (The Greek recording is left to stream.)
  function dayAudio(d){
    const out=new Set(), day=PLAN[d]; if(!day) return out;
    for(const name of day.readings){
      const m=name.match(/^(.+) (\d+)$/), b=m?NT_BOOKS.indexOf(m[1]):-1;
      if(b>=0) out.add(full(hearSrc.en(39+b,+m[2])));
    }
    if(day.ntOrder) for(const part of engSpec(day.readings[10]).split('_')){   // English New Testament
      const [b,c1,,,c2]=part.split(/[.-]/).map(Number);
      for(let c=c1;c<=c2;c++) out.add(full(hearSrc.en(b,c)));
    }
    for(const x of nextGreek(d)) out.add(full(hearSrc.en(x.book,x.ch)));
    return out;
  }
  function span(from,to){ const out=new Set(); for(let d=Math.max(0,from);d<=to;d++) for(const u of dayAudio(d)) out.add(u); return out; }

  const state={busy:false,again:false,done:0,total:0,problem:'',ran:0};
  async function get(url,opts){
    const stop=new AbortController(), timer=setTimeout(()=>stop.abort(),90000);
    try{
      const r=await fetch(url,{...opts,signal:stop.signal});
      if(!r.ok) throw new Error(r.status);
      return new Response(await r.blob(),{headers:{'Content-Type':r.headers.get('Content-Type')||''}});
    }finally{ clearTimeout(timer); }
  }
  const kept=async cache=>new Set((await cache.keys()).map(r=>r.url));

  // Save whatever is missing or has changed, and drop the audio of days gone by
  async function topUp(){
    if(!days()||!window.caches) return;
    if(state.busy){ state.again=true; return; }
    if(!navigator.onLine){ paint(); return; }
    state.busy=true; state.problem=''; state.done=state.total=0; state.ran=Date.now(); paint();
    let lock;
    try{
      try{ lock=await navigator.wakeLock?.request('screen'); }catch(e){}
      const list=await (await fetch(`${ROOT}offline.json?fresh=${Date.now()}`,{cache:'no-store'})).json();
      const [pages,data,audio]=await Promise.all([PAGES,DATA,AUDIO].map(n=>caches.open(n)));
      const jobs=[];

      const hadPages=await kept(pages), stamp=new Date().toDateString(), old=localStorage.getItem('offline_pages')!==stamp;
      for(const [key,file] of [['','index.html'],['bible/','bible/index.html'],['offline.js','offline.js'],['filing.js','filing.js'],['bible/search.html','bible/search.html'],['bible/topics.html','bible/topics.html'],['bible/lists.html','bible/lists.html'],['bible/apple-touch-icon.png','bible/apple-touch-icon.png']])
        if(old||!hadPages.has(ROOT+key)) jobs.push(async()=>pages.put(ROOT+key,await get(`${ROOT}${file}?fresh=${Date.now()}`,{cache:'no-cache'})));
      if(![...hadPages].some(u=>u.startsWith('https://fonts.googleapis.com/'))) jobs.push(async()=>{
        const html=await (await get(`${ROOT}bible/index.html?fresh=fonts`)).text();
        const css=html.match(/https:\/\/fonts\.googleapis\.com\/css2[^"]+/)?.[0]; if(!css) return;
        const sheet=await get(css);
        for(const font of new Set((await sheet.clone().text()).match(/https:\/\/fonts\.gstatic\.com\/[^)]+/g)))
          await pages.put(font,await get(font));
        await pages.put(css,sheet);   // last, so it stands for "all the fonts are here"
      });

      if(![...hadPages].some(u=>u.includes('/gentiumbookplus/'))) jobs.push(async()=>{
        const html=await (await get(`${ROOT}bible/index.html?fresh=greek`)).text();
        for(const font of new Set(html.match(/https:\/\/fonts\.gstatic\.com\/s\/gentiumbookplus\/[^)]+/g)||[]))
          await pages.put(font,await get(font));
      });

      const hadData=await kept(data), have=JSON.parse(localStorage.getItem('offline_have')||'{}');
      localStorage.setItem('offline_total',Object.keys(list.data).length);
      for(const [path,hash] of Object.entries(list.data))
        if(have[path]!==hash||!hadData.has(ROOT+path)) jobs.push(async()=>{
          await data.put(ROOT+path,await get(`${ROOT}${path}?fresh=${hash}`,{cache:'no-cache'}));
          have[path]=hash; localStorage.setItem('offline_have',JSON.stringify(have));
        });

      const t=firstDay(), need=span(t,t+days()), keep=span(t-1,t+days()), hadAudio=await kept(audio);
      for(const u of hadAudio) if(!keep.has(u)) await audio.delete(u);
      for(const u of need) if(!hadAudio.has(u)) jobs.push(async()=>audio.put(u,await get(u)));

      state.total=jobs.length;
      let next=0, failed=0;
      await Promise.all([1,2,3,4].map(async()=>{
        while(next<jobs.length&&days()){
          try{ await jobs[next++](); state.done++; }
          catch(e){ if(e.name==='QuotaExceededError') throw e; failed++; if(!navigator.onLine) next=jobs.length; }
          paint();
        }
      }));
      if(!failed) localStorage.setItem('offline_pages',stamp);
      else state.problem='Some files could not be saved. It will try again the next time you open this page.';
      if(!days()) await removeAll();   // turned off while it was saving
      else await prepare([...span(t-1,t+1)]);
    }catch(e){
      state.problem=e.name==='QuotaExceededError'?'This device does not have room for all of it.':'Saving stopped. It will try again the next time you open this page.';
    }
    try{ lock?.release(); }catch(e){}
    state.busy=false; paint();
    if(state.again){ state.again=false; topUp(); }
  }

  async function removeAll(){
    await Promise.all([PAGES,DATA,AUDIO].map(n=>caches.delete(n)));
    for(const k of ['offline_have','offline_total','offline_pages']) localStorage.removeItem(k);
    const reg=await navigator.serviceWorker?.getRegistration(ROOT); if(reg) await reg.unregister();
  }

  const when=d=>new Date(PLAN[d].date+'T12:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
  let waiting=0;
  function paint(){ if(!box.hidden&&!waiting) waiting=setTimeout(()=>{ waiting=0; draw(); },300); }
  async function draw(){
    const n=days(), msg=box.querySelector('.bk-msg'), list=box.querySelector('.of-days');
    box.querySelectorAll('[data-days]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.days===n)));
    box.querySelector('.of-off').hidden=box.querySelector('.of-list').hidden=!n;
    if(!window.caches||!navigator.serviceWorker){ msg.textContent='This browser cannot keep pages for offline reading.'; return; }
    if(!n){ msg.textContent='Off on this device. Choose how many days to keep.'; list.innerHTML=''; return; }
    const hadAudio=await kept(await caches.open(AUDIO)), t=firstDay();
    const total=+localStorage.getItem('offline_total')||Infinity, text=(await (await caches.open(DATA)).keys()).length>=total;
    let through=-1, unbroken=true, html='';
    for(let d=t;d<=Math.min(t+n,PLAN.length-1);d++){
      const ok=text&&[...dayAudio(d)].every(u=>hadAudio.has(u));
      if(!ok) unbroken=false; else if(unbroken) through=d;
      html+=`<div class="of-day"><strong>${when(d)}</strong><span class="${ok?'of-ok':''}">${ok?'✓ saved':state.busy?'saving…':'not yet'}</span><small>${PLAN[d].readings.join(' · ')}</small></div>`;
    }
    list.innerHTML=html;
    msg.textContent=state.busy?(state.total?`Saving: ${state.done} of ${state.total} files. Keep this page open.`:'Checking what is needed…')
      :state.problem?state.problem
      :through>=0?`Ready for offline reading through ${when(through)}.`
      :navigator.onLine?'Not everything is saved yet.':'No internet just now. Saving will go on when you are back online.';
  }

  window.showOffline=()=>{ box.hidden=false; box.scrollTop=0; draw(); };
  box.addEventListener('click',async e=>{
    const pick=e.target.closest('[data-days]');
    if(e.target.closest('.of-close')) box.hidden=true;
    else if(pick){
      localStorage.setItem('offline_days',pick.dataset.days);
      navigator.storage?.persist?.().catch(()=>{});
      await register(); topUp();
    }else if(e.target.closest('.of-off')){
      if(!confirm('Remove the offline copy from this device? Your checkmarks and notes are not touched.')) return;
      localStorage.removeItem('offline_days'); ready.clear();
      if(!state.busy) await removeAll();
      draw();
    }
  });
  // get the saved recordings in hand as a finger goes down on a listen button
  document.addEventListener('pointerdown',e=>{
    const b=e.target.closest?.('.hear'); if(b) prepare(nextGreek(+b.dataset.day).map(x=>hearSrc[b.dataset.lang](x.book,x.ch)));
  });
  window.addEventListener('online',topUp);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&Date.now()-state.ran>600000) topUp(); });
  prepare([...span(firstDay()-1,firstDay()+1)]);
  setTimeout(topUp,2500);
});
})();
