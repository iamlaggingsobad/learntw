/* LearnTW · Export / import save files, merging duplicate decks */
async function buildExport(){const ds=await dbAll("decks"),out={v:3,t:Date.now(),stamps:stampsGot(),mode:LS.get("mode","h"),modeT:+LS.get("modeT","0"),decks:[],log:await dbAll("log"),names:nameMap()};
  for(const d of ds){const p=(await dbGet("prog",d.id))||{c:{}},c={},m={};
    for(const i in (p.c||{})){const k=d.cards[i];if(k)c[kk(k)]=p.c[i]}
    for(const md in (p.m||{})){m[md]={};for(const i in p.m[md]){const k=d.cards[i];if(k)m[md][kk(k)]=p.m[md][i]}}
    const u={};for(const i in (p.u||{})){const k=d.cards[i];if(k)u[kk(k)]=p.u[i]}
    out.decks.push({name:d.name,n:d.cards.length,cards:d.cards.map(k=>({h:k.h,p:k.p,e:k.e,x:k.x||"",g:k.g||""})),c,m,u})}
  return out}
$("exp").onclick=async()=>{try{const out=await buildExport();
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(out)],{type:"application/json"}));
  a.download="typein-progress-"+today()+".json";document.body.appendChild(a);a.click();a.remove();$("bm").textContent="Exported "+out.decks.length+" deck(s)."}catch(e){$("bm").textContent="Export failed: "+e.message}};
$("imb").onclick=()=>$("imf").click();
/* decks holding the same cards (e.g. an old-named copy made by sync) become one: progress combined, newest answer per card wins */
async function mergeDupes(){const ds=await dbAll("decks"),au=d=>d.cards.filter(c=>c.a).length;let merged=0,removed=0;const gone=new Set();
  ds.sort((a,b)=>au(b)-au(a)||idT(a.id)-idT(b.id));
  for(let i=0;i<ds.length;i++){const k=ds[i];if(gone.has(k.id))continue;const kidx=new Map();k.cards.forEach((c,j)=>kidx.set(kk(c),j));
    for(let j=i+1;j<ds.length;j++){const o=ds[j];if(gone.has(o.id))continue;
      const ks=new Set(o.cards.map(kk));let n=0;for(const c of k.cards)if(ks.has(kk(c)))n++;
      if(n/Math.max(ks.size,k.cards.length)<.9)continue;
      const kp=(await dbGet("prog",k.id))||{id:k.id,c:{},m:{}},op=(await dbGet("prog",o.id))||{c:{},m:{}};
      const mv=(src,dst)=>{for(const q in src){const t=o.cards[q];if(!t)continue;const jj=kidx.get(kk(t));if(jj==null)continue;const r=src[q],l=dst[jj];
        if(!l||(r.t||0)>(l.t||0)||((r.t||0)===(l.t||0)&&(r.s||0)>(l.s||0))){dst[jj]=r;merged++}}};
      if(!kp.c)kp.c={};mv(op.c||{},kp.c);for(const md in (op.m||{}))mv(op.m[md]||{},MP(kp,md));
      await dbPut("prog",kp);if(nk(o.name)!==nk(k.name))markDel(o.name);await removeDeck(o);gone.add(o.id);removed++}}
  return removed?"Merged "+removed+" duplicate deck(s); "+merged+" card records carried over.":"No duplicate decks found."}
$("mrg").onclick=async()=>{if(!await uiConfirm("Merge duplicate decks?","Decks with the same cards are combined into one. Progress is merged and the extra copy is removed.",{ok:"Merge"}))return;
  try{const m=await mergeDupes();deck=null;prog=null;$("bm").textContent=m;home()}catch(e){$("bm").textContent="Merge failed: "+e.message}};
async function importProgress(o){
  if(![1,2,3].includes(o.v)||!Array.isArray(o.decks))throw new Error("not a progress file");
  if(o.stamps&&typeof o.stamps==="object"){const g=stampsGot();for(const k in o.stamps)if(!g[k]||o.stamps[k]<g[k])g[k]=o.stamps[k];LS.set("stamps",JSON.stringify(g))}
    mergeNames(o.names);await applyNames();
    if(/^[hpe]{1,3}$/.test(o.mode||"")&&(+o.modeT||0)>+LS.get("modeT","0")){LS.set("mode",o.mode);LS.set("modeT",String(o.modeT))}
    const ds=await dbAll("decks"),num=v=>Number.isFinite(v)?v:0;let merged=0,created=0;const skipped=[];
    const take=(store,src,d)=>{let n=0;d.cards.forEach((k,i)=>{const r=src[kk(k)]||src[k.h+"|"+k.p];if(!r||typeof r!=="object")return;
      const v={b:Math.min(INT.length-1,Math.max(0,num(r.b))),d:num(r.d),s:num(r.s),r:num(r.r),w:num(r.w),tw:num(r.tw),t:num(r.t)},l=store[i];
      /* FSRS memory state travels with the card */if(Number.isFinite(r.S)&&Number.isFinite(r.D)&&Number.isFinite(r.L)){v.S=r.S;v.D=r.D;v.L=r.L}
      if(!l||v.t>num(l.t)||(v.t===num(l.t)&&v.s>num(l.s))){store[i]=v;n++}});return n};
    const used=new Set();
    /* a deck that was renamed (or imported under another name) is still the same deck if it holds the same cards */
    const byCards=x=>{if(!Array.isArray(x.cards)||!x.cards.length)return null;const ks=new Set(x.cards.map(kk));let best=null,bs=0;
      for(const e of ds){if(used.has(e.id))continue;let n=0;for(const k of e.cards)if(ks.has(kk(k)))n++;const s=n/Math.max(ks.size,e.cards.length);if(s>bs){bs=s;best=e}}
      return bs>=.9?best:null};
    for(const x of o.decks){if(!x||typeof x.name!=="string")continue;
      const rs=resolveName(x.name);x.name=rs.name;
      let d=rs.del?null:ds.find(d=>d.name.toLowerCase()===x.name.toLowerCase()&&!used.has(d.id));
      if(!d)d=byCards(x);
      if(!d&&rs.del)continue;
      if(!d&&!Array.isArray(x.cards))d=ds.find(d=>d.cards.length===x.n&&!used.has(d.id));
      let p;
      if(!d){
        if(!Array.isArray(x.cards)){skipped.push(x.name);continue}
        d={id:"d"+Date.now()+created,name:x.name,cards:x.cards.map(k=>({h:String(k.h||""),p:String(k.p||""),e:String(k.e||""),x:String(k.x||""),g:String(k.g||""),a:""}))};
        await dbPut("decks",d);ds.push(d);created++;p={id:d.id,c:{},m:{}}
      }else p=(deck&&prog&&deck.id===d.id&&prog.id===d.id)?prog:(await dbGet("prog",d.id))||{id:d.id,c:{},m:{}};
      used.add(d.id);
      if(!p.c)p.c={};
      merged+=take(p.c,x.c||{},d);
      for(const md in (x.m||{}))if(/^(s:)?[hpe]{1,3}$/.test(md)&&x.m[md]&&typeof x.m[md]==="object")merged+=take(MP(p,md),x.m[md],d);
      if(x.u&&typeof x.u==="object"){if(!p.u)p.u={};d.cards.forEach((k,i)=>{const r=x.u[kk(k)];if(r&&typeof r.t==="string"&&(!p.u[i]||num(r.at)>num(p.u[i].at))){p.u[i]={t:r.t.slice(0,2000),at:num(r.at)};merged++}})}
      await dbPut("prog",p)}
    const have={};(await dbAll("log")).forEach(l=>have[l.id]=l);
    await putMany("log",(o.log||[]).filter(l=>l&&l.id&&(!have[l.id]||l.n>have[l.id].n)));
    return "Imported. Updated "+merged+" card records"+(created?"; created "+created+" deck(s) from the file (no audio: import the .apkg with the same name to add it)":"")+(skipped.length?". No matching deck for: "+skipped.join(", ")+" (this is an older save file: import that deck first).":".");}
$("imf").onchange=async e=>{const f=e.target.files[0];if(!f)return;
  try{$("bm").textContent=await importProgress(JSON.parse(await f.text()));home()}catch(err){$("bm").textContent="Couldn’t import: "+err.message}e.target.value=""};
