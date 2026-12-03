/* LearnTW · GitHub sync and installing decks from the repo */
/* ---------- GitHub sync (decks and progress stored in your repo) ---------- */
const GH={owner:"iamlaggingsobad",repo:"learntw",branch:"main",decks:"decks",progress:"progress/typein-progress.json"};
let lastFile=null,ghBusy=false;
const ghTok=()=>LS.get("ghToken","").trim();
const autoOn=()=>LS.get("ghAuto","1")==="1"&&!!ghTok();
const ghUrl=p=>"https://api.github.com/repos/"+GH.owner+"/"+GH.repo+"/contents/"+p.split("/").map(encodeURIComponent).join("/");
const ghHdr=raw=>{const h={Accept:raw?"application/vnd.github.raw+json":"application/vnd.github+json"},t=ghTok();if(t)h.Authorization="Bearer "+t;return h};
const ghErr=(r,what)=>{const e=new Error("GitHub "+what+" failed ("+r.status+(r.status===401?", token rejected":r.status===403?", rate limit or token permissions":r.status===404?", not found":"")+")");e.status=r.status;return e};
async function ghInfo(p){const r=await fetch(ghUrl(p)+"?ref="+GH.branch+"&_="+Date.now(),{headers:ghHdr(false),cache:"no-store"});
  if(r.status===404)return null;if(!r.ok)throw ghErr(r,"read");return r.json()}
async function ghBytes(p){const r=await fetch(ghUrl(p)+"?ref="+GH.branch+"&_="+Date.now(),{headers:ghHdr(true),cache:"no-store"});
  if(!r.ok)throw ghErr(r,"download");return r.arrayBuffer()}
const toB64=buf=>{const u=new Uint8Array(buf);let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
async function ghPut(p,buf,msg,sha){if(!ghTok())throw new Error("set your GitHub token first");
  const body={message:msg,content:toB64(buf),branch:GH.branch};if(sha)body.sha=sha;
  const r=await fetch(ghUrl(p),{method:"PUT",headers:{...ghHdr(false),"Content-Type":"application/json"},body:JSON.stringify(body)});
  if(!r.ok)throw ghErr(r,"write");return r.json()}
const ghRefresh=async()=>{if(deck&&!(prog&&prog.id===deck.id)){const p=await dbGet("prog",deck.id);if(p)prog=p}};
const ghParse=async p=>JSON.parse(new TextDecoder().decode(await ghBytes(p)));
/* save = merge what is in GitHub into this device, then write the merged result back */
async function ghSaveProgress(){
  for(let a=0;a<3;a++){
    const info=await ghInfo(GH.progress);
    let remote=null;
    if(info){remote=await ghParse(GH.progress);await importProgress(remote);await ghRefresh();
      const norm=o=>JSON.stringify({...o,t:0});info._same=out=>{try{return norm(out)===norm(remote)}catch(e){return false}}}
    const out=await buildExport();
    if(info&&info._same&&info._same(out)){LS.set("ghLast",String(Date.now()));return out.decks.length}
    try{await ghPut(GH.progress,new TextEncoder().encode(JSON.stringify(out)),"progress "+new Date().toISOString(),info&&info.sha);LS.set("ghLast",String(Date.now()));return out.decks.length}
    catch(e){if(e.status!==409&&e.status!==422)throw e}}
  throw new Error("save conflict, please try again")}
async function ghLoadProgress(){const info=await ghInfo(GH.progress);
  if(!info){$("gs").textContent="No progress file in GitHub yet. Press “Save to GitHub” first.";return}
  $("gs").textContent=await importProgress(await ghParse(GH.progress));await ghRefresh();LS.set("ghLast",String(Date.now()));home()}
async function ghRun(label,fn){if(ghBusy)return;ghBusy=true;$("gs").textContent=label;
  try{await fn()}catch(e){$("gs").textContent="GitHub: "+e.message}finally{ghBusy=false;updSync()}}
const ghAuto=()=>{if(autoOn())ghRun("Auto-saving…",async()=>{const n=await ghSaveProgress();$("gs").textContent="Auto-saved "+n+" deck(s) at "+new Date().toLocaleTimeString()+"."})};
$("gsave").onclick=()=>ghRun("Saving…",async()=>{const n=await ghSaveProgress();$("gs").textContent="Saved "+n+" deck(s) to GitHub at "+new Date().toLocaleTimeString()+".";home()});
$("gload").onclick=()=>ghRun("Loading…",ghLoadProgress);
$("gtok").onclick=async()=>{const t=await uiPrompt("GitHub token","Paste a fine-grained token for this repo (Contents: read and write). It stays on this device only.","",{type:"password",placeholder:"github_pat_…",zi:"鑰"});
  if(t&&t.trim()){LS.set("ghToken",t.trim());$("gs").textContent="Token saved on this device."}};
$("gauto").checked=LS.get("ghAuto","1")==="1";$("gauto").onchange=e=>LS.set("ghAuto",e.target.checked?"1":"0");
/* decks: list the decks/ folder, load one into the normal import screen, or upload the file you just chose */
async function ghListDecks(){const sel=$("ghd");sel.innerHTML="";
  try{const l=await ghInfo(GH.decks),fs=(Array.isArray(l)?l:[]).filter(x=>x.type==="file"&&/\.(apkg|colpkg|txt|csv|tsv)$/i.test(x.name));
    fs.forEach(x=>sel.add(new Option(x.name+" ("+Math.max(1,Math.round(x.size/1024))+" KB)",x.name)));
    $("ghbox").classList.toggle("hid",!fs.length)}catch(e){$("ghbox").classList.add("hid")}}
$("ghl").onclick=async()=>{const n=$("ghd").value;if(!n)return;$("msg").textContent="Downloading from GitHub…";$("map").classList.add("hid");
  try{const buf=await ghBytes(GH.decks+"/"+n);$("ghup").checked=false;await $("file").onchange({target:{files:[new File([buf],n)]}})}
  catch(e){$("msg").textContent="Couldn’t load from GitHub: "+e.message}};
async function readStream(r,on){const tot=+r.headers.get("content-length")||0;if(!r.body||!r.body.getReader||!on)return r.arrayBuffer();
  const rd=r.body.getReader(),ch=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;on(n,tot)}
  const out=new Uint8Array(n);let o=0;for(const c of ch){out.set(c,o);o+=c.length}return out.buffer}
async function fetchDeck(n,on){
  if(/^https?:/.test(location.protocol)&&!/^(localhost|127\.)/.test(location.hostname)){
    try{const r=await fetch("decks/"+encodeURIComponent(n),{cache:"no-store"});if(r.ok)return await readStream(r,on)}catch(e){}}
  const r=await fetch(ghUrl(GH.decks+"/"+n)+"?ref="+GH.branch,{headers:ghHdr(true),cache:"no-store"});
  if(!r.ok)throw ghErr(r,"download");return readStream(r,on)}
let ghList=null,ghListT=0,ghInst=false;
async function ghMissing(force){
  if(!force&&ghList&&Date.now()-ghListT<3e5)return ghList;
  const l=await ghInfo(GH.decks),fs=(Array.isArray(l)?l:[]).filter(x=>x.type==="file"&&/\.(apkg|colpkg|txt|csv|tsv)$/i.test(x.name));
  ghList=fs;ghListT=Date.now();return fs}
function prettyDeck(n){return String(n||"").replace(/\.(apkg|colpkg|txt|csv|tsv)$/i,"").replace(/_+/g," ").replace(/([a-z])(\d)/gi,"$1 $2").replace(/\s+/g," ").trim()}
async function ghNewDecks(){const box=$("ghnew");if(!box||ghInst)return;
  try{const fs=await ghMissing(),ds=await dbAll("decks"),need=[];
    for(const f of fs){const base=f.name.replace(/\.[^.]+$/,""),d=ds.find(x=>nk(x.name)===nk(base)),pk=/\.(apkg|colpkg)$/i.test(f.name);
      if(!d)need.push({f,why:"new"});else if(pk&&!d.cards.some(c=>c.a))need.push({f,why:"audio"})}
    box.classList.toggle("hid",!need.length);if(!need.length){box.innerHTML="";return}
    const mb=f=>Math.max(1,Math.round(f.size/1048576))+" MB";
    box.innerHTML=`<div class="gh-h"><span>Also in your GitHub repo</span>${need.length>1?`<button class="lnk" id="ghall" type="button">Install all (${need.length})</button>`:""}</div>`;
    need.forEach((x,i)=>{const r=document.createElement("div");r.className="gh-row stg";r.style.setProperty("--i",i);r.dataset.n=x.f.name;
      r.innerHTML=`<span class="dk-st"><span class="lslot gh-sl">冊</span></span><div class="nm"><b></b><span class="due"></span><div class="gh-bar"><i></i></div></div><button class="ob" type="button" data-k="${i}">${ic(x.why==="audio"?"volume":"download")}<span>${x.why==="audio"?"Add audio":"Install"}</span></button>`;
      r.querySelector("b").textContent=prettyDeck(x.f.name);r.querySelector(".due").textContent=mb(x.f)+(x.why==="audio"?" · progress here, audio and strokes missing":" · not on this device yet");
      r.querySelector("button").onclick=()=>ghInstall([x.f.name]);box.appendChild(r)});
    const al=$("ghall");if(al)al.onclick=()=>ghInstall(need.map(x=>x.f.name))}
  catch(e){box.classList.add("hid")}}
async function ghInstall(names){if(ghInst)return;ghInst=true;
  const row=n=>[...document.querySelectorAll("#ghnew .gh-row")].find(r=>r.dataset.n===n);
  const say=(n,t,f,cls)=>{const r=row(n);if(!r)return;r.querySelector(".due").textContent=t;r.className="gh-row "+(cls||"busy");if(f!=null)r.querySelector(".gh-bar i").style.width=Math.round(f*100)+"%"};
  document.querySelectorAll("#ghnew button").forEach(b=>b.disabled=true);names.forEach(n=>say(n,"Waiting…",0,"wait"));
  autoYes=true;
  try{for(const n of names){say(n,"Downloading…",0);
      const buf=await fetchDeck(n,(a,t)=>say(n,"Downloading "+Math.round(a/1048576)+(t?" / "+Math.round(t/1048576):"")+" MB",t?.85*a/t:null));
      $("ghup").checked=false;say(n,"Unpacking audio and strokes…",.88);await $("file").onchange({target:{files:[new File([buf],n)]}});
      if($("map").classList.contains("hid"))throw new Error($("msg").textContent||"couldn’t read "+n);
      await $("save").onclick();if(/Couldn’t save/.test($("msg").textContent))throw new Error($("msg").textContent);
      sfx("stamp",.27);say(n,"Installed",1,"done");const r=row(n);if(r){r.querySelector(".gh-sl").outerHTML=stampSVG({shape:"circle",ink:"black",big:"冊",rot:hashRot(n)}).replace('class="st"','class="st press"')}buzz(16)}
    try{if(await ghInfo(GH.progress)){await importProgress(await ghParse(GH.progress));await ghRefresh()}}catch(e){}
    ghInst=false;autoYes=false;ghList=null;setTimeout(()=>home(),700)}
  catch(e){ghInst=false;autoYes=false;await home();const b=$("bm");if(b)b.textContent="Couldn’t install: "+e.message}}
async function ghUploadDeck(f){const p=GH.decks+"/"+f.name,info=await ghInfo(p);await ghPut(p,await f.arrayBuffer(),"deck "+f.name,info&&info.sha)}
