'use strict';
/* Pono Voice · halaman Cerita (banyak suara). Dimuat setelah core.js (memakai S, HK, store, tts, toast, dll).
   Satu klik Generate membuat semua baris, tiap baris memakai suara pemerannya. */
const CCOL=[...COLORS,'#ef4444','#14b8a6'];
const MAXCAST=8;
const DEFV=['Charon','Kore','Puck','Leda','Fenrir','Aoede','Orus','Sulafat'];
const defCast=()=>[{id:'c1',name:'Narator',voice:'Charon',emo:'netral'},{id:'c2',name:'Pemeran 1',voice:'Kore',emo:'netral'},{id:'c3',name:'Pemeran 2',voice:'Puck',emo:'netral'}];
let cast=(()=>{
  const c=store.get('cast',null);
  const ok=Array.isArray(c)&&c.length&&c.every(x=>x&&typeof x.id==='string'&&typeof x.name==='string'&&VOICES.some(v=>v[0]===x.voice));
  return ok?c.slice(0,MAXCAST):defCast();
})();
let turns=[],nextId=Math.max(0,...cast.map(c=>+String(c.id).slice(1)||0))+1,pv=null;
const saveCast=()=>store.set('cast',cast);
const castOf=id=>cast.find(c=>c.id===id)||cast[0];
const castIdx=id=>Math.max(0,cast.findIndex(c=>c.id===id));
const emoOf=id=>(EMOS.find(e=>e[0]===id)||EMOS[0])[2];
const nm=c=>c.name.trim()||'Pemeran';

/* ---------- parser naskah: "Nama: teks" ---------- */
function castRe(){
  const names=cast.map(nm).sort((a,b)=>b.length-a.length);
  return new RegExp('^\\s*('+names.map(esc).join('|')+')\\s*(?:[\\(（]([^)）]{1,40})[\\)）])?\\s*[:：]\\s*(.*)$','iu');
}
function emoPhrase(x){x=x.trim();const k=x.toLowerCase();const e=EMOS.find(e=>e[0]===k||e[1].toLowerCase()===k);return e?e[2]:x}
function parseStory(){
  const re=castRe(),out=[];let cur=null,afterBlank=true;
  for(const raw of sfxPre($('#script').value).split('\n')){
    const ln=raw.trim();
    if(!ln){afterBlank=true;continue}
    const m=ln.match(re);
    if(m){
      const c=cast.find(c=>nm(c).toLowerCase()===m[1].toLowerCase());
      cur={cid:c.id,emo:m[2]?emoPhrase(m[2]):'',text:m[3].trim()};out.push(cur);
    }else if(cur&&!afterBlank){cur.text+=' '+ln}          // lanjutan baris yang sama
    else{cur={cid:cast[0].id,emo:'',text:ln};out.push(cur)} // teks tanpa nama = narator
    afterBlank=false;
  }
  const res=[];
  out.forEach(t=>{const x=t.text.trim();if(x)splitLong(x).forEach(p=>res.push({cid:t.cid,emo:t.emo,text:p}))});
  return sfxPost(res,t=>t.text,(t,x)=>({...t,text:x}));
}
function unknownNames(){
  const known=new Set(cast.map(c=>nm(c).toLowerCase())),found=new Map();
  $('#script').value.split('\n').forEach(l=>{
    const m=l.match(/^\s*([\p{L}\p{N}][\p{L}\p{N} .'-]{0,19}?)\s*(?:[\(（][^)）]{1,40}[\)）])?\s*[:：](?:\s+\S|\s*$)/u);
    if(!m)return;const n=m[1].trim();
    if(!/\p{L}/u.test(n)||n.split(/\s+/).length>3||known.has(n.toLowerCase()))return;
    found.set(n,(found.get(n)||0)+1);
  });
  return[...found];
}

/* ---------- hook ke core.js ---------- */
HK.parse=()=>{turns=parseStory();return turns.map(t=>t.text)};
HK.decorate=scenes=>scenes.forEach((s,i)=>{const t=turns[i];if(t){s.cid=t.cid;s.emo=t.emo}});
HK.same=(s,i)=>!!turns[i]&&s.cid===turns[i].cid&&(s.emo||'')===(turns[i].emo||'');
HK.label=(s,i)=>nm(castOf(s.cid))+' · '+(i+1);
HK.color=s=>CCOL[castIdx(s&&s.cid)%CCOL.length];
HK.sub=n=>n?new Set(turns.map(t=>t.cid)).size+' suara dipakai':'Isi cerita dulu';
HK.resolve=s=>{
  const c=castOf(s.cid);
  const style=[s.emo||emoOf(c.emo),TEMPO[S.tempo],$('#ctx').value.trim()].filter(Boolean).join('. ');
  return{voice:c.voice,style,sig:c.id+'|'+c.voice+'|'+style};
};
HK.stale=s=>!!(s.pcm&&s.sig&&HK.resolve(s).sig!==s.sig);
{const prev=HK.stats;HK.stats=()=>{prev&&prev();renderUnk()}}

/* ---------- daftar pemeran ---------- */
const ICO_X='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const ICO_P='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
function voiceOpts(sel){
  const g=k=>VOICES.filter(v=>v[2]===k).map(v=>'<option value="'+v[0]+'"'+(v[0]===sel?' selected':'')+'>'+(k==='W'?'♀ ':'♂ ')+v[0]+' · '+v[1]+'</option>').join('');
  return'<optgroup label="Pria">'+g('P')+'</optgroup><optgroup label="Wanita">'+g('W')+'</optgroup>';
}
const clean=v=>v.replace(/[:：()（）]/g,'').replace(/\s+/g,' ');
function uniqueName(want,self){
  let base=clean(want).trim()||'Pemeran',n=base,k=2;
  const taken=n=>cast.some(c=>c!==self&&nm(c).toLowerCase()===n.toLowerCase());
  while(taken(n))n=base+' '+(k++);
  return n;
}
function renameInScript(a,b){
  if(!a||a===b)return;
  const re=new RegExp('^([ \\t]*)'+esc(a)+'([ \\t]*(?:[\\(（][^)）\\n]{0,40}[\\)）])?[ \\t]*[:：])','gimu');
  const ta=$('#script'),nv=ta.value.replace(re,(_,p,q)=>p+b+q);
  if(nv!==ta.value){ta.value=nv;saveDraft()}
}
async function testVoice(c,btn){
  if(needKey()||btn.disabled)return;
  const t=parseStory().find(x=>x.cid===c.id);
  const sample=(t?t.text:'Halo, ini contoh suara '+nm(c)+'.').slice(0,140);
  const style=[t&&t.emo||emoOf(c.emo),TEMPO[S.tempo],$('#ctx').value.trim()].filter(Boolean).join('. ');
  btn.disabled=true;const old=btn.innerHTML;btn.innerHTML='<span class="spin"></span>';
  try{
    const{pcm,rate}=await tts(applyDict(sample),style,c.voice);
    if(pv){pv.pause();URL.revokeObjectURL(pv.src)}
    pv=new Audio(URL.createObjectURL(wavBlob(pcm,rate)));pv.play().catch(()=>{});
  }catch(e){toast(e.message,'err')}
  btn.disabled=false;btn.innerHTML=old;
}
function renderCast(){
  const box=$('#cast');box.innerHTML='';
  cast.forEach((c,i)=>{
    const d=document.createElement('div');d.className='c';
    d.innerHTML='<div class="top"><span class="dot"></span><input type="text" class="cn" maxlength="20" aria-label="Nama pemeran" autocomplete="off" autocapitalize="words" spellcheck="false">'+
      '<button class="ib" data-a="test" type="button" aria-label="Tes suara">'+ICO_P+'</button>'+
      '<button class="ib" data-a="rm" type="button" aria-label="Hapus pemeran">'+ICO_X+'</button></div>'+
      '<div class="cgrid"><select class="cv" aria-label="Suara">'+voiceOpts(c.voice)+'</select>'+
      '<select class="ce" aria-label="Emosi bawaan">'+EMOS.map(e=>'<option value="'+e[0]+'"'+(e[0]===c.emo?' selected':'')+'>'+e[1]+'</option>').join('')+'</select></div>';
    d.querySelector('.dot').style.background=CCOL[i%CCOL.length];
    const inp=d.querySelector('.cn');inp.value=c.name;let committed=c.name;
    inp.addEventListener('input',()=>{const v=clean(inp.value);if(v!==inp.value)inp.value=v;c.name=v;saveCast();renderSpk();updateStats()});
    inp.addEventListener('change',()=>{
      const n=uniqueName(inp.value,c);c.name=n;inp.value=n;saveCast();
      renameInScript(committed.trim(),n);committed=n;renderSpk();updateStats();
    });
    d.querySelector('.cv').onchange=e=>{c.voice=e.target.value;saveCast();updateStats()};
    d.querySelector('.ce').onchange=e=>{c.emo=e.target.value;saveCast();updateStats()};
    d.querySelector('[data-a=test]').onclick=ev=>testVoice(c,ev.currentTarget);
    const rm=d.querySelector('[data-a=rm]');rm.disabled=cast.length<=1;
    rm.onclick=()=>{if(cast.length<=1)return;cast.splice(i,1);saveCast();renderCast();renderSpk();updateStats()};
    box.appendChild(d);
  });
  $('#castAdd').disabled=cast.length>=MAXCAST;
}
function addChar(name){
  if(cast.length>=MAXCAST){toast('Maksimal '+MAXCAST+' pemeran.','err');return}
  const used=new Set(cast.map(c=>c.voice));
  const voice=DEFV.find(v=>!used.has(v))||(VOICES.find(v=>!used.has(v[0]))||VOICES[0])[0];
  let k=1;while(cast.some(c=>nm(c).toLowerCase()==='pemeran '+k))k++;
  cast.push({id:'c'+(nextId++),name:uniqueName(name||'Pemeran '+k),voice,emo:'netral'});
  saveCast();renderCast();renderSpk();updateStats();
}
$('#castAdd').onclick=()=>addChar();

/* ---------- sisipkan nama & nama belum terdaftar ---------- */
function renderSpk(){
  const c=$('#spk');c.innerHTML='';
  cast.forEach((p,i)=>{
    const b=document.createElement('button');b.type='button';b.className='chip';
    const dot=document.createElement('i');dot.className='dot';dot.style.background=CCOL[i%CCOL.length];dot.style.marginRight='8px';
    b.append(dot,nm(p));
    b.onmousedown=e=>e.preventDefault();
    b.onclick=()=>{
      const ta=$('#script'),a=ta.selectionStart??ta.value.length,z=ta.selectionEnd??a;
      const pre=ta.value.slice(0,a),post=ta.value.slice(z);
      const ins=(pre&&!/\n$/.test(pre)?'\n':'')+nm(p)+': ';
      ta.value=pre+ins+post;const q=pre.length+ins.length;ta.focus();ta.setSelectionRange(q,q);updateStats();saveDraft();
    };
    c.appendChild(b);
  });
}
function renderUnk(){
  const el=$('#unk');if(!el)return;
  const miss=unknownNames();
  if(!miss.length||cast.length>=MAXCAST){el.hidden=true;return}
  el.hidden=false;el.textContent='Nama ini belum ada di daftar pemeran, jadi barisnya belum punya suara sendiri: ';
  miss.slice(0,4).forEach(([n,k])=>{
    const b=document.createElement('button');b.type='button';b.className='btn sm';b.textContent='+ '+n+' ('+k+' baris)';
    b.onclick=()=>addChar(n);el.appendChild(b);
  });
}

/* ---------- penyesuaian tampilan hasil ---------- */
{
  const h=document.querySelector('#result > .hint');
  if(h)h.textContent='Satu file berisi semua suara, urut sesuai cerita. Atur jarak antar baris di pilihan Jeda. Di CapCut: impor audio, lalu tambahkan visual dan subtitle (Auto captions).';
  const f=$('#fname');if(f)f.value='cerita';
  const r=$('#copyT');if(r&&r.parentElement)r.parentElement.hidden=true;
}
$('#ctx').addEventListener('input',()=>updateStats());
document.querySelectorAll('#tempo button').forEach(b=>b.addEventListener('click',()=>updateStats()));

/* ---------- init ---------- */
renderCast();renderSpk();updateStats();
