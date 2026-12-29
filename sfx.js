'use strict';
/* Pono Voice · SFX. Dimuat paling akhir, setelah core.js (dan studio.js / story.js).
   - Tag di naskah: [sfx: nama]  [sfx: nama, 40]  [sfx: nama, sendiri]
   - Pustaka: efek bawaan (dibuat browser, tanpa file) + upload milik sendiri (IndexedDB)
   - Dicampur ke audio gabungan lewat hook HK.mix di core.js
   Fallback: tombol "Matikan SFX" dan, bila ada error, SFX mati otomatis dan tool kembali ke cara lama. */
(function(){
const R=24000;
const TAG=/\[\s*(?:sfx|efek)\s*:\s*([^\]\n]+?)\s*\]/gi;
const SENT=/\uE000(\d+)\uE001/g;
const on=()=>store.get('sfxon',true)!==false;
const vol=()=>+store.get('sfxvol',70)||70;
let TABLE=[],PLAN=[],USER=[],noDb=false,failed=false;

/* ---------- fallback ---------- */
function fail(e){
  console.error('[SFX]',e);
  store.set('sfxon',false);
  if(!failed){failed=true;toast('SFX bermasalah, dimatikan otomatis dan tool kembali ke cara sebelumnya. '+((e&&e.message)||''),'err')}
  syncToggle();
}

/* ---------- tag di naskah ---------- */
function pre(raw){
  if(!on()){TABLE=[];PLAN=[];return raw.replace(TAG,'')}
  try{
    TABLE=[];
    return raw.replace(TAG,(m,body)=>{
      const parts=body.split(',').map(s=>s.trim()).filter(Boolean);
      const t={name:parts[0]||'',vol:100,solo:false};
      parts.slice(1).forEach(p=>{
        if(/^(sendiri|solo|jeda)$/i.test(p))t.solo=true;
        else{const n=parseFloat(p);if(isFinite(n))t.vol=Math.max(0,Math.min(300,n))}
      });
      TABLE.push(t);return '\uE000'+(TABLE.length-1)+'\uE001';
    });
  }catch(e){TABLE=[];PLAN=[];fail(e);return raw.replace(TAG,'')}
}
/* items = hasil parse (teks adegan). Mengeluarkan tag, mencatat posisinya, membuang item yang hanya berisi tag. */
function post(items,get,set){
  if(!TABLE.length){PLAN=[];return items}
  try{
    const out=[],ev=[];let carry=[];
    items.forEach(it=>{
      const txt=get(it),marks=[];let clean='',last=0;
      txt.replace(SENT,(m,n,idx)=>{clean+=txt.slice(last,idx);marks.push({t:TABLE[+n],at:clean.length});last=idx+m.length;return m});
      clean+=txt.slice(last);
      const tx=clean.replace(/[ \t]{2,}/g,' ').trim();
      if(!tx){marks.forEach(m=>carry.push(m.t));return}
      const k=out.length;
      carry.forEach(t=>ev.push({scene:k,frac:0,t}));carry=[];
      marks.forEach(m=>{
        const f=clean.length?m.at/clean.length:0;
        if(f>=.98)carry.push(m.t);                 // di ujung baris = mulai di baris berikutnya
        else ev.push({scene:k,frac:f,t:m.t});
      });
      out.push(set(it,tx));
    });
    carry.forEach(t=>ev.push({scene:out.length,frac:0,t}));   // setelah baris terakhir
    PLAN=ev;return out;
  }catch(e){PLAN=[];fail(e);return items.map(it=>set(it,get(it).replace(SENT,'')))}
}

/* ---------- efek bawaan (sintetis, deterministik) ---------- */
const rng=seed=>{let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/2147483648-1}};
const buf=sec=>new Float32Array(Math.round(sec*R));
const noise=(sec,seed)=>{const r=rng(seed),x=buf(sec);for(let i=0;i<x.length;i++)x[i]=r();return x};
const lp=(x,a)=>{let y=0;for(let i=0;i<x.length;i++){y+=a*(x[i]-y);x[i]=y}return x};
const hp=(x,a)=>{let y=0;for(let i=0;i<x.length;i++){y+=a*(x[i]-y);x[i]-=y}return x};
const shape=(x,f)=>{for(let i=0;i<x.length;i++)x[i]*=f(i/R,i/x.length);return x};
const pk=(x,p=1)=>{let m=1e-9;for(let i=0;i<x.length;i++)m=Math.max(m,Math.abs(x[i]));const k=p/m;for(let i=0;i<x.length;i++)x[i]*=k;return x};
const add=(d,s,at,g=1)=>{for(let i=0;i<s.length&&at+i<d.length;i++)d[at+i]+=s[i]*g;return d};
const io=(x,fi,fo)=>shape(x,t=>Math.min(1,t/fi,(x.length/R-t)/fo));
const TAU=2*Math.PI;
const BI={
  hujan:{g:.4,mk(){const n=6,x=hp(lp(noise(n,11),.55),.04);return io(shape(x,t=>.85+.15*Math.sin(TAU*3.1*t)*Math.sin(TAU*.7*t)),.5,.8)}},
  angin:{g:.4,mk(){const n=6,a=lp(noise(n,21),.05),b=lp(noise(n,22),.015);pk(a);pk(b);for(let i=0;i<a.length;i++)a[i]=a[i]*.5+b[i];return io(shape(a,t=>.45+.55*(.5+.5*Math.sin(TAU*.22*t+1))),1,1)}},
  petir:{g:.8,mk(){const x=pk(lp(noise(4,31),.04),.9);shape(x,t=>(1-Math.exp(-t*60))*Math.exp(-t*1.1));const c=pk(hp(noise(.35,32),.2),.6);shape(c,t=>Math.exp(-t*18));return add(x,c,0)}},
  ketuk:{g:.9,mk(){const x=buf(1.1);[0,.24,.5].forEach((t0,j)=>{const at=Math.round(t0*R),k=buf(.18);for(let i=0;i<k.length;i++){const t=i/R;k[i]=(Math.sin(TAU*150*t)*.8+Math.sin(TAU*95*t)*.6)*Math.exp(-t*38)}const c=pk(lp(noise(.18,41+j),.25),.6);shape(c,t=>Math.exp(-t*160));add(x,k,at);add(x,c,at)});return x}},
  langkah:{g:.9,mk(){const x=buf(2.4);[0,.55,1.1,1.65].forEach((t0,j)=>{const at=Math.round(t0*R),k=buf(.22),f=70+(j%2)*12;for(let i=0;i<k.length;i++){const t=i/R;k[i]=Math.sin(TAU*f*t)*Math.exp(-t*24)}const c=pk(lp(noise(.22,51+j),.12),.7);shape(c,t=>Math.exp(-t*30));add(x,k,at);add(x,c,at)});return x}},
  bel:{g:.7,mk(){const x=buf(2.6);[[880,1,2.2],[1318.5,.6,3],[1760,.4,4],[2217,.25,5.5],[3520,.12,8]].forEach(([f,a,d])=>{for(let i=0;i<x.length;i++){const t=i/R;x[i]+=a*Math.sin(TAU*f*t)*Math.exp(-t*d)*Math.min(1,t/.003)}});return x}},
  whoosh:{g:.7,mk(){const x=noise(1.3,61);let y=0;for(let i=0;i<x.length;i++){const f=i/x.length,s=Math.sin(Math.PI*f);y+=(.02+.45*s*s)*(x[i]-y);x[i]=y*Math.pow(s,1.4)}return x}},
  ledakan:{g:.8,mk(){const n=2.8,x=buf(n);let ph=0;for(let i=0;i<x.length;i++){const t=i/R;ph+=TAU*(30+70*Math.exp(-t*6))/R;x[i]=Math.sin(ph)*Math.exp(-t*2.4)}const r=pk(lp(noise(n,71),.08),.8);shape(r,t=>(1-Math.exp(-t*80))*Math.exp(-t*2));const c=pk(hp(noise(.2,72),.25),.6);shape(c,t=>Math.exp(-t*25));add(x,r,0);add(x,c,0);return x}},
  klik:{g:.8,mk(){return shape(hp(noise(.06,81),.3),t=>Math.exp(-t*140))}},
  naik:{g:.6,mk(){const n=2.2,x=noise(n,91);let y=0;for(let i=0;i<x.length;i++){const f=i/x.length;y+=(.03+.6*f*f)*(x[i]-y);x[i]=y}let ph=0;for(let i=0;i<x.length;i++){const f=i/x.length;ph+=TAU*(180+1400*f*f)/R;x[i]=x[i]*1.6*f+Math.sin(ph)*.25*f}return shape(x,(t,f)=>Math.min(1,(1-f)/.04))}},
  turun:{g:.6,mk(){const n=1.4,x=noise(n,92);let y=0,ph=0;for(let i=0;i<x.length;i++){const f=i/x.length;y+=(.5*Math.pow(1-f,2)+.02)*(x[i]-y);ph+=TAU*(1200*Math.pow(1-f,2)+120)/R;x[i]=(y*1.5+Math.sin(ph)*.3)*Math.pow(1-f,1.3)*Math.min(1,f/.02)}return x}},
  impak:{g:.9,mk(){const n=2,x=buf(n);let ph=0;for(let i=0;i<x.length;i++){const t=i/R;ph+=TAU*(40+120*Math.exp(-t*14))/R;x[i]=Math.sin(ph)*Math.exp(-t*3.2)}const c=pk(hp(noise(.5,93),.1),.7);shape(c,t=>Math.exp(-t*12));const r=pk(lp(noise(n,94),.1),.5);shape(r,t=>Math.exp(-t*3));add(x,c,0);add(x,r,0);return x}},
  pop:{g:.8,mk(){const x=buf(.15);let ph=0;for(let i=0;i<x.length;i++){const t=i/R;ph+=TAU*(900*Math.exp(-t*45)+180)/R;x[i]=Math.sin(ph)*Math.exp(-t*30)}return x}},
  notif:{g:.7,mk(){const x=buf(.9);[[0,1046.5],[.13,1568]].forEach(([t0,f])=>{const at=Math.round(t0*R),k=buf(.7);for(let i=0;i<k.length;i++){const t=i/R;k[i]=(Math.sin(TAU*f*t)+.3*Math.sin(TAU*f*2*t))*Math.exp(-t*7)*Math.min(1,t/.003)}add(x,k,at)});return x}},
  swipe:{g:.7,mk(){const x=noise(.4,95);let y=0;for(let i=0;i<x.length;i++){const f=i/x.length,s=Math.sin(Math.PI*f);y+=(.05+.6*s)*(x[i]-y);x[i]=y*Math.pow(s,.9)}return x}},
  tepuk:{g:.8,mk(){const x=buf(1.2);[0,.22,.45,.66].forEach((t0,j)=>{const at=Math.round(t0*R),c=pk(hp(lp(noise(.18,96+j),.6),.15),.8);shape(c,t=>Math.exp(-t*38)*(1+.5*Math.sin(TAU*90*t)));add(x,c,at,.8+.2*(j%2))});return x}},
  detak:{g:.9,mk(){const x=buf(3);[0,.8,1.6,2.4].forEach(t0=>[0,.2].forEach((d,j)=>{const at=Math.round((t0+d)*R),k=buf(.2);for(let i=0;i<k.length;i++){const t=i/R;k[i]=Math.sin(TAU*(j?50:62)*t)*Math.exp(-t*22)}add(x,k,at,j?.7:1)}));return x}},
  glitch:{g:.6,mk(){const x=buf(.7),r=rng(97);let at=0;while(at<x.length){const len=Math.round((.01+Math.abs(r())*.05)*R),f=200+Math.abs(r())*2500,sq=r()>0;for(let i=0;i<len&&at+i<x.length;i++){const t=i/R;x[at+i]=(sq?Math.sign(Math.sin(TAU*f*t)):r())*.5*Math.min(1,(len-i)/200)}at+=len+Math.round(Math.abs(r())*.03*R)}return x}},
  salah:{g:.6,mk(){const x=buf(.55);[[0,.25,196],[.28,.25,147]].forEach(([t0,d,f])=>{const at=Math.round(t0*R),k=buf(d);for(let i=0;i<k.length;i++){const t=i/R;k[i]=Math.sign(Math.sin(TAU*f*t))*.5*Math.min(1,t/.005,(d-t)/.02)}add(x,k,at)});return x}},
  benar:{g:.7,mk(){const x=buf(1.1);[[0,659.3],[.15,830.6],[.3,1318.5]].forEach(([t0,f])=>{const at=Math.round(t0*R),k=buf(.8);for(let i=0;i<k.length;i++){const t=i/R;k[i]=(Math.sin(TAU*f*t)+.25*Math.sin(TAU*f*2*t))*Math.exp(-t*5)*Math.min(1,t/.003)}add(x,k,at)});return x}}
};
const ALIAS={pintu:'ketuk',ketukan:'ketuk',guntur:'petir',lonceng:'bel',ding:'bel',jalan:'langkah',boom:'ledakan',click:'klik',riser:'naik',up:'naik',down:'turun',hit:'impak',tinju:'impak',swish:'swipe',geser:'swipe',clap:'tepuk',tepukan:'tepuk',jantung:'detak',heartbeat:'detak',error:'salah',buzzer:'salah',sukses:'benar',success:'benar',ting:'notif'};
const toPcm=(x,peak=.9)=>{pk(x,peak);const o=new Int16Array(x.length);for(let i=0;i<x.length;i++)o[i]=Math.max(-32768,Math.min(32767,Math.round(x[i]*32767)));return o};
const BC={};
const builtin=n=>BC[n]||(BC[n]={name:n,builtin:true,pcm:toPcm(BI[n].mk()),rate:R,g:BI[n].g});
const nk=s=>String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'');
function lookup(name){
  const k=nk(name);if(!k)return null;
  const u=USER.find(x=>x.key===k);if(u)return u;
  const b=BI[k]?k:ALIAS[k];return b?builtin(b):null;
}
function resampled(lib,rate){
  if(lib.rate===rate)return lib.pcm;
  if(lib.rs&&lib.rs.rate===rate)return lib.rs.pcm;
  const n=Math.round(lib.pcm.length*rate/lib.rate),o=new Int16Array(n),k=lib.rate/rate;
  for(let i=0;i<n;i++){const x=i*k,i0=Math.floor(x),f=x-i0,a=lib.pcm[i0]||0,b=i0+1<lib.pcm.length?lib.pcm[i0+1]:a;o[i]=a+(b-a)*f}
  lib.rs={rate,pcm:o};return o;
}

/* ---------- pencampur (dipanggil rebuild di core.js) ---------- */
function mix(rate){
  if(!on()||S.imported)return null;
  const evs=(S.sfx||[]).map(e=>({e,lib:lookup(e.t.name)})).filter(x=>x.lib);
  if(!evs.length)return null;
  const gain=vol()/100,gapN=Math.round(S.gap*rate),N=S.scenes.length;
  const len=x=>Math.round(x.lib.pcm.length*rate/x.lib.rate);
  const isSolo=x=>x.e.t.solo&&x.e.frac===0;
  const segs=[],place=[];let p=0,end=0;
  for(let i=0;i<N;i++){
    const s=S.scenes[i];if(!s.pcm)continue;
    evs.filter(x=>x.e.scene===i&&isSolo(x)).forEach(x=>{place.push({x,at:p});p+=len(x)});
    const a=p;s.start=a/rate;s.dur=s.pcm.length/rate;segs.push({pcm:s.pcm,at:a});p+=s.pcm.length;end=p;
    evs.filter(x=>x.e.scene===i&&!isSolo(x)).forEach(x=>place.push({x,at:a+Math.round(x.e.frac*s.pcm.length)}));
    p+=gapN;
  }
  if(!segs.length)return null;
  if(S.scenes.every(s=>s.pcm))evs.filter(x=>x.e.scene===N).forEach(x=>place.push({x,at:end}));
  let total=end;place.forEach(q=>{total=Math.max(total,q.at+len(q.x))});
  const out=new Int16Array(total);segs.forEach(g=>out.set(g.pcm,g.at));
  place.forEach(q=>{
    const src=resampled(q.x.lib,rate),g=(q.x.e.t.vol/100)*gain*q.x.lib.g;
    for(let i=0;i<src.length&&q.at+i<total;i++){const v=out[q.at+i]+src[i]*g;out[q.at+i]=v>32767?32767:v<-32768?-32768:Math.round(v)}
  });
  return out;
}

/* ---------- upload (IndexedDB) ---------- */
function idb(){return new Promise((res,rej)=>{if(!window.indexedDB)return rej(new Error('IndexedDB tidak tersedia'));const r=indexedDB.open('pono-sfx',1);r.onupgradeneeded=()=>r.result.createObjectStore('sfx',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function tx(mode,fn){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('sfx',mode),q=fn(t.objectStore('sfx'));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}
const asUser=x=>({id:x.id,name:x.name,key:nk(x.name),pcm:new Int16Array(x.pcm),rate:x.rate||R,g:1});
async function loadUser(){
  try{USER=(await tx('readonly',s=>s.getAll())).map(asUser);renderLib();updateStats()}
  catch{noDb=true}
}
function uniqueName(base){
  let n=base,k=2;const taken=n=>USER.some(u=>u.key===nk(n))||BI[nk(n)]||ALIAS[nk(n)];
  while(taken(n))n=base+' '+(k++);return n;
}
async function addFiles(files){
  for(const f of files){
    try{
      if(f.size>8*1024*1024){toast(f.name+': terlalu besar (maks 8 MB).','err');continue}
      const AC=window.AudioContext||window.webkitAudioContext,ac=new AC();
      const ab=await f.arrayBuffer();
      const b=await new Promise((res,rej)=>ac.decodeAudioData(ab,res,rej));
      if(ac.close)ac.close();
      if(b.duration>30){toast(f.name+': terlalu panjang (maks 30 detik).','err');continue}
      const oc=new OfflineAudioContext(1,Math.max(1,Math.ceil(b.duration*R)),R),src=oc.createBufferSource();
      src.buffer=b;src.connect(oc.destination);src.start();
      const ch=(await oc.startRendering()).getChannelData(0);
      const pcm=toPcm(Float32Array.from(ch));
      const name=uniqueName((f.name.replace(/\.[^.]+$/,'').replace(/[\[\],:]/g,' ').replace(/\s+/g,' ').trim()||'sfx').slice(0,24));
      const rec={id:'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name,rate:R,pcm:pcm.buffer};
      if(!noDb){try{await tx('readwrite',s=>s.put(rec))}catch{noDb=true}}
      USER.push(asUser(rec));renderLib();updateStats();
      toast('SFX "'+name+'" ditambahkan.'+(noDb?' (tidak tersimpan permanen di browser ini)':''),'ok');
    }catch(e){toast(f.name+': file audio tidak bisa dibaca.','err')}
  }
}
async function delUser(u){
  USER=USER.filter(x=>x!==u);renderLib();updateStats();
  if(!noDb){try{await tx('readwrite',s=>s.delete(u.id))}catch{}}
}

/* ---------- UI ---------- */
let pv=null;
function preview(lib){
  const g=lib.g,o=new Int16Array(lib.pcm.length);for(let i=0;i<o.length;i++)o[i]=lib.pcm[i]*g;
  if(pv){pv.pause();URL.revokeObjectURL(pv.src)}
  pv=new Audio(URL.createObjectURL(wavBlob(o,lib.rate)));pv.play().catch(()=>{});
}
function insertTag(name){
  const ta=$('#script'),a=ta.selectionStart??ta.value.length,z=ta.selectionEnd??a;
  const pre=ta.value.slice(0,a),post=ta.value.slice(z);
  const ins=(pre&&!/\n$/.test(pre)?'\n':'')+'[sfx: '+name+']'+(post&&!/^\n/.test(post)?'\n':'');
  ta.value=pre+ins+post;const q=pre.length+ins.length;ta.focus();ta.setSelectionRange(q,q);updateStats();saveDraft();
}
function renderLib(){
  const box=$('#sfxList');if(!box)return;box.innerHTML='';
  const item=(name,get,del)=>{
    const g=document.createElement('span');g.className='sfxg';
    const p=document.createElement('button');p.type='button';p.className='chip';p.textContent='▶';p.setAttribute('aria-label','Dengar '+name);p.onclick=()=>preview(get());
    const n=document.createElement('button');n.type='button';n.className='chip tag';n.textContent=name;n.setAttribute('aria-label','Sisipkan efek '+name);
    n.onmousedown=e=>e.preventDefault();n.onclick=()=>insertTag(name);
    g.append(p,n);
    if(del){const x=document.createElement('button');x.type='button';x.className='chip';x.textContent='×';x.setAttribute('aria-label','Hapus '+name);x.onclick=del;g.append(x)}
    box.appendChild(g);
  };
  Object.keys(BI).forEach(n=>item(n,()=>builtin(n)));
  USER.forEach(u=>item(u.name,()=>u,()=>delUser(u)));
}
function renderInfo(){
  const info=$('#sfxInfo'),warn=$('#sfxWarn');if(!info)return;
  if(!on()){info.textContent='SFX mati. Tag [sfx: …] di naskah diabaikan dan tidak dibacakan.';warn.hidden=true;return}
  const unk=[...new Set(PLAN.filter(e=>!lookup(e.t.name)).map(e=>e.t.name||'(kosong)'))];
  info.textContent=PLAN.length?PLAN.length+' efek di naskah.':'Belum ada tag [sfx: …] di naskah.';
  warn.hidden=!unk.length;warn.textContent=unk.length?'Nama efek tidak dikenal (dilewati): '+unk.join(', '):'';
}
function syncToggle(){
  const t=$('#sfxToggle');if(!t)return;
  const o=on();
  t.textContent=o?'Matikan SFX (kembali ke versi sebelumnya)':'Aktifkan SFX';
  t.setAttribute('aria-pressed',String(o));
  const st=$('#sfxState');st.textContent=o?'● SFX AKTIF':'○ SFX MATI';st.className=o?'ok':'ok off';
  const b=$('#sfxBody');if(b)b.style.opacity=o?'':'.55';
  renderInfo();
}
function syncVol(){document.querySelectorAll('#sfxVol button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.v===vol())))}
function apply(quiet){
  if(!S.scenes.length||S.imported||!S.scenes.some(s=>s.pcm)){if(!quiet)toast('Generate suara dulu, baru SFX bisa diterapkan.','err');return false}
  if(!sameScript()){if(!quiet)toast('Teks naskah berubah. Tekan Generate dulu.','err');return false}
  S.sfx=SFX.take();rebuild();
  if(!quiet)toast('SFX diterapkan ('+S.sfx.length+' efek).','ok');
  return true;
}
function setOn(v){
  store.set('sfxon',v);failed=false;
  if(v)apply(true);else if(S.scenes.some(s=>s.pcm))rebuild();
  syncToggle();updateStats();
  toast(v?'SFX diaktifkan.':'SFX dimatikan. Kembali ke cara sebelumnya.','ok');
}

window.SFX={pre,post,fail,take:()=>PLAN.slice(),lookup,builtinNames:()=>Object.keys(BI),builtin,mix,on};
HK.mix=mix;HK.mixFail=fail;
{const prev=HK.stats;HK.stats=()=>{prev&&prev();renderInfo()}}
if($('#sfxToggle')){
  $('#sfxToggle').onclick=()=>setOn(!on());
  $('#sfxApply').onclick=()=>apply(false);
  $('#sfxUp').onchange=e=>{addFiles([...e.target.files]);e.target.value=''};
  document.querySelectorAll('#sfxVol button').forEach(b=>b.onclick=()=>{store.set('sfxvol',+b.dataset.v);syncVol();if(S.scenes.some(s=>s.pcm))rebuild()});
  renderLib();syncVol();syncToggle();loadUser();updateStats();
}
})();
