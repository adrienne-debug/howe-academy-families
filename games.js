
































let dumpState=null;   
const DUMP_MIN=10, DUMP_SECS=300, DUMP_REASK=10, DUMP_FRONT_MAX=40, DUMP_FRONT_WORDS=5;
const DUMP_ARTICLE=/^(der|die|das|den|dem|ein|eine|the|a|an|le|la|les|el|los|las)\s+/;
function _dumpItems(kid){ let items=(typeof masteryData!=="undefined"&&masteryData&&masteryData[kid||masteryKid])||[]; if(!Array.isArray(items)) items=Object.values(items); return items; }
function _dumpPlain(s){ return (typeof _matchPlain==="function")?_matchPlain(s):String(s==null?"":s).replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/\s+/g," ").trim(); }
function _dumpE(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function _dumpQ(s){ return String(s==null?"":s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;"); }

function dumpNorm(s){ s=_dumpPlain(s); s=(typeof mstNormAns==="function")?mstNormAns(s):s.toLowerCase().replace(/[.,!?;:"()]/g," ").replace(/\s+/g," ").trim(); return s.replace(/(^|\s)[-\u2010\u2011\u2013\u2014]+/g,"$1").replace(/[-\u2010\u2011\u2013\u2014]+(?=\s|$)/g,"").replace(/\s+/g," ").trim(); }


function dumpNameable(front){
  const f=_dumpPlain(front); if(!f||f.length>DUMP_FRONT_MAX) return false;
  if(f.split(/\s+/).length>DUMP_FRONT_WORDS) return false;
  if(/[.?!]$/.test(f)||/ \u00B7 |\u2192/.test(f)) return false;   
  if(/^\s*[\d\u2153\u2154\u00BC\u00BE\u00BD]/.test(f)) return false;   
  return true;
}
function _dumpLeftOut(it,kid){
  if(typeof _whichLeftOut==="function"){ try{ return _whichLeftOut(it,kid); }catch(e){} }
  const d=String(it.subject||""), t=String(it.type||""); return /spell|phonogram/i.test(d)||/spell|phonogram/i.test(t);
}

function dumpBack(kid,it){
  let b=""; try{ b=_dumpPlain((typeof owRuleBack==="function")?owRuleBack(kid,it):it.answer); }catch(e){ b=_dumpPlain(it&&it.answer); }
  if(!b){ try{ if(typeof mastGetDef==="function") b=_dumpPlain(mastGetDef(kid,_dumpPlain(it.prompt),it.subject)); }catch(e){} }
  return b;
}

function dumpPools(items,kid){
  kid=kid||masteryKid;
  const by={}, seen={};
  (items||[]).forEach(i=>{
    if(!i||(i.status!=="active"&&i.status!=="introduction")||i.dir==="prod") return;
    const front=_dumpPlain(i.prompt); if(!dumpNameable(front)||_dumpLeftOut(i,kid)) return;
    if(typeof envtWaitsForCheckin==="function"&&envtWaitsForCheckin(kid,i.subject)) return;   
    if(typeof cpceHidItem==="function"&&cpceHidItem(kid,i)) return;   
    if(typeof cpSecOffItem==="function"&&cpSecOffItem(kid,i)) return;   
    try{ if(typeof mastKnowledgeType==="function"&&mastKnowledgeType(i)==="procedure_fluency") return; }catch(e){}
    const d=i.subject||"Other", k=d+"|"+dumpNorm(front); if(!k||seen[k]) return;
    const back=dumpBack(kid,i); if(!back||dumpNorm(back)===dumpNorm(front)) return;
    seen[k]=1; (by[d]||(by[d]=[])).push({pid:i.id,front:front,back:back,tier:i.tier||"daily"});
  });
  const out={}; Object.keys(by).forEach(d=>{ if(by[d].length>=DUMP_MIN) out[d]=by[d]; });
  return out;
}
function dumpDecks(items,kid){ return Object.keys(dumpPools(items,kid)).sort(); }   

function dumpDeckOn(kid,deck){ return (typeof gameDeckOn!=="function")||gameDeckOn(kid,"dump",deck); }
function dumpDecksOn(items,kid){ kid=kid||masteryKid; return dumpDecks(items,kid).filter(d=>dumpDeckOn(kid,d)); }

function dumpLevelOk(kid){ if(typeof dcLevel!=="function") return true; try{ const l=dcLevel(kid); return l!=="little"&&l!=="early"; }catch(e){ return true; } }
function dumpAvail(kid){ return dumpLevelOk(kid)&&dumpDecksOn(_dumpItems(kid),kid).length>0; }

function dumpKeys(front){
  const n=dumpNorm(front), out=[n];
  const a=n.replace(DUMP_ARTICLE,"").trim(); if(a&&a!==n) out.push(a);
  const p=dumpNorm(_dumpPlain(front).replace(/\s*\([^)]*\)\s*$/,"")); if(p&&p!==n&&out.indexOf(p)<0) out.push(p);
  return out;
}
function dumpDist(a,b){   
  if(a===b) return 0; const m=a.length, n=b.length; if(!m) return n; if(!n) return m;
  let prev=[]; for(let j=0;j<=n;j++) prev[j]=j;
  for(let i=1;i<=m;i++){ const cur=[i]; for(let j=1;j<=n;j++){ cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1)); } prev=cur; }
  return prev[n];
}
function dumpSlack(len){ return len>=8?2:len>=4?1:0; }


function dumpMatch(typed,cards,named){
  const t=dumpNorm(typed); if(!t) return null;
  const ta=t.replace(DUMP_ARTICLE,"").trim();
  for(const c of cards){ const ks=dumpKeys(c.front); if(ks[0]===t) return named[c.pid]?{card:c,how:"dup"}:{card:c,how:"hit"}; }
  for(const c of cards){ const ks=dumpKeys(c.front); if(ks.indexOf(t)>=0||(ta&&ks.indexOf(ta)>=0)) return named[c.pid]?{card:c,how:"dup"}:{card:c,how:"close"}; }
  let best=null, bd=99;
  for(const c of cards){ if(named[c.pid]) continue;
    for(const k of dumpKeys(c.front)){ const d=Math.min(dumpDist(t,k),ta?dumpDist(ta,k):99); if(d<=dumpSlack(k.length)&&d<bd){ bd=d; best=c; } } }
  return best?{card:best,how:"close"}:null;
}
function dumpElapsed(st,now){ now=now!=null?now:Date.now(); return Math.max(0,now-st.t0-(st.pausedTotal||0)-(st.pausedAt?now-st.pausedAt:0)); }
function dumpClock(ms){ const s=Math.floor(ms/1000); return Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); }
function dumpStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const pools=dumpPools(_dumpItems(),masteryKid), cards=pools[deck];
  if(!cards||!cards.length||!dumpDeckOn(masteryKid,deck)){ dumpState=null; _mastRe(); return; }
  dumpState={kid:masteryKid,deck:deck,game:"dump",t0:Date.now(),pausedTotal:0,pausedAt:null,cards:cards.slice(),named:{},typed:[],asks:[],ai:0,turns:[],phase:"play",count:0,of:cards.length,isPB:false,prevBest:null,lock:false,msg:"",gameLogged:false};
  _mastRe(); dumpTick(dumpState); dumpFocus();
}
function dumpChangeDeck(){ dumpState=null; _mastRe(); }   
function dumpFocus(){ try{ setTimeout(()=>{ const e=document.getElementById("dump-in"); if(e) e.focus(); },0); }catch(e){} }

function dumpTick(st){
  if(typeof setInterval!=="function") return;
  if(window._dumpTick) clearInterval(window._dumpTick);
  window._dumpTick=setInterval(()=>{
    if(dumpState!==st||st.phase!=="play"||st.pausedAt){ clearInterval(window._dumpTick); window._dumpTick=null; return; }
    const ms=dumpElapsed(st);
    if(ms>=DUMP_SECS*1000){ clearInterval(window._dumpTick); window._dumpTick=null; dumpStop(st); return; }
    const el=document.getElementById("dump-clock"); if(el) el.textContent=dumpClock(ms);
  },1000);
}

function dumpEnter(st,text){
  const raw=_dumpPlain(text); if(!raw||st.phase!=="play") return "";
  const m=dumpMatch(raw,st.cards,st.named);
  if(!m){ if(!st.typed.some(x=>x.pid==null&&dumpNorm(x.text)===dumpNorm(raw))) st.typed.push({text:raw,pid:null,how:"miss"}); return "miss"; }
  if(m.how==="dup") return "dup";
  st.named[m.card.pid]={how:m.how,text:raw}; st.typed.push({text:raw,pid:m.card.pid,how:m.how}); st.count++;
  return m.how;
}
function dumpAdd(){
  const st=dumpState; if(!st||st.phase!=="play") return;
  const el=document.getElementById("dump-in"), text=el?el.value:"";
  const r=dumpEnter(st,text);
  if(el) el.value="";
  if(r==="hit"||r==="close"){ try{ matchDing(); }catch(e){} }
  
  const chips=document.getElementById("dump-chips"), cnt=document.getElementById("dump-count");
  if(chips&&cnt&&r&&r!=="dup"){ chips.insertAdjacentHTML("beforeend",_dumpChip(st.typed[st.typed.length-1])); cnt.textContent=st.count+" of "+st.of; }
  else if(!chips||!cnt) _mastRe();
  if(st.count>=st.of){ dumpStop(st); return; }
  dumpFocus();
}
function _dumpChip(x){ const on=x.how==="hit"||x.how==="close"; return '<span class="dump-chip'+(on?' dump-on':'')+'">'+(on?'\u2713 ':'')+_dumpE(x.text)+'</span>'; }

function dumpAskList(st){
  const order=(typeof MAST_TIER_ORDER!=="undefined"&&Array.isArray(MAST_TIER_ORDER))?MAST_TIER_ORDER:["daily","every_other_day","every_third_day","weekly","bi_weekly","monthly","learned","graduated"];
  const ix=t=>{ const i=order.indexOf(t); return i<0?0:i; };
  return st.cards.filter(c=>!st.named[c.pid]).map((c,i)=>({c:c,i:i})).sort((a,b)=>(ix(a.c.tier)-ix(b.c.tier))||(a.i-b.i)).slice(0,DUMP_REASK).map(x=>({pid:x.c.pid,typed:"",ok:false,done:false}));
}

function dumpStop(st){
  st=st||dumpState; if(!st||st.phase!=="play") return;
  if(window._dumpTick){ clearInterval(window._dumpTick); window._dumpTick=null; }
  st.turns=st.cards.map(c=>({pid:c.pid,done:true,first:!!st.named[c.pid],wrong:st.named[c.pid]?{}:{1:1},back:false}));
  st.asks=dumpAskList(st); st.ai=0; st.lock=false; st.msg="";
  if(!st.asks.length){ dumpFinish(st); _mastRe(); return; }
  st.phase="ask"; _mastRe(); dumpFocus();
}

function dumpJudge(st,text){
  const a=st.asks[st.ai]; if(!a||a.done) return false;
  const c=st.cards.find(x=>x.pid===a.pid), raw=_dumpPlain(text);
  const same=c?st.cards.filter(x=>dumpNorm(x.back)===dumpNorm(c.back)):[];   
  const m=c?dumpMatch(raw,same.length?same:[c],{}):null;
  a.typed=raw; a.ok=!!m; a.done=true;
  st.turns.push({pid:a.pid,done:true,first:a.ok,wrong:a.ok?{}:{1:1},back:true,fail:!a.ok});
  return a.ok;
}
function dumpAnswer(){
  const st=dumpState; if(!st||st.phase!=="ask"||st.lock) return;
  const el=document.getElementById("dump-in"), text=el?el.value:""; if(!_dumpPlain(text)) return;
  const ok=dumpJudge(st,text);
  try{ ok?matchDing():matchBonk(); }catch(e){}
  st.msg=ok?"right":"wrong"; st.lock=true; _mastRe();
  const at=st.ai; setTimeout(()=>{ if(dumpState===st&&st.lock&&st.ai===at) dumpNext(st); },ok?900:2200);   
}
function dumpNext(st){
  st=st||dumpState; if(!st||st!==dumpState) return;
  st.lock=false; st.msg=""; st.ai++;
  if(st.ai>=st.asks.length){ dumpFinish(st); _mastRe(); return; }
  _mastRe(); dumpFocus();
}
function dumpBestKey(deck){ return deck+" \u{00B7} dump"; }
function dumpFinish(st){
  st.phase="done";
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=dumpBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.count>0&&(prev==null||st.count>prev);
  if(st.isPB){
    s.match_best[key]=st.count;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.count});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  try{ if(st.of>0&&st.count===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F4AD} You named them all!",{noSong:true}); }catch(e){}
}

function dumpPark(){ const st=dumpState; if(st&&st.phase==="play"&&!st.pausedAt) st.pausedAt=Date.now(); return st; }
function dumpRestore(v){ dumpState=v||null; const st=dumpState; if(st&&st.pausedAt){ st.pausedTotal=(st.pausedTotal||0)+(Date.now()-st.pausedAt); st.pausedAt=null; } }
function dumpResume(){
  const st=dumpState; if(!st) return;
  if(st.phase==="ask"&&st.lock){ st.lock=false; st.msg=""; st.ai++; if(st.ai>=st.asks.length) dumpFinish(st); }
  if(st.phase==="play"&&(typeof mastView==="undefined"||mastView==="dump")) dumpTick(st);
}
const DUMP_CSS='<style>.dump-chip{display:inline-block;padding:6px 11px;border-radius:999px;border:2px solid #e2ddd6;background:#fff;color:#78716c;font-size:14px;font-weight:700;margin:3px}'+
  '.dump-chip.dump-on{border-color:#16a34a;background:#f0fdf4;color:#15803d}.dump-chip.dump-x{border-color:#fca5a5;background:#fef2f2;color:#b91c1c}.dump-chip.dump-dim{border-style:dashed;color:#a8a29e}'+
  '.dump-in{width:100%;box-sizing:border-box;padding:14px 16px;border-radius:14px;border:3px solid #e2ddd6;font-size:20px;font-family:\'DM Sans\',sans-serif;outline:none}.dump-in:focus{border-color:#0ea5e9}'+
  '.dump-btn{padding:12px 22px;border-radius:999px;border:none;color:#fff;font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif}.dump-btn[disabled]{opacity:.45;cursor:default}'+
  '.dump-ghost{padding:10px 16px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:13px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif}</style>';
function buildDumpHtml(color){
  let h=DUMP_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const pools=dumpPools(_dumpItems(),masteryKid), decks=Object.keys(pools).sort().filter(d=>dumpDeckOn(masteryKid,d));
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Brain Dump yet \u{2014} it needs '+DUMP_MIN+' or more named cards in one deck.</div></div>'; return h; }
  const st=dumpState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="dumpStart(\''+_dumpQ(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,_dumpE(dk)+' <span style="opacity:.7;font-weight:700">'+pools[dk].length+'</span>'); });
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F4AD} Pick a deck, then name every card in it you can remember \u{2014} one at a time, Enter after each.</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[dumpBestKey(st.deck)];
  const head=(right)=>'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 10px;flex-wrap:wrap"><div style="font-family:\'Fraunces\',serif;font-size:20px;font-weight:800;color:#292524">'+right+'</div>'+
    '<span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+_dumpE(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
    '<button class="dump-ghost" onclick="dumpChangeDeck()">\u{1F5C2} Change deck</button></span></div>';
  if(st.phase==="play"){
    if(typeof window!=="undefined"&&!window._dumpTick&&!st.pausedAt) dumpTick(st);   
    h+=head('Name every <u>'+_dumpE(st.deck)+'</u> card you know');
    h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px"><span id="dump-count" style="font-size:17px;font-weight:800;color:'+color+'">'+st.count+' of '+st.of+'</span><span id="dump-clock" style="font-size:13px;font-weight:700;color:var(--muted)">'+dumpClock(dumpElapsed(st))+'</span></div>';
    h+='<div style="display:flex;gap:8px;align-items:center"><input id="dump-in" class="dump-in" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Type one, press Enter" aria-label="A name you remember" onkeydown="if(event.key===\'Enter\'){event.preventDefault();dumpAdd();}">'+
      '<button class="dump-btn" style="background:'+color+'" onclick="dumpAdd()">Add</button></div>';
    h+='<div id="dump-chips" style="margin:12px 0;min-height:40px">'+st.typed.map(_dumpChip).join("")+'</div>';
    h+='<div style="display:flex;justify-content:center"><button class="dump-ghost" onclick="dumpStop()">\u{2714} I\u{2019}m done</button></div>';
    return h+'</div>';
  }
  if(st.phase==="ask"){
    const a=st.asks[st.ai], c=a?st.cards.find(x=>x.pid===a.pid):null;
    h+=head('The ones you missed \u{2014} '+(st.ai+1)+' of '+st.asks.length);
    h+='<div style="text-align:center;font-size:14px;font-weight:700;color:#57534e;margin-bottom:8px">Which card is this?</div>';
    h+='<div style="padding:16px 18px;border-radius:18px;background:#f8f7f4;border:2px solid #e2ddd6;font-size:'+((c&&c.back.length<=24)?'30px':'19px')+';font-weight:700;color:#292524;text-align:center;line-height:1.3;margin-bottom:12px">'+_dumpE(c?c.back:'')+'</div>';
    if(st.lock) h+='<div style="text-align:center;font-size:18px;font-weight:800;color:'+(st.msg==="right"?'#16a34a':'#b45309')+';padding:10px 0">'+(st.msg==="right"?'\u{2705} '+_dumpE(c?c.front:''):'\u{274C} It was <b>'+_dumpE(c?c.front:'')+'</b>')+'</div>';
    else h+='<div style="display:flex;gap:8px;align-items:center"><input id="dump-in" class="dump-in" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Type the name" aria-label="The name" onkeydown="if(event.key===\'Enter\'){event.preventDefault();dumpAnswer();}">'+
      '<button class="dump-btn" style="background:'+color+'" onclick="dumpAnswer()">\u{2714} Check</button></div>';
    return h+'</div>';
  }
  
  const named=st.cards.filter(c=>st.named[c.pid]), askBy={}; st.asks.forEach(a=>{ askBy[a.pid]=a; });
  const asked=st.cards.filter(c=>askBy[c.pid]), rest=st.cards.filter(c=>!st.named[c.pid]&&!askBy[c.pid]), outside=st.typed.filter(x=>x.pid==null);
  h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} You named '+st.count+' of '+st.of+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
  h+='<div style="font-size:12px;font-weight:700;color:var(--muted);margin-top:4px">'+_dumpE(st.deck)+' \u{00B7} '+dumpClock(dumpElapsed(st))+'</div>';
  const sec=(title,inner)=>inner?'<div style="text-align:left;margin-top:12px"><div style="font-size:12px;font-weight:800;color:#57534e;text-transform:uppercase;letter-spacing:.04em">'+title+'</div><div style="margin-top:4px">'+inner+'</div></div>':'';
  h+=sec('\u{2713} Named',named.map(c=>{ const n=st.named[c.pid]; return '<span class="dump-chip dump-on">\u2713 '+(n.how==="close"?'<s style="opacity:.6">'+_dumpE(n.text)+'</s> '+_dumpE(c.front):_dumpE(c.front))+'</span>'; }).join(""));
  h+=sec('\u{1F501} Came back',asked.map(c=>{ const a=askBy[c.pid]; return '<span class="dump-chip '+(a.ok?'dump-on':'dump-x')+'">'+(a.ok?'\u2713 ':'\u2717 ')+_dumpE(c.front)+'</span>'; }).join(""));
  h+=sec('Still in the deck',rest.map(c=>'<span class="dump-chip dump-dim">'+_dumpE(c.front)+'</span>').join(""));
  h+=sec('Not in this deck',outside.map(x=>'<span class="dump-chip dump-dim">'+_dumpE(x.text)+'</span>').join(""));
  h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap"><button class="dump-btn" style="background:'+color+'" onclick="dumpStart(\''+_dumpQ(st.deck)+'\')">\u{1F501} Play again</button></div>';
  return h+'</div></div>';
}




















let gofishState=null;   
let _gfRandom=Math.random;   
const GF_PAIRS=8, GF_MIN=4, GF_TRIES=2, GF_BEAT=1600, GF_BEAT_LONG=2200;
const GF_NUM=/^[-+]?\d+([.,]\d+)?$/;
function _gfItems(kid){ let items=(typeof masteryData!=="undefined"&&masteryData&&masteryData[kid||masteryKid])||[]; if(!Array.isArray(items)) items=Object.values(items); return (typeof nsGameItems==="function")?nsGameItems(kid||masteryKid,items,"gofish"):items; }   
function _gfShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_gfRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function _gfPick(a){ return a.length?a[Math.floor(_gfRandom()*a.length)]:undefined; }
function _gfTake(arr,pid){ const j=arr.indexOf(pid); if(j>=0) arr.splice(j,1); }
function _gfIt(st,pid){ return _gfItems(st.kid).find(x=>x&&x.id===pid)||null; }
function gofishName(it){ return _matchPlain(it&&it.prompt); }



function _gfRaw(fn){ const had=(typeof _gdRaw!=="undefined")?_gdRaw:null; try{ if(had!==null) _gdRaw=true; return fn(); } finally{ if(had!==null) _gdRaw=had; } }
function gofishDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"gofish",deck); }
function _gfWhichPool(items,kid){ return _gfRaw(()=>whichPool(items,WHICH_MIX,kid)); }
function gofishDecks(items,kid){
  kid=kid||masteryKid;
  const n={}; _gfWhichPool(items,kid).forEach(i=>{ const d=i.subject||"Other"; n[d]=(n[d]||0)+1; });
  return Object.keys(n).filter(d=>n[d]>=GF_MIN&&gofishDeckOn(kid,d)).sort();
}
function gofishPool(items,deck,kid){ kid=kid||masteryKid; const ok=gofishDecks(items,kid); return _gfWhichPool(items,kid).filter(i=>ok.indexOf(i.subject||"Other")>=0&&(deck===WHICH_MIX||(i.subject||"Other")===deck)); }

function gofishKind(it,mode){ if(mode!=="answer") return "say"; return GF_NUM.test(String(_whichBack(it)).trim())?"type":"pick"; }

function gofishDeal(pids){
  const h=pids.length>=6?5:3;
  const hand=_gfShuffle(pids.slice()).slice(0,h), app=_gfShuffle(pids.slice()).slice(0,h);
  const left={}; pids.forEach(p=>{ left[p]=2; }); hand.forEach(p=>{ left[p]--; }); app.forEach(p=>{ left[p]--; });
  const pond=[]; pids.forEach(p=>{ for(let i=0;i<left[p];i++) pond.push(p); });
  return {hand:hand,app:app,pond:_gfShuffle(pond)};
}
function _gfSay(st,text){ st.say=text||""; if(!text||(typeof mastView!=="undefined"&&mastView!=="gofish")) return; try{ mastSpeak(text); }catch(e){} }
function gofishSayAgain(){ const st=gofishState; if(st&&st.say) try{ mastSpeak(st.say); }catch(e){} }
function gofishStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const items=_gfItems(), mix=deck===WHICH_MIX, modes=_gfRaw(()=>whichDeckModes(items)), pool=gofishPool(items,deck);
  if(pool.length<GF_MIN||(!mix&&!gofishDeckOn(masteryKid,deck))){ gofishState=null; _mastRe(); return; }   
  const picks=_gfShuffle(pool.slice()).slice(0,GF_PAIRS), pids=picks.map(i=>i.id), kinds={};
  picks.forEach(i=>{ kinds[i.id]=gofishKind(i,modes[i.subject||"Other"]); });
  const d=gofishDeal(pids);
  gofishState={kid:masteryKid,deck:deck,mix:mix,game:"gofish",t0:Date.now(),pairs:pids,kinds:kinds,hand:d.hand,app:d.app,pond:d.pond,table:[],turns:[],step:null,after:null,phase:"play",first:0,of:pids.length,isPB:false,prevBest:null,lock:false,seq:0,msg:"",say:"",asked:{},backs:null};
  if(typeof gameJudgeMode==="function"){ gofishState.judge=gameJudgeMode(masteryKid); gofishState.nch=gameJudgeChoices(masteryKid); }   
  _gfKidTurn(gofishState);
  _mastRe();
}
function gofishStop(){ gofishState=null; _mastRe(); }   
function _gfDown(st){ return st.table.length>=st.pairs.length; }
function _gfTurn(st,pid,act,why){ const t={pid:pid,act:act,why:why,done:false,first:false,wrong:{},tries:0,fail:false,back:false}; st.turns.push(t); return t; }

function _gfBeat(st,after,ms){ st.lock=true; st.after=after; const seq=++st.seq; setTimeout(()=>{ if(gofishState===st&&st.lock&&st.seq===seq) gofishNext(st); },ms||GF_BEAT); }
function _gfGo(st,a){ if(a==="kid") _gfKidTurn(st); else if(a==="app") _gfAppTurn(st); else if(a==="back") _gfBackNext(st); }
function gofishNext(st){ st=st||gofishState; if(!st||st!==gofishState) return; st.lock=false; const a=st.after; st.after=null; _gfGo(st,a); _mastRe(); }

function _gfKidTurn(st){
  if(_gfDown(st)) return _gfEnd(st);
  if(!st.hand.length){
    if(!st.pond.length) return _gfAppTurn(st);
    st.hand.push(st.pond.pop());   
  }
  st.step={k:"ask"}; st.msg="Your turn! Tap a card and ask me for it."; _gfSay(st,"Your turn!");
}
function gofishAsk(i){
  const st=gofishState; if(!st||st.phase!=="play"||st.lock||!st.step||st.step.k!=="ask") return;
  const pid=st.hand[i]; if(pid==null) return;
  _gfProduce(st,pid,"ask"); _mastRe();
}

function _gfProduce(st,pid,why){
  const kind=st.kinds[pid]||"say", t=_gfTurn(st,pid,kind,why);
  if(why==="back") t.back=true;
  if(kind==="pick") t.opts=_gfLures(st,pid);
  if(kind==="type") t.typed="";
  st.step={k:"produce",pid:pid,why:why,t:st.turns.length-1};
  const lead=why==="fished"?"You fished a pair! ":why==="appfished"?"I fished a pair! ":why==="back"?"One more time. ":"";
  st.msg=lead+(kind==="say"?"Say it out loud, then tap \u{1F5E3}":kind==="type"?"Type the answer.":"Tap the answer.");
  _gfSay(st,lead+"What is it?");
  if(st.judge) _gfJudgeOpen(st,t,lead);   
}

function _gfLures(st,pid){
  const it=_gfIt(st,pid); if(!it) return [];
  const own=_whichBack(it), seen={}; seen[_whichNorm(own)]=1;
  const more=_gfShuffle(_gfWhichPool(_gfItems(st.kid),st.kid).filter(x=>x.id!==pid&&(x.subject||"Other")===(it.subject||"Other"))).map(x=>_whichBack(x)).filter(b=>b&&!seen[_whichNorm(b)]&&(seen[_whichNorm(b)]=1)).slice(0,2);
  return _gfShuffle([own].concat(more));
}
function _gfProdTurn(st,act){ if(!st||st.lock||st.phase==="done"||!st.step||st.step.k!=="produce") return null; const t=st.turns[st.step.t]; return (t&&t.act===act)?t:null; }
function gofishSaid(){   
  const st=gofishState, t=_gfProdTurn(st,"say"); if(!t) return;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(t.gj){ gameJudgeSaid(); return; }   
  t.done=true; t.first=true;
  _gfProduced(st,gofishName(_gfIt(st,t.pid))); _mastRe();
}
function gofishKey(ch){   
  const st=gofishState, t=_gfProdTurn(st,"type"); if(!t) return;
  if(ch==="back") t.typed=t.typed.slice(0,-1); else if(t.typed.length<6) t.typed+=ch;
  _mastRe();
}
function gofishCheck(){
  const st=gofishState, t=_gfProdTurn(st,"type"); if(!t||!t.typed) return;
  _gfAfterJudge(st,t,gofishJudge(t,t.typed,_whichBack(_gfIt(st,t.pid))));
}
function gofishPickTap(i){
  const st=gofishState, t=_gfProdTurn(st,"pick"); if(!t||!t.opts||t.opts[i]==null||t.wrong[t.opts[i]]) return;
  _gfAfterJudge(st,t,gofishJudge(t,t.opts[i],_whichBack(_gfIt(st,t.pid))));
}
function _gfAnsOk(act,given,back){ if(act==="pick") return String(given)===String(back); return (typeof mstTypeAnsOk==="function")?mstTypeAnsOk(given,back):Number(String(given).replace(",","."))===Number(String(back).replace(",",".")); }

function gofishJudge(t,given,back){
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(_gfAnsOk(t.act,given,back)){ t.done=true; t.first=t.tries===0; return "right"; }
  t.tries++; t.wrong[t.act==="pick"?String(given):String(t.tries)]=1; t.typed="";
  if(t.tries>=GF_TRIES){ t.done=true; t.first=false; t.fail=true; return "fail"; }
  return "again";
}
function _gfAfterJudge(st,t,r){
  if(r==="again"){ try{ matchBonk(); }catch(e){} st.msg="Almost \u2014 try again!"; _mastRe(); return; }
  if(r==="fail") try{ matchBonk(); }catch(e){}
  _gfProduced(st,r==="fail"?"We\u2019ll come back to that one.":""); _mastRe();
}

function _gfProduced(st,lead){
  const s=st.step, pid=s.pid, why=s.why, t=st.turns[s.t], say=lead?lead+" ":"", ding=()=>{ if(!(t&&t.fail)) try{ matchDing(); }catch(e){} };
  if(why==="ask"){
    if(st.app.indexOf(pid)>=0){ _gfTake(st.app,pid); _gfTake(st.hand,pid); st.table.push({pid:pid,who:"kid"}); ding(); st.msg="Yes! Here you go. Ask me again!"; _gfSay(st,say+"Yes! Here you go."); return _gfBeat(st,"kid"); }
    if(!st.pond.length){ st.msg="Go fish! But the pond is empty \u2014 my turn."; _gfSay(st,say+"Go fish! The pond is empty, so it's my turn."); return _gfBeat(st,"app"); }
    st.step={k:"fish"}; st.msg="Go fish! Tap the pond."; _gfSay(st,say+"Go fish!"); return;
  }
  if(why==="fished"){ _gfTake(st.hand,pid); _gfTake(st.hand,pid); st.table.push({pid:pid,who:"kid"}); ding(); st.msg="Down it goes! Ask me again!"; _gfSay(st,say+"Down it goes!"); return _gfBeat(st,"kid"); }
  if(why==="appfished"){ _gfTake(st.app,pid); _gfTake(st.app,pid); st.table.push({pid:pid,who:"app"}); ding(); st.msg="Down it goes! Your turn."; _gfSay(st,say+"Down it goes! Your turn."); return _gfBeat(st,"kid"); }
  if(t&&t.first){ ding(); st.msg="That\u2019s it!"; _gfSay(st,say+"That\u2019s it!"); } else { st.msg="Okay \u2014 next one."; _gfSay(st,say+"Next one."); }   
  return _gfBeat(st,"back");
}
function gofishFish(){   
  const st=gofishState; if(!st||st.phase!=="play"||st.lock||!st.step||st.step.k!=="fish") return;
  if(!st.pond.length){ st.msg="The pond is empty \u2014 my turn."; _gfSay(st,"The pond is empty. My turn!"); _gfBeat(st,"app"); _mastRe(); return; }
  const pid=st.pond.pop(), had=st.hand.indexOf(pid)>=0;
  st.hand.push(pid);
  if(had){ _gfProduce(st,pid,"fished"); _mastRe(); return; }
  st.msg="Into your hand it goes. My turn!"; _gfSay(st,"My turn!"); _gfBeat(st,"app"); _mastRe();
}

function _gfAppTurn(st){
  if(_gfDown(st)) return _gfEnd(st);
  if(!st.app.length){ if(!st.pond.length) return _gfEnd(st); st.app.push(st.pond.pop()); }
  const fresh=st.app.filter(p=>!st.asked[p]), pid=_gfPick(fresh.length?fresh:st.app);
  st.asked[pid]=1;
  _gfFind(st,pid,false);
}
function _gfFind(st,pid,back){
  const t=_gfTurn(st,pid,"find","find"); t.back=!!back;
  st.step={k:"find",pid:pid,t:st.turns.length-1,back:!!back};
  const it=_gfIt(st,pid), ans=st.kinds[pid]!=="say", ask=ans?_whichBack(it):gofishName(it);
  st.msg=ans?"Do you have\u2026 "+ask+"?":"Do you have\u2026 (listen!)";   
  _gfSay(st,"Do you have "+ask+"?");
}
function gofishFindTap(i){
  const st=gofishState; if(!st||st.lock||st.phase==="done"||!st.step||st.step.k!=="find") return;
  const t=st.turns[st.step.t], pid=st.hand[i]; if(!t||pid==null||t.wrong[pid]) return;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(pid!==t.pid){ t.wrong[pid]=1; try{ matchBonk(); }catch(e){} st.msg="Almost \u2014 listen again!"; gofishSayAgain(); _mastRe(); return; }
  t.done=true; t.first=!Object.keys(t.wrong).length;
  try{ matchDing(); }catch(e){}
  if(st.step.back){ st.msg="That\u2019s it!"; _gfSay(st,"That\u2019s it!"); _gfBeat(st,"back"); _mastRe(); return; }
  _gfTake(st.hand,pid); _gfTake(st.app,pid); st.table.push({pid:pid,who:"app"});
  st.msg="Thank you! I\u2019ll ask again."; _gfSay(st,"Thank you!"); _gfBeat(st,"app"); _mastRe();
}
function gofishGoFish(){   
  const st=gofishState; if(!st||st.lock||st.phase==="done"||!st.step||st.step.k!=="find"||st.step.back) return;
  const t=st.turns[st.step.t]; if(!t) return;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(st.hand.indexOf(t.pid)>=0){ t.wrong["gofish"]=1; try{ matchBonk(); }catch(e){} st.msg="Look again \u2014 you have it!"; gofishSayAgain(); _mastRe(); return; }
  t.done=true; t.first=!Object.keys(t.wrong).length;
  if(t.first) t.nolog=true;   
  if(!st.pond.length){ st.msg="The pond is empty \u2014 your turn!"; _gfSay(st,"The pond is empty. Your turn!"); _gfBeat(st,"kid"); _mastRe(); return; }
  const pid=st.pond.pop(), had=st.app.indexOf(pid)>=0;
  st.app.push(pid);
  if(had){ _gfProduce(st,pid,"appfished"); _mastRe(); return; }
  st.msg="Go fish for me\u2026 no pair. Your turn!"; _gfSay(st,"No pair. Your turn!"); _gfBeat(st,"kid"); _mastRe();
}




function _gfJudgeOpen(st,t,lead){
  if(!st.judge||t.act!=="say"||typeof gameJudgeAct!=="function") return;
  const it=_gfIt(st,t.pid); if(!it) return;
  const deck=it.subject||"Other", names=_gfWhichPool(_gfItems(st.kid),st.kid).filter(x=>x&&x.id!==it.id&&(x.subject||"Other")===deck).map(x=>gofishName(x));
  if(gameJudgeAct(st,t,{kid:st.kid,deck:deck,right:gofishName(it),names:names,mode:st.judge,n:st.nch,shuffle:_gfShuffle,
    live:()=>gofishState===st&&_gfProdTurn(st,"say")===t&&!t.done, line:s=>{ st.msg=lead+s; },
    onRight:x=>_gfJudged(st,x,true), onWrong:(x,g)=>_gfJudged(st,x,false,g)})) t.judge=st.judge;   
}
function _gfJudged(st,t,right,given){
  const name=gofishName(_gfIt(st,t.pid));
  t.done=true; t.first=!!right;
  if(right) return _gfProduced(st,name);   
  t.tries=1; t.fail=true; t.wrong[(given!=null&&String(given)!=="")?String(given):"1"]=1;
  try{ matchBonk(); }catch(e){}
  const s=st.step, lead="It\u2019s "+name+".";
  if(s.why==="ask"){ st.msg=lead+" Not a pair yet \u2014 my turn."; _gfSay(st,lead+" Not a pair yet. My turn!"); return _gfBeat(st,"app",GF_BEAT_LONG); }
  if(s.why==="fished"){ _gfTake(st.hand,s.pid); st.pond.unshift(s.pid); st.msg=lead+" Not a pair yet \u2014 back in the pond. My turn!"; _gfSay(st,lead+" Back in the pond. My turn!"); return _gfBeat(st,"app",GF_BEAT_LONG); }
  return _gfProduced(st,lead);   
}

function _gfEnd(st){
  if(st.phase!=="play") return;
  st.phase="back"; st.step=null; st.hand=[]; st.app=[];
  const seen={}, backs=[];
  st.turns.forEach(t=>{ if(t.back||seen[t.pid]) return; if(Object.keys(t.wrong).length||t.fail){ seen[t.pid]=1; backs.push({pid:t.pid,act:t.act}); } });
  st.backs=backs;
  if(!backs.length) return _gfFinish(st);
  st.msg="All the pairs are down! Let\u2019s look at a few again."; _gfSay(st,"All the pairs are down! Let's look at a few again."); _gfBeat(st,"back",GF_BEAT_LONG);
}
function _gfBackNext(st){
  const b=st.backs&&st.backs.shift();
  if(!b) return _gfFinish(st);
  if(b.act==="find"){ st.hand=_gfBackHand(st,b.pid); _gfFind(st,b.pid,true); return; }
  _gfProduce(st,b.pid,"back");
}

function _gfBackHand(st,pid){
  const nm=x=>_whichNorm(st.kinds[x.id]==="say"?gofishName(x):_whichBack(x)), seen={}, it=_gfIt(st,pid);
  if(it) seen[nm(it)]=1;
  const others=_gfShuffle(st.pairs.filter(p=>p!==pid)).map(p=>_gfIt(st,p)).filter(x=>x&&!seen[nm(x)]&&(seen[nm(x)]=1)).slice(0,2).map(x=>x.id);
  return _gfShuffle([pid].concat(others));
}
function gofishBestKey(deck){ return deck+" \u{00B7} gofish"; }

function gofishClean(st){ const bad={}; st.turns.forEach(t=>{ if(!t.back&&(!t.first||t.fail)) bad[t.pid]=1; }); return st.pairs.filter(p=>!bad[p]).length; }
function _gfFinish(st){
  st.phase="done"; st.step=null; st.lock=false; st.after=null;
  st.first=gofishClean(st);
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=gofishBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  st.msg="All the pairs are down!"; st.say="";
  try{ if(st.of>0&&st.first===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F41F} All the pairs are down!",{noSong:true}); }catch(e){}
}

function gofishResume(){
  const st=gofishState; if(!st||st.phase==="done") return;
  if(st.lock){ st.lock=false; const a=st.after; st.after=null; _gfGo(st,a); return; }
  if(st.say&&(typeof mastView==="undefined"||mastView==="gofish")) try{ mastSpeak(st.say); }catch(e){}   
}

const GF_CSS='<style>.gf-card{width:92px;height:104px;border-radius:14px;border:3px solid #e2ddd6;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;padding:0;-webkit-tap-highlight-color:transparent;transition:transform .2s,opacity .2s}'+
  '.gf-card .gf-vis{pointer-events:none;transform:scale(.95)}.gf-card .gf-txt{pointer-events:none;font-family:\'Fraunces\',serif;font-weight:800;font-size:22px;line-height:1.1;color:#292524;text-align:center;padding:4px;overflow-wrap:anywhere}'+
  '.gf-card.gf-wrong{opacity:.28;filter:grayscale(1);cursor:default}.gf-card.gf-still{cursor:default;opacity:.8}.gf-card[disabled]{color:#292524}.gf-card.gf-big{width:150px;height:160px;border-color:#a78bfa;background:#f5f3ff;cursor:default}.gf-card.gf-big .gf-vis{transform:scale(1.5)}.gf-card.gf-big .gf-txt{font-size:38px}'+
  '.gf-pair{width:44px;height:44px;border-radius:10px;border:2px solid #e2ddd6;background:#fff;display:inline-flex;align-items:center;justify-content:center;overflow:hidden}.gf-pair .gf-vis{transform:scale(.5);pointer-events:none}.gf-pair .gf-txt{font-size:11px;padding:2px}'+
  '.gf-pair.gf-slot{border-style:dashed;background:#fafaf9;color:#d6d3d1;font-size:18px}'+
  '.gf-btn{padding:12px 22px;border-radius:999px;border:none;font-size:16px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif;-webkit-tap-highlight-color:transparent}.gf-btn[disabled],.gf-key[disabled],.gf-opt[disabled]{opacity:.45;cursor:default}'+
  '.gf-key{width:64px;height:56px;border-radius:14px;border:2px solid #e2ddd6;background:#fff;font-family:\'Fraunces\',serif;font-size:26px;font-weight:800;color:#292524;cursor:pointer}'+
  '.gf-opt{min-width:96px;padding:14px 18px;border-radius:16px;border:3px solid #e2ddd6;background:#fff;font-family:\'Fraunces\',serif;font-size:24px;font-weight:800;color:#292524;cursor:pointer;overflow-wrap:anywhere}.gf-opt.gf-wrong{opacity:.28;filter:grayscale(1);cursor:default}</style>';
function _gfCardVis(st,pid){
  const it=_gfIt(st,pid); if(!it) return '';
  if(st.kinds[pid]==="say"){ const v=_smTileVis(it); if(v) return '<span class="gf-vis">'+v+'</span>'; }
  return '<span class="gf-txt tf">'+esc(gofishName(it))+'</span>';   
}
function buildGofishHtml(color){
  if(typeof tileFitSoon==="function") tileFitSoon();   
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=GF_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_gfItems(), decks=gofishDecks(items);
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Go Fish yet \u{2014} it needs '+GF_MIN+' or more cards with a picture (or a short answer on the back).</div></div>'; return h; }
  const st=gofishState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="gofishStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,esc(dk)); });
    if(decks.length>1) h+=chip(WHICH_MIX,"\u{1F3B2} "+WHICH_MIX);
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F41F} Pick a deck. Ask me for a card by saying what it is \u{2014} if I have it, the pair goes down!</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[gofishBestKey(st.deck)];
  
  const down={}; st.table.forEach(p=>{ down[p.pid]=1; });
  const table=st.pairs.map(p=>down[p]?'<span class="gf-pair">'+_gfCardVis(st,p)+'</span>':'<span class="gf-pair gf-slot">\u{1F41F}</span>').join('');
  if(st.phase!=="done"){
    h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px;flex-wrap:wrap"><div style="display:flex;gap:4px;flex-wrap:wrap">'+table+'</div>';
    h+='<span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
      '<button onclick="gofishStop()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{21A9} Stop</button></span></div>';
    
    h+='<div style="display:flex;align-items:center;gap:10px;margin:10px 0 12px;padding:12px 14px;border-radius:18px;background:#f0f9ff;border:2px solid #bae6fd"><span style="font-size:30px;line-height:1">\u{1F41F}</span><span style="flex:1;font-size:17px;font-weight:800;color:#0c4a6e">'+esc(st.msg)+'</span>'+
      (st.say?'<button onclick="gofishSayAgain()" aria-label="Hear it again" style="width:56px;height:56px;flex:none;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:26px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">\u{1F50A}</button>':'')+'</div>';
    const sp=st.step, lock=st.lock, t=sp&&sp.t!=null?st.turns[sp.t]:null;
    if(typeof gameCardShown==="function") gameCardShown(t);   
    const hand=(fn,wrong)=>{ let x='<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:6px 0 12px">';
      st.hand.forEach((pid,i)=>{ const w=!!(wrong&&wrong[pid]); x+='<button class="gf-card'+(w?' gf-wrong':'')+(fn?'':' gf-still')+'" aria-label="Card '+(i+1)+'"'+(fn&&!w&&!lock?' onclick="'+fn+'('+i+')"':' disabled')+'>'+_gfCardVis(st,pid)+'</button>'; });
      return x+'</div>'; };
    const pond='<span style="font-size:13px;font-weight:700;color:var(--muted)">\u{1F30A} pond: '+st.pond.length+'</span>';
    if(sp&&sp.k==="ask"){ h+='<div style="text-align:center;font-size:13px;font-weight:700;color:var(--muted);margin-top:8px">Your hand \u{00B7} '+pond+'</div>'+hand("gofishAsk"); }
    else if(sp&&sp.k==="fish"){ h+='<div style="display:flex;justify-content:center;margin:14px 0"><button class="gf-btn" onclick="gofishFish()" style="background:'+color+';color:#fff;font-size:20px;padding:18px 34px">\u{1F3A3} Go fish!</button></div><div style="text-align:center;font-size:13px;font-weight:700;color:var(--muted)">Your hand \u{00B7} '+pond+'</div>'+hand(null); }
    else if(sp&&sp.k==="find"){ h+='<div style="text-align:center;font-size:13px;font-weight:700;color:var(--muted);margin-top:8px">'+(sp.back?'Find it!':'Your hand \u{00B7} '+pond)+'</div>'+hand("gofishFindTap",t&&t.wrong);
      if(!sp.back) h+='<div style="display:flex;justify-content:center"><button class="gf-btn" onclick="gofishGoFish()"'+(lock?' disabled':'')+' style="background:#fff;color:'+color+';border:2px solid '+color+'">\u{1F3A3} Go fish!</button></div>'; }
    else if(sp&&sp.k==="produce"&&t){
      h+='<div style="display:flex;justify-content:center;margin:6px 0 12px"><span class="gf-card gf-big">'+_gfCardVis(st,sp.pid)+'</span></div>';
      if(t.act==="say"&&t.gj&&typeof gameJudgeHtml==="function") h+=gameJudgeHtml(t,color,lock);   
      else if(t.act==="say") h+='<div style="display:flex;justify-content:center"><button class="gf-btn" onclick="gofishSaid()"'+(lock?' disabled':'')+' style="background:'+color+';color:#fff;font-size:20px;padding:18px 34px">\u{1F5E3} I said it</button></div>';
      else if(t.act==="type"){
        h+='<div style="display:flex;justify-content:center;margin-bottom:10px"><span style="min-width:120px;height:56px;border-radius:14px;border:3px solid '+color+';background:#fff;font-family:\'Fraunces\',serif;font-size:30px;font-weight:800;color:#292524;display:inline-flex;align-items:center;justify-content:center;padding:0 14px">'+esc(t.typed||"")+'</span></div>';
        h+='<div style="display:grid;grid-template-columns:repeat(3,64px);gap:8px;justify-content:center">';
        ["1","2","3","4","5","6","7","8","9","back","0","ok"].concat(typeof typeKeysPadFor==="function"?typeKeysPadFor(st):[]).forEach(k=>{ if(k==="back") h+='<button class="gf-key" onclick="gofishKey(\'back\')"'+(lock?' disabled':'')+' aria-label="Erase">\u{232B}</button>'; else if(k==="ok") h+='<button class="gf-key" onclick="gofishCheck()"'+(lock||!t.typed?' disabled':'')+' style="background:'+color+';color:#fff;border-color:transparent" aria-label="Check">\u{2714}</button>'; else h+='<button class="gf-key" onclick="gofishKey(\''+k+'\')"'+(lock?' disabled':'')+'>'+k+'</button>'; });
        h+='</div>';
      } else {
        h+='<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">';
        (t.opts||[]).forEach((o,i)=>{ const w=!!t.wrong[o]; h+='<button class="tf gf-opt'+(w?' gf-wrong':'')+'" onclick="gofishPickTap('+i+')"'+(w||lock?' disabled':'')+'>'+esc(o)+'</button>'; });
        h+='</div>';
      }
      if(!lock&&st.hand.length&&sp.why!=="back") h+='<div style="text-align:center;font-size:13px;font-weight:700;color:var(--muted);margin-top:14px">Your hand \u{00B7} '+pond+'</div>'+hand(null);
    }
    return h+'</div>';
  }
  
  h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} All the pairs are down!</div>';
  h+='<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:12px 0">'+table+'</div>';
  h+='<div style="font-size:17px;font-weight:800;color:#57534e">\u{1F41F} '+st.first+' of '+st.of+' pairs clean'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
  h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">';
  h+='<button onclick="gofishStart(\''+q(st.deck)+'\')" class="gf-btn" style="background:'+color+';color:#fff;font-size:15px">\u{1F501} Play again</button>';
  if(decks.length>1&&!st.mix) h+='<button onclick="gofishStart(\''+q(WHICH_MIX)+'\')" class="gf-btn" style="border:2px solid '+color+';background:#fff;color:'+color+';font-size:15px">\u{1F3B2} '+WHICH_MIX+'</button>';
  return h+'</div></div></div>';
}























let bingoState=null;   
const BINGO_MIX="Mix the decks", BINGO_BIG=9, BINGO_SMALL=4;
function _bingoItems(kid){ let items=(typeof masteryData!=="undefined"&&masteryData&&masteryData[kid||masteryKid])||[]; if(!Array.isArray(items)) items=Object.values(items); return (typeof nsGameItems==="function")?nsGameItems(kid||masteryKid,items,"bingo"):items; }   
function _bingoName(i){ return (typeof _whichNorm==="function")?_whichNorm(i&&i.prompt):String((i&&i.prompt)||"").toLowerCase().trim(); }
function _bingoShuffle(a,rnd){ rnd=rnd||Math.random; for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }




function _bingoCards(items,kid){
  if(typeof whichPool!=="function"||typeof whichDeckModes!=="function") return [];
  const had=(typeof _gdRaw!=="undefined")?_gdRaw:null;
  try{
    if(had!==null) _gdRaw=true;
    const modes=whichDeckModes(items,kid);
    return whichPool(items,BINGO_MIX,kid).filter(i=>{ const m=modes[i.subject||"Other"]; return m==="picture"||m==="symbol"; });
  } finally{ if(had!==null) _gdRaw=had; }
}
function bingoDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid||masteryKid,"bingo",deck); }   
function bingoPool(items,kid){ return _bingoCards(items,kid).filter(i=>bingoDeckOn(kid,i.subject||"Other")); }

function _bingoDistinct(pool){ const seen={}; return (pool||[]).filter(i=>{ const k=_bingoName(i); if(!k||seen[k]) return false; seen[k]=1; return true; }); }

function bingoSize(n){ return n>=BINGO_BIG?3:n>=BINGO_SMALL?2:0; }


function bingoDeckList(items,kid){ return Object.keys(bingoDecks(items,kid)).filter(d=>d!==BINGO_MIX); }
function bingoDecks(items,kid){
  const pool=bingoPool(items,kid), by={};
  pool.forEach(i=>{ const d=i.subject||"Other"; by[d]=(by[d]||0)+1; });
  const out={};
  Object.keys(by).sort().forEach(d=>{ const s=bingoSize(by[d]); if(s) out[d]=s; });
  if(Object.keys(by).length>1){ const s=bingoSize(_bingoDistinct(pool).length); if(s) out[BINGO_MIX]=s; }
  return out;
}

function bingoLines(n){
  const L=[];
  for(let r=0;r<n;r++){ const row=[], col=[]; for(let c=0;c<n;c++){ row.push(r*n+c); col.push(c*n+r); } L.push(row); L.push(col); }
  const d1=[], d2=[]; for(let i=0;i<n;i++){ d1.push(i*n+i); d2.push(i*n+(n-1-i)); } L.push(d1); L.push(d2);
  return L;
}

function bingoLineDone(board,marked,n){ return bingoLines(n).find(l=>l.every(ci=>marked[board[ci]]))||null; }
function _bingoSay(st){
  const t=st&&st.turns[st.i]; if(!t) return;
  const it=_bingoItems(st.kid).find(x=>x&&x.id===t.pid);
  if(it&&it.prompt) try{ mastSpeak(_matchPlain(it.prompt)); }catch(e){}
}
function bingoStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const items=_bingoItems(), decks=bingoDecks(items), size=decks[deck]||0, mix=deck===BINGO_MIX;
  const pool=_bingoDistinct(bingoPool(items).filter(i=>mix||i.subject===deck));
  if(!size||pool.length<size*size){ bingoState=null; _mastRe(); return; }
  const board=_bingoShuffle(pool.slice()).slice(0,size*size).map(i=>i.id);   
  const turns=_bingoShuffle(board.slice()).map(pid=>({pid:pid,back:false,wrong:{},done:false,first:false}));   
  bingoState={kid:masteryKid,deck:deck,mix:mix,size:size,game:"bingo",t0:Date.now(),board:board,marked:{},turns:turns,i:0,phase:"play",line:null,bingo:false,clearup:false,first:0,of:turns.length,isPB:false,prevBest:null,lock:false,grow:null,returned:{}};
  _mastRe();
  _bingoSay(bingoState);   
}
function bingoSayAgain(){ _bingoSay(bingoState); }
function bingoChangeDeck(){ bingoState=null; _mastRe(); }   
function bingoTap(ci){
  const st=bingoState; if(!st||st.phase!=="play"||st.lock) return;
  const t=st.turns[st.i]; if(!t) return;
  const pid=st.board[ci]; if(pid==null||st.marked[pid]||t.wrong[pid]) return;   
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(pid!==t.pid){
    t.wrong[pid]=1;
    try{ matchBonk(); }catch(e){}
    _mastRe();
    _bingoSay(st);   
    return;
  }
  t.done=true; t.first=!Object.keys(t.wrong).length;
  if(!t.back&&st.board.filter(p=>!st.marked[p]).length<=1){ t.nolog=true; st.of=Math.max(0,st.of-1); }   
  else if(!t.back&&t.first) st.first++;
  
  if(!t.first&&!t.back&&!st.returned[t.pid]){ st.returned[t.pid]=1; st.turns.push({pid:t.pid,back:true,wrong:{},done:false,first:false}); }
  st.marked[pid]=1;
  try{ matchDing(); }catch(e){}
  let gotLine=false;
  if(!st.bingo&&!st.clearup){ const line=bingoLineDone(st.board,st.marked,st.size); if(line){ st.bingo=true; st.line=line; gotLine=true;
    try{ if(typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(st.kid,"\u{1F3B1} BINGO!",{noSong:true}); }catch(e){} } }
  st.grow=ci; st.lock=true;
  _mastRe();
  const at=st.i; setTimeout(()=>{ if(bingoState===st&&st.lock&&st.i===at) bingoNext(st); },gotLine?1600:900);   
}

function _bingoStep(st){
  st.grow=null; st.lock=false;
  st.i++;
  if(st.i>=st.turns.length){ bingoFinish(st); return; }
  if(st.turns[st.i].back&&!st.clearup){ st.clearup=true; st.marked={}; st.line=null; }   
}
function bingoNext(st){
  st=st||bingoState; if(!st||st!==bingoState) return;
  _bingoStep(st);
  _mastRe();
  if(st.phase==="play"&&(typeof mastView==="undefined"||mastView==="bingo")) _bingoSay(st);
}

function bingoResume(){
  const st=bingoState; if(!st||st.phase!=="play") return;
  if(st.lock) _bingoStep(st);
  if(st.phase==="play"&&(typeof mastView==="undefined"||mastView==="bingo")) _bingoSay(st);
}
function bingoBestKey(deck){ return deck+" \u{00B7} bingo"; }
function bingoFinish(st){
  st.phase="done";
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=bingoBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
}
const BINGO_CSS='<style>.bingo-cell{position:relative;aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:20px;border:3px solid #e2ddd6;background:#fff;cursor:pointer;overflow:hidden;transition:transform .25s,opacity .2s;-webkit-tap-highlight-color:transparent}'+
  '.bingo-cell .bingo-vis{transform:scale(1.1);pointer-events:none}.bingo-2 .bingo-cell .bingo-vis{transform:scale(1.6)}@media(min-width:560px){.bingo-cell .bingo-vis{transform:scale(1.6)}.bingo-2 .bingo-cell .bingo-vis{transform:scale(2.1)}}'+
  '.bingo-cell.bingo-wrong{opacity:.28;filter:grayscale(1);cursor:default}.bingo-cell.bingo-grow{transform:scale(1.08);border-color:#16a34a;background:#f0fdf4;box-shadow:0 0 0 5px #bbf7d0}'+
  '.bingo-cell.bingo-marked{cursor:default;border-color:#86efac;background:#f0fdf4}.bingo-cell.bingo-marked .bingo-vis{opacity:.55}'+
  '.bingo-stamp{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:clamp(34px,9vw,64px);color:#16a34a;text-shadow:0 2px 0 #fff,0 0 12px #fff;pointer-events:none}'+
  '.bingo-cell.bingo-line{border-color:#f59e0b;background:#fffbeb;box-shadow:0 0 0 4px #fde68a}.bingo-cell.bingo-line .bingo-stamp{color:#d97706}</style>';
function buildBingoHtml(color){
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=BINGO_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_bingoItems(), decks=bingoDecks(items), names=Object.keys(decks).filter(d=>d!==BINGO_MIX);
  if(!Object.keys(decks).length){
    h+='<div class="mast-none">No decks ready for Bingo yet \u{2014} it needs 4 or more cards with a picture (9 for a big board).</div></div>';
    return h;
  }
  const st=bingoState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="bingoStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+(decks[dk]===2?' <span style="font-weight:700;opacity:.7">\u{00B7} small</span>':'')+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    names.forEach(dk=>{ h+=chip(dk,esc(dk)); });
    if(decks[BINGO_MIX]) h+=chip(BINGO_MIX,"\u{1F3B2} "+BINGO_MIX);
    h+='</div>';
  }
  if(!st){
    h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F442} Pick a deck. Listen, then find it on your board!</div></div>';
    return h;
  }
  const s=masteryData[st.kid+"_settings"]||{};
  const best=(s.match_best||{})[bingoBestKey(st.deck)];
  if(st.phase==="play"){
    const t=st.turns[st.i], n=st.size;
    if(typeof gameCardShown==="function") gameCardShown(t);   
    h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px">';
    h+='<div style="display:flex;gap:6px;flex-wrap:wrap">';
    st.turns.forEach((x,ix)=>{ const cur=ix===st.i; h+='<span style="width:14px;height:14px;border-radius:50%;display:inline-block;'+(x.done?'background:'+(x.first?'#16a34a':'#f59e0b'):cur?'background:#fff;border:3px solid '+color:'background:#e7e5e4')+'"></span>'; });
    h+='</div>';
    h+='<span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
      '<button onclick="bingoChangeDeck()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{1F5C2} Change deck</button></span></div>';
    const wrongNow=!!(t&&Object.keys(t.wrong).length), justLine=!!(st.lock&&st.line&&st.line.indexOf(st.grow)>=0&&!st.clearup);
    h+='<div style="display:flex;justify-content:center;margin:10px 0 6px"><button onclick="bingoSayAgain()" aria-label="Hear it again" style="width:96px;height:96px;border-radius:50%;border:4px solid '+color+';background:#fff;color:'+color+';font-size:46px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">\u{1F50A}</button></div>';
    h+='<div style="text-align:center;font-size:'+(justLine?'24px':'17px')+';font-weight:800;color:'+(justLine?'#d97706':'#57534e')+';margin-bottom:12px;font-family:'+(justLine?'\'Fraunces\',serif':'inherit')+'">'+
      (justLine?'\u{1F3B1} BINGO!':wrongNow?'Almost \u{2014} listen again!':st.clearup?'One more time \u{2014} find the one you hear!':st.bingo?'Fill the whole board!':'Find the one you hear!')+'</div>';
    h+='<div class="bingo-'+n+'" style="display:grid;grid-template-columns:repeat('+n+',1fr);gap:'+(n===2?'16px':'12px')+';max-width:'+(n===2?'440px':'720px')+';margin:0 auto">';
    st.board.forEach((pid,ci)=>{
      const it=items.find(x=>x&&x.id===pid), marked=!!st.marked[pid], onLine=!!(st.line&&st.line.indexOf(ci)>=0);
      const cls='bingo-cell'+(marked?' bingo-marked':'')+(onLine?' bingo-line':'')+(t&&t.wrong[pid]?' bingo-wrong':'')+(st.grow===ci?' bingo-grow':'');
      h+='<div class="'+cls+'" role="button" aria-label="Picture '+(ci+1)+'" onclick="bingoTap('+ci+')"><span class="bingo-vis">'+(_smTileVis(it)||'')+'</span>'+(marked?'<span class="bingo-stamp">\u{2713}</span>':'')+'</div>';
    });
    h+='</div></div>';
    return h;
  }
  
  h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F3B1} BINGO \u{2014} board full!</div>';
  h+='<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:12px 0">';
  st.board.forEach(pid=>{ const it=items.find(y=>y&&y.id===pid);
    h+='<span style="width:72px;height:72px;display:inline-flex;align-items:center;justify-content:center;overflow:hidden;border-radius:14px;background:#fff;border:2px solid #e2ddd6"><span style="transform:scale(.8)">'+(_smTileVis(it)||'')+'</span></span>'; });
  h+='</div>';
  h+='<div style="font-size:17px;font-weight:800;color:#57534e">\u{1F446} '+st.first+' of '+st.of+' on the first tap'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
  h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">';
  h+='<button onclick="bingoStart(\''+q(st.deck)+'\')" style="padding:12px 24px;border-radius:999px;border:none;background:'+color+';color:#fff;font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">\u{1F501} Play again</button>';
  if(decks[BINGO_MIX]&&!st.mix) h+='<button onclick="bingoStart(\''+q(BINGO_MIX)+'\')" style="padding:12px 24px;border-radius:999px;border:2px solid '+color+';background:#fff;color:'+color+';font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">\u{1F3B2} '+BINGO_MIX+'</button>';
  h+='</div></div></div>';
  return h;
}



























let sortState=null;   
const SORT_PIC="Pictures", SORT_BOARD=12, SORT_BINS_MAX=4, SORT_PIC_BINS=3, SORT_PER_BIN=3, SORT_MIN_PER=2, SORT_MIN_CARDS=6, SORT_LABEL_MAX=120;
const SORT_BIN_EMOJI={animals:"\u{1F43E}",colors:"\u{1F3A8}",shapes:"\u{1F537}",dinosaurs:"\u{1F996}",food:"\u{1F34E}",pictures:"\u{1F5BC}"};
function _sortItems(kid){ let items=(typeof masteryData!=="undefined"&&masteryData&&masteryData[kid||masteryKid])||[]; if(!Array.isArray(items)) items=Object.values(items); return (typeof nsGameItems==="function")?nsGameItems(kid||masteryKid,items,"sort"):items; }   
function _sortPlain(s){ return (typeof _matchPlain==="function")?_matchPlain(s):String(s||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim(); }
function _sortNorm(s){ return _sortPlain(s).toLowerCase().replace(/\s+/g," ").trim(); }
function _sortShuffle(a,rnd){ rnd=rnd||Math.random; for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

function _sortInPlay(i,kid){
  if(!i||(i.status!=="active"&&i.status!=="introduction")||i.dir==="prod") return false;
  if(!String(i.prompt||"").trim()) return false;
  try{ if(typeof _whichLeftOut==="function"&&_whichLeftOut(i,kid)) return false; }catch(e){}
  try{ if(typeof envtWaitsForCheckin==="function"&&envtWaitsForCheckin(kid,i.subject)) return false; }catch(e){}   
  try{ if(typeof cpceHidItem==="function"&&cpceHidItem(kid,i)) return false; }catch(e){}   
  try{ if(typeof cpSecOffItem==="function"&&cpSecOffItem(kid,i)) return false; }catch(e){}   
  return true;
}

function _sortPic(it){ let v=null; try{ v=(typeof _smTileVis==="function")?_smTileVis(it,true):null; }catch(e){} return (v&&!/^\s*<img/i.test(v))?v:""; }

function _sortBack(it,kid){
  let b=""; try{ b=(typeof owRuleBack==="function")?owRuleBack(kid,it):(it.answer!=null?String(it.answer):""); }catch(e){ b=it.answer!=null?String(it.answer):""; }   
  b=_sortPlain(b); const f=_sortPlain(it.prompt);
  if(!b||!f||_sortNorm(b)===_sortNorm(f)||b.length>SORT_LABEL_MAX||b.charAt(0)==="/") return "";
  return b;
}

function _sortDeckOn(kid,deck){ try{ if(typeof _gdRaw!=="undefined"&&_gdRaw) return true; return typeof gameDeckOn!=="function"||gameDeckOn(kid,"sort",deck)!==false; }catch(e){ return true; } }

function sortDecks(items,kid){
  kid=kid||masteryKid;
  const back={}, pic={}, seen={};
  (items||[]).forEach(i=>{
    if(!_sortInPlay(i,kid)) return;
    const d=i.subject||"Other", nk=d+"|"+_sortNorm(i.prompt); if(seen[nk]) return; seen[nk]=1;   
    if(!_sortDeckOn(kid,d)) return;   
    if(typeof mqlIs==="function"&&mqlIs(i)){ const b=mqlSortBin(i); if(b){ const g=back[d]||(back[d]={}), k=_sortNorm(b); (g[k]||(g[k]={key:k,label:b,ids:[]})).ids.push(i.id); } return; }   
    if(_sortPic(i)){ (pic[d]||(pic[d]={key:d,label:d,ids:[]})).ids.push(i.id); return; }
    const b=_sortBack(i,kid); if(!b) return;
    const g=back[d]||(back[d]={}), k=_sortNorm(b); (g[k]||(g[k]={key:k,label:b,ids:[]})).ids.push(i.id);
  });
  const out={}, bySize=(a,b)=>b.ids.length-a.ids.length||String(a.label).localeCompare(String(b.label),undefined,{numeric:true});
  const pbins=Object.values(pic).filter(b=>b.ids.length>=SORT_PER_BIN).sort(bySize);
  if(pbins.length>=2) out[SORT_PIC]={kind:"pic",bins:pbins};
  Object.keys(back).sort().forEach(d=>{
    const bins=Object.values(back[d]).filter(b=>b.ids.length>=SORT_MIN_PER).sort(bySize);
    if(bins.length>=2&&bins.reduce((n,b)=>n+b.ids.length,0)>=SORT_MIN_CARDS) out[d]={kind:"back",bins:bins};
  });
  return out;
}
function sortDeckNames(decks){ return Object.keys(decks||{}).sort((a,b)=>(a===SORT_PIC?-1:b===SORT_PIC?1:a.localeCompare(b))); }

function sortDeckList(items,kid){ const d=sortDecks(items,kid), o={}; Object.keys(d).forEach(n=>{ if(d[n].kind==="pic") d[n].bins.forEach(b=>{ o[b.label]=1; }); else o[n]=1; }); return Object.keys(o).sort(); }

function sortRound(deck,decks,rnd){
  rnd=rnd||Math.random;
  const d=decks&&decks[deck]; if(!d) return null;
  const nb=d.kind==="pic"?SORT_PIC_BINS:SORT_BINS_MAX;
  const picks=_sortShuffle(d.bins.slice(),rnd).slice(0,nb);
  if(picks.length<2) return null;
  const cap=d.kind==="pic"?SORT_PER_BIN:Math.ceil(SORT_BOARD/picks.length);
  const turns=[];
  picks.forEach(b=>{ _sortShuffle(b.ids.slice(),rnd).slice(0,cap).forEach(id=>turns.push({pid:id,bin:b.key,done:false,first:false,wrong:{},back:false})); });
  _sortShuffle(turns,rnd);
  const bins=picks.map(b=>({key:b.key,label:b.label,ids:[]})).sort((a,b)=>String(a.label).localeCompare(String(b.label),undefined,{numeric:true}));
  return {kind:d.kind,bins:bins,turns:turns};
}


function sortJudge(st,ti,bi){
  const t=st&&st.turns[ti], b=st&&st.bins[bi]; if(!t||!b||t.done) return null;
  if(t.bin!==b.key){ t.wrong[b.key]=1; return "wrong"; }
  t.done=true; t.first=!Object.keys(t.wrong).length;
  b.ids.push(t.pid);
  if(!t.back&&t.first) st.first++;
  if(st.turns.every(x=>x.done)){
    const again=st.turns.filter(x=>!x.first&&!x.back&&!st.returned[x.pid]);
    again.forEach(x=>{ st.returned[x.pid]=1; st.turns.push({pid:x.pid,bin:x.bin,done:false,first:false,wrong:{},back:true}); });
    if(!again.length) st.phase="done";
  }
  return "right";
}
function _sortItem(st,pid){ return _sortItems(st.kid).find(x=>x&&x.id===pid)||null; }
function _sortSilent(it){ try{ return (typeof whichSilent==="function"&&whichSilent(it))||(typeof mqlIs==="function"&&mqlIs(it)); }catch(e){ return false; } }   
function _sortSayCard(st,t){ const it=t&&_sortItem(st,t.pid); if(it&&!_sortSilent(it)) try{ mastSpeak(_sortPlain(it.prompt)); }catch(e){} }   
function _sortSayBin(st,bi){ const b=st&&st.bins[bi]; if(b&&b.label) try{ mastSpeak(_sortPlain(b.label)); }catch(e){} }
function sortStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const items=_sortItems(), decks=sortDecks(items), r=sortRound(deck,decks);
  if(!r){ sortState=null; _mastRe(); return; }
  sortState={kid:masteryKid,deck:deck,kind:r.kind,game:"sort",t0:Date.now(),bins:r.bins,turns:r.turns,sel:null,shake:null,lit:null,phase:"play",first:0,of:r.turns.length,isPB:false,prevBest:null,returned:{}};
  _mastRe();
  if(r.kind==="pic") try{ mastSpeak(r.bins.map(b=>_sortPlain(b.label)).join(", ")); }catch(e){}   
}
function sortChangeDeck(){ sortState=null; _mastRe(); }   

function sortPick(ti){
  const st=sortState; if(!st||st.phase!=="play") return;
  const t=st.turns[ti]; if(!t||t.done) return;
  st.shake=null; st.lit=null;
  st.sel=st.sel===ti?null:ti;
  _mastRe();
  if(st.sel!==null) _sortSayCard(st,t);
}

function sortBinTap(bi){
  const st=sortState; if(!st||st.phase!=="play") return;
  if(st.sel===null){ _sortSayBin(st,bi); return; }
  sortDrop(st.sel,bi);
}
function sortDrop(ti,bi){
  const st=sortState; if(!st||st.phase!=="play") return;
  const t=st.turns[ti], r=sortJudge(st,ti,bi);
  st.sel=null; st.shake=null; st.lit=null;
  if(r==="wrong"){ try{ matchBonk(); }catch(e){} st.shake=ti; _mastRe(); _sortSayCard(st,t); return; }
  if(r!=="right"){ _mastRe(); return; }
  try{ matchDing(); }catch(e){}
  st.lit=bi;
  if(st.phase==="done") sortFinish(st);
  _mastRe();
}

function sortDown(ev,ti){
  const st=sortState; if(!st||st.phase!=="play"||!ev||ev.button>0) return;
  const el=ev.currentTarget; if(!el) return;
  if(typeof haDragStart==="function") haDragStart(ev);   
  const x0=ev.clientX, y0=ev.clientY, pid=ev.pointerId; let moved=false;
  try{ el.setPointerCapture(pid); }catch(e){}
  const move=e=>{ const dx=e.clientX-x0, dy=e.clientY-y0; if(!moved&&Math.hypot(dx,dy)<8) return; moved=true; el.classList.add("sort-drag"); el.style.transform="translate("+dx+"px,"+dy+"px)"; _sortHover(e.clientX,e.clientY); };
  const up=e=>{
    el.removeEventListener("pointermove",move); el.removeEventListener("pointerup",up); el.removeEventListener("pointercancel",up);
    try{ el.releasePointerCapture(pid); }catch(x){}
    if(typeof haDragOff==="function") haDragOff();
    if(!moved){ sortPick(ti); return; }
    el.style.transform=""; el.classList.remove("sort-drag"); _sortHover(-1,-1);
    const bi=e.type==="pointercancel"?-1:_sortBinAt(e.clientX,e.clientY);
    if(bi<0){ _mastRe(); return; }
    sortDrop(ti,bi);
  };
  el.addEventListener("pointermove",move); el.addEventListener("pointerup",up); el.addEventListener("pointercancel",up);
}
function _sortBinAt(x,y){ try{ const n=document.elementFromPoint(x,y), b=n&&n.closest?n.closest("[data-sortbin]"):null; return b?parseInt(b.getAttribute("data-sortbin"),10):-1; }catch(e){ return -1; } }
function _sortHover(x,y){ const bi=_sortBinAt(x,y); try{ document.querySelectorAll("[data-sortbin]").forEach(b=>b.classList.toggle("sort-over",parseInt(b.getAttribute("data-sortbin"),10)===bi)); }catch(e){} }
function sortBestKey(deck){ return deck+" \u{00B7} sort"; }

function sortResume(){ const st=sortState; if(st){ st.sel=null; st.shake=null; st.lit=null; } }
function sortFinish(st){
  st.phase="done";
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function"){   
    let pre=null; if(st.kind==="pic"&&typeof gameLogEntry==="function"){ pre=gameLogEntry(st); if(pre) pre.cat=true; }   
    gameLogRound(st,pre); } }catch(e){}
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=sortBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  try{ if(st.of>0&&st.first===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F9FA} You sorted them all!",{noSong:true}); }catch(e){}
}
const SORT_CSS='<style>.sort-card{position:relative;display:flex;align-items:center;justify-content:center;min-height:72px;padding:8px 10px;border-radius:16px;border:3px solid #e2ddd6;background:#fff;cursor:grab;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:none;-webkit-tap-highlight-color:transparent;transition:transform .15s,border-color .15s;font-family:\'Fraunces\',serif;font-weight:800;color:#292524;text-align:center;line-height:1.15}'+
  '.sort-card .memoji,.sort-card img,.sort-card svg{pointer-events:none}.sort-card.sort-pic{aspect-ratio:1;min-height:0;padding:4px}.sort-card.sort-sel{border-color:#2563eb;background:#eff6ff;box-shadow:0 0 0 4px #bfdbfe;transform:translateY(-4px)}'+
  '.sort-card.sort-drag{pointer-events:none;z-index:9;box-shadow:0 10px 24px rgba(0,0,0,.18);transition:none}.sort-card.sort-shake{animation:sortShake .45s;border-color:#f59e0b}'+
  '@keyframes sortShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-9px)}40%{transform:translateX(8px)}60%{transform:translateX(-6px)}80%{transform:translateX(4px)}}'+
  '.sort-bin{border-radius:18px;border:3px dashed #d6d3d1;background:#fafaf9;padding:8px;min-height:96px;cursor:pointer;transition:background .15s,border-color .15s;-webkit-tap-highlight-color:transparent}.sort-bin.sort-over,.sort-bin.sort-ready:hover{border-color:#2563eb;background:#eff6ff}'+
  '.sort-bin.sort-lit{border-color:#16a34a;border-style:solid;background:#f0fdf4}.sort-bin-label{font-family:\'DM Sans\',sans-serif;font-weight:800;font-size:14px;color:#44403c;text-align:center;margin-bottom:6px;line-height:1.2}'+
  '.sort-bin-chips{display:flex;flex-wrap:wrap;gap:4px;justify-content:center}.sort-chip{display:inline-flex;align-items:center;justify-content:center;max-width:100%;padding:3px 7px;border-radius:9px;background:#fff;border:1.5px solid #e2ddd6;font-size:12px;font-weight:700;color:#292524;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}'+
  '.sort-chip.sort-chip-pic{width:40px;height:40px;padding:0}.sort-chip.sort-chip-pic>span{transform:scale(.5);pointer-events:none}</style>';

function _sortFace(it,kind){
  if(kind==="pic"||(typeof mqlIs==="function"&&mqlIs(it))) return '<span class="sort-vis" style="pointer-events:none">'+(_sortPic(it)||'')+'</span>';
  const p=String((it&&it.prompt)||""), n=_sortPlain(p).length;
  return '<span class="tf" style="pointer-events:none;font-size:'+(n<=4?'34px':n<=12?'22px':n<=40?'15px':'13px')+';overflow-wrap:anywhere">'+p+'</span>';
}
function buildSortHtml(color){
  if(typeof tileFitSoon==="function") tileFitSoon();   
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;"), E=s=>(typeof esc==="function")?esc(s):String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  let h=SORT_CSS+'<div class="ha-nosel" style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_sortItems(), decks=sortDecks(items), names=sortDeckNames(decks);
  if(!names.length){ h+='<div class="mast-none">No decks ready for Sort it yet \u{2014} it needs two or more groups of cards that belong together (pictures from two decks, or cards that share an answer or a rule).</div></div>'; return h; }
  const st=sortState;
  const chipLbl=dk=>dk===SORT_PIC?'\u{1F5BC} '+SORT_PIC:E(dk);
  const chip=(dk)=>{ const sel=st&&st.deck===dk; return '<button onclick="sortStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+chipLbl(dk)+'</button>'; };
  if(!st||st.phase==="done"){ h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">'; names.forEach(dk=>{ h+=chip(dk); }); h+='</div>'; }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F9FA} Pick a deck. Drag each card to the bin where it belongs \u{2014} or tap the card, then tap the bin.</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[sortBestKey(st.deck)];
  const binLabel=b=>{ const em=st.kind==="pic"?(SORT_BIN_EMOJI[String(b.label).toLowerCase()]||'\u{1F9FA}')+' ':''; return em+E(b.label); };
  const chips=b=>{ let c='<div class="sort-bin-chips">'; b.ids.forEach(pid=>{ const it=_sortItem(st,pid); if(!it) return;
      if(st.kind==="pic"||(typeof mqlIs==="function"&&mqlIs(it))) c+='<span class="sort-chip sort-chip-pic"><span>'+(_sortPic(it)||'')+'</span></span>';
      else { const p=_sortPlain(it.prompt); c+='<span class="sort-chip" title="'+E(p)+'">'+E(p.length>34?p.slice(0,32)+'\u{2026}':p)+'</span>'; } });
    return c+'</div>'; };
  if(st.phase==="play"){
    const tray=[]; st.turns.forEach((t,ti)=>{ if(!t.done) tray.push(ti); });
    h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px"><div style="display:flex;gap:6px;flex-wrap:wrap">';
    st.turns.forEach((x,ix)=>{ h+='<span style="width:14px;height:14px;border-radius:50%;display:inline-block;'+(x.done?'background:'+(x.first?'#16a34a':'#f59e0b'):st.sel===ix?'background:#fff;border:3px solid '+color:'background:#e7e5e4')+'"></span>'; });
    h+='</div><span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+chipLbl(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
      '<button onclick="sortChangeDeck()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{1F5C2} Change deck</button></span></div>';
    h+='<div style="text-align:center;font-size:16px;font-weight:800;color:#57534e;margin:6px 0 10px">'+(st.shake!==null?'Not that bin \u{2014} try another!':st.sel!==null?'Now tap the bin it belongs in':st.turns.some(t=>t.back&&!t.done)?'These come back for one more sort':'Where does each one belong?')+'</div>';
    
    h+='<div style="display:grid;grid-template-columns:repeat('+(st.kind==="pic"?'3':'2')+',1fr);gap:10px;margin-bottom:16px">';
    tray.forEach(ti=>{ const t=st.turns[ti], it=_sortItem(st,t.pid); if(!it) return;
      h+='<div class="sort-card'+(st.kind==="pic"?' sort-pic':'')+(st.sel===ti?' sort-sel':'')+(st.shake===ti?' sort-shake':'')+'" role="button" aria-label="Card '+(ti+1)+'" onpointerdown="sortDown(event,'+ti+')">'+_sortFace(it,st.kind)+'</div>'; });
    h+='</div>';
    
    h+='<div style="display:grid;grid-template-columns:repeat('+(st.bins.length>=4?'2':st.bins.length)+',1fr);gap:10px">';
    st.bins.forEach((b,bi)=>{ h+='<div class="sort-bin'+(st.sel!==null?' sort-ready':'')+(st.lit===bi?' sort-lit':'')+'" data-sortbin="'+bi+'" role="button" aria-label="Bin: '+E(_sortPlain(b.label))+'" onclick="sortBinTap('+bi+')"><div class="sort-bin-label">'+binLabel(b)+'</div>'+chips(b)+'</div>'; });
    h+='</div></div>';
    return h;
  }
  
  h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} All sorted!</div>';
  h+='<div style="display:grid;grid-template-columns:repeat('+(st.bins.length>=4?'2':st.bins.length)+',1fr);gap:8px;margin:12px 0;text-align:left">';
  st.bins.forEach(b=>{ h+='<div class="sort-bin sort-lit" style="cursor:default"><div class="sort-bin-label">'+binLabel(b)+'</div>'+chips(b)+'</div>'; });
  h+='</div>';
  h+='<div style="font-size:17px;font-weight:800;color:#57534e">\u{1F9FA} '+st.first+' of '+st.of+' on the first try'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
  h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap"><button onclick="sortStart(\''+q(st.deck)+'\')" style="padding:12px 24px;border-radius:999px;border:none;background:'+color+';color:#fff;font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">\u{1F501} Play again</button></div>';
  return h+'</div></div>';
}

















let moleState=null;   
let _moleRandom=Math.random;   
const MOLE_WAVES=10, MOLE_MIN=4, MOLE_HOLES=4, MOLE_GAP=450, MOLE_UP=2600, MOLE_BEAT=800;
function _moleItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid,"mole"):[]; }   
function _moleShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_moleRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function _moleRaw(fn){ const had=(typeof _gdRaw!=="undefined")?_gdRaw:null; try{ if(had!==null) _gdRaw=true; return fn(); } finally{ if(had!==null) _gdRaw=had; } }
function moleDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"mole",deck); }
function moleGate(kid){ try{ const s=(typeof masteryData!=="undefined"&&masteryData&&masteryData[(kid||masteryKid)+"_settings"])||{}; return s.gate_tier||"weekly"; }catch(e){ return "weekly"; } }

function moleReady(it,kid){ if(!it||it.status!=="active") return false; return (typeof mastTierAtLeast==="function")?mastTierAtLeast(it.tier,moleGate(kid)):true; }
function _moleWhichPool(items,kid){ return _moleRaw(()=>whichPool(items,WHICH_MIX,kid)); }
function _moleModes(items,kid){ return _moleRaw(()=>whichDeckModes(items,kid)); }

function _moleName(it,mode){ return mode==="answer"?_whichNorm(_whichBack(it)):String(it&&it.prompt||"").trim().toLowerCase(); }

function moleTiles(it,pool,mode){
  const seen={}; seen[_moleName(it,mode)]=1;
  const lures=_moleShuffle((pool||[]).filter(x=>x&&x.id!==it.id&&x.subject===it.subject)).filter(x=>{ const n=_moleName(x,mode); if(!n||seen[n]) return false; seen[n]=1; return true; }).slice(0,MOLE_HOLES-1);
  if(lures.length<2) return null;
  return _moleShuffle([it.id].concat(lures.map(x=>x.id)));
}

function molePool(items,deck,kid){
  kid=kid||masteryKid;
  const all=_moleWhichPool(items,kid), modes=_moleModes(items,kid);
  return all.filter(i=>(deck===WHICH_MIX||(i.subject||"Other")===deck)&&moleReady(i,kid)&&!!moleTiles(i,all,modes[i.subject||"Other"]));
}
function moleDecks(items,kid){
  kid=kid||masteryKid;
  const n={}; molePool(items,WHICH_MIX,kid).forEach(i=>{ const d=i.subject||"Other"; n[d]=(n[d]||0)+1; });
  return Object.keys(n).filter(d=>n[d]>=MOLE_MIN&&moleDeckOn(kid,d)).sort();
}
function _moleSay(st,t){
  t=t||(st&&st.turns[st.i]); if(!st||!t) return;
  const it=_moleItems(st.kid).find(x=>x&&x.id===t.pid);
  if(it&&it.prompt&&!(t.mode==="answer"&&whichSilent(it))&&(typeof mastView==="undefined"||mastView==="mole")) try{ mastSpeak(_matchPlain(it.prompt)); }catch(e){} 
}
function moleSayAgain(){ const st=moleState; if(st&&st.phase==="play") _moleSay(st); }
function moleStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const items=_moleItems(), mix=deck===WHICH_MIX, modes=_moleModes(items), ok=moleDecks(items), all=_moleWhichPool(items,masteryKid);
  const pool=molePool(items,deck).filter(i=>ok.indexOf(i.subject||"Other")>=0);
  if(pool.length<MOLE_MIN||(!mix&&!moleDeckOn(masteryKid,deck))){ moleState=null; _mastRe(); return; }   
  const picks=_moleShuffle(pool.slice()).slice(0,MOLE_WAVES), turns=[];
  picks.forEach(it=>{ const mode=modes[it.subject||"Other"], tiles=moleTiles(it,all,mode); if(tiles) turns.push({pid:it.id,mode:mode,tiles:tiles,up:{},wrong:{},done:false,first:false,back:false,hold:false}); });
  moleState={kid:masteryKid,deck:deck,mix:mix,game:"mole",t0:Date.now(),turns:turns,i:0,seq:0,lock:false,grow:null,phase:turns.length?"play":"done",first:0,of:turns.length,isPB:false,prevBest:null,returned:{}};
  _moleWave(moleState);
  _mastRe();
}
function moleChangeDeck(){ moleState=null; _mastRe(); }   

function _moleWave(st){
  const t=st.turns[st.i]; if(!t) return;
  const seq=++st.seq; st.lock=false; st.grow=null;
  _moleSay(st,t);
  t.tiles.forEach((pid,slot)=>{
    setTimeout(()=>{ if(moleState!==st||st.seq!==seq||t.done) return; t.up[slot]=1; _mastRe();
      setTimeout(()=>{ if(moleState!==st||st.seq!==seq||t.done||t.hold) return; _moleHide(st,t,slot); },MOLE_UP); },slot*MOLE_GAP);
  });
}
function _moleHide(st,t,slot){
  delete t.up[slot];
  if(t.tiles[slot]===t.pid&&!t.wrong.late){   
    t.wrong.late=1; _moleHold(st,t); return;
  }
  _mastRe();
}

function _moleHold(st,t){
  try{ matchBonk(); }catch(e){}
  t.hold=true; t.up={}; t.up[t.tiles.indexOf(t.pid)]=1;
  _mastRe(); _moleSay(st,t);
}
function moleTap(slot){
  const st=moleState; if(!st||st.phase!=="play"||st.lock) return;
  const t=st.turns[st.i]; if(!t||t.done||!t.up[slot]) return;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  const pid=t.tiles[slot];
  if(pid!==t.pid){ t.wrong[pid]=1; _moleHold(st,t); return; }
  t.done=true; t.first=!Object.keys(t.wrong).length;
  if(!t.back&&t.first) st.first++;
  
  if(!t.first&&!t.back&&!st.returned[t.pid]){
    st.returned[t.pid]=1;
    const it=_moleItems(st.kid).find(x=>x&&x.id===t.pid), tiles=it?moleTiles(it,_moleWhichPool(_moleItems(st.kid),st.kid),t.mode):null;
    if(tiles) st.turns.push({pid:t.pid,mode:t.mode,tiles:tiles,up:{},wrong:{},done:false,first:false,back:true,hold:false});
  }
  try{ matchDing(); }catch(e){}
  st.grow=slot; st.lock=true; const seq=++st.seq;
  _mastRe();
  setTimeout(()=>{ if(moleState===st&&st.lock&&st.seq===seq) moleNext(st); },MOLE_BEAT);
}
function moleNext(st){
  st=st||moleState; if(!st||st!==moleState) return;
  st.lock=false; st.grow=null; st.i++;
  if(st.i>=st.turns.length){ moleFinish(st); _mastRe(); return; }
  _moleWave(st); _mastRe();
}
function moleBestKey(deck){ return deck+" \u{00B7} mole"; }
function moleFinish(st){
  st.phase="done"; st.lock=false;
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=moleBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  try{ if(st.of>0&&st.first===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F439} You got them all!",{noSong:true}); }catch(e){}
}

function moleResume(){
  const st=moleState; if(!st||st.phase!=="play") return;
  if(st.lock){ st.lock=false; st.grow=null; st.i++; if(st.i>=st.turns.length){ moleFinish(st); return; } }
  const t=st.turns[st.i]; if(!t||t.done) return;
  st.seq++; t.hold=true; t.up={}; t.tiles.forEach((p,slot)=>{ if(!t.wrong[p]) t.up[slot]=1; });
  _moleSay(st,t);
}
const MOLE_CSS='<style>.mole-hole{position:relative;aspect-ratio:1;border-radius:50%;background:radial-gradient(ellipse at 50% 70%,#8b6b47 0,#a98b66 55%,#d9cbb3 100%);overflow:hidden;-webkit-tap-highlight-color:transparent}'+
  '.mole{position:absolute;left:8%;right:8%;top:8%;bottom:8%;border-radius:22px;border:3px solid #e2ddd6;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;transform:translateY(115%);transition:transform .22s ease-out}'+
  '.mole.mole-up{transform:none}.mole.mole-held{border-color:#16a34a;box-shadow:0 0 0 5px #bbf7d0}.mole.mole-grow{transform:scale(1.08);border-color:#16a34a;background:#f0fdf4}'+
  '.mole .mole-vis{transform:scale(1.1);pointer-events:none}@media(min-width:560px){.mole .mole-vis{transform:scale(1.6)}}'+
  '.mole .mole-ans{padding:6px;text-align:center;font-weight:800;color:#292524;font-family:\'Fraunces\',serif;line-height:1.1;overflow-wrap:anywhere;pointer-events:none}</style>';
function buildMoleHtml(color){
  if(typeof tileFitSoon==="function") tileFitSoon();   
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=MOLE_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_moleItems(), decks=moleDecks(items);
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Whack-a-mole yet \u{2014} it plays cards that have reached the gate level (the Sprint rule), '+MOLE_MIN+' or more in a deck.</div></div>'; return h; }
  const st=moleState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="moleStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,esc(dk)); });
    if(decks.length>1) h+=chip(WHICH_MIX,"\u{1F3B2} "+WHICH_MIX);
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F439} Pick a deck. The answers pop up \u{2014} tap the right one before it hides!</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[moleBestKey(st.deck)];
  if(st.phase==="play"){
    const t=st.turns[st.i], tIt=t?items.find(x=>x&&x.id===t.pid):null, ans=!!(t&&t.mode==="answer"), mute=ans&&whichSilent(tIt), missed=!!(t&&Object.keys(t.wrong).length);
    if(typeof gameCardShown==="function") gameCardShown(t);   
    h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px"><div style="display:flex;gap:6px;flex-wrap:wrap">';
    st.turns.forEach((x,ix)=>{ const cur=ix===st.i; h+='<span style="width:14px;height:14px;border-radius:50%;display:inline-block;'+(x.done?'background:'+(x.first?'#16a34a':'#f59e0b'):cur?'background:#fff;border:3px solid '+color:'background:#e7e5e4')+'"></span>'; });
    h+='</div><span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
      '<button onclick="moleChangeDeck()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{1F5C2} Change deck</button></span></div>';
    if(ans){
      const fr=_matchPlain(tIt&&tIt.prompt);
      h+='<div style="display:flex;align-items:center;justify-content:center;gap:14px;margin:12px 0 8px;flex-wrap:wrap"><div style="font-family:\'Fraunces\',serif;font-size:'+(fr.length<=8?'52px':fr.length<=18?'38px':'28px')+';font-weight:800;color:#292524;text-align:center;line-height:1.1">'+esc(fr)+'</div>';
      if(!mute) h+='<button onclick="moleSayAgain()" aria-label="Hear it again" style="width:56px;height:56px;flex:none;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:26px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">\u{1F50A}</button>';
      h+='</div>';
    } else {
      h+='<div style="display:flex;justify-content:center;margin:10px 0 6px"><button onclick="moleSayAgain()" aria-label="Hear it again" style="width:84px;height:84px;border-radius:50%;border:4px solid '+color+';background:#fff;color:'+color+';font-size:40px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">\u{1F50A}</button></div>';
    }
    h+='<div style="text-align:center;font-size:17px;font-weight:800;color:#57534e;margin-bottom:12px">'+(missed?(t.hold?'Here it is \u{2014} tap it!':'Almost \u{2014} try again!'):(ans?'Tap the answer before it hides!':'Tap the one you hear before it hides!'))+'</div>';
    h+='<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:14px;max-width:460px;margin:0 auto">';
    (t?t.tiles:[]).forEach((pid,slot)=>{
      const it=items.find(x=>x&&x.id===pid), up=!!t.up[slot], held=up&&t.hold&&pid===t.pid, grow=st.grow===slot;
      let inner;
      if(ans){ const bk=_whichBack(it); inner='<span class="mole-ans tf" style="font-size:'+(bk.length<=3?'clamp(30px,9vw,56px)':bk.length<=7?'clamp(22px,6vw,38px)':bk.length<=13?'clamp(16px,4.2vw,26px)':'clamp(13px,3.4vw,20px)')+'">'+esc(bk)+'</span>'; }
      else inner='<span class="mole-vis">'+(_smTileVis(it)||'')+'</span>';
      h+='<div class="mole-hole"><div class="mole'+(up?' mole-up':'')+(held?' mole-held':'')+(grow?' mole-grow':'')+'" role="button" aria-label="Mole '+(slot+1)+'"'+(up&&!st.lock?' onclick="moleTap('+slot+')"':'')+'>'+inner+'</div></div>';
    });
    h+='</div></div>';
    return h;
  }
  
  h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} You got them all!</div>';
  h+='<div style="font-size:17px;font-weight:800;color:#57534e;margin-top:10px">\u{1F439} '+st.first+' of '+st.of+' on the first tap'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
  h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">';
  h+='<button onclick="moleStart(\''+q(st.deck)+'\')" style="padding:12px 24px;border-radius:999px;border:none;background:'+color+';color:#fff;font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">\u{1F501} Play again</button>';
  if(decks.length>1&&!st.mix) h+='<button onclick="moleStart(\''+q(WHICH_MIX)+'\')" style="padding:12px 24px;border-radius:999px;border:2px solid '+color+';background:#fff;color:'+color+';font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">\u{1F3B2} '+WHICH_MIX+'</button>';
  return h+'</div></div></div>';
}



















let jeopState=null;   
let jeopPickDecks=null;   
let _jpRandom=Math.random;   
const JP_COLS=5, JP_ROWS=5, JP_MIN=3, JP_TRIES=2, JP_BEAT=900;
const JP_NUM=/^[-+]?\d+([.,]\d+)?$/;
function _jpItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid,"jeop"):[]; }   
function _jpShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_jpRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function _jpRaw(fn){ const had=(typeof _gdRaw!=="undefined")?_gdRaw:null; try{ if(had!==null) _gdRaw=true; return fn(); } finally{ if(had!==null) _gdRaw=had; } }
function jeopDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"jeop",deck); }
function _jpWhichPool(items,kid){ return _jpRaw(()=>whichPool(items,WHICH_MIX,kid)); }
function _jpModes(items,kid){ return _jpRaw(()=>whichDeckModes(items,kid)); }
function _jpIt(st,pid){ return _jpItems(st.kid).find(x=>x&&x.id===pid)||null; }
function jeopName(it){ return _matchPlain(it&&it.prompt); }

function jeopDecks(items,kid){
  kid=kid||masteryKid;
  const n={}; _jpWhichPool(items,kid).forEach(i=>{ const d=i.subject||"Other"; n[d]=(n[d]||0)+1; });
  return Object.keys(n).filter(d=>n[d]>=JP_MIN&&jeopDeckOn(kid,d)).sort();
}

function jeopKind(it,mode){ if(mode!=="answer") return "say"; return JP_NUM.test(String(_whichBack(it)).trim())?"type":"pick"; }

function jeopColumn(cards,rows,order){
  order=order||((typeof MAST_TIER_ORDER!=="undefined"&&MAST_TIER_ORDER)||["daily","every_other_day","every_third_day","weekly","bi_weekly","monthly","learned","graduated"]);
  const sorted=_jpShuffle(cards.slice()).sort((a,b)=>order.indexOf(b.tier||"daily")-order.indexOf(a.tier||"daily"));
  const n=sorted.length, out=[];
  for(let r=0;r<rows;r++) out.push(sorted[Math.min(n-1,Math.floor((r+0.5)/rows*n))]);
  return out;
}

function jeopDecksOn(decks){ const on=(jeopPickDecks&&jeopPickDecks.length)?decks.filter(d=>jeopPickDecks.indexOf(d)>=0):decks.slice(0,JP_COLS); return on.length?on:decks.slice(0,JP_COLS); }
function jeopToggle(deck){
  const decks=jeopDecks(_jpItems()), on=jeopDecksOn(decks), i=on.indexOf(deck);
  if(i>=0){ if(on.length>1) on.splice(i,1); } else if(on.length<JP_COLS) on.push(deck);
  jeopPickDecks=on.slice(); _mastRe();
}
function jeopBoardName(decks){ return decks.length===1?decks[0]:(decks.length+" decks"); }
function jeopStart(){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const items=_jpItems(), modes=_jpModes(items), pool=_jpWhichPool(items,masteryKid), ok=jeopDecks(items), decks=jeopDecksOn(ok).filter(d=>ok.indexOf(d)>=0);
  if(!decks.length){ jeopState=null; _mastRe(); return; }
  const byDeck={}; decks.forEach(d=>{ byDeck[d]=pool.filter(i=>(i.subject||"Other")===d); });
  const rows=Math.max(1,Math.min(JP_ROWS,Math.min.apply(null,decks.map(d=>byDeck[d].length))));
  const cells=[];
  decks.forEach((d,col)=>{ jeopColumn(byDeck[d],rows).forEach((it,row)=>{ cells.push({col:col,row:row,pid:it.id,act:jeopKind(it,modes[d]),done:false,first:false,fail:false}); }); });
  jeopState={kid:masteryKid,deck:jeopBoardName(decks),decks:decks,mix:decks.length>1,game:"jeop",t0:Date.now(),rows:rows,cells:cells,open:null,turns:[],phase:"play",backs:null,first:0,of:cells.length,isPB:false,prevBest:null,lock:false,seq:0,msg:"Pick a square!",say:""};
  if(typeof jpMoneyStart==="function") jpMoneyStart(jeopState);   
  if(typeof jpJudgeStart==="function") jpJudgeStart(jeopState);   
  _mastRe();
}
function jeopStop(){ jeopState=null; _mastRe(); }   
function _jpSay(st,text){ st.say=text||""; if(!text||(typeof mastView!=="undefined"&&mastView!=="jeop")) return; try{ mastSpeak(text); }catch(e){} }
function jeopSayAgain(){ const st=jeopState; if(st&&st.say) try{ mastSpeak(st.say); }catch(e){} }

function _jpLures(st,pid){
  const it=_jpIt(st,pid); if(!it) return [];
  const own=_whichBack(it), seen={}; seen[_whichNorm(own)]=1;
  const more=_jpShuffle(_jpWhichPool(_jpItems(st.kid),st.kid).filter(x=>x.id!==pid&&(x.subject||"Other")===(it.subject||"Other"))).map(x=>_whichBack(x)).filter(b=>b&&!seen[_whichNorm(b)]&&(seen[_whichNorm(b)]=1)).slice(0,2);
  return _jpShuffle([own].concat(more));
}

function _jpOpen(st,ci,pid,act,back){
  const t={pid:pid,act:act,done:false,first:false,wrong:{},tries:0,fail:false,back:!!back}; st.turns.push(t);
  if(act==="pick") t.opts=_jpLures(st,pid);
  if(act==="type") t.typed="";
  st.open={ci:ci,t:st.turns.length-1};
  const it=_jpIt(st,pid), lead=back?"One more time. ":"";
  st.msg=lead+(act==="say"?"Say it out loud, then tap \u{1F5E3}":act==="type"?"Type the answer.":"Tap the answer.");
  if(act==="say") _jpSay(st,lead+"What is it?"); else _jpSay(st,lead+(it&&!whichSilent(it)?jeopName(it):""));   
  if(st.money&&typeof jpJudgeOpen==="function") jpJudgeOpen(st,t);   
}
function jeopPickCell(ci){
  const st=jeopState; if(!st||st.phase!=="play"||st.lock||st.open||st.bet) return;   
  const c=st.cells[ci]; if(!c||c.done) return;
  if(st.money&&typeof jpMoneyPick==="function"&&jpMoneyPick(st,ci)){ _mastRe(); return; }   
  _jpOpen(st,ci,c.pid,c.act,false); _mastRe();
}
function _jpTurn(st,act){ if(!st||st.lock||st.phase==="done"||!st.open) return null;
   const t=st.turns[st.open.t]; return (t&&t.act===act&&!t.done)?t:null; }
function jeopSaid(){   
  const st=jeopState, t=_jpTurn(st,"say"); if(!t) return;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(t.judge&&typeof jpJudgeSaid==="function"){ jpJudgeSaid(st,t); return; }   
  t.done=true; t.first=true;
  if(st.money&&typeof jpMoneyAnswer==="function") jpMoneyAnswer(st,t);   
  _jpSettle(st,t,"",jeopName(_jpIt(st,t.pid))); _mastRe();   
}
function jeopKey(ch){   
  const st=jeopState, t=_jpTurn(st,"type"); if(!t) return;
  if(ch==="back") t.typed=t.typed.slice(0,-1); else if(t.typed.length<6) t.typed+=ch;
  _mastRe();
}
function _jpAnsOk(act,given,back){ if(act==="pick") return String(given)===String(back); return (typeof mstTypeAnsOk==="function")?mstTypeAnsOk(given,back):Number(String(given).replace(",","."))===Number(String(back).replace(",",".")); }

function jeopJudge(t,given,back){
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(_jpAnsOk(t.act,given,back)){ t.done=true; t.first=t.tries===0; return "right"; }
  t.tries++; t.wrong[t.act==="pick"?String(given):String(t.tries)]=1; t.typed="";
  if(t.tries>=JP_TRIES){ t.done=true; t.first=false; t.fail=true; return "fail"; }
  return "again";
}
function jeopCheck(){
  const st=jeopState, t=_jpTurn(st,"type"); if(!t||!t.typed) return;
  _jpAfter(st,t,jeopJudge(t,t.typed,_whichBack(_jpIt(st,t.pid))));
}
function jeopPickTap(i){
  const st=jeopState, t=_jpTurn(st,"pick"); if(!t||!t.opts||t.opts[i]==null||t.wrong[t.opts[i]]) return;
  _jpAfter(st,t,jeopJudge(t,t.opts[i],_whichBack(_jpIt(st,t.pid))));
}
function _jpAfter(st,t,r){
  if(st.money&&typeof jpMoneyAnswer==="function") jpMoneyAnswer(st,t);   
  if(r==="again"){ try{ matchBonk(); }catch(e){} st.msg=(st.money&&typeof jpMoneyMsg==="function"&&jpMoneyMsg(st,t,r))||"Almost \u2014 try again!"; _mastRe(); return; }   
  if(r==="fail") try{ matchBonk(); }catch(e){}
  _jpSettle(st,t,r==="fail"?((st.money&&typeof jpMoneyMsg==="function"&&jpMoneyMsg(st,t,r))||"We\u2019ll come back to that one."):""); _mastRe();
}

function _jpSettle(st,t,lead,spoken){
  const o=st.open, c=(o&&o.ci!=null)?st.cells[o.ci]:null;
  if(c){ c.done=true; c.first=t.first; c.fail=t.fail; if(t.first) st.first++; }
  if(!t.fail) try{ matchDing(); }catch(e){}
  st.msg=lead||(t.first?"That\u2019s it!":"Okay \u2014 next one.");
  if(!lead&&st.money&&typeof jpMoneyMsg==="function") st.msg=jpMoneyMsg(st,t,"settle")||st.msg;   
  const pre=spoken?spoken+". ":(lead?lead+" ":"");
  if(t.first) _jpSay(st,pre+"That\u2019s it!"); else _jpSay(st,lead||"Next one.");
  st.lock=true; const seq=++st.seq;
  setTimeout(()=>{ if(jeopState===st&&st.lock&&st.seq===seq) jeopNext(st); },JP_BEAT);
}
function jeopNext(st){
  st=st||jeopState; if(!st||st!==jeopState) return;
  st.lock=false; st.open=null;
  if(st.phase==="back"){ _jpBackNext(st); _mastRe(); return; }
  if(st.cells.every(c=>c.done)){ _jpEnd(st); _mastRe(); return; }
  st.msg="Pick a square!"; st.say=""; _mastRe();
}

function _jpEnd(st){
  if(st.money&&typeof jpMoneyRoundEnd==="function"&&jpMoneyRoundEnd(st)) return;   
  st.phase="back";
  const seen={}, backs=[];
  st.turns.forEach(t=>{ if(t.back||seen[t.pid]) return; if(Object.keys(t.wrong).length||t.fail){ seen[t.pid]=1; backs.push({pid:t.pid,act:t.act}); } });
  st.backs=backs;
  if(!backs.length) return _jpFinish(st);
  st.msg="The board is clear! Let\u2019s look at a few again."; _jpSay(st,"The board is clear! Let's look at a few again.");
  st.lock=true; const seq=++st.seq; setTimeout(()=>{ if(jeopState===st&&st.lock&&st.seq===seq) jeopNext(st); },JP_BEAT*2);
}
function _jpBackNext(st){
  const b=st.backs&&st.backs.shift();
  if(!b) return _jpFinish(st);
  _jpOpen(st,null,b.pid,b.act,true);
}
function jeopBestKey(deck){ return deck+" \u{00B7} jeop"; }
function _jpFinish(st){
  st.phase="done"; st.open=null; st.lock=false;
  const kid=st.kid||masteryKid;   
  if(st.money&&typeof jpMoneyFinish==="function") return jpMoneyFinish(st,kid);   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=jeopBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  st.msg="The board is clear!"; st.say="";
  try{ if(st.of>0&&st.first===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F4FA} You cleared the board!",{noSong:true}); }catch(e){}
}

function jeopResume(){
  const st=jeopState; if(!st||st.phase==="done") return;
  if(st.jr&&typeof jeoRoundClear==="function") jeoRoundClear(st);   
  if(st.lock){ st.lock=false; st.open=null; if(st.phase==="back") _jpBackNext(st); else if(st.cells.every(c=>c.done)) _jpEnd(st); else { st.msg="Pick a square!"; st.say=""; } return; }
  if(st.say&&(typeof mastView==="undefined"||mastView==="jeop")) try{ mastSpeak(st.say); }catch(e){}
}

const JP_CSS='<style>.jp-grid{display:grid;gap:6px}.jp-head{font-size:11px;font-weight:800;color:#57534e;text-align:center;padding:4px 2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:\'DM Sans\',sans-serif}'+
  '.jp-cell{min-height:48px;border-radius:12px;border:2px solid #1e3a8a;background:#1d4ed8;color:#fde68a;font-size:13px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif;letter-spacing:.02em;-webkit-tap-highlight-color:transparent}'+
  '.jp-cell[disabled]{cursor:default}.jp-cell.jp-ok{background:#f0fdf4;border-color:#16a34a;color:#15803d;font-size:20px}.jp-cell.jp-miss{background:#fffbeb;border-color:#f59e0b;color:#b45309;font-size:20px}'+
  '.jp-card{width:150px;height:160px;border-radius:14px;border:3px solid #a78bfa;background:#f5f3ff;display:flex;align-items:center;justify-content:center;overflow:hidden;margin:0 auto}.jp-card .jp-vis{pointer-events:none;transform:scale(1.5)}.jp-card .jp-txt{pointer-events:none;font-family:\'Fraunces\',serif;font-weight:800;font-size:34px;line-height:1.1;color:#292524;text-align:center;padding:6px;overflow-wrap:anywhere}'+
  '.jp-btn{padding:12px 22px;border-radius:999px;border:none;font-size:16px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif;-webkit-tap-highlight-color:transparent}.jp-btn[disabled],.jp-key[disabled],.jp-opt[disabled]{opacity:.45;cursor:default}'+
  '.jp-key{width:64px;height:56px;border-radius:14px;border:2px solid #e2ddd6;background:#fff;font-family:\'Fraunces\',serif;font-size:26px;font-weight:800;color:#292524;cursor:pointer}'+
  '.jp-opt{min-width:96px;padding:14px 18px;border-radius:16px;border:3px solid #e2ddd6;background:#fff;font-family:\'Fraunces\',serif;font-size:24px;font-weight:800;color:#292524;cursor:pointer;overflow-wrap:anywhere}.jp-opt.jp-wrong{opacity:.28;filter:grayscale(1);cursor:default}'+
  '.jp-chip{padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid #e2ddd6;background:#fff;color:#57534e;cursor:pointer;font-family:\'DM Sans\',sans-serif}</style>';
function _jpStars(r){ let s=""; for(let i=0;i<=r;i++) s+="\u2605"; return s; }
function _jpCardVis(st,pid,act){
  const it=_jpIt(st,pid); if(!it) return '';
  if(act==="say"){ const v=_smTileVis(it); if(v) return '<span class="jp-vis">'+v+'</span>'; }
  return '<span class="jp-txt tf">'+esc(jeopName(it))+'</span>';   
}
function buildJeopHtml(color){
  if(typeof tileFitSoon==="function") tileFitSoon();   
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=JP_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_jpItems(), decks=jeopDecks(items);
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Jeopardy yet \u{2014} it needs '+JP_MIN+' or more cards with a picture (or a short answer on the back).</div></div>'; return h; }
  const st=jeopState;
  if(!st||st.phase==="done"){
    const on=jeopDecksOn(decks);
    h+='<div style="font-size:13px;font-weight:700;color:var(--muted);margin:10px 0 6px">Which decks go on the board? (up to '+JP_COLS+')</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">';
    decks.forEach(dk=>{ const sel=on.indexOf(dk)>=0; h+='<button class="jp-chip" onclick="jeopToggle(\''+q(dk)+'\')" aria-pressed="'+sel+'" style="'+(sel?'border-color:'+color+';background:'+color+';color:#fff':'')+'">'+esc(dk)+'</button>'; });
    h+='</div>';
    h+='<div style="display:flex;justify-content:center;margin:6px 0 14px"><button class="jp-btn" onclick="jeopStart()" style="background:'+color+';color:#fff;font-size:18px;padding:16px 32px">\u{1F4FA} '+(st?'Play again':'Build the board')+'</button></div>';
    if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e;text-align:center">'+((typeof jpMoneyIntro==="function"&&jpMoneyIntro(masteryKid))||'Pick any square. \u2605 is a card you know well, \u2605\u2605\u2605\u2605\u2605 one you\u2019re still learning. Answer it to clear it!')+'</div></div>'; return h; }   
  }
  const s=masteryData[st.kid+"_settings"]||{}, best=(st.money&&typeof jpMoneyBest==="function")?jpMoneyBest(st):(s.match_best||{})[jeopBestKey(st.deck)];   
  if(st.phase==="done"){
    if(st.money&&typeof jpMoneyFinishHtml==="function") return h+jpMoneyFinishHtml(st)+'</div>';   
    h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
    h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} You cleared the board!</div>';
    h+='<div style="font-size:17px;font-weight:800;color:#57534e;margin-top:10px">\u{1F4FA} '+st.first+' of '+st.of+' on the first try'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
    return h+'</div></div>';
  }
  
  h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px;flex-wrap:wrap"><span style="font-size:13px;font-weight:800;color:#57534e">'+st.cells.filter(c=>c.done).length+' of '+st.cells.length+' cleared</span>';
  h+='<span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
    '<button onclick="jeopStop()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{21A9} Stop</button></span></div>';
  if(st.money&&typeof jpMoneyBarHtml==="function") h+=jpMoneyBarHtml(st);   
  if(st.jr&&typeof jeoRoundHtml==="function") h+=jeoRoundHtml(st);   
  h+='<div style="display:flex;align-items:center;gap:10px;margin:10px 0 12px;padding:12px 14px;border-radius:18px;background:#eff6ff;border:2px solid #bfdbfe"><span style="font-size:28px;line-height:1">\u{1F4FA}</span><span style="flex:1;font-size:17px;font-weight:800;color:#1e3a8a">'+esc(st.msg)+'</span>'+
    (st.say?'<button onclick="jeopSayAgain()" aria-label="Hear it again" style="width:56px;height:56px;flex:none;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:26px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">\u{1F50A}</button>':'')+'</div>';
  const o=st.open, t=o?st.turns[o.t]:null, lock=st.lock;
  if(typeof gameCardShown==="function") gameCardShown(t);   
  if(st.bet&&typeof jpMoneyBetHtml==="function") h+=jpMoneyBetHtml(st,color);   
  if(t&&!t.done||t&&lock){
    h+='<div style="margin:6px 0 12px"><span class="jp-card">'+_jpCardVis(st,t.pid,t.act)+'</span></div>';
    if(t.act==="say"&&t.judge&&typeof jpJudgeHtml==="function") h+=jpJudgeHtml(st,t,color,lock);   
    else if(t.act==="say") h+='<div style="display:flex;justify-content:center"><button class="jp-btn" onclick="jeopSaid()"'+(lock||t.done?' disabled':'')+' style="background:'+color+';color:#fff;font-size:20px;padding:18px 34px">\u{1F5E3} I said it</button></div>';
    else if(t.act==="type"){
      h+='<div style="display:flex;justify-content:center;margin-bottom:10px"><span style="min-width:120px;height:56px;border-radius:14px;border:3px solid '+color+';background:#fff;font-family:\'Fraunces\',serif;font-size:30px;font-weight:800;color:#292524;display:inline-flex;align-items:center;justify-content:center;padding:0 14px">'+esc(t.typed||"")+'</span></div>';
      h+='<div style="display:grid;grid-template-columns:repeat(3,64px);gap:8px;justify-content:center">';
      ["1","2","3","4","5","6","7","8","9","back","0","ok"].concat(typeof typeKeysPadFor==="function"?typeKeysPadFor(st):[]).forEach(k=>{ if(k==="back") h+='<button class="jp-key" onclick="jeopKey(\'back\')"'+(lock?' disabled':'')+' aria-label="Erase">\u{232B}</button>'; else if(k==="ok") h+='<button class="jp-key" onclick="jeopCheck()"'+(lock||!t.typed?' disabled':'')+' style="background:'+color+';color:#fff;border-color:transparent" aria-label="Check">\u{2714}</button>'; else h+='<button class="jp-key" onclick="jeopKey(\''+k+'\')"'+(lock?' disabled':'')+'>'+k+'</button>'; });
      h+='</div>';
    } else {
      h+='<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">';
      (t.opts||[]).forEach((op,i)=>{ const w=!!t.wrong[op]; h+='<button class="tf jp-opt'+(w?' jp-wrong':'')+'" onclick="jeopPickTap('+i+')"'+(w||lock||t.done?' disabled':'')+'>'+esc(op)+'</button>'; });
      h+='</div>';
    }
  }
  if(st.phase==="play"&&!(st.money&&st.round===3)){   
    const cols=st.decks.length;
    h+='<div class="jp-grid" style="grid-template-columns:repeat('+cols+',1fr);margin-top:14px">';
    st.decks.forEach(d=>{ h+='<div class="jp-head" title="'+esc(d)+'">'+esc(d)+'</div>'; });
    for(let r=0;r<st.rows;r++){ for(let c=0;c<cols;c++){ const ci=st.cells.findIndex(x=>x.col===c&&x.row===r), cell=st.cells[ci];
      if(!cell){ h+='<div></div>'; continue; }
      const openNow=o&&o.ci===ci||st.bet&&st.bet.ci===ci, can=!cell.done&&!o&&!lock&&!st.bet, lab=(st.money&&typeof jpMoneyCell==="function")?jpMoneyCell(st,r):_jpStars(r);   
      h+='<button class="jp-cell'+(cell.done?(cell.first?' jp-ok':' jp-miss'):'')+'"'+(can?' onclick="jeopPickCell('+ci+')"':' disabled')+' aria-label="'+esc(st.decks[c])+' '+lab+(cell.done?(cell.first?' done':' missed'):'')+'"'+(openNow?' style="box-shadow:0 0 0 4px #fde68a"':'')+'>'+(cell.done?(cell.first?'\u2713':'\u25D0'):lab)+'</button>'; } }
    h+='</div>';
  }
  return h+'</div>';
}
















let teachState=null;   
let _teachRandom=Math.random;   
const TEACH_N=6, TEACH_MIN=3;
function _teachItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid,"teach"):[]; }   
function _teachShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_teachRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function teachDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"teach",deck); }
function teachFront(it){ return _matchPlain(it&&it.prompt); }
function teachBack(it,kid){ try{ return _matchPlain((typeof owRuleBack==="function")?owRuleBack(kid||masteryKid,it):(it&&it.answer)); }catch(e){ return _matchPlain(it&&it.answer); } }   

function teachPool(items,deck,kid){
  kid=kid||masteryKid;
  return (items||[]).filter(i=>{
    if(!i||(i.status!=="active"&&i.status!=="introduction")||i.dir==="prod") return false;
    if(!teachFront(i)||_whichLeftOut(i,kid)) return false;
    if(typeof cpceHidItem==="function"&&cpceHidItem(kid,i)) return false;   
    if(typeof cpSecOffItem==="function"&&cpSecOffItem(kid,i)) return false;   
    if(deck!==WHICH_MIX&&(i.subject||"Other")!==deck) return false;
    return true;
  });
}
function teachDecks(items,kid){
  kid=kid||masteryKid;
  const n={}; teachPool(items,WHICH_MIX,kid).forEach(i=>{ const d=i.subject||"Other"; n[d]=(n[d]||0)+1; });
  return Object.keys(n).filter(d=>n[d]>=TEACH_MIN&&teachDeckOn(kid,d)).sort();
}
function teachStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const items=_teachItems(), mix=deck===WHICH_MIX, ok=teachDecks(items);
  const pool=teachPool(items,deck).filter(i=>ok.indexOf(i.subject||"Other")>=0);
  if(pool.length<TEACH_MIN||(!mix&&!teachDeckOn(masteryKid,deck))){ teachState=null; _mastRe(); return; }   
  const picks=_teachShuffle(pool.slice()).slice(0,TEACH_N);
  teachState={kid:masteryKid,deck:deck,mix:mix,game:"teach",t0:Date.now(),turns:picks.map(it=>({pid:it.id,shown:false,done:false,first:false,wrong:{},back:false})),i:0,phase:"play",first:0,of:picks.length,isPB:false,prevBest:null,returned:{}};
  _mastRe();
}
function teachChangeDeck(){ teachState=null; _mastRe(); }   
function teachShow(){ const st=teachState, t=st&&st.turns[st.i]; if(!st||st.phase!=="play"||!t||t.done) return; if(typeof gameCardAnswered==="function") gameCardAnswered(t); t.shown=true; _mastRe(); }   
function teachSay(){ const st=teachState, t=st&&st.turns[st.i]; if(!st||!t) return; const it=_teachItems(st.kid).find(x=>x&&x.id===t.pid); if(it&&!whichSilent(it)) try{ mastSpeak(teachFront(it)); }catch(e){} }

function teachVerdict(got){
  const st=teachState; if(!st||st.phase!=="play") return;
  const t=st.turns[st.i]; if(!t||t.done||!t.shown) return;   
  t.done=true;
  if(got){ t.first=!Object.keys(t.wrong).length; if(!t.back&&t.first) st.first++; try{ matchDing(); }catch(e){} }
  else { t.wrong.again=1; t.first=false; if(!t.back&&!st.returned[t.pid]){ st.returned[t.pid]=1; st.turns.push({pid:t.pid,shown:false,done:false,first:false,wrong:{},back:true}); } }
  st.i++;
  if(st.i>=st.turns.length) teachFinish(st);
  _mastRe();
}
function teachBestKey(deck){ return deck+" \u{00B7} teach"; }
function teachFinish(st){
  st.phase="done";
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=teachBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  try{ if(st.of>0&&st.first===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F393} You taught them all!",{noSong:true}); }catch(e){}
}
function teachResume(){}   
const TEACH_CSS='<style>.teach-card{border-radius:22px;border:3px solid #c4b5fd;background:#f5f3ff;padding:18px 16px;text-align:center}.teach-front{font-family:\'Fraunces\',serif;font-weight:800;color:#292524;line-height:1.15;overflow-wrap:anywhere}'+
  '.teach-back{margin-top:14px;padding:12px 14px;border-radius:14px;background:#fff;border:2px solid #e2ddd6;font-size:17px;font-weight:700;color:#44403c;line-height:1.35;overflow-wrap:anywhere;text-align:left}'+
  '.teach-btn{padding:14px 22px;border-radius:999px;border:none;font-size:17px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif;-webkit-tap-highlight-color:transparent}</style>';
function buildTeachHtml(color){
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=TEACH_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_teachItems(), decks=teachDecks(items);
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Teach it yet \u{2014} it needs '+TEACH_MIN+' or more cards in a deck.</div></div>'; return h; }
  const st=teachState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="teachStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,esc(dk)); });
    if(decks.length>1) h+=chip(WHICH_MIX,"\u{1F3B2} "+WHICH_MIX);
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F393} Pick a deck, then teach each card to someone \u{2014} in your own words. They tell you if they got it!</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[teachBestKey(st.deck)];
  if(st.phase==="play"){
    const t=st.turns[st.i], it=items.find(x=>x&&x.id===t.pid), fr=teachFront(it), bk=teachBack(it,st.kid), vis=_smTileVis(it,true), silent=whichSilent(it);
    if(typeof gameCardShown==="function") gameCardShown(t);   
    h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px"><div style="display:flex;gap:6px;flex-wrap:wrap">';
    st.turns.forEach((x,ix)=>{ const cur=ix===st.i; h+='<span style="width:14px;height:14px;border-radius:50%;display:inline-block;'+(x.done?'background:'+(x.first?'#16a34a':'#f59e0b'):cur?'background:#fff;border:3px solid '+color:'background:#e7e5e4')+'"></span>'; });
    h+='</div><span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
      '<button onclick="teachChangeDeck()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{1F5C2} Change deck</button></span></div>';
    h+='<div style="text-align:center;font-size:17px;font-weight:800;color:#57534e;margin:10px 0 12px">'+(t.back?'One more time \u{2014} teach it again!':'Teach it: tell them what this is, in your own words.')+'</div>';
    h+='<div class="teach-card">';
    if(vis) h+='<div style="display:flex;justify-content:center;margin-bottom:10px"><span style="display:inline-flex;transform:scale(1.4);margin:16px 0">'+vis+'</span></div>';
    h+='<div style="display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap"><div class="teach-front" style="font-size:'+(fr.length<=8?'46px':fr.length<=18?'34px':fr.length<=40?'26px':'20px')+'">'+esc(fr)+'</div>'+
      (silent?'':'<button onclick="teachSay()" aria-label="Hear it" style="width:48px;height:48px;flex:none;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:22px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">\u{1F50A}</button>')+'</div>';
    if(t.shown){ h+='<div class="teach-back">'+(bk?esc(bk):'<span style="color:var(--muted)">(this card is its picture and its name)</span>')+'</div>'; }
    else h+='<div style="margin-top:14px"><button class="teach-btn" onclick="teachShow()" style="background:#fff;color:'+color+';border:2px solid '+color+'">\u{1F440} Show the answer</button></div>';
    h+='</div>';
    if(t.shown){
      h+='<div style="text-align:center;font-size:15px;font-weight:800;color:#57534e;margin:16px 0 10px">Did they get it?</div>';
      h+='<div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap"><button class="teach-btn" onclick="teachVerdict(true)" style="background:#16a34a;color:#fff;min-width:150px">\u2713 They got it</button><button class="teach-btn" onclick="teachVerdict(false)" style="background:#fff;color:#b45309;border:2px solid #f59e0b;min-width:150px">\u21BB Teach it again</button></div>';
    }
    return h+'</div>';
  }
  
  h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} You taught them all!</div>';
  h+='<div style="font-size:17px;font-weight:800;color:#57534e;margin-top:10px">\u{1F393} '+st.first+' of '+st.of+' got it the first time'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
  h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">';
  h+='<button onclick="teachStart(\''+q(st.deck)+'\')" class="teach-btn" style="background:'+color+';color:#fff;font-size:15px">\u{1F501} Play again</button>';
  if(decks.length>1&&!st.mix) h+='<button onclick="teachStart(\''+q(WHICH_MIX)+'\')" class="teach-btn" style="border:2px solid '+color+';background:#fff;color:'+color+';font-size:15px">\u{1F3B2} '+WHICH_MIX+'</button>';
  return h+'</div></div></div>';
}




















let fourState=null;   
let _c4Random=Math.random;   
const C4_COLS=7, C4_ROWS=6, C4_MIN=6, C4_TRIES=2, C4_BEAT=900, C4_LABEL_MAX=6;
const C4_NUM=/^[-+]?\d+([.,]\d+)?$/;
function _c4Items(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid,"four"):[]; }   
function _c4Shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_c4Random()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function _c4Raw(fn){ const had=(typeof _gdRaw!=="undefined")?_gdRaw:null; try{ if(had!==null) _gdRaw=true; return fn(); } finally{ if(had!==null) _gdRaw=had; } }
function fourDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"four",deck); }
function _c4WhichPool(items,kid){ return _c4Raw(()=>whichPool(items,WHICH_MIX,kid)); }
function _c4Modes(items,kid){ return _c4Raw(()=>whichDeckModes(items,kid)); }
function _c4It(st,pid){ return _c4Items(st.kid).find(x=>x&&x.id===pid)||null; }
function fourName(it){ return _matchPlain(it&&it.prompt); }
function fourDecks(items,kid){
  kid=kid||masteryKid;
  const n={}; _c4WhichPool(items,kid).forEach(i=>{ const d=i.subject||"Other"; n[d]=(n[d]||0)+1; });
  return Object.keys(n).filter(d=>n[d]>=C4_MIN&&fourDeckOn(kid,d)).sort();
}
function fourPool(items,deck,kid){ kid=kid||masteryKid; const ok=fourDecks(items,kid); return _c4WhichPool(items,kid).filter(i=>ok.indexOf(i.subject||"Other")>=0&&(deck===WHICH_MIX||(i.subject||"Other")===deck)); }
function fourKind(it,mode){ if(mode!=="answer") return "say"; return C4_NUM.test(String(_whichBack(it)).trim())?"type":"pick"; }

function c4Empty(cols,rows){ const b=[]; for(let r=0;r<rows;r++){ b.push(new Array(cols).fill(0)); } return b; }
function c4Drop(board,col){ for(let r=board.length-1;r>=0;r--){ if(board[r][col]===0) return r; } return -1; }   
function c4Full(board){ return board[0].every(v=>v!==0); }
function c4Win(board,who,r,c){
  const R=board.length, C=board[0].length, dirs=[[0,1],[1,0],[1,1],[1,-1]];
  return dirs.some(([dr,dc])=>{ let n=1;
    for(const s of [1,-1]){ let rr=r+dr*s, cc=c+dc*s; while(rr>=0&&rr<R&&cc>=0&&cc<C&&board[rr][cc]===who){ n++; rr+=dr*s; cc+=dc*s; } }
    return n>=4; });
}

function c4AppMove(board,rnd){
  rnd=rnd||_c4Random;
  const C=board[0].length, open=[]; for(let c=0;c<C;c++){ if(c4Drop(board,c)>=0) open.push(c); }
  if(!open.length) return -1;
  const tryWin=who=>open.filter(c=>{ const r=c4Drop(board,c); board[r][c]=who; const w=c4Win(board,who,r,c); board[r][c]=0; return w; });
  const w=tryWin(2); if(w.length) return w[Math.floor(rnd()*w.length)];
  const b=tryWin(1); if(b.length) return b[Math.floor(rnd()*b.length)];
  const mid=(C-1)/2, best=Math.min.apply(null,open.map(c=>Math.abs(c-mid))), near=open.filter(c=>Math.abs(c-mid)<=best+1);
  return near[Math.floor(rnd()*near.length)];
}

function _c4Say(st,text){ st.say=text||""; if(!text||(typeof mastView!=="undefined"&&mastView!=="four")) return; try{ mastSpeak(text); }catch(e){} }
function fourSayAgain(){ const st=fourState; if(st&&st.say) try{ mastSpeak(st.say); }catch(e){} }
function fourStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const items=_c4Items(), mix=deck===WHICH_MIX, modes=_c4Modes(items), pool=fourPool(items,deck);
  if(pool.length<C4_MIN||(!mix&&!fourDeckOn(masteryKid,deck))){ fourState=null; _mastRe(); return; }   
  const kinds={}; pool.forEach(i=>{ kinds[i.id]=fourKind(i,modes[i.subject||"Other"]); });
  
  const need=C4_COLS*C4_ROWS; let seq=[]; while(seq.length<need) seq=seq.concat(_c4Shuffle(pool.map(i=>i.id)));
  const cards=[]; for(let r=0;r<C4_ROWS;r++){ cards.push(seq.slice(r*C4_COLS,(r+1)*C4_COLS)); }
  fourState={kid:masteryKid,deck:deck,mix:mix,game:"four",t0:Date.now(),cols:C4_COLS,rows:C4_ROWS,board:c4Empty(C4_COLS,C4_ROWS),cards:cards,kinds:kinds,turns:[],open:null,who:"kid",winner:null,last:null,phase:"play",backs:null,first:0,of:0,isPB:false,prevBest:null,lock:false,seq:0,msg:"Your turn! Tap a column.",say:""};
  if(typeof gameJudgeMode==="function"){ fourState.judge=gameJudgeMode(masteryKid); fourState.nch=gameJudgeChoices(masteryKid); }   
  _c4Say(fourState,"Your turn!");
  _mastRe();
}
function fourStop(){ fourState=null; _mastRe(); }   

function _c4Lures(st,pid){
  const it=_c4It(st,pid); if(!it) return [];
  const own=_whichBack(it), seen={}; seen[_whichNorm(own)]=1;
  const more=_c4Shuffle(_c4WhichPool(_c4Items(st.kid),st.kid).filter(x=>x.id!==pid&&(x.subject||"Other")===(it.subject||"Other"))).map(x=>_whichBack(x)).filter(b=>b&&!seen[_whichNorm(b)]&&(seen[_whichNorm(b)]=1)).slice(0,2);
  return _c4Shuffle([own].concat(more));
}
function _c4Ask(st,col,row,pid,back){
  const act=st.kinds[pid]||"say", t={pid:pid,act:act,done:false,first:false,wrong:{},tries:0,fail:false,back:!!back}; st.turns.push(t);
  if(act==="pick") t.opts=_c4Lures(st,pid);
  if(act==="type") t.typed="";
  st.open={col:col,row:row,t:st.turns.length-1};
  const it=_c4It(st,pid), lead=back?"One more time. ":"";
  st.msg=lead+(act==="say"?"Say it out loud, then tap \u{1F5E3}":act==="type"?"Type the answer.":"Tap the answer.");
  if(act==="say") _c4Say(st,lead+"What is it?"); else _c4Say(st,lead+(it&&!whichSilent(it)?fourName(it):""));
  if(st.judge) _c4JudgeOpen(st,t,lead);   
}
function fourPickCol(col){
  const st=fourState; if(!st||st.phase!=="play"||st.lock||st.open||st.who!=="kid") return;
  const row=c4Drop(st.board,col); if(row<0) return;
  _c4Ask(st,col,row,st.cards[row][col],false); _mastRe();
}
function _c4Turn(st,act){ if(!st||st.lock||st.phase==="done"||!st.open) return null; const t=st.turns[st.open.t]; return (t&&t.act===act&&!t.done)?t:null; }
function fourSaid(){   
  const st=fourState, t=_c4Turn(st,"say"); if(!t) return;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(t.gj){ gameJudgeSaid(); return; }   
  t.done=true; t.first=true;
  _c4Settle(st,t,"",fourName(_c4It(st,t.pid))); _mastRe();
}


function _c4JudgeOpen(st,t,lead){
  if(!st.judge||t.act!=="say"||typeof gameJudgeAct!=="function") return;
  const it=_c4It(st,t.pid); if(!it) return;
  const deck=it.subject||"Other", names=_c4WhichPool(_c4Items(st.kid),st.kid).filter(x=>x&&x.id!==it.id&&(x.subject||"Other")===deck).map(x=>fourName(x));
  if(gameJudgeAct(st,t,{kid:st.kid,deck:deck,right:fourName(it),names:names,mode:st.judge,n:st.nch,shuffle:_c4Shuffle,
    live:()=>fourState===st&&_c4Turn(st,"say")===t, line:s=>{ st.msg=lead+s; },
    onRight:x=>_c4Judged(st,x,true), onWrong:(x,g)=>_c4Judged(st,x,false,g)})) t.judge=st.judge;   
}
function _c4Judged(st,t,right,given){
  const name=fourName(_c4It(st,t.pid));
  t.done=true; t.first=!!right;
  if(right) return _c4Settle(st,t,"",name);
  t.tries=1; t.fail=true; t.wrong[(given!=null&&String(given)!=="")?String(given):"1"]=1;
  try{ matchBonk(); }catch(e){}
  return _c4Settle(st,t,"It\u2019s "+name+". We\u2019ll come back to that one.","");   
}
function fourKey(ch){ const st=fourState, t=_c4Turn(st,"type"); if(!t) return; if(ch==="back") t.typed=t.typed.slice(0,-1); else if(t.typed.length<6) t.typed+=ch; _mastRe(); }
function _c4AnsOk(act,given,back){ if(act==="pick") return String(given)===String(back); return (typeof mstTypeAnsOk==="function")?mstTypeAnsOk(given,back):Number(String(given).replace(",","."))===Number(String(back).replace(",",".")); }

function fourJudge(t,given,back){
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(_c4AnsOk(t.act,given,back)){ t.done=true; t.first=t.tries===0; return "right"; }
  t.tries++; t.wrong[t.act==="pick"?String(given):String(t.tries)]=1; t.typed="";
  if(t.tries>=C4_TRIES){ t.done=true; t.first=false; t.fail=true; return "fail"; }
  return "again";
}
function fourCheck(){ const st=fourState, t=_c4Turn(st,"type"); if(!t||!t.typed) return; _c4After(st,t,fourJudge(t,t.typed,_whichBack(_c4It(st,t.pid)))); }
function fourPickTap(i){ const st=fourState, t=_c4Turn(st,"pick"); if(!t||!t.opts||t.opts[i]==null||t.wrong[t.opts[i]]) return; _c4After(st,t,fourJudge(t,t.opts[i],_whichBack(_c4It(st,t.pid)))); }
function _c4After(st,t,r){
  if(r==="again"){ try{ matchBonk(); }catch(e){} st.msg="Almost \u2014 try again!"; _mastRe(); return; }
  if(r==="fail") try{ matchBonk(); }catch(e){}
  _c4Settle(st,t,r==="fail"?"We\u2019ll come back to that one.":"",""); _mastRe();
}

function _c4Settle(st,t,lead,spoken){
  const o=st.open;
  if(st.phase==="play"&&o&&!t.fail){
    st.board[o.row][o.col]=1; st.last={col:o.col,row:o.row,who:"kid"}; st.of++; if(t.first) st.first++;
    try{ matchDing(); }catch(e){}
    if(c4Win(st.board,1,o.row,o.col)){ st.winner="kid"; st.msg="Four in a row \u2014 you did it!"; _c4Say(st,(spoken?spoken+". ":"")+"Four in a row! You did it!"); return _c4Beat(st,"end"); }
    if(c4Full(st.board)){ st.winner="tie"; st.msg="The board is full \u2014 a tie!"; _c4Say(st,(spoken?spoken+". ":"")+"A tie!"); return _c4Beat(st,"end"); }
    st.msg=t.first?"That\u2019s it! Your disc drops in.":"Got it \u2014 your disc drops in."; _c4Say(st,(spoken?spoken+". ":"")+"That\u2019s it!"); return _c4Beat(st,"app");
  }
  if(st.phase==="play"){ st.of++; st.msg=lead; _c4Say(st,lead); return _c4Beat(st,"app"); }   
  if(t.first){ try{ matchDing(); }catch(e){} st.msg="That\u2019s it!"; _c4Say(st,(spoken?spoken+". ":"")+"That\u2019s it!"); } else { st.msg=lead||"Okay \u2014 next one."; _c4Say(st,lead||"Next one."); }   
  return _c4Beat(st,"back");
}
function _c4Beat(st,after,ms){ st.lock=true; st.after=after; const seq=++st.seq; setTimeout(()=>{ if(fourState===st&&st.lock&&st.seq===seq) fourNext(st); },ms||C4_BEAT); }
function fourNext(st){ st=st||fourState; if(!st||st!==fourState) return; st.lock=false; st.open=null; const a=st.after; st.after=null; _c4Go(st,a); _mastRe(); }
function _c4Go(st,a){ if(a==="app") _c4AppTurn(st); else if(a==="kid") _c4KidTurn(st); else if(a==="end") _c4End(st); else if(a==="back") _c4BackNext(st); }
function _c4KidTurn(st){ st.who="kid"; st.msg="Your turn! Tap a column."; _c4Say(st,"Your turn!"); }
function _c4AppTurn(st){
  st.who="app";
  const col=c4AppMove(st.board); if(col<0){ st.winner="tie"; return _c4End(st); }
  const row=c4Drop(st.board,col); st.board[row][col]=2; st.last={col:col,row:row,who:"app"};
  if(c4Win(st.board,2,row,col)){ st.winner="app"; st.msg="I got four in a row this time!"; _c4Say(st,"I got four in a row this time!"); return _c4Beat(st,"end"); }
  if(c4Full(st.board)){ st.winner="tie"; st.msg="The board is full \u2014 a tie!"; _c4Say(st,"A tie!"); return _c4Beat(st,"end"); }
  st.msg="My disc goes here. Your turn!"; _c4Say(st,"My turn. Your turn!"); _c4Beat(st,"kid");
}

function _c4End(st){
  if(st.phase!=="play") return;
  st.phase="back"; st.open=null; st.who="kid";
  const seen={}, backs=[];
  st.turns.forEach(t=>{ if(t.back||seen[t.pid]) return; if(Object.keys(t.wrong).length||t.fail){ seen[t.pid]=1; backs.push(t.pid); } });
  st.backs=backs;
  if(!backs.length) return _c4Finish(st);
  st.msg="Game over! Let\u2019s look at a few again."; _c4Say(st,"Let's look at a few again."); _c4Beat(st,"back",C4_BEAT*2);
}
function _c4BackNext(st){ const pid=st.backs&&st.backs.shift(); if(pid==null) return _c4Finish(st); _c4Ask(st,-1,-1,pid,true); }
function fourBestKey(deck){ return deck+" \u{00B7} four"; }
function _c4Finish(st){
  st.phase="done"; st.open=null; st.lock=false; st.after=null;
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=fourBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  st.msg=st.winner==="kid"?"Four in a row!":st.winner==="app"?"Good game \u2014 I got four this time.":"A tie!"; st.say="";
  try{ if(st.winner==="kid"&&st.of>0&&st.first===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F534} Four in a row!",{noSong:true}); }catch(e){}
}

function fourResume(){
  const st=fourState; if(!st||st.phase==="done") return;
  if(st.lock){ st.lock=false; st.open=null; const a=st.after; st.after=null; _c4Go(st,a); return; }
  if(st.say&&(typeof mastView==="undefined"||mastView==="four")) try{ mastSpeak(st.say); }catch(e){}
}

const C4_CSS='<style>.c4-board{display:grid;gap:4px;background:#1d4ed8;border:4px solid #1e3a8a;border-radius:16px;padding:6px}.c4-cell{aspect-ratio:1;border-radius:50%;background:#eff6ff;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative;min-width:0}'+
  '.c4-cell .c4-lbl{font-size:clamp(9px,2.6vw,13px);font-weight:800;color:#1e3a8a;font-family:\'DM Sans\',sans-serif;text-align:center;line-height:1;pointer-events:none;overflow:hidden;padding:1px}.c4-cell .c4-pic{transform:scale(.42);pointer-events:none}'+
  '.c4-cell.c4-kid{background:#facc15;box-shadow:inset 0 0 0 3px #ca8a04}.c4-cell.c4-app{background:#ef4444;box-shadow:inset 0 0 0 3px #b91c1c}.c4-cell.c4-last{outline:3px solid #fff}.c4-cell.c4-ask{background:#fef3c7;box-shadow:0 0 0 4px #fde68a}'+
  '.c4-col{min-height:40px;border-radius:12px;border:2px solid #e2ddd6;background:#fff;font-size:18px;font-weight:800;cursor:pointer;color:#1e3a8a;-webkit-tap-highlight-color:transparent}.c4-col[disabled]{opacity:.4;cursor:default}'+
  '.c4-card{width:150px;height:160px;border-radius:14px;border:3px solid #a78bfa;background:#f5f3ff;display:flex;align-items:center;justify-content:center;overflow:hidden;margin:0 auto}.c4-card .c4-vis{pointer-events:none;transform:scale(1.5)}.c4-card .c4-txt{pointer-events:none;font-family:\'Fraunces\',serif;font-weight:800;font-size:34px;line-height:1.1;color:#292524;text-align:center;padding:6px;overflow-wrap:anywhere}'+
  '.c4-btn{padding:12px 22px;border-radius:999px;border:none;font-size:16px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif;-webkit-tap-highlight-color:transparent}.c4-btn[disabled],.c4-key[disabled],.c4-opt[disabled]{opacity:.45;cursor:default}'+
  '.c4-key{width:64px;height:56px;border-radius:14px;border:2px solid #e2ddd6;background:#fff;font-family:\'Fraunces\',serif;font-size:26px;font-weight:800;color:#292524;cursor:pointer}'+
  '.c4-opt{min-width:96px;padding:14px 18px;border-radius:16px;border:3px solid #e2ddd6;background:#fff;font-family:\'Fraunces\',serif;font-size:24px;font-weight:800;color:#292524;cursor:pointer;overflow-wrap:anywhere}.c4-opt.c4-wrong{opacity:.28;filter:grayscale(1);cursor:default}</style>';

function _c4CellLabel(st,pid){
  const it=_c4It(st,pid); if(!it) return '';
  if((st.kinds[pid]||"say")==="say"){ const v=_smTileVis(it); if(v) return '<span class="c4-pic">'+v+'</span>'; }
  const f=fourName(it); return '<span class="c4-lbl">'+(f.length<=C4_LABEL_MAX?esc(f):'?')+'</span>';
}
function _c4CardVis(st,pid){
  const it=_c4It(st,pid); if(!it) return '';
  if((st.kinds[pid]||"say")==="say"){ const v=_smTileVis(it); if(v) return '<span class="c4-vis">'+v+'</span>'; }
  return '<span class="c4-txt tf">'+esc(fourName(it))+'</span>';   
}
function buildFourHtml(color){
  if(typeof tileFitSoon==="function") tileFitSoon();   
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=C4_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_c4Items(), decks=fourDecks(items);
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Connect Four yet \u{2014} it needs '+C4_MIN+' or more cards with a picture (or a short answer on the back).</div></div>'; return h; }
  const st=fourState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="fourStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,esc(dk)); });
    if(decks.length>1) h+=chip(WHICH_MIX,"\u{1F3B2} "+WHICH_MIX);
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F534} Pick a deck. Answer the card where your disc would land to drop it in \u{2014} four in a row wins!</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[fourBestKey(st.deck)];
  const o=st.open, t=o?st.turns[o.t]:null, lock=st.lock;
  if(typeof gameCardShown==="function") gameCardShown(t);   
  const board=()=>{ let x='<div class="c4-board" style="grid-template-columns:repeat('+st.cols+',1fr)">';
    for(let r=0;r<st.rows;r++){ for(let c=0;c<st.cols;c++){ const v=st.board[r][c], ask=!!(o&&o.col===c&&o.row===r&&st.phase==="play"), last=!!(st.last&&st.last.col===c&&st.last.row===r);
      x+='<div class="c4-cell'+(v===1?' c4-kid':v===2?' c4-app':'')+(ask?' c4-ask':'')+(last?' c4-last':'')+'" aria-label="'+(v===1?'your disc':v===2?'the app\u2019s disc':'open')+'">'+(v?'':_c4CellLabel(st,st.cards[r][c]))+'</div>'; } }
    return x+'</div>'; };
  if(st.phase==="done"){
    h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
    h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">'+(st.winner==="kid"?'\u{1F389} Four in a row \u2014 you did it!':st.winner==="app"?'\u{1F534} Good game! I got four this time.':'\u{1F91D} A tie!')+'</div>';
    h+='<div style="margin:12px auto;max-width:380px">'+board()+'</div>';
    h+='<div style="font-size:17px;font-weight:800;color:#57534e">\u{1F7E1} '+st.first+' of '+st.of+' on the first try'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
    h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">';
    h+='<button onclick="fourStart(\''+q(st.deck)+'\')" class="c4-btn" style="background:'+color+';color:#fff;font-size:15px">\u{1F501} Play again</button>';
    if(decks.length>1&&!st.mix) h+='<button onclick="fourStart(\''+q(WHICH_MIX)+'\')" class="c4-btn" style="border:2px solid '+color+';background:#fff;color:'+color+';font-size:15px">\u{1F3B2} '+WHICH_MIX+'</button>';
    return h+'</div></div></div>';
  }
  h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px;flex-wrap:wrap"><span style="font-size:13px;font-weight:800;color:#57534e">\u{1F7E1} you \u00B7 \u{1F534} the app</span>';
  h+='<span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
    '<button onclick="fourStop()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{21A9} Stop</button></span></div>';
  h+='<div style="display:flex;align-items:center;gap:10px;margin:10px 0 12px;padding:12px 14px;border-radius:18px;background:#fef2f2;border:2px solid #fecaca"><span style="font-size:28px;line-height:1">\u{1F534}</span><span style="flex:1;font-size:17px;font-weight:800;color:#7f1d1d">'+esc(st.msg)+'</span>'+
    (st.say?'<button onclick="fourSayAgain()" aria-label="Hear it again" style="width:56px;height:56px;flex:none;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:26px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">\u{1F50A}</button>':'')+'</div>';
  if(t&&(!t.done||lock)){
    h+='<div style="margin:6px 0 12px"><span class="c4-card">'+_c4CardVis(st,t.pid)+'</span></div>';
    if(t.act==="say"&&t.gj&&typeof gameJudgeHtml==="function") h+=gameJudgeHtml(t,color,lock);   
    else if(t.act==="say") h+='<div style="display:flex;justify-content:center"><button class="c4-btn" onclick="fourSaid()"'+(lock||t.done?' disabled':'')+' style="background:'+color+';color:#fff;font-size:20px;padding:18px 34px">\u{1F5E3} I said it</button></div>';
    else if(t.act==="type"){
      h+='<div style="display:flex;justify-content:center;margin-bottom:10px"><span style="min-width:120px;height:56px;border-radius:14px;border:3px solid '+color+';background:#fff;font-family:\'Fraunces\',serif;font-size:30px;font-weight:800;color:#292524;display:inline-flex;align-items:center;justify-content:center;padding:0 14px">'+esc(t.typed||"")+'</span></div>';
      h+='<div style="display:grid;grid-template-columns:repeat(3,64px);gap:8px;justify-content:center">';
      ["1","2","3","4","5","6","7","8","9","back","0","ok"].concat(typeof typeKeysPadFor==="function"?typeKeysPadFor(st):[]).forEach(k=>{ if(k==="back") h+='<button class="c4-key" onclick="fourKey(\'back\')"'+(lock?' disabled':'')+' aria-label="Erase">\u{232B}</button>'; else if(k==="ok") h+='<button class="c4-key" onclick="fourCheck()"'+(lock||!t.typed?' disabled':'')+' style="background:'+color+';color:#fff;border-color:transparent" aria-label="Check">\u{2714}</button>'; else h+='<button class="c4-key" onclick="fourKey(\''+k+'\')"'+(lock?' disabled':'')+'>'+k+'</button>'; });
      h+='</div>';
    } else {
      h+='<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">';
      (t.opts||[]).forEach((op,i)=>{ const w=!!t.wrong[op]; h+='<button class="tf c4-opt'+(w?' c4-wrong':'')+'" onclick="fourPickTap('+i+')"'+(w||lock||t.done?' disabled':'')+'>'+esc(op)+'</button>'; });
      h+='</div>';
    }
  }
  if(st.phase==="play"){
    const can=st.who==="kid"&&!o&&!lock;
    h+='<div style="display:grid;grid-template-columns:repeat('+st.cols+',1fr);gap:4px;margin:14px 0 6px">';
    for(let c=0;c<st.cols;c++){ const full=c4Drop(st.board,c)<0; h+='<button class="c4-col" aria-label="Drop in column '+(c+1)+'"'+(can&&!full?' onclick="fourPickCol('+c+')"':' disabled')+'>\u2B07</button>'; }
    h+='</div>'+board();
  }
  return h+'</div>';
}





















let shipState=null;   
let _shipRandom=Math.random;   
const SHIP_MAX=12, SHIP_MIN=6, SHIP_BEAT=900, SHIP_LETTERS="ABCDEF";
function _shipItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid):[]; }
function _shipShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_shipRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function _shipRaw(fn){ const had=(typeof _gdRaw!=="undefined")?_gdRaw:null; try{ if(had!==null) _gdRaw=true; return fn(); } finally{ if(had!==null) _gdRaw=had; } }
function shipDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"ship",deck); }
function _shipModes(items,kid){ return _shipRaw(()=>whichDeckModes(items,kid)); }
function _shipWhichPool(items,kid){ return _shipRaw(()=>whichPool(items,WHICH_MIX,kid)); }
function shipName(it){ return _matchPlain(it&&it.prompt); }

function shipDecks(items,kid){
  kid=kid||masteryKid;
  const modes=_shipModes(items,kid), n={};
  _shipWhichPool(items,kid).forEach(i=>{ const d=i.subject||"Other"; if(modes[d]==="picture"||modes[d]==="symbol") n[d]=(n[d]||0)+1; });
  return Object.keys(n).filter(d=>n[d]>=SHIP_MIN&&shipDeckOn(kid,d)).sort();
}
function shipPool(items,deck,kid){ kid=kid||masteryKid; const ok=shipDecks(items,kid); return _shipWhichPool(items,kid).filter(i=>ok.indexOf(i.subject||"Other")>=0&&(deck===WHICH_MIX||(i.subject||"Other")===deck)); }

function shipShape(n){ const cols=n<=9?3:4; return {cols:cols,rows:Math.ceil(n/cols)}; }
function shipCoord(i,cols){ return SHIP_LETTERS.charAt(Math.floor(i/cols))+(i%cols+1); }   
function _shipSay(st,text){ st.say=text||""; if(!text||(typeof mastView!=="undefined"&&mastView!=="ship")) return; try{ mastSpeak(text); }catch(e){} }
function shipSayAgain(){ const st=shipState; if(st&&st.say) try{ mastSpeak(st.say); }catch(e){} }
function shipStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const items=_shipItems(), mix=deck===WHICH_MIX, pool=shipPool(items,deck);
  if(pool.length<SHIP_MIN||(!mix&&!shipDeckOn(masteryKid,deck))){ shipState=null; _mastRe(); return; }   
  const grid=_shipShuffle(pool.slice()).slice(0,SHIP_MAX).map(i=>i.id), sh=shipShape(grid.length);
  
  const turns=_shipShuffle(grid.slice()).map((pid,k)=>({pid:pid,act:k%2===0?"find":"name",done:false,first:false,wrong:{},back:false}));
  shipState={kid:masteryKid,deck:deck,mix:mix,game:"ship",t0:Date.now(),cols:sh.cols,rows:sh.rows,grid:grid,sunk:{},turns:turns,i:0,phase:"play",first:0,of:turns.length,isPB:false,prevBest:null,lock:false,seq:0,msg:"",say:"",returned:{}};
  if(typeof gameJudgeMode==="function"){ shipState.judge=gameJudgeMode(masteryKid); shipState.nch=gameJudgeChoices(masteryKid); }   
  _shipAsk(shipState);
  _mastRe();
}
function shipChangeDeck(){ shipState=null; _mastRe(); }   
function _shipIt(st,pid){ return _shipItems(st.kid).find(x=>x&&x.id===pid)||null; }
function _shipAsk(st){
  const t=st.turns[st.i]; if(!t) return;
  const it=_shipIt(st,t.pid), lead=t.back?"One more time. ":"";
  if(t.act==="find"){ st.msg=lead+"\u{1F3AF} Fire at\u2026 (listen!) Tap it on the map."; _shipSay(st,lead+"Fire at the "+shipName(it)+"!"); }   
  else { st.msg=lead+"\u{1F4E3} What\u2019s at "+shipCoord(st.grid.indexOf(t.pid),st.cols)+"? Say it, then tap \u{1F5E3}"; _shipSay(st,lead+"What's at "+shipCoord(st.grid.indexOf(t.pid),st.cols).split("").join(" ")+"?");
    if(st.judge) _shipJudgeOpen(st,t,lead+"\u{1F4E3} What\u2019s at "+shipCoord(st.grid.indexOf(t.pid),st.cols)+"? "); }   
}

function shipTap(gi){
  const st=shipState; if(!st||st.phase!=="play"||st.lock) return;
  const t=st.turns[st.i]; if(!t||t.done||t.act!=="find") return;
  const pid=st.grid[gi]; if(pid==null||t.wrong[pid]||(st.sunk[pid]&&pid!==t.pid)) return;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(pid!==t.pid){ t.wrong[pid]=1; try{ matchBonk(); }catch(e){} st.msg="Splash \u2014 not that one. Listen again!"; shipSayAgain(); _mastRe(); return; }
  _shipHit(st,t,"");
}

function shipSaid(){
  const st=shipState; if(!st||st.phase!=="play"||st.lock) return;
  const t=st.turns[st.i]; if(!t||t.done||t.act!=="name") return;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(t.gj){ gameJudgeSaid(); return; }   
  _shipHit(st,t,shipName(_shipIt(st,t.pid)));
}

function _shipJudgeOpen(st,t,lead){
  if(!st.judge||t.act!=="name"||typeof gameJudgeAct!=="function") return;
  const it=_shipIt(st,t.pid); if(!it) return;
  const deck=it.subject||"Other", names=_shipWhichPool(_shipItems(st.kid),st.kid).filter(x=>x&&x.id!==it.id&&(x.subject||"Other")===deck).map(x=>shipName(x));
  if(gameJudgeAct(st,t,{kid:st.kid,deck:deck,right:shipName(it),names:names,mode:st.judge,n:st.nch,shuffle:_shipShuffle,
    live:()=>shipState===st&&st.phase==="play"&&!st.lock&&st.turns[st.i]===t&&!t.done, line:s=>{ st.msg=lead+s; },
    onRight:x=>_shipHit(st,x,shipName(it)), onWrong:(x,g)=>_shipJudged(st,x,g)})) t.judge=st.judge;   
}
function _shipJudged(st,t,given){
  t.fail=true; t.wrong[(given!=null&&String(given)!=="")?String(given):"1"]=1;
  _shipHit(st,t,"","It\u2019s "+shipName(_shipIt(st,t.pid))+".");
}
function _shipHit(st,t,spoken,miss){   
  t.done=true; t.first=!Object.keys(t.wrong).length;
  if(!t.back&&t.act==="find"&&st.grid.filter(p=>!st.sunk[p]).length<=1){ t.nolog=true; st.of=Math.max(0,st.of-1); }   
  else if(!t.back&&t.first) st.first++;
  st.sunk[t.pid]=1;
  if(!t.first&&!t.back&&!st.returned[t.pid]){ st.returned[t.pid]=1; st.turns.push({pid:t.pid,act:"find",done:false,first:false,wrong:{},back:true}); }   
  if(miss){ try{ matchBonk(); }catch(e){} st.msg=miss; _shipSay(st,miss); }   
  else { try{ matchDing(); }catch(e){} st.msg="\u{1F4A5} Hit!"; _shipSay(st,(spoken?spoken+". ":"")+"Hit!"); }
  st.lock=true; const seq=++st.seq;
  _mastRe();
  setTimeout(()=>{ if(shipState===st&&st.lock&&st.seq===seq) shipNext(st); },miss?SHIP_BEAT*2:SHIP_BEAT);
}
function shipNext(st){
  st=st||shipState; if(!st||st!==shipState) return;
  st.lock=false; st.i++;
  if(st.i>=st.turns.length){ shipFinish(st); _mastRe(); return; }
  _shipAsk(st); _mastRe();
}
function shipBestKey(deck){ return deck+" \u{00B7} ship"; }
function shipFinish(st){
  st.phase="done"; st.lock=false; st.say="";
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=shipBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  try{ if(st.of>0&&st.first===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F6A2} You sank them all!",{noSong:true}); }catch(e){}
}

function shipResume(){
  const st=shipState; if(!st||st.phase==="done") return;
  if(st.lock){ st.lock=false; st.i++; if(st.i>=st.turns.length){ shipFinish(st); return; } _shipAsk(st); return; }
  if(st.say&&(typeof mastView==="undefined"||mastView==="ship")) try{ mastSpeak(st.say); }catch(e){}
}
const SHIP_CSS='<style>.ship-sea{display:grid;gap:6px;padding:8px;border-radius:18px;background:linear-gradient(180deg,#bae6fd,#7dd3fc);border:3px solid #38bdf8}'+
  '.ship-tile{position:relative;aspect-ratio:1;border-radius:14px;border:3px solid #e0f2fe;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .2s}'+
  '.ship-tile .ship-vis{pointer-events:none;transform:scale(.9)}@media(min-width:560px){.ship-tile .ship-vis{transform:scale(1.25)}}'+
  '.ship-tile .ship-co{position:absolute;left:4px;top:2px;font-size:10px;font-weight:800;color:#0369a1;font-family:\'DM Sans\',sans-serif;pointer-events:none}'+
  '.ship-tile.ship-sunk{opacity:.55}.ship-tile.ship-sunk::after{content:"\\1F4A5";position:absolute;right:2px;bottom:0;font-size:22px}.ship-tile.ship-wrong{opacity:.3;filter:grayscale(1);cursor:default}'+
  '.ship-tile.ship-lit{border-color:#f59e0b;box-shadow:0 0 0 5px #fde68a;transform:scale(1.06);cursor:default}.ship-tile.ship-still{cursor:default}'+
  '.ship-btn{padding:14px 26px;border-radius:999px;border:none;font-size:18px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif;-webkit-tap-highlight-color:transparent}.ship-btn[disabled]{opacity:.45;cursor:default}</style>';
function buildShipHtml(color){
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=SHIP_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_shipItems(), decks=shipDecks(items);
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Battleship yet \u{2014} it needs '+SHIP_MIN+' or more cards with a picture.</div></div>'; return h; }
  const st=shipState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="shipStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,esc(dk)); });
    if(decks.length>1) h+=chip(WHICH_MIX,"\u{1F3B2} "+WHICH_MIX);
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F6A2} Pick a deck. Listen, then fire at the picture you hear \u{2014} or name what\u2019s at the square I call!</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[shipBestKey(st.deck)];
  if(st.phase==="done"){
    h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
    h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} You sank them all!</div>';
    h+='<div style="font-size:17px;font-weight:800;color:#57534e;margin-top:10px">\u{1F6A2} '+st.first+' of '+st.of+' on the first shot'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
    h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">';
    h+='<button onclick="shipStart(\''+q(st.deck)+'\')" class="ship-btn" style="background:'+color+';color:#fff;font-size:15px">\u{1F501} Play again</button>';
    if(decks.length>1&&!st.mix) h+='<button onclick="shipStart(\''+q(WHICH_MIX)+'\')" class="ship-btn" style="border:2px solid '+color+';background:#fff;color:'+color+';font-size:15px">\u{1F3B2} '+WHICH_MIX+'</button>';
    return h+'</div></div></div>';
  }
  const t=st.turns[st.i], find=!!(t&&t.act==="find"), lock=st.lock;
  if(typeof gameCardShown==="function") gameCardShown(t);   
  h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px"><div style="display:flex;gap:6px;flex-wrap:wrap">';
  st.turns.forEach((x,ix)=>{ const cur=ix===st.i; h+='<span style="width:14px;height:14px;border-radius:50%;display:inline-block;'+(x.done?'background:'+(x.first?'#16a34a':'#f59e0b'):cur?'background:#fff;border:3px solid '+color:'background:#e7e5e4')+'"></span>'; });
  h+='</div><span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
    '<button onclick="shipChangeDeck()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{1F5C2} Change deck</button></span></div>';
  h+='<div style="display:flex;align-items:center;gap:10px;margin:10px 0 12px;padding:12px 14px;border-radius:18px;background:#f0f9ff;border:2px solid #bae6fd"><span style="font-size:28px;line-height:1">\u{1F6A2}</span><span style="flex:1;font-size:17px;font-weight:800;color:#0c4a6e">'+esc(st.msg)+'</span>'+
    (st.say?'<button onclick="shipSayAgain()" aria-label="Hear it again" style="width:56px;height:56px;flex:none;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:26px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">\u{1F50A}</button>':'')+'</div>';
  h+='<div class="ship-sea" style="grid-template-columns:repeat('+st.cols+',1fr)">';
  st.grid.forEach((pid,gi)=>{ const it=_shipIt(st,pid), sunk=!!st.sunk[pid], wrong=!!(t&&t.wrong[pid]), lit=!!(t&&!find&&t.pid===pid&&!t.done), can=find&&!lock&&!wrong&&!(sunk&&pid!==t.pid);
    h+='<div class="ship-tile'+(sunk?' ship-sunk':'')+(wrong?' ship-wrong':'')+(lit?' ship-lit':'')+(can?'':' ship-still')+'" role="button" aria-label="'+shipCoord(gi,st.cols)+'"'+(can?' onclick="shipTap('+gi+')"':'')+'><span class="ship-co">'+shipCoord(gi,st.cols)+'</span><span class="ship-vis">'+(_smTileVis(it)||'')+'</span></div>'; });
  h+='</div>';
  if(t&&!find&&t.gj&&typeof gameJudgeHtml==="function") h+='<div style="margin-top:14px">'+gameJudgeHtml(t,color,lock)+'</div>';   
  else if(t&&!find) h+='<div style="display:flex;justify-content:center;margin-top:14px"><button class="ship-btn" onclick="shipSaid()"'+(lock||t.done?' disabled':'')+' style="background:'+color+';color:#fff">\u{1F5E3} I said it</button></div>';
  return h+'</div>';
}














let beatState=null;   
let _beatRandom=Math.random;   
const BEAT_PAIRS=6, BEAT_MIN=4, BEAT_LINGER=650;
function _beatNow(){ return Date.now(); }
function _beatItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid,"beat"):[]; }   
function _beatShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_beatRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function beatDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"beat",deck); }
function beatGate(kid){ try{ const s=(typeof masteryData!=="undefined"&&masteryData&&masteryData[(kid||masteryKid)+"_settings"])||{}; return s.gate_tier||"weekly"; }catch(e){ return "weekly"; } }


function _beatMatchOk(it,kid){
  const kk=masteryKid, pm=(typeof matchPairMode!=="undefined")?matchPairMode:null;
  try{ masteryKid=kid; if(pm!==null) matchPairMode="two"; return (typeof _matchEligible==="function")?!!_matchEligible(it):!!_matchPairHtml(it); }
  finally{ masteryKid=kk; if(pm!==null) matchPairMode=pm; }
}

function beatEligible(it,kid){
  kid=kid||masteryKid;
  if(!it||it.status!=="active"||!String(it.prompt||"").trim()) return false;
  if(typeof mastTierAtLeast==="function"&&!mastTierAtLeast(it.tier,beatGate(kid))) return false;
  return _beatMatchOk(it,kid);
}

function beatPool(items,deck,kid){
  kid=kid||masteryKid;
  const seenW={}, seenP={}, out=[];
  (items||[]).forEach(it=>{ if(!beatEligible(it,kid)||(deck!==WHICH_MIX&&(it.subject||"Other")!==deck)) return;
    const w=_matchPlain(it.prompt).toLowerCase(), p=_matchPlain(_matchPairHtml(it)).toLowerCase()||("pic:"+it.id); if(seenW[w]||seenP[p]) return; seenW[w]=seenP[p]=1; out.push(it); });
  return out;
}
function beatDecks(items,kid){
  kid=kid||masteryKid;
  const n={}; beatPool(items,WHICH_MIX,kid).forEach(i=>{ const d=i.subject||"Other"; n[d]=(n[d]||0)+1; });
  return Object.keys(n).filter(d=>n[d]>=BEAT_MIN&&beatDeckOn(kid,d)).sort();
}
function _beatTiles(st,pids){
  const tiles=[];
  pids.forEach(pid=>{ const it=_beatItems(st.kid).find(x=>x&&x.id===pid); if(!it) return;
    tiles.push({pid:pid,isPrompt:true,matched:false,miss:false,html:'<span class="tf" style="font-size:'+((_matchPlain(it.prompt)||"").length<=4?26:15)+'px;font-weight:800;color:#c2410c;pointer-events:none;word-break:break-word">'+(it.prompt||"")+'</span>'});
    tiles.push({pid:pid,isPrompt:false,matched:false,miss:false,html:_matchPairHtml(it)||""}); });
  return _beatShuffle(tiles);
}
function beatStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const items=_beatItems(), ok=beatDecks(items), pool=beatPool(items,deck).filter(i=>ok.indexOf(i.subject||"Other")>=0);
  if(pool.length<BEAT_MIN||(deck!==WHICH_MIX&&!beatDeckOn(masteryKid,deck))){ beatState=null; _mastRe(); return; }   
  const pairs=_beatShuffle(pool.slice()).slice(0,BEAT_PAIRS).map(i=>i.id);
  beatState={kid:masteryKid,deck:deck,game:"beat",t0:_beatNow(),pairs:pairs,tiles:[],sel:-1,lock:false,seq:0,startTs:null,endTs:null,pausedAt:null,pausedTotal:0,missed:{},phase:"play",turns:[],first:0,of:pairs.length,sec:null,isPB:false,prevBest:null};
  beatState.tiles=_beatTiles(beatState,pairs);
  _beatTick(beatState);
  _mastRe();
}
function beatChangeDeck(){ const st=beatState; beatState=null; if(st) st.seq++; _mastRe(); }   
function beatElapsed(st){ if(!st||!st.startTs) return 0; const end=st.endTs||_beatNow(); return Math.max(0,end-st.startTs-st.pausedTotal-(st.pausedAt?(end-st.pausedAt):0)); }

function _beatTick(st){
  if(typeof setInterval!=="function"||typeof document==="undefined") return;
  if(st._tick) return;
  st._tick=setInterval(()=>{ if(beatState!==st||st.endTs||st.pausedAt||(typeof mastView!=="undefined"&&mastView!=="beat")){ clearInterval(st._tick); st._tick=null; return; }
    const el=document.getElementById("beat-clock"); if(el) el.textContent=(beatElapsed(st)/1000).toFixed(1)+"s"; },100);
}
function beatTap(ix){
  const st=beatState; if(!st||st.lock||st.phase==="done"||st.pausedAt) return;
  const t=st.tiles[ix]; if(!t||t.matched||ix===st.sel) return;
  if(st.phase==="play"&&!st.startTs){ st.startTs=_beatNow(); _beatTick(st); }   
  if(st.sel<0){ st.sel=ix; _mastRe(); return; }
  const a=st.tiles[st.sel];
  if(a.pid===t.pid){
    a.matched=t.matched=true; st.sel=-1; try{ matchDing(); }catch(e){}
    if(st.tiles.every(x=>x.matched)) _beatBoardDone(st);
    _mastRe(); return;
  }
  a.miss=t.miss=true; st.lock=true;
  if(st.phase==="play"){ st.missed[a.pid]=1; st.missed[t.pid]=1; } else { st.backMiss[a.pid]=1; st.backMiss[t.pid]=1; }
  try{ matchBonk(); }catch(e){}
  _mastRe();
  const seq=++st.seq; setTimeout(()=>{ if(beatState===st&&st.seq===seq){ a.miss=t.miss=false; st.sel=-1; st.lock=false; _mastRe(); } },BEAT_LINGER);
}

function _beatBoardDone(st){
  if(st.phase==="play"){
    st.endTs=_beatNow(); st.sec=Math.round(beatElapsed(st)/100)/10;
    st.pairs.forEach(pid=>{ st.turns.push({pid:pid,done:true,first:!st.missed[pid],wrong:st.missed[pid]?{pair:1}:{},back:false}); });
    st.first=st.pairs.filter(p=>!st.missed[p]).length;
    const back=st.pairs.filter(p=>st.missed[p]);
    if(!back.length) return beatFinish(st);
    if(back.length===1){ const extra=st.pairs.find(p=>!st.missed[p]); if(extra) back.push(extra); }
    st.phase="back"; st.backPairs=back; st.backMiss={}; st.sel=-1; st.tiles=_beatTiles(st,back);
    return;
  }
  st.backPairs.forEach(pid=>{ if(st.missed[pid]) st.turns.push({pid:pid,done:true,first:!st.backMiss[pid],wrong:st.backMiss[pid]?{pair:1}:{},back:true}); });
  beatFinish(st);
}
function beatBestKey(deck){ return deck+" \u{00B7} beat"; }
function beatFinish(st){
  st.phase="done"; st.lock=false;
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=beatBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.sec!=null&&st.sec>0&&(prev==null||st.sec<prev);   
  if(st.isPB){
    s.match_best[key]=st.sec;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.sec});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  try{ if(st.isPB&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u23F1 "+st.deck+" \u2014 new best!",{noSong:true}); }catch(e){}
}

function beatPark(){ const st=beatState; if(st&&st.startTs&&!st.endTs&&!st.pausedAt) st.pausedAt=_beatNow(); return st; }
function beatResume(){ const st=beatState; if(!st||st.phase==="done") return; if(st.pausedAt){ st.pausedTotal+=_beatNow()-st.pausedAt; st.pausedAt=null; } if(st.lock){ st.lock=false; st.sel=-1; st.tiles.forEach(x=>{ x.miss=false; }); } _beatTick(st); }
const BEAT_CSS='<style>.beat-tile{aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:16px;border:3px solid #e2ddd6;background:#fff;cursor:pointer;overflow:hidden;padding:6px;text-align:center;-webkit-tap-highlight-color:transparent;transition:transform .15s}'+
  '.beat-tile.beat-sel{border-color:#7c3aed;background:#f5f3ff;transform:scale(1.04)}.beat-tile.beat-miss{border-color:#dc2626;background:#fef2f2}.beat-tile.beat-done{opacity:0;pointer-events:none;transform:scale(.6)}</style>';
function buildBeatHtml(color){
  if(typeof tileFitSoon==="function") tileFitSoon();   
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=BEAT_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_beatItems(), decks=beatDecks(items);
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Beat my time yet \u{2014} it plays cards that have reached the gate level (the Sprint rule), '+BEAT_MIN+' or more in a deck.</div></div>'; return h; }
  const st=beatState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="beatStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,esc(dk)); });
    if(decks.length>1) h+=chip(WHICH_MIX,"\u{1F3B2} "+WHICH_MIX);
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u23F1 Pick a deck. Match the pairs as fast as you can \u2014 the clock starts on your first tap. Beat your own best!</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[beatBestKey(st.deck)];
  if(st.phase==="done"){
    h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
    h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">'+(st.isPB?'\u{1F3C6} New best \u2014 '+st.sec+'s!':'\u23F1 '+st.sec+'s'+(st.prevBest!=null?' \u00B7 best '+st.prevBest+'s':''))+'</div>';
    h+='<div style="font-size:17px;font-weight:800;color:#57534e;margin-top:10px">'+st.first+' of '+st.of+' pairs clean</div>';
    h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">';
    h+='<button onclick="beatStart(\''+q(st.deck)+'\')" style="padding:12px 24px;border-radius:999px;border:none;background:'+color+';color:#fff;font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">\u{1F501} Try to beat it</button>';
    if(decks.length>1&&st.deck!==WHICH_MIX) h+='<button onclick="beatStart(\''+q(WHICH_MIX)+'\')" style="padding:12px 24px;border-radius:999px;border:2px solid '+color+';background:#fff;color:'+color+';font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">\u{1F3B2} '+WHICH_MIX+'</button>';
    return h+'</div></div></div>';
  }
  const timed=st.phase==="play";
  h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 10px;flex-wrap:wrap">';
  h+='<span style="display:flex;align-items:baseline;gap:10px"><span id="beat-clock" style="font-family:\'DM Mono\',monospace;font-size:30px;font-weight:800;color:'+(timed?color:'#a8a29e')+'">'+(beatElapsed(st)/1000).toFixed(1)+'s</span>'+(timed?(best!=null?'<span style="font-size:13px;font-weight:800;color:var(--muted)">\u23F1 beat '+best+'s</span>':'<span style="font-size:13px;font-weight:800;color:var(--muted)">first time \u2014 set your best!</span>'):'<span style="font-size:13px;font-weight:800;color:#b45309">clock stopped \u2014 one more look at these</span>')+'</span>';
  h+='<span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+'<button onclick="beatChangeDeck()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{1F5C2} Change deck</button></span></div>';
  const cols=st.tiles.length<=8?2:st.tiles.length<=12?3:4;
  h+='<div style="display:grid;grid-template-columns:repeat('+cols+',1fr);gap:10px">';
  st.tiles.forEach((t,ix)=>{ h+='<div class="beat-tile'+(t.matched?' beat-done':'')+(ix===st.sel?' beat-sel':'')+(t.miss?' beat-miss':'')+'" role="button" aria-label="Tile '+(ix+1)+'"'+(t.matched||st.lock?'':' onclick="beatTap('+ix+')"')+'>'+t.html+'</div>'; });
  return h+'</div></div>';
}






let raceState=null;   
let _raceRandom=Math.random;   
const RACE_TOS=[20,50,100], RACE_MIN=3, RACE_SPIN_MS=900, RACE_STEP_MS=1100, RACE_TURN_MS=1300, RACE_FLASH_MS=900, RACE_WOB_MS=520, RACE_WIN_MS=900;
const RACE_FACE={kid:"⭐",cpu:"\u{1F916}",p2:"❤️"}, RACE_BG={cpu:"#64748b",p2:"#ea580c"};
const raceSetup={};   
function _raceItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid,"race"):[]; }

function raceNum(it){ const p=String(it&&it.prompt!=null?it.prompt:"").replace(/<[^>]*>/g,"").trim(); return /^\d{1,3}$/.test(p)&&+p<=100?+p:null; }
function raceDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"race",deck); }


function raceNumberDecks(items){
  const by={}, out={};
  (items||[]).forEach(i=>{ if(!i||i.status==="parked") return; const d=i.subject||"Other"; (by[d]||(by[d]=[])).push(i); });
  Object.keys(by).forEach(d=>{ const all=by[d], nums=all.filter(i=>raceNum(i)!=null);
    if(nums.length<RACE_MIN||nums.length*2<all.length||!nums.some(i=>i.status==="active"||i.status==="introduction")) return;
    out[d]=nums.map(raceNum); });
  return out;
}
function raceDecks(items,kid){ kid=kid||masteryKid; const D=raceNumberDecks(items); return Object.keys(D).filter(d=>raceDeckOn(kid,d)).sort(); }
function raceAvail(kid){ return raceDecks(_raceItems(kid),kid).length>0; }

function raceToFor(items,kid){ const D=raceNumberDecks(items); let hi=0; raceDecks(items,kid).forEach(d=>{ D[d].forEach(n=>{ if(n>hi) hi=n; }); }); return RACE_TOS.find(t=>hi<=t)||100; }


function raceBoard(to){
  to=RACE_TOS.indexOf(+to)>=0?+to:20; const out=[];
  for(let n=1;n<=to;n++){ const r=Math.floor((n-1)/10), k=(n-1)%10, dir=r%2?-1:1; out.push({n:n,row:r,col:dir>0?k:9-k,dir:dir,ten:n%10===0,last:n===to}); }
  return out;
}
function raceSpin(){ return _raceRandom()<0.5?1:2; }   
function _raceSay(t){ try{ if(t!=null&&typeof mastSpeak==="function") mastSpeak(String(t)); }catch(e){} }
function _raceName(st,i){ const w=st.pl[i].who; return w==="cpu"?"The computer":w==="p2"?"Player 2":((typeof cap==="function")?cap(st.kid):st.kid); }
function _raceCpu(st){ return !!(st&&st.pl[st.turn]&&st.pl[st.turn].who==="cpu"); }
function _raceOn(){ return typeof gamesCurrentKey!=="function"||gamesCurrentKey()==="race"; }


function _raceLater(st,ms,fn){ const s=st.seq; st.armed=s; setTimeout(()=>{ if(raceState!==st||st.seq!==s||st.armed!==s) return; st.armed=null; if(!_raceOn()) return; fn(); },ms); }
function _raceSoon(st,ms,fn){ const s=st.seq; setTimeout(()=>{ if(raceState===st&&st.seq===s) fn(); },ms); }   
function _raceArm(st){
  if(!st||st.phase!=="play"||!st.wait||st.armed===st.seq) return;
  if(st.wait==="land") _raceLater(st,RACE_SPIN_MS,()=>_raceLand(st));
  else if(st.wait==="cpustep") _raceLater(st,RACE_STEP_MS,()=>{ st.wait=null; _raceStep(st); });
  else if(st.wait==="next") _raceLater(st,RACE_TURN_MS,()=>_raceNext(st));
}
function racePick(to){ const kid=masteryKid; if(RACE_TOS.indexOf(+to)<0) return; (raceSetup[kid]||(raceSetup[kid]={})).to=+to; _raceSay("Race to "+to); _mastRe(); }
function raceStart(mode){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}
  const kid=masteryKid, items=_raceItems(kid), dk=raceDecks(items,kid);
  if(raceState) raceState.seq++;   
  if(!dk.length){ raceState=null; _mastRe(); return; }
  const s=raceSetup[kid]||(raceSetup[kid]={}); mode=mode==="two"?"two":"cpu"; s.mode=mode; if(RACE_TOS.indexOf(s.to)<0) s.to=raceToFor(items,kid);
  raceState={kid:kid,deck:dk[0],game:"race",t0:Date.now(),phase:"play",mode:mode,to:s.to,pl:[{who:"kid",pos:0},{who:mode==="two"?"p2":"cpu",pos:0}],
    turn:0,spin:null,left:0,spinning:false,wait:null,armed:null,seq:0,fk:0,flash:null,wob:null,hop:null,nudge:false,hinted:false,won:null,gameLogged:false};
  _mastRe();
}
function raceAgain(){ const st=raceState; if(st) raceStart(st.mode); }
function raceDone(){ if(raceState) raceState.seq++; raceState=null; _mastRe(); }

function raceSpinTap(){
  const st=raceState; if(!st||st.kid!==masteryKid||st.phase!=="play"||_raceCpu(st)||st.spinning||st.wait||st.spin!=null) return;
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}
  st.nudge=false; _raceSpinGo(st);
}
function _raceSpinGo(st){ st.spinning=true; st.wait="land"; _raceArm(st); _mastRe(); }
function _raceLand(st){
  st.spinning=false; st.wait=null; st.spin=raceSpin(); st.left=st.spin;
  try{ if(typeof _matchTone==="function") _matchTone(st.spin===1?[660]:[660,880],0.16,0.08); }catch(e){}
  if(_raceCpu(st)){ st.wait="cpustep"; _raceArm(st); }
  else if(!st.hinted){ st.hinted=true; _raceSay("Tap the next square, and say its number!"); }
  _mastRe();
}

function raceSquareTap(n){
  const st=raceState; if(!st||st.kid!==masteryKid||st.phase!=="play"||_raceCpu(st)||st.spinning||st.wait) return;
  const p=st.pl[st.turn]; n=Number(n);
  if(st.spin==null||st.left<=0||n!==p.pos+1){
    st.wob={n:n,k:++st.fk}; if(st.spin==null) st.nudge=true;
    _raceSay(p.pos?p.pos:"Start");
    const k=st.fk; _raceSoon(st,RACE_WOB_MS,()=>{ if(st.wob&&st.wob.k===k){ st.wob=null; _mastRe(); } });
    _mastRe(); return;
  }
  _raceStep(st);
}

function _raceStep(st){
  const p=st.pl[st.turn]; if(st.left<=0||p.pos>=st.to) return;
  p.pos++; st.left--; st.hop=st.turn; st.wob=null; st.flash={n:p.pos,k:++st.fk};
  _raceSay(p.pos);
  const k=st.fk; _raceSoon(st,RACE_FLASH_MS,()=>{ if(st.flash&&st.flash.k===k){ st.flash=null; st.hop=null; _mastRe(); } });
  if(p.pos>=st.to){ _raceWin(st); return; }   
  st.wait=st.left>0?(_raceCpu(st)?"cpustep":null):"next"; _raceArm(st);
  _mastRe();
}
function _raceNext(st){
  st.wait=null; st.turn=1-st.turn; st.spin=null; st.left=0; st.nudge=false;
  if(_raceCpu(st)) _raceSpinGo(st); else _mastRe();
}

function raceLogEntry(st,now){
  if(!st||st.phase!=="done"||st.won==null||!st.pl[st.won]) return null;
  now=now!=null?now:Date.now();
  const e={game:"race",deck:String(st.deck||""),at:now,items:[],why:"free",mode:st.mode,to:st.to,won:st.pl[st.won].who};
  if(st.t0) e.secs=Math.max(0,Math.round((now-st.t0)/1000));
  return e;
}
function _raceWin(st){
  st.phase="done"; st.won=st.turn; st.wait=null; st.spinning=false; st.left=0;
  try{ const e=raceLogEntry(st); if(e&&typeof gameLogRound==="function") gameLogRound(st,e); }catch(x){}   
  try{ if(typeof matchDing==="function") matchDing(); }catch(e){}
  _raceSoon(st,RACE_WIN_MS,()=>_raceSay(raceWinLine(st).join(" ")));
  _mastRe();
}

function raceWinLine(st){
  if(!st||st.won==null) return [];
  const w=st.won, o=1-w, wn=_raceName(st,w), on=_raceName(st,o), op=st.pl[o].pos;
  return [wn+" got to "+st.to+" first"+(st.pl[w].who==="cpu"?" this time":"")+"!", on+" got all the way to "+op+". Good race!"];
}

function racePark(){ const st=raceState; if(st){ st.seq++; st.armed=null; st.flash=null; st.wob=null; st.hop=null; } return st; }
function raceResume(){ const st=raceState; if(st&&st.phase==="play"&&_raceOn()) _raceArm(st); }
function raceHear(){
  const st=raceState&&raceState.kid===masteryKid?raceState:null;
  if(!st){ _raceSay("Pick how far to race. Then pick who plays."); return; }
  if(st.phase==="done"){ _raceSay(raceWinLine(st).join(" ")); return; }
  if(_raceCpu(st)){ _raceSay("Watch the computer move, and say the numbers too!"); return; }
  _raceSay(st.spin==null?"Tap the spinner!":"Tap the next square, and say its number!");
}
const RACE_CSS='<style>'+
  '.nr{container-type:inline-size;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:manipulation;font-family:\'DM Sans\',sans-serif;padding:4px 10px 24px;margin:0 auto;max-width:1240px}'+
  '.nr button{font-family:inherit;-webkit-tap-highlight-color:transparent}'+
  '.nr-play{display:flex;flex-direction:column;align-items:center;gap:10px}'+
  '.nr-side{width:100%;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px 16px}'+
  '.nr-act{display:flex;flex-direction:column;align-items:center;gap:4px}.nr-fin{flex-basis:100%;text-align:center}'+
  '.nr-bw{position:relative;--sq:max(28px,min(calc((100vw - 90px)/10),calc((100vh - 220px - var(--walls))/var(--rows)),88px))}'+
  '@supports (width:1cqw){.nr-bw{--sq:max(28px,min(calc((100cqw - 40px)/10),calc((100vh - 220px - var(--walls))/var(--rows)),88px))}}'+
  '.nr-board{display:grid;grid-template-columns:repeat(10,var(--sq));column-gap:4px;align-items:center}'+
  '.nr-start{grid-row:1;grid-column:1/span 3;display:flex;align-items:center;gap:6px;height:calc(var(--sq)*.8);margin-bottom:6px;padding:0 10px;border-radius:12px;border:3px solid #16a34a;background:#f0fdf4;color:#15803d;font-weight:900;font-size:calc(var(--sq)*.24);cursor:pointer}'+
  '.nr-sq{position:relative;width:var(--sq);height:var(--sq);padding:0;border-radius:10px;border:2px solid #d6d3d1;background:#fff;color:#292524;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:flex-start}'+
  '.nr-sq.nr-band{background:#fafaf9}'+
  '.nr-n{font-size:calc(var(--sq)*.36);font-weight:800;line-height:1;margin-top:calc(var(--sq)*.05)}'+
  '.nr-sq.nr-ten{background:#e7e5e4;border-color:#78716c;border-width:3px}.nr-ten .nr-n{font-size:calc(var(--sq)*.46);font-weight:900;color:#0c0a09}'+
  '.nr-sq.nr-last{border:4px solid #16a34a;background:#f0fdf4}'+
  '.nr-ar{font-size:calc(var(--sq)*.16);color:#a8a29e;line-height:1;margin-top:1px}'+
  '.nr-flag{position:absolute;top:-9px;right:-9px;font-size:calc(var(--sq)*.26)}'+
  '.nr-wall{height:10px;border-radius:5px;background:#57534e;margin:3px 0}'+
  '.nr-link{height:16px;width:38%;justify-self:center;background:#d6d3d1;display:flex;align-items:center;justify-content:center;color:#57534e;font-size:11px;line-height:1}'+
  '.nr-toks{position:absolute;left:0;right:0;bottom:calc(var(--sq)*.03);display:flex;justify-content:center;gap:2px}'+
  '.nr-tok{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:calc(var(--sq)*.42);height:calc(var(--sq)*.42);border-radius:50%;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.35);font-size:calc(var(--sq)*.23);line-height:1}'+
  '.nr-start .nr-tok{width:calc(var(--sq)*.46);height:calc(var(--sq)*.46);font-size:calc(var(--sq)*.26)}'+
  '.nr-hop{animation:nrhop .45s ease-out}@keyframes nrhop{0%{transform:translateY(-25%) scale(1.2)}100%{transform:none}}'+
  '.nr-wob{animation:nrwob .5s}@keyframes nrwob{0%,100%{transform:none}20%{transform:rotate(-7deg)}40%{transform:rotate(6deg)}60%{transform:rotate(-4deg)}80%{transform:rotate(3deg)}}'+
  '.nr-flash{font-weight:900;line-height:1;font-size:64px;min-height:64px;text-align:center;animation:nrpop .25s ease-out}.nr-sayrow{display:flex;align-items:center;gap:8px;min-height:64px}'+
  '.nr-sq.nr-here{z-index:1;animation:nrhere .9s ease-out}@keyframes nrhere{0%{transform:scale(1.25)}60%{transform:scale(1.12)}100%{transform:none}}'+
  '@keyframes nrpop{0%{transform:scale(.4);opacity:0}100%{transform:none;opacity:1}}'+
  '.nr-who{display:flex;flex-direction:column;gap:6px}'+
  '.nr-pc{width:150px;max-width:170px;box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:16px;border:3px solid #e7e5e4;background:#fff;font-weight:800;font-size:15px;color:#44403c}'+
  '.nr-pc .nr-tok{width:40px;height:40px;font-size:22px;flex:none}.nr-pc.on{border-width:4px;box-shadow:0 3px 10px rgba(0,0,0,.15)}'+
  '.nr-at{font-size:24px;font-weight:900;color:#1c1917;margin-left:auto}'+
  '.nr-spin{width:120px;height:120px;flex:none;border-radius:50%;border:none;background:none;padding:0;cursor:pointer;position:relative}'+
  '.nr-spin svg{width:100%;height:100%;display:block}'+
  '.nr-arrow{transform-origin:75px 75px;transition:none}.nr-spinning .nr-arrow{animation:nrspin .3s linear infinite}@keyframes nrspin{100%{transform:rotate(360deg)}}'+
  '.nr-invite{animation:nrinv 1.2s ease-in-out infinite}@keyframes nrinv{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}'+
  '.nr-got{display:flex;align-items:center;gap:10px;font-size:44px;font-weight:900;color:#1c1917;min-height:56px}'+
  '.nr-dot{display:inline-block;width:22px;height:22px;border-radius:50%;margin:0 3px;border:3px solid #1c1917}'+
  '.nr-say{font-size:16px;font-weight:800;color:#57534e;text-align:center;min-height:22px}'+
  '.nr-big{padding:14px 30px;border-radius:999px;border:none;color:#fff;font-size:18px;font-weight:800;cursor:pointer}'+
  '.nr-opt{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:120px;padding:12px 14px;border-radius:20px;border:3px solid #e7e5e4;background:#fff;cursor:pointer;color:#292524}'+
  '.nr-mini{display:grid;grid-template-columns:repeat(10,7px);gap:2px}.nr-mini i{display:block;width:7px;height:7px;border-radius:2px;background:#a8a29e}.nr-mini i.t{background:#44403c}'+
  '.nr-mode{display:flex;flex-direction:column;align-items:center;gap:8px;min-width:170px;padding:16px 18px;border-radius:22px;border:3px solid #e7e5e4;background:#fff;cursor:pointer;color:#292524;font-size:16px;font-weight:800}'+
  '.nr-mode .nr-tok{width:56px;height:56px;font-size:30px}'+
  '.nr-burst{font-size:54px;animation:nrpop .4s ease-out}'+
  
  '@media (min-width:700px) and (min-aspect-ratio:5/4){.nr-play{flex-direction:row;align-items:flex-start;justify-content:center;gap:16px}'+
    '.nr-side{width:250px;flex:none;flex-direction:column;flex-wrap:nowrap;position:sticky;top:8px}.nr-pc{width:100%;max-width:none}.nr-spin{width:150px;height:150px}'+
    '.nr-bw{--sq:max(30px,min(calc((100vw - 380px)/10),calc((100vh - 40px - var(--walls))/var(--rows)),96px))}'+
    '@supports (width:1cqw){.nr-bw{--sq:max(30px,min(calc((100cqw - 306px)/10),calc((100vh - 40px - var(--walls))/var(--rows)),96px))}}}'+
  '@media (min-width:1400px) and (min-aspect-ratio:5/4){.nr-side{width:300px}.nr-spin{width:200px;height:200px}.nr-flash{font-size:96px;min-height:96px}.nr-got{font-size:56px}.nr-pc{font-size:18px}}'+
'</style>';
function _raceCol(st,i,color){ const w=st.pl[i].who; return w==="kid"?color:RACE_BG[w]; }
function _raceTokHtml(st,i,color,cls){ const w=st.pl[i].who, bg=_raceCol(st,i,color); return '<span class="nr-tok'+(cls?' '+cls:'')+'" style="background:'+bg+'" aria-label="'+_raceName(st,i)+'">'+RACE_FACE[w]+'</span>'; }
function _raceToksHtml(st,n,color){ let h=''; st.pl.forEach((p,i)=>{ if(p.pos===n) h+=_raceTokHtml(st,i,color,st.hop===i&&n>0?'nr-hop':''); }); return h; }

function raceBoardHtml(st,color){
  const B=raceBoard(st.to), R=Math.ceil(st.to/10), live=st.phase==="play";
  let h='<div class="nr-bw" style="--rows:'+(R+0.85)+';--walls:'+((R-1)*16)+'px"><div class="nr-board">';
  h+='<button class="nr-start'+(st.wob&&st.wob.n===0?' nr-wob':'')+'" style="grid-row:1" onclick="raceSquareTap(0)" aria-label="Start">\u{1F6A6} START '+_raceToksHtml(st,0,color)+'</button>';
  B.forEach(s=>{ const gr=2+s.row*2, gc=s.col+1;
    const ar=(s.last||s.ten)?'':(s.dir>0?'→':'←');   
    const at=st.pl.findIndex(p=>p.pos===s.n), tint=at<0?'':';background:'+_raceCol(st,at,color)+'22;border-color:'+_raceCol(st,at,color);   
    h+='<button class="nr-sq'+(s.ten?' nr-ten':'')+(s.last?' nr-last':'')+(s.row%2?' nr-band':'')+(st.wob&&st.wob.n===s.n?' nr-wob':'')+(st.flash&&st.flash.n===s.n?' nr-here':'')+'" style="grid-row:'+gr+';grid-column:'+gc+tint+'"'+(live?' onclick="raceSquareTap('+s.n+')"':'')+' aria-label="'+s.n+'">'+
      '<span class="nr-n">'+s.n+'</span>'+(ar&&at<0?'<span class="nr-ar">'+ar+'</span>':'')+(s.last?'<span class="nr-flag">\u{1F3C1}</span>':'')+'<span class="nr-toks">'+_raceToksHtml(st,s.n,color)+'</span></button>'; });
  for(let r=0;r<R-1;r++){ const gr=3+r*2, turn=r%2?1:10;
    h+='<div class="nr-wall" style="grid-row:'+gr+';grid-column:'+(turn===10?'1/span 9':'2/span 9')+'"></div><div class="nr-link" style="grid-row:'+gr+';grid-column:'+turn+'">▼</div>'; }
  return h+'</div></div>';
}

function _raceSpinnerHtml(st,color,mine){
  const ang=st.spin===1?270:st.spin===2?90:0, inv=mine&&st.spin==null&&!st.spinning&&!st.wait;
  let h='<button class="nr-spin'+(st.spinning?' nr-spinning':'')+(inv?' nr-invite':'')+(st.nudge&&inv?' nr-wob':'')+'"'+(mine?' onclick="raceSpinTap()"':'')+' aria-label="Spinner">';
  h+='<svg viewBox="0 0 150 150"><path d="M75 4 A71 71 0 0 0 75 146 Z" fill="#fde68a" stroke="#1c1917" stroke-width="4"/><path d="M75 4 A71 71 0 0 1 75 146 Z" fill="#bfdbfe" stroke="#1c1917" stroke-width="4"/>'+
    '<text x="38" y="72" font-size="34" font-weight="900" text-anchor="middle" fill="#1c1917">1</text><circle cx="38" cy="96" r="7" fill="#1c1917"/>'+
    '<text x="112" y="72" font-size="34" font-weight="900" text-anchor="middle" fill="#1c1917">2</text><circle cx="102" cy="96" r="7" fill="#1c1917"/><circle cx="122" cy="96" r="7" fill="#1c1917"/>'+
    '<g class="nr-arrow" style="transform:rotate('+(st.spinning?0:ang)+'deg)"><path d="M75 75 L75 20" stroke="'+color+'" stroke-width="9" stroke-linecap="round"/><path d="M75 10 L62 30 L88 30 Z" fill="'+color+'"/></g>'+
    '<circle cx="75" cy="75" r="10" fill="#1c1917"/></svg></button>';
  return h;
}
function _raceGotHtml(st){
  if(st.spin==null) return '<div class="nr-got"></div>';
  let d=''; for(let i=0;i<st.spin;i++) d+='<span class="nr-dot" style="background:'+(i<st.left?'#1c1917':'transparent')+'"></span>';
  return '<div class="nr-got" aria-label="'+st.spin+'">'+st.spin+'<span>'+d+'</span></div>';
}
function _raceStartHtml(kid,color){
  const items=_raceItems(kid), s=raceSetup[kid]||{}, to=RACE_TOS.indexOf(s.to)>=0?s.to:raceToFor(items,kid), ex={pl:[{who:"kid"},{who:"cpu"}],kid:kid}, ex2={pl:[{who:"kid"},{who:"p2"}],kid:kid};
  let h='<div style="text-align:center;margin:14px 0 6px"><div style="font-size:60px;line-height:1">\u{1F3C1}</div><div style="font-family:\'Fraunces\',serif;font-size:26px;font-weight:800;color:#292524;margin:6px 0 2px">Number Race</div>'+
    '<button onclick="raceHear()" aria-label="Hear it" style="width:46px;height:46px;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:20px;cursor:pointer;margin:4px 0">\u{1F50A}</button></div>';
  h+='<div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin:6px 0 18px">';
  RACE_TOS.forEach(t=>{ const on=t===to; let m='<span class="nr-mini">'; for(let i=1;i<=t;i++) m+='<i'+(i%10===0?' class="t"':'')+'></i>'; m+='</span>';
    h+='<button class="nr-opt" onclick="racePick('+t+')" aria-pressed="'+on+'" aria-label="To '+t+'" style="'+(on?'border-color:'+color+';background:#fff;box-shadow:0 0 0 3px '+color+'33':'')+'"><span style="font-size:34px;font-weight:900;line-height:1">'+(on?'✓ ':'')+t+'</span>'+m+'<span style="font-size:13px;font-weight:700;color:#78716c">to '+t+'</span></button>'; });
  h+='</div><div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap">';
  h+='<button class="nr-mode" onclick="raceStart(\'cpu\')" aria-label="Me and the computer"><span style="display:flex;gap:8px;align-items:center">'+_raceTokHtml(ex,0,color)+'<span style="font-size:22px">vs</span>'+_raceTokHtml(ex,1,color)+'</span>Me and the computer</button>';
  h+='<button class="nr-mode" onclick="raceStart(\'two\')" aria-label="Two players"><span style="display:flex;gap:8px;align-items:center">'+_raceTokHtml(ex2,0,color)+'<span style="font-size:22px">vs</span>'+_raceTokHtml(ex2,1,color)+'</span>Two players</button>';
  h+='</div><div style="font-size:13px;color:#78716c;text-align:center;max-width:520px;margin:16px auto 0">Spin a 1 or a 2, then tap one square for each dot and say its number — on 4 with a 2, say “5, 6”. First to the end wins.</div>';
  return h;
}
function buildRaceHtml(color){
  color=color||"#2563eb";
  let h=RACE_CSS+'<div class="nr">';
  const kid=masteryKid;
  if(!raceDecks(_raceItems(kid),kid).length&&!(raceState&&raceState.kid===kid)) return h+'<div class="mast-none">Number Race needs a numbers deck — cards with the numbers 1, 2, 3…</div></div>';
  const st=raceState&&raceState.kid===kid?raceState:null;
  if(!st) return h+_raceStartHtml(kid,color)+'</div>';
  _raceArm(st);   
  const cpu=_raceCpu(st), mine=st.phase==="play"&&!cpu;
  h+='<div class="nr-play"><div class="nr-side">';
  h+='<div class="nr-who">'; st.pl.forEach((p,i)=>{ const on=st.phase==="play"?st.turn===i:st.won===i, bc=p.who==="kid"?color:RACE_BG[p.who];
    h+='<div class="nr-pc'+(on?' on':'')+'" style="'+(on?'border-color:'+bc:'')+'">'+_raceTokHtml(st,i,color)+'<span>'+(on&&st.phase==="play"?'\u{1F449}':'')+'</span><span class="nr-at">'+(p.pos||'')+'</span></div>'; });
  h+='</div>';
  if(st.phase==="done"){
    const L=raceWinLine(st);
    h+='<div class="nr-fin"><div class="nr-burst">\u{1F389}'+_raceTokHtml(st,st.won,color)+'\u{1F3C1}</div>';
    h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800;color:#292524;margin:6px 0 2px">'+L[0]+'</div><div style="font-size:15px;font-weight:700;color:#57534e;margin-bottom:12px">'+L[1]+'</div>';
    h+='<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="nr-big" onclick="raceAgain()" style="background:'+color+'">\u{1F501} Play again</button>'+
      '<button class="nr-big" onclick="raceDone()" style="background:#fff;color:#44403c;border:2px solid #d6d3d1">✓ Done</button></div></div>';
  } else {
    h+=_raceSpinnerHtml(st,color,mine)+'<div class="nr-act">'+_raceGotHtml(st);
    const say=cpu?'\u{1F916} '+(st.spin==null?'spins…':'moves…'):(st.spinning?'':st.spin==null?'\u{1F446} Spin!':'\u{1F446} Tap the next square!');
    if(st.flash) h+='<div class="nr-flash" style="color:'+_raceCol(st,st.turn,color)+'">'+st.flash.n+'</div></div>';
    else h+='<div class="nr-sayrow"><span class="nr-say">'+say+'</span><button onclick="raceHear()" aria-label="Hear it" style="width:42px;height:42px;flex:none;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:18px;cursor:pointer">\u{1F50A}</button></div></div>';
  }
  h+='</div>'+raceBoardHtml(st,color)+'</div>';
  return h+'</div>';
}






















let tnState=null;   
let _tnRandom=Math.random;   
const TN_ROUND=10, TN_CARDS=TN_ROUND/2, TN_MIN=4, TN_BEAT=700, TN_BEAT_WRONG=1400, TN_SWIPE=70;
function _tnItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid,"truenot"):[]; }   
function _tnShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_tnRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function _tnRaw(fn){ const had=(typeof _gdRaw!=="undefined")?_gdRaw:null; try{ if(had!==null) _gdRaw=true; return fn(); } finally{ if(had!==null) _gdRaw=had; } }
function tnDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"truenot",deck); }
function tnGate(kid){ try{ const s=(typeof masteryData!=="undefined"&&masteryData&&masteryData[(kid||masteryKid)+"_settings"])||{}; return s.gate_tier||"weekly"; }catch(e){ return "weekly"; } }

function tnReady(it,kid){ if(!it||it.status!=="active") return false; return (typeof mastTierAtLeast==="function")?mastTierAtLeast(it.tier,tnGate(kid)):true; }
function _tnWhichPool(items,kid){ return _tnRaw(()=>whichPool(items,WHICH_MIX,kid)); }
function _tnModes(items,kid){ return _tnRaw(()=>whichDeckModes(items,kid)); }

function _tnName(it,mode){ return mode==="answer"?_whichNorm(_whichBack(it)):String(it&&it.prompt||"").trim().toLowerCase(); }
function _tnClaimText(it,mode){ return mode==="answer"?_whichBack(it):_matchPlain(it&&it.prompt); }

function tnLures(it,pool,mode){
  const own=_tnName(it,mode), seen={};
  return (pool||[]).filter(x=>{ if(!x||x.id===it.id||x.subject!==it.subject) return false; const n=_tnName(x,mode); if(!n||n===own||seen[n]) return false; seen[n]=1; return true; });
}

function tnPool(items,deck,kid){
  kid=kid||masteryKid;
  const all=_tnWhichPool(items,kid), modes=_tnModes(items,kid);
  return all.filter(i=>(deck===WHICH_MIX||(i.subject||"Other")===deck)&&tnReady(i,kid)&&tnLures(i,all,modes[i.subject||"Other"]).length>0);
}
function tnDecks(items,kid){
  kid=kid||masteryKid;
  const n={}; tnPool(items,WHICH_MIX,kid).forEach(i=>{ const d=i.subject||"Other"; n[d]=(n[d]||0)+1; });
  return Object.keys(n).filter(d=>n[d]>=TN_MIN&&tnDeckOn(kid,d)).sort();
}



function tnOrder(n){
  const adj=a=>a.some((x,i)=>i>0&&a[i-1]===x);
  let ks=null;
  for(let tries=0;tries<60&&n>=2;tries++){ const a=[]; for(let k=0;k<n;k++) a.push(k,k); _tnShuffle(a); if(!adj(a)){ ks=a; break; } }
  if(!ks){ const p=[]; for(let k=0;k<n;k++) p.push(k); _tnShuffle(p); ks=p.concat(p); }
  const firstTrue=[]; for(let k=0;k<n;k++) firstTrue.push(_tnRandom()<0.5);
  const seen={}; return ks.map(k=>{ const one=!seen[k]; seen[k]=1; return {k:k,truth:one?firstTrue[k]:!firstTrue[k]}; });
}

function _tnTurn(it,pool,mode,truth,back){
  const lures=tnLures(it,pool,mode); if(!truth&&!lures.length) truth=true;
  const c=truth?it:lures[Math.floor(_tnRandom()*lures.length)];
  return {pid:it.id,mode:mode,cpid:c.id,truth:!!truth,done:false,right:false,first:false,wrong:{},back:!!back};
}

function _tnSay(st,t){
  t=t||(st&&st.turns[st.i]); if(!st||!t||(typeof mastView!=="undefined"&&mastView!=="truenot")) return;
  const items=_tnItems(st.kid), it=items.find(x=>x&&x.id===t.pid), c=items.find(x=>x&&x.id===t.cpid);
  if(t.mode==="answer"){ if(it&&it.prompt&&!whichSilent(it)) try{ mastSpeak(_matchPlain(it.prompt)); }catch(e){} }
  else if(c&&c.prompt) try{ mastSpeak(_matchPlain(c.prompt)); }catch(e){}
}
function tnSayAgain(){ const st=tnState; if(st&&st.phase==="play") _tnSay(st); }
function tnStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const items=_tnItems(), mix=deck===WHICH_MIX, modes=_tnModes(items), ok=tnDecks(items), all=_tnWhichPool(items,masteryKid);
  const pool=tnPool(items,deck).filter(i=>ok.indexOf(i.subject||"Other")>=0);
  if(pool.length<TN_MIN||(!mix&&!tnDeckOn(masteryKid,deck))){ tnState=null; _mastRe(); return; }   
  const picks=_tnShuffle(pool.slice()).slice(0,TN_CARDS);   
  const turns=tnOrder(picks.length).map(o=>{ const it=picks[o.k]; return _tnTurn(it,all,modes[it.subject||"Other"],o.truth,false); });
  tnState={kid:masteryKid,deck:deck,mix:mix,game:"truenot",t0:Date.now(),turns:turns,i:0,lock:false,fly:null,shake:false,phase:turns.length?"play":"done",first:0,of:picks.length,isPB:false,prevBest:null,returned:{}};
  _mastRe();
  _tnSay(tnState);   
}
function tnChangeDeck(){ tnState=null; _mastRe(); }   


function tnJudge(st,call){
  const t=st&&st.turns[st.i]; if(!t||t.done||st.lock) return null;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  t.done=true; t.right=!!call===t.truth;
  if(!t.right) t.wrong[String(t.cpid)]=1;
  if(t.back){ t.first=t.right; return t.right?"right":"wrong"; }   
  const mate=st.turns.find(x=>x!==t&&!x.back&&x.pid===t.pid);
  if(mate&&!mate.done){ t.nolog=true; t.first=false; }   
  else {
    if(mate) Object.keys(mate.wrong||{}).forEach(k=>{ t.wrong[k]=1; });   
    t.first=t.right&&(!mate||mate.right);
    if(t.first) st.first++;
  }
  return t.right?"right":"wrong";
}

function tnSwipe(call){
  const st=tnState; if(!st||st.phase!=="play") return;
  const t=st.turns[st.i], r=tnJudge(st,call); if(!r) return;
  if(r==="right"){ try{ matchDing(); }catch(e){} st.fly=call?"right":"left"; }
  else {
    try{ matchBonk(); }catch(e){} st.shake=true;
    
    if(!t.back&&!st.returned[t.pid]){ st.returned[t.pid]=1;
      const items=_tnItems(st.kid), it=items.find(x=>x&&x.id===t.pid);
      if(it) st.turns.push(_tnTurn(it,_tnWhichPool(items,st.kid),t.mode,_tnRandom()<0.5,true)); }
  }
  st.lock=true; const at=st.i;
  _mastRe();
  setTimeout(()=>{ if(tnState===st&&st.lock&&st.i===at) tnNext(st); },r==="right"?TN_BEAT:TN_BEAT_WRONG);   
}

function _tnStep(st){
  st.lock=false; st.fly=null; st.shake=false; st.i++;
  if(st.i>=st.turns.length) tnFinish(st);
}
function tnNext(st){
  st=st||tnState; if(!st||st!==tnState) return;
  _tnStep(st); _mastRe();
  if(st.phase==="play") _tnSay(st);
}

function tnResume(){
  const st=tnState; if(!st||st.phase!=="play") return;
  if(st.lock) _tnStep(st);
  if(st.phase==="play") _tnSay(st);
}
function tnBestKey(deck){ return deck+" \u{00B7} truenot"; }
function tnFinish(st){
  st.phase="done"; st.lock=false; st.fly=null; st.shake=false;
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=tnBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  try{ if(st.of>0&&st.first===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{2705} You called them all!",{noSong:true}); }catch(e){}
}

function tnDown(ev){
  const st=tnState; if(!st||st.phase!=="play"||st.lock||!ev||ev.button>0) return;
  const el=ev.currentTarget; if(!el) return;
  const x0=ev.clientX, pid=ev.pointerId; let moved=false, dx=0;
  try{ el.setPointerCapture(pid); }catch(e){}
  const move=e=>{ dx=e.clientX-x0; if(!moved&&Math.abs(dx)<8) return; moved=true; el.style.transition="none"; el.style.transform="translateX("+dx+"px) rotate("+(dx/18)+"deg)"; };
  const up=e=>{
    el.removeEventListener("pointermove",move); el.removeEventListener("pointerup",up); el.removeEventListener("pointercancel",up);
    try{ el.releasePointerCapture(pid); }catch(x){}
    el.style.transition=""; el.style.transform="";
    if(!moved){ tnSayAgain(); return; }
    if(e.type==="pointercancel"||Math.abs(dx)<TN_SWIPE) return;
    tnSwipe(dx>0);
  };
  el.addEventListener("pointermove",move); el.addEventListener("pointerup",up); el.addEventListener("pointercancel",up);
}
const TN_CSS='<style>.tn-card{position:relative;max-width:360px;margin:0 auto;min-height:220px;padding:18px 16px;border-radius:24px;border:3px solid #e2ddd6;background:#fff;box-shadow:0 8px 24px rgba(0,0,0,.08);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:pan-y;-webkit-tap-highlight-color:transparent;transition:transform .45s ease-in,opacity .4s}'+
  '.tn-card .memoji,.tn-card img,.tn-card svg{pointer-events:none}.tn-card.tn-fly-right{transform:translateX(120vw) rotate(18deg);opacity:0}.tn-card.tn-fly-left{transform:translateX(-120vw) rotate(-18deg);opacity:0}'+
  '.tn-card.tn-shake{animation:tnShake .5s;border-color:#f59e0b;background:#fffbeb}@keyframes tnShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-10px)}40%{transform:translateX(9px)}60%{transform:translateX(-6px)}80%{transform:translateX(4px)}}'+
  '.tn-front{font-family:\'Fraunces\',serif;font-weight:800;color:#292524;text-align:center;line-height:1.1;overflow-wrap:anywhere;pointer-events:none}.tn-vis{pointer-events:none;transform:scale(1.5);margin:14px 0}'+
  '.tn-claim{pointer-events:none;padding:10px 18px;border-radius:14px;background:#f5f3ff;border:2px solid #ddd6fe;font-family:\'Fraunces\',serif;font-weight:800;color:#4c1d95;text-align:center;line-height:1.1;overflow-wrap:anywhere}'+
  '.tn-btn{flex:1;max-width:170px;padding:16px 10px;border-radius:18px;border:3px solid;font-size:18px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif;-webkit-tap-highlight-color:transparent}.tn-btn[disabled]{opacity:.45;cursor:default}'+
  '.tn-no{border-color:#fca5a5;background:#fef2f2;color:#b91c1c}.tn-yes{border-color:#86efac;background:#f0fdf4;color:#15803d}</style>';
function buildTnHtml(color){
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=TN_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_tnItems(), decks=tnDecks(items);
  if(!decks.length){ h+='<div class="mast-none">No decks ready for True / Not true yet \u{2014} it plays cards that have reached the gate level (the Sprint rule), '+TN_MIN+' or more in a deck.</div></div>'; return h; }
  const st=tnState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="tnStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,esc(dk)); });
    if(decks.length>1) h+=chip(WHICH_MIX,"\u{1F3B2} "+WHICH_MIX);
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{2705} Pick a deck. A card and a claim come up \u{2014} swipe right if it\u2019s true, left if it\u2019s not!</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[tnBestKey(st.deck)];
  if(st.phase==="play"){
    const t=st.turns[st.i], it=t?items.find(x=>x&&x.id===t.pid):null, c=t?items.find(x=>x&&x.id===t.cpid):null, ans=!!(t&&t.mode==="answer"), mute=ans&&whichSilent(it);
    if(typeof gameCardShown==="function") gameCardShown(t);   
    h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px"><div style="display:flex;gap:6px;flex-wrap:wrap">';
    st.turns.forEach((x,ix)=>{ const cur=ix===st.i; h+='<span style="width:14px;height:14px;border-radius:50%;display:inline-block;'+(x.done?'background:'+(x.right?'#16a34a':'#f59e0b'):cur?'background:#fff;border:3px solid '+color:'background:#e7e5e4')+'"></span>'; });   
    h+='</div><span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
      '<button onclick="tnChangeDeck()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{1F5C2} Change deck</button></span></div>';
    h+='<div style="text-align:center;font-size:17px;font-weight:800;color:'+(st.shake?'#b45309':'#57534e')+';margin:10px 0 12px">'+(st.shake?'Not that one.':st.lock?(t.truth?'\u{2705} True!':'\u{274C} Not true!'):(ans?'Do these go together?':'Is this what you hear?'))+'</div>';
    
    h+='<div class="tn-card'+(st.fly==='right'?' tn-fly-right':st.fly==='left'?' tn-fly-left':'')+(st.shake?' tn-shake':'')+'" role="group" aria-label="Statement '+(st.i+1)+'" onpointerdown="tnDown(event)">';
    if(ans){ const fr=_matchPlain(it&&it.prompt), cl=_tnClaimText(c,"answer");
      h+='<div class="tn-front" style="font-size:'+(fr.length<=8?'46px':fr.length<=18?'32px':'22px')+'">'+esc(fr)+'</div>';
      h+='<div style="font-size:12px;font-weight:800;color:#a8a29e;text-transform:uppercase;letter-spacing:.08em;pointer-events:none">is</div>';
      h+='<div class="tn-claim" style="font-size:'+(cl.length<=6?'40px':cl.length<=14?'28px':'20px')+'">'+esc(cl)+'</div>';
    } else h+='<span class="tn-vis">'+(_smTileVis(it)||'')+'</span>';   
    h+='</div>';
    h+='<div style="display:flex;justify-content:center;margin:14px 0 6px">'+(mute?'':'<button onclick="tnSayAgain()" aria-label="Hear it again" style="width:64px;height:64px;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:30px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">\u{1F50A}</button>')+'</div>';
    h+='<div style="display:flex;gap:12px;justify-content:center;margin-top:6px"><button class="tn-btn tn-no" onclick="tnSwipe(false)"'+(st.lock?' disabled':'')+'>\u{2B05} \u{274C} Not true</button><button class="tn-btn tn-yes" onclick="tnSwipe(true)"'+(st.lock?' disabled':'')+'>\u{2705} True \u{27A1}</button></div>';
    return h+'</div>';
  }
  
  h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} All called!</div>';
  h+='<div style="font-size:17px;font-weight:800;color:#57534e;margin-top:10px">\u{2705} '+st.first+' of '+st.of+' cards right both ways'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
  h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">';
  h+='<button onclick="tnStart(\''+q(st.deck)+'\')" style="padding:12px 24px;border-radius:999px;border:none;background:'+color+';color:#fff;font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">\u{1F501} Play again</button>';
  if(decks.length>1&&!st.mix) h+='<button onclick="tnStart(\''+q(WHICH_MIX)+'\')" style="padding:12px 24px;border-radius:999px;border:2px solid '+color+';background:#fff;color:'+color+';font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">\u{1F3B2} '+WHICH_MIX+'</button>';
  return h+'</div></div></div>';
}

























let sureState=null;   
let _sureRandom=Math.random;   
const SURE_ROUND=8, SURE_MIN=3, SURE_BEAT=900;
const SURE_NUM=/^[-+]?\d+([.,]\d+)?$/;
function _sureItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid,"sure"):[]; }   
function _sureShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_sureRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function _sureRaw(fn){ const had=(typeof _gdRaw!=="undefined")?_gdRaw:null; try{ if(had!==null) _gdRaw=true; return fn(); } finally{ if(had!==null) _gdRaw=had; } }
function sureDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"sure",deck); }
function _sureWhichPool(items,kid){ return _sureRaw(()=>whichPool(items,WHICH_MIX,kid)); }
function _sureModes(items,kid){ return _sureRaw(()=>whichDeckModes(items,kid)); }
function _sureIt(st,pid){ return _sureItems(st.kid).find(x=>x&&x.id===pid)||null; }
function sureName(it){ return _matchPlain(it&&it.prompt); }

function sureDecks(items,kid){
  kid=kid||masteryKid;
  const n={}; _sureWhichPool(items,kid).forEach(i=>{ const d=i.subject||"Other"; n[d]=(n[d]||0)+1; });
  return Object.keys(n).filter(d=>n[d]>=SURE_MIN&&sureDeckOn(kid,d)).sort();
}
function surePool(items,deck,kid){ kid=kid||masteryKid; const ok=sureDecks(items,kid); return _sureWhichPool(items,kid).filter(i=>ok.indexOf(i.subject||"Other")>=0&&(deck===WHICH_MIX||(i.subject||"Other")===deck)); }

function sureKind(it,mode){ if(mode!=="answer") return "say"; return SURE_NUM.test(String(_whichBack(it)).trim())?"type":"pick"; }

function sureAnswer(it,act){ return act==="say"?sureName(it):_whichBack(it); }

function _sureLures(st,pid){
  const it=_sureIt(st,pid); if(!it) return [];
  const own=_whichBack(it), seen={}; seen[_whichNorm(own)]=1;
  const more=_sureShuffle(_sureWhichPool(_sureItems(st.kid),st.kid).filter(x=>x.id!==pid&&(x.subject||"Other")===(it.subject||"Other"))).map(x=>_whichBack(x)).filter(b=>b&&!seen[_whichNorm(b)]&&(seen[_whichNorm(b)]=1)).slice(0,2);
  return _sureShuffle([own].concat(more));
}
function _sureTurn(it,mode,back){ return {pid:it.id,act:sureKind(it,mode),mode:mode,step:"sure",sure:null,ok:null,done:false,first:false,wrong:{},back:!!back,fail:false}; }

function _sureSay(st,t){
  t=t||(st&&st.turns[st.i]); if(!st||!t||(typeof mastView!=="undefined"&&mastView!=="sure")) return;
  const it=_sureIt(st,t.pid); if(!it) return;
  if(t.step==="flip"){ const ans=sureAnswer(it,t.act); try{ mastSpeak(t.ok===false&&t.sure?ans+". "+ans+".":ans); }catch(e){} return; }   
  if(t.mode==="answer"&&!whichSilent(it)) try{ mastSpeak(sureName(it)); }catch(e){}
}
function sureSayAgain(){ const st=sureState; if(st&&st.phase==="play") _sureSay(st); }
function sureStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const items=_sureItems(), mix=deck===WHICH_MIX, modes=_sureModes(items);
  const pool=surePool(items,deck);
  if(pool.length<SURE_MIN||(!mix&&!sureDeckOn(masteryKid,deck))){ sureState=null; _mastRe(); return; }   
  const turns=_sureShuffle(pool.slice()).slice(0,SURE_ROUND).map(it=>_sureTurn(it,modes[it.subject||"Other"],false));
  sureState={kid:masteryKid,deck:deck,mix:mix,game:"sure",t0:Date.now(),turns:turns,i:0,lock:false,seq:0,phase:turns.length?"play":"done",first:0,of:turns.length,isPB:false,prevBest:null,returned:{},tally:{sr:0,sw:0,nr:0,nw:0}};
  if(typeof gameJudgeMode==="function"){ sureState.judge=gameJudgeMode(masteryKid); sureState.nch=gameJudgeChoices(masteryKid); }   
  _mastRe();
  _sureSay(sureState);
}
function sureChangeDeck(){ sureState=null; _mastRe(); }   
function _sureOpen(st,step){ const t=st&&st.turns[st.i]; return (st&&st.phase==="play"&&!st.lock&&t&&!t.done&&t.step===step)?t:null; }

function sureCall(sure){
  const st=sureState, t=_sureOpen(st,"sure"); if(!t) return;
  t.sure=!!sure; t.step="produce";
  if(t.act==="pick") t.opts=_sureLures(st,t.pid);
  if(t.act==="type") t.typed="";
  if(st.judge) _sureJudgeOpen(st,t);   
  _mastRe();
}
function sureSaid(){   
  const st=sureState, t=_sureOpen(st,"produce"); if(!t||t.act!=="say") return;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(t.gj){ gameJudgeSaid(); return; }   
  _sureJudged(st,t,true);   
}

function _sureJudgeOpen(st,t){
  if(!st.judge||t.act!=="say"||typeof gameJudgeAct!=="function") return;
  const it=_sureIt(st,t.pid); if(!it) return;
  const deck=it.subject||"Other", names=_sureWhichPool(_sureItems(st.kid),st.kid).filter(x=>x&&x.id!==it.id&&(x.subject||"Other")===deck).map(x=>sureName(x));
  if(gameJudgeAct(st,t,{kid:st.kid,deck:deck,right:sureName(it),names:names,mode:st.judge,n:st.nch,shuffle:_sureShuffle,
    live:()=>sureState===st&&_sureOpen(st,"produce")===t, line:s=>{ t.gjLine=s; },
    onRight:x=>_sureJudged(st,x,true), onWrong:(x,g)=>_sureJudged(st,x,false,g)})) t.judge=st.judge;   
}
function _sureJudged(st,t,right,given){
  if(!right&&given!=null&&String(given)!==""&&t.judge!=="mom") t.picked=String(given);   
  _sureAfter(st,t,sureJudge(st,t,!!right));
  if(right) _sureSay(st,t);   
}
function sureKey(ch){   
  const st=sureState, t=_sureOpen(st,"produce"); if(!t||t.act!=="type") return;
  if(ch==="back") t.typed=t.typed.slice(0,-1); else if(t.typed.length<6) t.typed+=ch;
  _mastRe();
}
function _sureAnsOk(act,given,back){ if(act==="pick") return String(given)===String(back); return (typeof mstTypeAnsOk==="function")?mstTypeAnsOk(given,back):Number(String(given).replace(",","."))===Number(String(back).replace(",",".")); }

function sureJudge(st,t,okNow){
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  t.ok=!!okNow; t.done=true; t.step="flip";
  if(t.ok){ t.first=true; if(!t.back) st.first++; }
  else { t.first=false; t.fail=true; t.wrong[t.sure?"sure":"unsure"]=1; }
  if(!t.back){ const k=(t.sure?"s":"n")+(t.ok?"r":"w"); st.tally[k]=(st.tally[k]||0)+1; }
  return t.ok?"right":"wrong";
}
function sureCheck(){
  const st=sureState, t=_sureOpen(st,"produce"); if(!t||t.act!=="type"||!t.typed) return;
  _sureAfter(st,t,sureJudge(st,t,_sureAnsOk("type",t.typed,_whichBack(_sureIt(st,t.pid)))));
}
function surePickTap(i){
  const st=sureState, t=_sureOpen(st,"produce"); if(!t||t.act!=="pick"||!t.opts||t.opts[i]==null) return;
  t.picked=t.opts[i];
  _sureAfter(st,t,sureJudge(st,t,_sureAnsOk("pick",t.opts[i],_whichBack(_sureIt(st,t.pid)))));
}

function _sureAfter(st,t,r){
  if(r==="right"){ try{ matchDing(); }catch(e){} st.lock=true; const seq=++st.seq; _mastRe(); if(t.act!=="say") _sureSay(st,t);
    setTimeout(()=>{ if(sureState===st&&st.lock&&st.seq===seq) sureNext(st); },SURE_BEAT); return; }   
  try{ matchBonk(); }catch(e){}
  
  if(!t.back&&!st.returned[t.pid]){ st.returned[t.pid]=1; const it=_sureIt(st,t.pid);
    if(it){ const nt=_sureTurn(it,t.mode,true); let at=st.turns.length; if(t.sure){ nt.sureFirst=true; const j=st.turns.findIndex((x,ix)=>ix>st.i&&x.back&&!x.sureFirst); if(j>=0) at=j; } st.turns.splice(at,0,nt); } }
  _mastRe(); _sureSay(st,t);
}
function sureGotIt(){   
  const st=sureState, t=st&&st.turns[st.i]; if(!st||st.phase!=="play"||st.lock||!t||!t.done||t.ok!==false) return;
  sureNext(st);
}
function sureNext(st){
  st=st||sureState; if(!st||st!==sureState) return;
  st.lock=false; st.i++;
  if(st.i>=st.turns.length){ sureFinish(st); _mastRe(); return; }
  _mastRe(); _sureSay(st);
}
function sureBestKey(deck){ return deck+" \u{00B7} sure"; }
function sureFinish(st){
  st.phase="done"; st.lock=false;
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=sureBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  try{ if(st.of>0&&st.first===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F914} You knew them all!",{noSong:true}); }catch(e){}
}

function sureResume(){
  const st=sureState; if(!st||st.phase!=="play") return;
  if(st.lock){ st.lock=false; st.i++; if(st.i>=st.turns.length){ sureFinish(st); return; } }
  _sureSay(st);
}
const SURE_CSS='<style>.sure-card{width:200px;min-height:150px;border-radius:18px;border:3px solid #a78bfa;background:#f5f3ff;display:flex;align-items:center;justify-content:center;overflow:hidden;margin:0 auto;padding:8px;box-sizing:border-box}.sure-card .sure-vis{pointer-events:none;transform:scale(1.5)}'+
  '.sure-card .sure-txt{pointer-events:none;font-family:\'Fraunces\',serif;font-weight:800;line-height:1.1;color:#292524;text-align:center;overflow-wrap:anywhere}'+
  '.sure-flip{max-width:360px;margin:12px auto 0;padding:14px 16px;border-radius:18px;border:3px solid;text-align:center;font-family:\'Fraunces\',serif;font-weight:800;line-height:1.15;overflow-wrap:anywhere}'+
  '.sure-flip.sure-ok{border-color:#16a34a;background:#f0fdf4;color:#15803d}.sure-flip.sure-soft{border-color:#f59e0b;background:#fffbeb;color:#b45309}.sure-flip.sure-loud{border-color:#dc2626;background:#fef2f2;color:#b91c1c;box-shadow:0 0 0 6px #fecaca;animation:sureLoud .6s}'+
  '@keyframes sureLoud{0%,100%{transform:scale(1)}30%{transform:scale(1.06)}60%{transform:scale(.98)}}'+
  '.sure-btn{padding:14px 22px;border-radius:999px;border:none;font-size:17px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif;-webkit-tap-highlight-color:transparent}.sure-btn[disabled],.sure-key[disabled],.sure-opt[disabled]{opacity:.45;cursor:default}'+
  '.sure-conf{flex:1;max-width:190px;padding:16px 10px;border-radius:18px;border:3px solid #e2ddd6;background:#fff;color:#292524;font-size:17px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif;-webkit-tap-highlight-color:transparent}'+
  '.sure-key{width:64px;height:56px;border-radius:14px;border:2px solid #e2ddd6;background:#fff;font-family:\'Fraunces\',serif;font-size:26px;font-weight:800;color:#292524;cursor:pointer}'+
  '.sure-opt{min-width:96px;padding:14px 18px;border-radius:16px;border:3px solid #e2ddd6;background:#fff;font-family:\'Fraunces\',serif;font-size:24px;font-weight:800;color:#292524;cursor:pointer;overflow-wrap:anywhere}.sure-opt.sure-wrong{opacity:.28;filter:grayscale(1)}</style>';
function _sureCardVis(st,t){
  const it=_sureIt(st,t.pid); if(!it) return '';
  if(t.act==="say"){ const v=_smTileVis(it); if(v) return '<span class="sure-vis">'+v+'</span>'; }
  const fr=sureName(it);
  return '<span class="sure-txt tf" style="font-size:'+(fr.length<=8?'38px':fr.length<=18?'28px':'20px')+'">'+esc(fr)+'</span>';   
}
function buildSureHtml(color){
  if(typeof tileFitSoon==="function") tileFitSoon();   
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=SURE_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_sureItems(), decks=sureDecks(items);
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Sure? then flip yet \u{2014} it needs '+SURE_MIN+' or more cards with a picture (or a short answer on the back).</div></div>'; return h; }
  const st=sureState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="sureStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,esc(dk)); });
    if(decks.length>1) h+=chip(WHICH_MIX,"\u{1F3B2} "+WHICH_MIX);
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F914} Pick a deck. Say how sure you are, answer, then flip the card!</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[sureBestKey(st.deck)];
  if(st.phase==="play"){
    const t=st.turns[st.i], it=_sureIt(st,t.pid), mute=!!(t.mode==="answer"&&whichSilent(it)), lock=st.lock;
    if(typeof gameCardShown==="function") gameCardShown(t);   
    h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px"><div style="display:flex;gap:6px;flex-wrap:wrap">';
    st.turns.forEach((x,ix)=>{ const cur=ix===st.i; h+='<span style="width:14px;height:14px;border-radius:50%;display:inline-block;'+(x.done?'background:'+(x.first?'#16a34a':'#f59e0b'):cur?'background:#fff;border:3px solid '+color:'background:#e7e5e4')+'"></span>'; });
    h+='</div><span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
      '<button onclick="sureChangeDeck()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{1F5C2} Change deck</button></span></div>';
    const lead=t.back?'One more look. ':'';
    const line=t.step==="sure"?lead+'How sure are you?':t.step==="produce"?(t.act==="say"?(t.gj&&t.gjLine?esc(t.gjLine):'Say it out loud, then tap \u{1F5E3}'):t.act==="type"?'Type the answer.':'Tap the answer.'):(t.ok?(t.sure?'\u{1F44D} You knew it!':'\u{1F60A} You had it after all!'):(t.sure?'\u{1F6A8} You were sure \u{2014} look closely:':'Not yet \u{2014} it\u2019s:'));
    h+='<div style="text-align:center;font-size:17px;font-weight:800;color:#57534e;margin:10px 0 12px">'+line+'</div>';
    h+='<div style="margin:6px 0 10px;display:flex;align-items:center;justify-content:center;gap:12px"><span class="sure-card">'+_sureCardVis(st,t)+'</span>'+
      ((t.mode==="answer"&&!mute)||t.step==="flip"?'<button onclick="sureSayAgain()" aria-label="Hear it again" style="width:56px;height:56px;flex:none;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:26px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">\u{1F50A}</button>':'')+'</div>';
    if(t.step==="sure"){
      h+='<div style="display:flex;gap:12px;justify-content:center;margin-top:8px"><button class="sure-conf" onclick="sureCall(true)">\u{1F44D} I\u2019m sure</button><button class="sure-conf" onclick="sureCall(false)">\u{1F937} Not sure</button></div>';
    } else if(t.step==="produce"){
      if(t.act==="say"&&t.gj&&typeof gameJudgeHtml==="function") h+=gameJudgeHtml(t,color,lock);   
      else if(t.act==="say") h+='<div style="display:flex;justify-content:center"><button class="sure-btn" onclick="sureSaid()" style="background:'+color+';color:#fff;font-size:20px;padding:18px 34px">\u{1F5E3} I said it</button></div>';
      else if(t.act==="type"){
        h+='<div style="display:flex;justify-content:center;margin-bottom:10px"><span style="min-width:120px;height:56px;border-radius:14px;border:3px solid '+color+';background:#fff;font-family:\'Fraunces\',serif;font-size:30px;font-weight:800;color:#292524;display:inline-flex;align-items:center;justify-content:center;padding:0 14px">'+esc(t.typed||"")+'</span></div>';
        h+='<div style="display:grid;grid-template-columns:repeat(3,64px);gap:8px;justify-content:center">';
        ["1","2","3","4","5","6","7","8","9","back","0","ok"].concat(typeof typeKeysPadFor==="function"?typeKeysPadFor(st):[]).forEach(k=>{ if(k==="back") h+='<button class="sure-key" onclick="sureKey(\'back\')" aria-label="Erase">\u{232B}</button>'; else if(k==="ok") h+='<button class="sure-key" onclick="sureCheck()"'+(!t.typed?' disabled':'')+' style="background:'+color+';color:#fff;border-color:transparent" aria-label="Check">\u{2714}</button>'; else h+='<button class="sure-key" onclick="sureKey(\''+k+'\')">'+k+'</button>'; });
        h+='</div>';
      } else {
        h+='<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">';
        (t.opts||[]).forEach((op,i)=>{ h+='<button class="tf sure-opt" onclick="surePickTap('+i+')">'+esc(op)+'</button>'; });
        h+='</div>';
      }
    } else {   
      const ans=sureAnswer(it,t.act), cls=t.ok===null?'':t.ok?' sure-ok':t.sure?' sure-loud':' sure-soft';
      h+='<div class="sure-flip'+cls+'" style="font-size:'+(ans.length<=6?'40px':ans.length<=14?'28px':'20px')+(t.ok===null?';border-color:#a78bfa;background:#fff;color:#292524':'')+'">'+(t.ok===false&&t.picked!=null?'<div style="font-size:14px;opacity:.7;margin-bottom:4px"><s>'+esc(t.picked)+'</s></div>':'')+esc(ans)+'</div>';
      if(t.ok===false) h+='<div style="display:flex;justify-content:center;margin-top:14px"><button class="sure-btn" onclick="sureGotIt()" style="background:'+color+';color:#fff">\u{27A1} Got it</button></div>';
    }
    return h+'</div>';
  }
  
  const T=st.tally||{};
  h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} All flipped!</div>';
  h+='<div style="font-size:17px;font-weight:800;color:#57534e;margin-top:10px">\u{1F914} '+st.first+' of '+st.of+' right the first time'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
  h+='<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px;font-size:13px;font-weight:700">'+
    '<span style="padding:6px 12px;border-radius:999px;background:#f0fdf4;color:#15803d;border:1.5px solid #86efac">\u{1F44D} sure &amp; right '+(T.sr||0)+'</span>'+
    '<span style="padding:6px 12px;border-radius:999px;background:#fef2f2;color:#b91c1c;border:1.5px solid #fca5a5">\u{1F44D} sure &amp; wrong '+(T.sw||0)+'</span>'+
    '<span style="padding:6px 12px;border-radius:999px;background:#f0fdf4;color:#15803d;border:1.5px solid #86efac">\u{1F937} not sure &amp; right '+(T.nr||0)+'</span>'+
    '<span style="padding:6px 12px;border-radius:999px;background:#fffbeb;color:#b45309;border:1.5px solid #fde68a">\u{1F937} not sure &amp; wrong '+(T.nw||0)+'</span></div>';
  h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">';
  h+='<button onclick="sureStart(\''+q(st.deck)+'\')" style="padding:12px 24px;border-radius:999px;border:none;background:'+color+';color:#fff;font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">\u{1F501} Play again</button>';
  if(decks.length>1&&!st.mix) h+='<button onclick="sureStart(\''+q(WHICH_MIX)+'\')" style="padding:12px 24px;border-radius:999px;border:2px solid '+color+';background:#fff;color:'+color+';font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">\u{1F3B2} '+WHICH_MIX+'</button>';
  return h+'</div></div></div>';
}
























let catsState=null;   
let _catsRandom=Math.random;   
const CATS_PER_ROUND=3, CATS_MIN_PER=3, CATS_MIN_CATS=2, CATS_SECS=120, CATS_LABEL_MAX=120, CATS_EXTRA=3;
function catsCap(cat){ return ((cat&&cat.cards)?cat.cards.length:0)+CATS_EXTRA; }   
function catsFull(cat){ return !!cat&&(cat.typed||[]).length>=catsCap(cat); }
const CATS_FULL_LINE="That\u2019s plenty for this category \u2014 tap Next when you\u2019re ready.";
function _catsItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid,"cats"):[]; }   
function _catsPlain(s){ return (typeof _matchPlain==="function")?_matchPlain(s):String(s==null?"":s).replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/\s+/g," ").trim(); }
function _catsE(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function _catsQ(s){ return String(s==null?"":s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;"); }
function _catsShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_catsRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function _catsNorm(s){ s=_catsPlain(s); return (typeof dumpNorm==="function")?dumpNorm(s):s.toLowerCase().replace(/[.,!?;:"()]/g," ").replace(/\s+/g," ").trim(); }

function catsPrep(s){
  s=_catsPlain(s);
  if(!/\d/.test(s)) return s;
  return s.replace(/\s+/g,"").replace(/[xX*\u22C5\u00B7]/g,"\u00D7").replace(/[\u2212\u2013\u2014]/g,"-").replace(/[\u2044]/g,"/");
}

function catsSwap(s){ const m=/^(\d+)([+\u00D7])(\d+)$/.exec(catsPrep(s)); return m?m[3]+m[2]+m[1]:""; }

function _catsInPlay(i,kid){
  if(!i||(i.status!=="active"&&i.status!=="introduction")||i.dir==="prod") return false;
  if(!String(i.prompt||"").trim()) return false;
  try{ if(typeof _whichLeftOut==="function"&&_whichLeftOut(i,kid)) return false; }catch(e){}
  try{ if(typeof envtWaitsForCheckin==="function"&&envtWaitsForCheckin(kid,i.subject)) return false; }catch(e){}
  try{ if(typeof cpceHidItem==="function"&&cpceHidItem(kid,i)) return false; }catch(e){}
  try{ if(typeof cpSecOffItem==="function"&&cpSecOffItem(kid,i)) return false; }catch(e){}
  return true;
}

function _catsBack(it,kid){
  let b=""; try{ b=(typeof owRuleBack==="function")?owRuleBack(kid,it):(it.answer!=null?String(it.answer):""); }catch(e){ b=it.answer!=null?String(it.answer):""; }
  b=_catsPlain(b); const f=_catsPlain(it.prompt);
  if(!b||!f||_catsNorm(b)===_catsNorm(f)||b.length>CATS_LABEL_MAX||b.charAt(0)==="/") return "";
  return b;
}
function catsDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"cats",deck); }   

function catsGroups(items,kid){
  kid=kid||masteryKid;
  const by={}, seen={};
  (items||[]).forEach(i=>{
    if(!_catsInPlay(i,kid)) return;
    const d=i.subject||"Other", front=_catsPlain(i.prompt), nk=d+"|"+_catsNorm(catsPrep(front)); if(seen[nk]) return; seen[nk]=1;   
    const b=_catsBack(i,kid); if(!b) return;
    const g=by[d]||(by[d]={}), k=_catsNorm(b); (g[k]||(g[k]={key:k,label:b,cards:[]})).cards.push({pid:i.id,front:front});
  });
  const out={}, bySize=(a,b)=>b.cards.length-a.cards.length||String(a.label).localeCompare(String(b.label),undefined,{numeric:true});
  Object.keys(by).sort().forEach(d=>{
    const cats=Object.values(by[d]).filter(c=>c.cards.length>=CATS_MIN_PER).sort(bySize);
    if(cats.length>=CATS_MIN_CATS&&catsDeckOn(kid,d)) out[d]=cats;
  });
  return out;
}
function catsDecks(items,kid){ return Object.keys(catsGroups(items,kid)).sort(); }   

function catsLevelOk(kid){ if(typeof dumpLevelOk==="function") return dumpLevelOk(kid); if(typeof dcLevel!=="function") return true; try{ const l=dcLevel(kid); return l!=="little"&&l!=="early"; }catch(e){ return true; } }
function catsAvail(kid){ return catsLevelOk(kid)&&catsDecks(_catsItems(kid),kid).length>0; }

function catsRound(deck,groups){
  const g=groups&&groups[deck]; if(!g||g.length<CATS_MIN_CATS) return null;
  const picks=_catsShuffle(g.slice()).slice(0,CATS_PER_ROUND);
  const cats=picks.map(c=>({key:c.key,label:c.label,cards:c.cards.map(x=>({pid:x.pid,front:x.front})),named:{},typed:[],secs:0}));
  const others=[]; g.forEach(c=>{ if(picks.indexOf(c)<0) c.cards.forEach(x=>others.push({pid:x.pid,front:x.front})); });
  return {cats:cats,others:others};
}


function catsMatch(typed,cards,named){
  const t=catsPrep(typed); if(!t) return null;
  const prepped=cards.map(c=>({pid:c.pid,front:catsPrep(c.front)})), nm=named||{};
  const exact=(s)=>{ const n=_catsNorm(s); for(const c of prepped){ if(_catsNorm(c.front)===n) return {card:c,how:nm[c.pid]?"dup":"hit"}; } return null; };
  let m=exact(t)||(catsSwap(t)?exact(catsSwap(t)):null);
  if(!m&&typeof dumpMatch==="function"&&!/\d/.test(t)){ const r=dumpMatch(t,prepped,nm); if(r) m={card:r.card,how:r.how}; }
  return m;
}
function catsElapsed(st,now){ now=now!=null?now:Date.now(); return Math.max(0,now-st.catT0-(st.pausedTotal||0)-(st.pausedAt?now-st.pausedAt:0)); }
function catsClock(ms){ const s=Math.floor(ms/1000); return Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); }
function catsStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const r=catsRound(deck,catsGroups(_catsItems(),masteryKid));
  if(!r||!catsDeckOn(masteryKid,deck)){ catsState=null; _mastRe(); return; }   
  catsState={kid:masteryKid,deck:deck,game:"cats",t0:Date.now(),catT0:Date.now(),pausedTotal:0,pausedAt:null,cats:r.cats,others:r.others,ci:0,phase:"play",count:0,of:r.cats.reduce((n,c)=>n+c.cards.length,0),turns:[],isPB:false,prevBest:null,gameLogged:false};
  _mastRe(); catsTick(catsState); catsFocus();
}
function catsChangeDeck(){ catsState=null; _mastRe(); }   
function catsFocus(){ try{ setTimeout(()=>{ const e=document.getElementById("cats-in"); if(e) e.focus(); },0); }catch(e){} }

function catsTick(st){
  if(typeof setInterval!=="function") return;
  if(window._catsTick) clearInterval(window._catsTick);
  window._catsTick=setInterval(()=>{
    if(catsState!==st||st.phase!=="play"||st.pausedAt){ clearInterval(window._catsTick); window._catsTick=null; return; }
    const ms=catsElapsed(st);
    if(ms>=CATS_SECS*1000){ clearInterval(window._catsTick); window._catsTick=null; catsNextCat(st); return; }
    const el=document.getElementById("cats-clock"); if(el) el.textContent=catsClock(ms);
  },1000);
}


function catsEnter(st,text){
  const raw=_catsPlain(text), cat=st.cats[st.ci]; if(!raw||st.phase!=="play"||!cat) return "";
  const m=catsMatch(raw,cat.cards,cat.named);
  if(m&&m.how==="dup") return "dup";
  if(catsFull(cat)) return "full";   
  if(m){ cat.named[m.card.pid]=1; cat.typed.push({text:raw,pid:m.card.pid,how:m.how}); st.count++; return m.how; }
  const elsewhere=[]; st.cats.forEach((c,i)=>{ if(i!==st.ci) elsewhere.push.apply(elsewhere,c.cards); }); elsewhere.push.apply(elsewhere,st.others||[]);
  const how=catsMatch(raw,elsewhere,{})?"other":"miss";
  if(!cat.typed.some(x=>x.pid==null&&_catsNorm(catsPrep(x.text))===_catsNorm(catsPrep(raw)))) cat.typed.push({text:raw,pid:null,how:how});
  return how;
}
function catsAdd(){
  const st=catsState; if(!st||st.phase!=="play") return;
  const el=document.getElementById("cats-in"), text=el?el.value:"";
  const r=catsEnter(st,text), cat=st.cats[st.ci];
  if(el) el.value="";
  if(r==="hit"||r==="close"){ try{ matchDing(); }catch(e){} }
  
  const chips=document.getElementById("cats-chips"), cnt=document.getElementById("cats-count"), note=document.getElementById("cats-note");
  if(note) note.textContent=(r==="full"||catsFull(cat))?CATS_FULL_LINE:"";   
  if(chips&&cnt&&r&&r!=="dup"&&r!=="full"){ chips.insertAdjacentHTML("beforeend",_catsChip(cat.typed[cat.typed.length-1])); cnt.textContent=Object.keys(cat.named).length+" of "+cat.cards.length; }
  else if(!chips||!cnt) _mastRe();
  if(cat&&Object.keys(cat.named).length>=cat.cards.length){ catsNextCat(st); return; }   
  catsFocus();
}
function _catsChip(x){ const on=x.how==="hit"||x.how==="close"; return '<span class="cats-chip'+(on?' cats-on':x.how==="other"?' cats-other':'')+'">'+(on?'\u2713 ':'')+_catsE(x.text)+(x.how==="other"?' <i>\u{00B7} another group</i>':'')+'</span>'; }

function catsNextCat(st){
  st=st||catsState; if(!st||st.phase!=="play") return;
  if(window._catsTick){ clearInterval(window._catsTick); window._catsTick=null; }
  const cat=st.cats[st.ci]; if(cat) cat.secs=Math.round(catsElapsed(st)/1000);
  st.ci++;
  if(st.ci>=st.cats.length){ catsFinish(st); _mastRe(); return; }
  st.catT0=Date.now(); st.pausedTotal=0; st.pausedAt=null;
  _mastRe(); catsTick(st); catsFocus();
}
function catsBestKey(deck){ return deck+" \u{00B7} cats"; }
function catsFinish(st){
  st.phase="done"; st.ci=st.cats.length;
  st.turns=[]; st.cats.forEach(c=>c.cards.forEach(x=>st.turns.push({pid:x.pid,done:true,first:!!c.named[x.pid],wrong:c.named[x.pid]?{}:{1:1},back:false})));
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=catsBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.count>0&&(prev==null||st.count>prev);
  if(st.isPB){
    s.match_best[key]=st.count;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.count});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  try{ if(st.of>0&&st.count===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F4CB} You named every one!",{noSong:true}); }catch(e){}
}

function catsPark(){ const st=catsState; if(st&&st.phase==="play"&&!st.pausedAt) st.pausedAt=Date.now(); return st; }
function catsRestore(v){ catsState=v||null; const st=catsState; if(st&&st.pausedAt){ st.pausedTotal=(st.pausedTotal||0)+(Date.now()-st.pausedAt); st.pausedAt=null; } }
function catsResume(){ const st=catsState; if(st&&st.phase==="play"&&(typeof mastView==="undefined"||mastView==="cats")) catsTick(st); }
const CATS_CSS='<style>.cats-chip{display:inline-block;padding:6px 11px;border-radius:999px;border:2px solid #e2ddd6;background:#fff;color:#78716c;font-size:14px;font-weight:700;margin:3px}'+
  '.cats-chip.cats-on{border-color:#16a34a;background:#f0fdf4;color:#15803d}.cats-chip.cats-other{border-color:#fde68a;background:#fffbeb;color:#b45309}.cats-chip.cats-dim{border-style:dashed;color:#a8a29e}.cats-chip i{font-style:normal;font-weight:600;opacity:.8}'+
  '.cats-in{width:100%;box-sizing:border-box;padding:14px 16px;border-radius:14px;border:3px solid #e2ddd6;font-size:20px;font-family:\'DM Sans\',sans-serif;outline:none}.cats-in:focus{border-color:#0ea5e9}'+
  '.cats-btn{padding:12px 22px;border-radius:999px;border:none;color:#fff;font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif}'+
  '.cats-ghost{padding:10px 16px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:13px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif}'+
  '.cats-cue{padding:16px 18px;border-radius:18px;background:#f5f3ff;border:2px solid #ddd6fe;text-align:center;font-family:\'Fraunces\',serif;font-weight:800;color:#4c1d95;line-height:1.25;overflow-wrap:anywhere}</style>';
function buildCatsHtml(color){
  let h=CATS_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const groups=catsGroups(_catsItems(),masteryKid), decks=Object.keys(groups).sort();
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Categories yet \u{2014} it needs a deck with '+CATS_MIN_CATS+' or more groups of '+CATS_MIN_PER+'+ cards that share an answer or a rule.</div></div>'; return h; }
  const st=catsState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="catsStart(\''+_catsQ(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,_catsE(dk)+' <span style="opacity:.7;font-weight:700">'+groups[dk].length+'</span>'); });
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F4CB} Pick a deck. A category comes up \u{2014} name every card in it you can, one at a time, Enter after each.</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[catsBestKey(st.deck)];
  const head=(right)=>'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 10px;flex-wrap:wrap"><div style="font-family:\'Fraunces\',serif;font-size:20px;font-weight:800;color:#292524">'+right+'</div>'+
    '<span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+_catsE(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
    '<button class="cats-ghost" onclick="catsChangeDeck()">\u{1F5C2} Change deck</button></span></div>';
  if(st.phase==="play"){
    const cat=st.cats[st.ci], n=Object.keys(cat.named).length;
    if(typeof window!=="undefined"&&!window._catsTick&&!st.pausedAt) catsTick(st);   
    h+=head('Category '+(st.ci+1)+' of '+st.cats.length);
    h+='<div class="cats-cue" style="font-size:'+(cat.label.length<=12?'32px':cat.label.length<=40?'22px':'17px')+'"><div style="font-size:12px;font-weight:800;color:#7c3aed;text-transform:uppercase;letter-spacing:.06em;margin-bottom:6px;font-family:\'DM Sans\',sans-serif">Name every one that is\u2026</div>'+_catsE(cat.label)+'</div>';
    h+='<div style="display:flex;align-items:center;justify-content:space-between;margin:10px 0 8px"><span id="cats-count" style="font-size:17px;font-weight:800;color:'+color+'">'+n+' of '+cat.cards.length+'</span><span id="cats-clock" style="font-size:13px;font-weight:700;color:var(--muted)">'+catsClock(catsElapsed(st))+'</span></div>';
    h+='<div style="display:flex;gap:8px;align-items:center"><input id="cats-in" class="cats-in" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Type one, press Enter" aria-label="A card in this category" onkeydown="if(event.key===\'Enter\'){event.preventDefault();catsAdd();}">'+
      '<button class="cats-btn" style="background:'+color+'" onclick="catsAdd()">Add</button></div>';
    h+='<div id="cats-note" style="min-height:20px;font-size:13px;font-weight:700;color:#78716c;margin-top:6px">'+(catsFull(cat)?_catsE(CATS_FULL_LINE):'')+'</div>';   
    h+='<div id="cats-chips" style="margin:12px 0;min-height:40px">'+cat.typed.map(_catsChip).join("")+'</div>';
    h+='<div style="display:flex;justify-content:center"><button class="cats-ghost" onclick="catsNextCat()">'+(st.ci+1<st.cats.length?'\u{27A1} Next category':'\u{2714} I\u{2019}m done')+'</button></div>';
    return h+'</div>';
  }
  
  h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} You named '+st.count+' of '+st.of+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
  h+='<div style="font-size:12px;font-weight:700;color:var(--muted);margin-top:4px">'+_catsE(st.deck)+' \u{00B7} '+st.cats.length+' categories</div>';
  st.cats.forEach(cat=>{
    h+='<div style="text-align:left;margin-top:12px"><div style="font-size:12px;font-weight:800;color:#57534e;text-transform:uppercase;letter-spacing:.04em">'+_catsE(cat.label)+' \u{00B7} '+Object.keys(cat.named).length+' of '+cat.cards.length+'</div><div style="margin-top:4px">';
    cat.cards.forEach(x=>{ const t=cat.named[x.pid]?cat.typed.find(y=>y.pid===x.pid):null;
      h+=t?'<span class="cats-chip cats-on">\u2713 '+(t.how==="close"?'<s style="opacity:.6">'+_catsE(t.text)+'</s> ':'')+_catsE(x.front)+'</span>':'<span class="cats-chip cats-dim">'+_catsE(x.front)+'</span>'; });
    const stray=cat.typed.filter(y=>y.pid==null); if(stray.length) h+='<div style="margin-top:2px">'+stray.map(_catsChip).join("")+'</div>';
    h+='</div></div>';
  });
  h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap"><button class="cats-btn" style="background:'+color+'" onclick="catsStart(\''+_catsQ(st.deck)+'\')">\u{1F501} Play again</button></div>';
  return h+'</div></div>';
}


















let jumbleState=null;   
let _ujRandom=Math.random;   
const UJ_MIN=3, UJ_ROUND=6, UJ_MIN_WORDS=4, UJ_MAX_WORDS=12, UJ_TRIES=2, UJ_BEAT=900, UJ_BEAT_SHOW=2600;
function _ujItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid):[]; }
function _ujShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_ujRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function ujDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"jumble",deck); }

function ujPlain(s){ return String(s==null?"":s).replace(/<[^>]*>/g,"").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim(); }
function ujWords(s){ const p=ujPlain(s); return p?p.split(" "):[]; }


function ujIsSentence(s){
  const w=ujWords(s); if(w.length<UJ_MIN_WORDS||w.length>UJ_MAX_WORDS) return false;
  const p=w.join(" "); if(!/[.?!]["\u201D\u2019']?$/.test(p)||/ \u00B7 |\u2192/.test(p)) return false;
  if(w.slice(0,-1).filter(x=>/\.$/.test(x)).length>1) return false;   
  const seen={}; let distinct=0; w.forEach(x=>{ const k=x.toLowerCase(); if(!seen[k]){ seen[k]=1; distinct++; } });
  return distinct>=3;
}

function ujSentence(it){ if(!it) return ""; const s=ujPlain(it.sentence); if(s&&ujIsSentence(s)) return s; const f=ujPlain(it.prompt); return ujIsSentence(f)?f:""; }
function _ujLeftOut(it,kid){
  if(!it||(it.status!=="active"&&it.status!=="introduction")||it.dir==="prod") return true;
  try{ if(typeof _whichLeftOut==="function"&&_whichLeftOut(it,kid)) return true; }catch(e){}   
  try{ if(typeof envtWaitsForCheckin==="function"&&envtWaitsForCheckin(kid,it.subject)) return true; }catch(e){}   
  try{ if(typeof cpceHidItem==="function"&&cpceHidItem(kid,it)) return true; }catch(e){}   
  try{ if(typeof cpSecOffItem==="function"&&cpSecOffItem(kid,it)) return true; }catch(e){}   
  return false;
}

function ujLevelOk(kid){ if(typeof dcLevel!=="function") return true; try{ return dcLevel(kid)!=="little"; }catch(e){ return true; } }

function ujPools(items,kid){
  kid=kid||masteryKid;
  const by={}, seen={};
  (items||[]).forEach(i=>{ if(_ujLeftOut(i,kid)) return; const s=ujSentence(i); if(!s) return; const d=i.subject||"Other", k=d+"|"+s.toLowerCase(); if(seen[k]) return; seen[k]=1; (by[d]||(by[d]=[])).push({pid:i.id,text:s}); });
  const out={}; Object.keys(by).sort().forEach(d=>{ if(by[d].length>=UJ_MIN&&ujDeckOn(kid,d)) out[d]=by[d]; });
  return out;
}
function ujDecks(items,kid){ return Object.keys(ujPools(items,kid)); }   
function ujAvail(kid){ return ujLevelOk(kid)&&ujDecks(_ujItems(kid),kid).length>0; }

function ujTurn(pid,text,back){
  const words=ujWords(text), n=words.length, tiles=[]; for(let i=0;i<n;i++) tiles.push(i);
  let guard=0; do{ _ujShuffle(tiles); }while(guard++<20&&tiles.every((wi,p)=>words[wi].toLowerCase()===words[p].toLowerCase()));
  const line=[]; for(let i=0;i<n;i++) line.push(null);
  return {pid:pid,words:words,tiles:tiles,line:line,locked:{},wrong:{},tries:0,done:false,first:false,fail:false,back:!!back,show:false};
}
function jumbleStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const pools=ujPools(_ujItems(),masteryKid), mix=deck===WHICH_MIX, names=Object.keys(pools);
  let cards=[]; if(mix) names.forEach(d=>{ cards=cards.concat(pools[d]); }); else cards=pools[deck]||[];
  if(cards.length<UJ_MIN||(mix&&names.length<2)){ jumbleState=null; _mastRe(); return; }   
  const picks=_ujShuffle(cards.slice()).slice(0,UJ_ROUND);
  jumbleState={kid:masteryKid,deck:deck,mix:mix,game:"jumble",t0:Date.now(),turns:picks.map(c=>ujTurn(c.pid,c.text,false)),i:0,phase:"play",first:0,of:picks.length,isPB:false,prevBest:null,lock:false,seq:0,msg:"",returned:{}};
  _mastRe();
}
function jumbleChangeDeck(){ jumbleState=null; _mastRe(); }   
function _ujCur(st){ return (st&&st.phase==="play"&&!st.lock)?st.turns[st.i]:null; }

function jumbleTap(wi){
  const st=jumbleState, t=_ujCur(st); if(!t||t.done) return;
  if(t.line.indexOf(wi)>=0||t.tiles.indexOf(wi)<0) return;
  const p=t.line.indexOf(null); if(p<0) return;
  t.line[p]=wi; st.msg=""; _mastRe();
}

function jumbleUntap(p){
  const st=jumbleState, t=_ujCur(st); if(!t||t.done||t.locked[p]||t.line[p]==null) return;
  t.line[p]=null; st.msg=""; _mastRe();
}
function jumbleClear(){ const st=jumbleState, t=_ujCur(st); if(!t||t.done) return; t.line=t.line.map((wi,p)=>t.locked[p]?wi:null); st.msg=""; _mastRe(); }


function ujJudge(t){
  if(t.done||t.line.some(wi=>wi==null)) return null;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  const okAt=t.line.map((wi,p)=>t.words[wi].toLowerCase()===t.words[p].toLowerCase());
  if(okAt.every(Boolean)){ t.done=true; t.first=t.tries===0; return "right"; }
  t.tries++; t.wrong[String(t.tries)]=1;
  okAt.forEach((o,p)=>{ if(o) t.locked[p]=1; else t.line[p]=null; });
  if(t.tries>=(t.limit||UJ_TRIES)){ t.done=true; t.first=false; t.fail=true; return "fail"; }   
  return "again";
}
function ujText(t){ return t.words.join(" "); }


function ujRule(kid){ const v=(typeof gameRule==="function")?gameRule(kid,"jumble","reveal"):null; return {limit:v==="3"?3:UJ_TRIES,show:v!=="never"}; }
function _ujSay(st,t){ try{ const it=_ujItems(st.kid).find(x=>x&&x.id===t.pid); if(typeof whichSilent==="function"&&whichSilent(it)) return; if(typeof mastView==="undefined"||mastView==="jumble") mastSpeak(ujText(t)); }catch(e){} }
function jumbleCheck(){
  const st=jumbleState, t=_ujCur(st); if(!t||t.done) return;
  const R=ujRule(st.kid); t.limit=R.limit;   
  const r=ujJudge(t); if(!r) return;
  if(r==="again"){ try{ matchBonk(); }catch(e){} st.msg="again"; _mastRe(); return; }
  if(r==="right"){ if(!t.back&&t.first) st.first++; try{ matchDing(); }catch(e){} st.msg="right"; _ujSay(st,t); }
  else {
    try{ matchBonk(); }catch(e){}
    if(R.show){ st.msg="show"; t.show=true; t.line=t.words.map((w,p)=>p); } else st.msg="back";   
    if(!t.back&&!st.returned[t.pid]){ st.returned[t.pid]=1; st.turns.push(ujTurn(t.pid,ujText(t),true)); }   
  }
  st.lock=true; const seq=++st.seq;
  _mastRe();
  setTimeout(()=>{ if(jumbleState===st&&st.lock&&st.seq===seq) jumbleNext(st); },(r==="fail"&&t.show)?UJ_BEAT_SHOW:UJ_BEAT);   
}
function _ujStep(st){ st.lock=false; st.msg=""; st.i++; if(st.i>=st.turns.length) jumbleFinish(st); }
function jumbleNext(st){ st=st||jumbleState; if(!st||st!==jumbleState) return; _ujStep(st); _mastRe(); }
function jumbleBestKey(deck){ return deck+" \u{00B7} jumble"; }
function jumbleFinish(st){
  st.phase="done"; st.lock=false;
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=jumbleBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  try{ if(st.of>0&&st.first===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F9E9} Every sentence in order!",{noSong:true}); }catch(e){}
}

function jumbleResume(){ const st=jumbleState; if(!st||st.phase!=="play") return; if(st.lock) _ujStep(st); }
const UJ_CSS='<style>.uj-tile{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:8px 14px;border-radius:14px;border:3px solid #e2ddd6;background:#fff;font-family:\'Fraunces\',serif;font-size:20px;font-weight:800;color:#292524;cursor:pointer;-webkit-tap-highlight-color:transparent;overflow-wrap:anywhere;max-width:100%;line-height:1.1}'+
  '.uj-tile[disabled]{cursor:default}.uj-tile.uj-lock{border-color:#86efac;background:#f0fdf4;color:#15803d}.uj-tile.uj-show{border-color:#f59e0b;background:#fffbeb;color:#b45309}'+
  '.uj-slot{display:inline-flex;min-width:56px;min-height:46px;border-radius:14px;border:3px dashed #d6d3d1;background:#fafaf9}'+
  '.uj-line{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-height:66px;padding:10px;border-radius:18px;background:#f8f7f4;border:2px solid #e2ddd6;margin:10px 0 14px}.uj-tray{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:16px;min-height:46px}'+
  '.uj-btn{padding:12px 22px;border-radius:999px;border:none;font-size:16px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif;-webkit-tap-highlight-color:transparent}.uj-btn[disabled]{opacity:.45;cursor:default}'+
  '.uj-ghost{padding:10px 16px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:13px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif}.uj-ghost[disabled]{opacity:.45;cursor:default}</style>';
function buildJumbleHtml(color){
  if(typeof tileFitSoon==="function") tileFitSoon();   
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=UJ_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_ujItems(), pools=ujPools(items), decks=Object.keys(pools);
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Unjumble yet \u{2014} it needs '+UJ_MIN+' or more sentence cards in a deck.</div></div>'; return h; }
  const st=jumbleState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="jumbleStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,esc(dk)+' <span style="opacity:.7;font-weight:700">'+pools[dk].length+'</span>'); });
    if(decks.length>1) h+=chip(WHICH_MIX,"\u{1F3B2} "+WHICH_MIX);
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F9E9} Pick a deck. The words of a sentence are mixed up \u{2014} tap them into order, then Check!</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[jumbleBestKey(st.deck)];
  if(st.phase==="play"){
    const t=st.turns[st.i], full=!t.line.some(wi=>wi==null);
    if(typeof gameCardShown==="function") gameCardShown(t);   
    h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px"><div style="display:flex;gap:6px;flex-wrap:wrap">';
    st.turns.forEach((x,ix)=>{ const cur=ix===st.i; h+='<span style="width:14px;height:14px;border-radius:50%;display:inline-block;'+(x.done?'background:'+(x.first?'#16a34a':'#f59e0b'):cur?'background:#fff;border:3px solid '+color:'background:#e7e5e4')+'"></span>'; });
    h+='</div><span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
      '<button onclick="jumbleChangeDeck()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{1F5C2} Change deck</button></span></div>';
    const m=st.msg;
    h+='<div style="text-align:center;font-size:17px;font-weight:800;color:'+(m==="right"?'#16a34a':m==="show"?'#b45309':'#57534e')+';margin:6px 0 4px">'+
      (m==="right"?'\u{2705} That\u2019s it!':m==="show"?'Here\u2019s how it goes \u{2014} we\u2019ll try it again later':m==="back"?'We\u2019ll come back to that one':m==="again"?'Almost \u{2014} the green ones are right. Try again!':t.back?'One more time \u{2014} put it in order':'Put the words in order')+'</div>';
    h+='<div class="uj-line" aria-label="Your sentence">';
    t.line.forEach((wi,p)=>{ if(wi==null) h+='<span class="uj-slot" aria-label="Empty slot"></span>'; else h+='<button class="tf uj-tile'+(t.locked[p]?' uj-lock':'')+(t.show?' uj-show':'')+'"'+(t.locked[p]||st.lock?' disabled':' onclick="jumbleUntap('+p+')"')+' aria-label="Word '+(p+1)+'">'+esc(t.words[wi])+'</button>'; });
    h+='</div><div class="uj-tray">';
    t.tiles.forEach(wi=>{ if(t.line.indexOf(wi)>=0) return; h+='<button class="tf uj-tile" onclick="jumbleTap('+wi+')"'+(st.lock?' disabled':'')+'>'+esc(t.words[wi])+'</button>'; });
    h+='</div>';
    h+='<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="uj-btn" onclick="jumbleCheck()"'+(full&&!st.lock?'':' disabled')+' style="background:'+color+';color:#fff">\u{2714} Check</button><button class="uj-ghost" onclick="jumbleClear()"'+(st.lock?' disabled':'')+'>\u{21BA} Clear</button></div>';
    return h+'</div>';
  }
  
  h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} All in order!</div>';
  h+='<div style="font-size:17px;font-weight:800;color:#57534e;margin-top:10px">\u{1F9E9} '+st.first+' of '+st.of+' on the first try'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
  h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">';
  h+='<button onclick="jumbleStart(\''+q(st.deck)+'\')" class="uj-btn" style="background:'+color+';color:#fff;font-size:15px">\u{1F501} Play again</button>';
  if(decks.length>1&&!st.mix) h+='<button onclick="jumbleStart(\''+q(WHICH_MIX)+'\')" class="uj-btn" style="border:2px solid '+color+';background:#fff;color:'+color+';font-size:15px">\u{1F3B2} '+WHICH_MIX+'</button>';
  return h+'</div></div></div>';
}





















let kaboomState=null;   
let _kbRandom=Math.random;   
const KB_CARDS=8, KB_BOOMS=2, KB_MIN=4, KB_TRIES=2, KB_BEAT=900, KB_BEAT_BOOM=2200;
const KB_NUM=/^[-+]?\d+([.,]\d+)?$/;
const KB_LAUGHS=["KABOOM! Back in the jar they go!","KABOOM! Ha! Everything back in the jar!","KABOOM! Whoops \u2014 the jar takes them all back!"];
function _kbItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid,"kaboom"):[]; }   
function _kbShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_kbRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function _kbRaw(fn){ const had=(typeof _gdRaw!=="undefined")?_gdRaw:null; try{ if(had!==null) _gdRaw=true; return fn(); } finally{ if(had!==null) _gdRaw=had; } }
function kaboomDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"kaboom",deck); }
function _kbWhichPool(items,kid){ return _kbRaw(()=>whichPool(items,WHICH_MIX,kid)); }
function _kbModes(items,kid){ return _kbRaw(()=>whichDeckModes(items,kid)); }
function _kbIt(st,pid){ return _kbItems(st.kid).find(x=>x&&x.id===pid)||null; }
function kaboomName(it){ return _matchPlain(it&&it.prompt); }

function kaboomDecks(items,kid){
  kid=kid||masteryKid;
  const n={}; _kbWhichPool(items,kid).forEach(i=>{ const d=i.subject||"Other"; n[d]=(n[d]||0)+1; });
  return Object.keys(n).filter(d=>n[d]>=KB_MIN&&kaboomDeckOn(kid,d)).sort();
}
function kaboomPool(items,deck,kid){ kid=kid||masteryKid; const ok=kaboomDecks(items,kid); return _kbWhichPool(items,kid).filter(i=>ok.indexOf(i.subject||"Other")>=0&&(deck===WHICH_MIX||(i.subject||"Other")===deck)); }

function kaboomKind(it,mode){ if(mode!=="answer") return "say"; return KB_NUM.test(String(_whichBack(it)).trim())?"type":"pick"; }

function kaboomJar(pids,booms){
  const jar=_kbShuffle(pids.map(p=>({pid:p})));
  for(let b=0;b<booms&&jar.length;b++){ const at=1+Math.floor(_kbRandom()*jar.length); jar.splice(at,0,{boom:true}); }
  return jar;
}
function _kbSay(st,text){ st.say=text||""; if(!text||(typeof mastView!=="undefined"&&mastView!=="kaboom")) return; try{ mastSpeak(text); }catch(e){} }
function kaboomSayAgain(){ const st=kaboomState; if(st&&st.say) try{ mastSpeak(st.say); }catch(e){} }
function kaboomStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const items=_kbItems(), mix=deck===WHICH_MIX, pool=kaboomPool(items,deck);
  if(pool.length<KB_MIN||(!mix&&!kaboomDeckOn(masteryKid,deck))){ kaboomState=null; _mastRe(); return; }   
  const picks=_kbShuffle(pool.slice()).slice(0,KB_CARDS), pids=picks.map(i=>i.id);
  kaboomState={kid:masteryKid,deck:deck,mix:mix,game:"kaboom",t0:Date.now(),jar:kaboomJar(pids,KB_BOOMS),pile:[],open:null,turns:[],booms:0,phase:"play",backs:null,first:0,of:pids.length,isPB:false,prevBest:null,lock:false,seq:0,msg:"Tap the jar to draw a stick!",say:"",boomNow:false};
  if(typeof gameJudgeMode==="function"){ kaboomState.judge=gameJudgeMode(masteryKid); kaboomState.nch=gameJudgeChoices(masteryKid); }   
  _mastRe();
}
function kaboomStop(){ kaboomState=null; _mastRe(); }   

function _kbLures(st,pid){
  const it=_kbIt(st,pid); if(!it) return [];
  const own=_whichBack(it), seen={}; seen[_whichNorm(own)]=1;
  const more=_kbShuffle(_kbWhichPool(_kbItems(st.kid),st.kid).filter(x=>x.id!==pid&&(x.subject||"Other")===(it.subject||"Other"))).map(x=>_whichBack(x)).filter(b=>b&&!seen[_whichNorm(b)]&&(seen[_whichNorm(b)]=1)).slice(0,2);
  return _kbShuffle([own].concat(more));
}
function _kbAct(st,pid){ const it=_kbIt(st,pid), modes=_kbModes(_kbItems(st.kid),st.kid); return kaboomKind(it,modes[(it&&it.subject)||"Other"]); }

function _kbOpen(st,pid,back){
  const act=_kbAct(st,pid), t={pid:pid,act:act,done:false,first:false,wrong:{},tries:0,fail:false,back:!!back}; st.turns.push(t);
  if(act==="pick") t.opts=_kbLures(st,pid);
  if(act==="type") t.typed="";
  st.open={t:st.turns.length-1}; st.boomNow=false;
  const it=_kbIt(st,pid), lead=back?"One more time. ":"";
  st.msg=lead+(act==="say"?"Say it out loud, then tap \u{1F5E3}":act==="type"?"Type the answer.":"Tap the answer.");
  if(act==="say") _kbSay(st,lead+"What is it?"); else _kbSay(st,lead+(it&&!whichSilent(it)?kaboomName(it):""));   
  if(st.judge) _kbJudgeOpen(st,t,lead);   
}

function kaboomDraw(){
  const st=kaboomState; if(!st||st.phase!=="play"||st.lock||st.open) return;
  const s=st.jar.shift(); if(!s){ _kbEnd(st); _mastRe(); return; }
  if(s.boom){ _kbBoom(st); _mastRe(); return; }
  _kbOpen(st,s.pid,!!s.back); _mastRe();   
}

function _kbBoom(st){
  st.booms++; st.boomNow=true;
  const back=st.pile.splice(0); back.forEach(p=>{ st.jar.push({pid:p,back:true}); }); _kbShuffle(st.jar);
  try{ matchBonk(); }catch(e){}
  const line=KB_LAUGHS[Math.min(KB_LAUGHS.length-1,st.booms-1)];
  st.msg=line+(back.length?" ("+back.length+" back)":" (your pile was empty \u2014 phew!)"); _kbSay(st,line);
  st.lock=true; const seq=++st.seq;
  setTimeout(()=>{ if(kaboomState===st&&st.lock&&st.seq===seq) kaboomNext(st); },KB_BEAT_BOOM);
}
function _kbTurn(st,act){ if(!st||st.lock||st.phase==="done"||!st.open) return null; const t=st.turns[st.open.t]; return (t&&t.act===act&&!t.done)?t:null; }
function kaboomSaid(){   
  const st=kaboomState, t=_kbTurn(st,"say"); if(!t) return;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(t.gj){ gameJudgeSaid(); return; }   
  t.done=true; t.first=true;
  _kbSettle(st,t,"",kaboomName(_kbIt(st,t.pid))); _mastRe();   
}

function _kbJudgeOpen(st,t,lead){
  if(!st.judge||t.act!=="say"||typeof gameJudgeAct!=="function") return;
  const it=_kbIt(st,t.pid); if(!it) return;
  const deck=it.subject||"Other", names=_kbWhichPool(_kbItems(st.kid),st.kid).filter(x=>x&&x.id!==it.id&&(x.subject||"Other")===deck).map(x=>kaboomName(x));
  if(gameJudgeAct(st,t,{kid:st.kid,deck:deck,right:kaboomName(it),names:names,mode:st.judge,n:st.nch,shuffle:_kbShuffle,
    live:()=>kaboomState===st&&_kbTurn(st,"say")===t, line:s=>{ st.msg=lead+s; },
    onRight:x=>_kbJudged(st,x,true), onWrong:(x,g)=>_kbJudged(st,x,false,g)})) t.judge=st.judge;   
}
function _kbJudged(st,t,right,given){
  const name=kaboomName(_kbIt(st,t.pid));
  t.done=true; t.first=!!right;
  if(right) return _kbSettle(st,t,"",name);
  t.tries=1; t.fail=true; t.wrong[(given!=null&&String(given)!=="")?String(given):"1"]=1;
  try{ matchBonk(); }catch(e){}
  return _kbSettle(st,t,"It\u2019s "+name+". We\u2019ll come back to that one.");
}
function kaboomKey(ch){   
  const st=kaboomState, t=_kbTurn(st,"type"); if(!t) return;
  if(ch==="back") t.typed=t.typed.slice(0,-1); else if(t.typed.length<6) t.typed+=ch;
  _mastRe();
}
function _kbAnsOk(act,given,back){ if(act==="pick") return String(given)===String(back); return (typeof mstTypeAnsOk==="function")?mstTypeAnsOk(given,back):Number(String(given).replace(",","."))===Number(String(back).replace(",",".")); }

function kaboomJudge(t,given,back){
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  if(_kbAnsOk(t.act,given,back)){ t.done=true; t.first=t.tries===0; return "right"; }
  t.tries++; t.wrong[t.act==="pick"?String(given):String(t.tries)]=1; t.typed="";
  if(t.tries>=KB_TRIES){ t.done=true; t.first=false; t.fail=true; return "fail"; }
  return "again";
}
function kaboomCheck(){
  const st=kaboomState, t=_kbTurn(st,"type"); if(!t||!t.typed) return;
  _kbAfter(st,t,kaboomJudge(t,t.typed,_whichBack(_kbIt(st,t.pid))));
}
function kaboomPickTap(i){
  const st=kaboomState, t=_kbTurn(st,"pick"); if(!t||!t.opts||t.opts[i]==null||t.wrong[t.opts[i]]) return;
  _kbAfter(st,t,kaboomJudge(t,t.opts[i],_whichBack(_kbIt(st,t.pid))));
}
function _kbAfter(st,t,r){
  if(r==="again"){ try{ matchBonk(); }catch(e){} st.msg="Almost \u2014 try again!"; _mastRe(); return; }
  if(r==="fail") try{ matchBonk(); }catch(e){}
  _kbSettle(st,t,r==="fail"?"We\u2019ll come back to that one.":""); _mastRe();
}

function _kbSettle(st,t,lead,spoken){
  if(!t.fail){ if(st.phase==="play") st.pile.push(t.pid); if(t.first&&!t.back) st.first++; try{ matchDing(); }catch(e){} }
  st.msg=lead||(t.first?"That\u2019s it! Into your pile.":"Okay \u2014 next one.");
  const pre=spoken?spoken+". ":(lead?lead+" ":"");
  if(t.first) _kbSay(st,pre+"That\u2019s it!"); else _kbSay(st,lead||"Next one.");
  st.lock=true; const seq=++st.seq;
  setTimeout(()=>{ if(kaboomState===st&&st.lock&&st.seq===seq) kaboomNext(st); },KB_BEAT);
}
function kaboomNext(st){
  st=st||kaboomState; if(!st||st!==kaboomState) return;
  st.lock=false; st.open=null; st.boomNow=false;
  if(st.phase==="back"){ _kbBackNext(st); _mastRe(); return; }
  if(!st.jar.length){ _kbEnd(st); _mastRe(); return; }
  st.msg="Tap the jar to draw a stick!"; st.say=""; _mastRe();
}

function _kbEnd(st){
  if(st.phase!=="play") return;
  st.phase="back"; st.open=null;
  const seen={}, backs=[];
  st.turns.forEach(t=>{ if(t.back||seen[t.pid]) return; if(Object.keys(t.wrong).length||t.fail){ seen[t.pid]=1; backs.push(t.pid); } });
  st.backs=backs;
  if(!backs.length) return _kbFinish(st);
  st.msg="The jar is empty! Let\u2019s look at a few again."; _kbSay(st,"The jar is empty! Let's look at a few again.");
  st.lock=true; const seq=++st.seq; setTimeout(()=>{ if(kaboomState===st&&st.lock&&st.seq===seq) kaboomNext(st); },KB_BEAT*2);
}
function _kbBackNext(st){
  const pid=st.backs&&st.backs.shift();
  if(pid==null) return _kbFinish(st);
  _kbOpen(st,pid,true);
}
function kaboomBestKey(deck){ return deck+" \u{00B7} kaboom"; }
function _kbFinish(st){
  st.phase="done"; st.open=null; st.lock=false;
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=kaboomBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  st.msg="The jar is empty!"; st.say="";
  try{ if(st.of>0&&st.first===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F4A5} You emptied the jar!",{noSong:true}); }catch(e){}
}

function kaboomResume(){
  const st=kaboomState; if(!st||st.phase==="done") return;
  if(st.lock){ st.lock=false; st.open=null; st.boomNow=false; if(st.phase==="back") _kbBackNext(st); else if(!st.jar.length) _kbEnd(st); else { st.msg="Tap the jar to draw a stick!"; st.say=""; } return; }
  if(st.say&&(typeof mastView==="undefined"||mastView==="kaboom")) try{ mastSpeak(st.say); }catch(e){}
}

const KB_CSS='<style>.kb-jar{width:150px;height:170px;margin:0 auto;border-radius:22px 22px 44px 44px;background:linear-gradient(180deg,#c7d2fe,#818cf8);border:4px solid #4f46e5;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:14px;cursor:pointer;position:relative;overflow:visible;-webkit-tap-highlight-color:transparent;box-shadow:0 6px 0 #3730a3}'+
  '.kb-jar[disabled]{cursor:default;opacity:.7}.kb-jar.kb-boom{background:linear-gradient(180deg,#fde68a,#f97316);border-color:#b45309;box-shadow:0 6px 0 #9a3412;animation:kbShake .5s}'+
  '@keyframes kbShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-10px) rotate(-3deg)}40%{transform:translateX(9px) rotate(3deg)}60%{transform:translateX(-7px)}80%{transform:translateX(5px)}}'+
  '.kb-sticks{position:absolute;top:-26px;left:0;right:0;display:flex;justify-content:center;gap:5px;pointer-events:none}.kb-stick{width:9px;height:44px;border-radius:5px;background:#d6b78a;border:2px solid #a16207}'+
  '.kb-lbl{font-family:\'DM Sans\',sans-serif;font-weight:800;color:#fff;font-size:15px;text-shadow:0 1px 0 rgba(0,0,0,.25)}'+
  '.kb-pile{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;min-height:48px;padding:8px;border-radius:16px;background:#f8f7f4;border:2px dashed #e2ddd6;margin:12px 0}'+
  '.kb-won{width:44px;height:44px;border-radius:10px;border:2px solid #86efac;background:#f0fdf4;display:inline-flex;align-items:center;justify-content:center;overflow:hidden}.kb-won .kb-vis{transform:scale(.5);pointer-events:none}.kb-won .kb-txt{font-size:11px;padding:2px}'+
  '.kb-card{width:150px;height:160px;border-radius:14px;border:3px solid #a78bfa;background:#f5f3ff;display:flex;align-items:center;justify-content:center;overflow:hidden;margin:0 auto}.kb-card .kb-vis{pointer-events:none;transform:scale(1.5)}.kb-card .kb-txt{pointer-events:none;font-family:\'Fraunces\',serif;font-weight:800;font-size:34px;line-height:1.1;color:#292524;text-align:center;padding:6px;overflow-wrap:anywhere}'+
  '.kb-btn{padding:12px 22px;border-radius:999px;border:none;font-size:16px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif;-webkit-tap-highlight-color:transparent}.kb-btn[disabled],.kb-key[disabled],.kb-opt[disabled]{opacity:.45;cursor:default}'+
  '.kb-key{width:64px;height:56px;border-radius:14px;border:2px solid #e2ddd6;background:#fff;font-family:\'Fraunces\',serif;font-size:26px;font-weight:800;color:#292524;cursor:pointer}'+
  '.kb-opt{min-width:96px;padding:14px 18px;border-radius:16px;border:3px solid #e2ddd6;background:#fff;font-family:\'Fraunces\',serif;font-size:24px;font-weight:800;color:#292524;cursor:pointer;overflow-wrap:anywhere}.kb-opt.kb-wrong{opacity:.28;filter:grayscale(1);cursor:default}</style>';
function _kbCardVis(st,pid,act){
  const it=_kbIt(st,pid); if(!it) return '';
  if(act==="say"){ const v=_smTileVis(it); if(v) return '<span class="kb-vis">'+v+'</span>'; }
  return '<span class="kb-txt tf">'+esc(kaboomName(it))+'</span>';   
}
function buildKaboomHtml(color){
  if(typeof tileFitSoon==="function") tileFitSoon();   
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=KB_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_kbItems(), decks=kaboomDecks(items);
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Kaboom yet \u{2014} it needs '+KB_MIN+' or more cards with a picture (or a short answer on the back).</div></div>'; return h; }
  const st=kaboomState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="kaboomStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,esc(dk)); });
    if(decks.length>1) h+=chip(WHICH_MIX,"\u{1F3B2} "+WHICH_MIX);
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F4A5} Pick a deck. Draw a stick from the jar and answer its card to keep it \u{2014} but watch out for KABOOM!</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[kaboomBestKey(st.deck)];
  if(st.phase==="done"){
    h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
    h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} The jar is empty!</div>';
    h+='<div style="font-size:17px;font-weight:800;color:#57534e;margin-top:10px">\u{1F4A5} '+st.first+' of '+st.of+' on the first try'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
    h+='<div style="font-size:13px;font-weight:700;color:var(--muted);margin-top:6px">'+st.booms+' kaboom'+(st.booms===1?'':'s')+' \u{00B7} '+esc(st.deck)+'</div>';
    h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">';
    h+='<button onclick="kaboomStart(\''+q(st.deck)+'\')" class="kb-btn" style="background:'+color+';color:#fff;font-size:15px">\u{1F501} Play again</button>';
    if(decks.length>1&&!st.mix) h+='<button onclick="kaboomStart(\''+q(WHICH_MIX)+'\')" class="kb-btn" style="border:2px solid '+color+';background:#fff;color:'+color+';font-size:15px">\u{1F3B2} '+WHICH_MIX+'</button>';
    return h+'</div></div></div>';
  }
  h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px;flex-wrap:wrap"><span style="font-size:13px;font-weight:800;color:#57534e">'+st.pile.length+' in your pile \u{00B7} '+st.jar.length+' stick'+(st.jar.length===1?'':'s')+' left</span>';
  h+='<span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
    '<button onclick="kaboomStop()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{21A9} Stop</button></span></div>';
  h+='<div style="display:flex;align-items:center;gap:10px;margin:10px 0 12px;padding:12px 14px;border-radius:18px;background:'+(st.boomNow?'#fff7ed':'#eef2ff')+';border:2px solid '+(st.boomNow?'#fdba74':'#c7d2fe')+'"><span style="font-size:28px;line-height:1">'+(st.boomNow?'\u{1F4A5}':'\u{1F3FA}')+'</span><span style="flex:1;font-size:17px;font-weight:800;color:'+(st.boomNow?'#9a3412':'#312e81')+'">'+esc(st.msg)+'</span>'+
    (st.say?'<button onclick="kaboomSayAgain()" aria-label="Hear it again" style="width:56px;height:56px;flex:none;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:26px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">\u{1F50A}</button>':'')+'</div>';
  const o=st.open, t=o?st.turns[o.t]:null, lock=st.lock;
  if(typeof gameCardShown==="function") gameCardShown(t);   
  if(t&&(!t.done||lock)){
    h+='<div style="margin:6px 0 12px"><span class="kb-card">'+_kbCardVis(st,t.pid,t.act)+'</span></div>';
    if(t.act==="say"&&t.gj&&typeof gameJudgeHtml==="function") h+=gameJudgeHtml(t,color,lock);   
    else if(t.act==="say") h+='<div style="display:flex;justify-content:center"><button class="kb-btn" onclick="kaboomSaid()"'+(lock||t.done?' disabled':'')+' style="background:'+color+';color:#fff;font-size:20px;padding:18px 34px">\u{1F5E3} I said it</button></div>';
    else if(t.act==="type"){
      h+='<div style="display:flex;justify-content:center;margin-bottom:10px"><span style="min-width:120px;height:56px;border-radius:14px;border:3px solid '+color+';background:#fff;font-family:\'Fraunces\',serif;font-size:30px;font-weight:800;color:#292524;display:inline-flex;align-items:center;justify-content:center;padding:0 14px">'+esc(t.typed||"")+'</span></div>';
      h+='<div style="display:grid;grid-template-columns:repeat(3,64px);gap:8px;justify-content:center">';
      ["1","2","3","4","5","6","7","8","9","back","0","ok"].concat(typeof typeKeysPadFor==="function"?typeKeysPadFor(st):[]).forEach(k=>{ if(k==="back") h+='<button class="kb-key" onclick="kaboomKey(\'back\')"'+(lock?' disabled':'')+' aria-label="Erase">\u{232B}</button>'; else if(k==="ok") h+='<button class="kb-key" onclick="kaboomCheck()"'+(lock||!t.typed?' disabled':'')+' style="background:'+color+';color:#fff;border-color:transparent" aria-label="Check">\u{2714}</button>'; else h+='<button class="kb-key" onclick="kaboomKey(\''+k+'\')"'+(lock?' disabled':'')+'>'+k+'</button>'; });
      h+='</div>';
    } else {
      h+='<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">';
      (t.opts||[]).forEach((op,i)=>{ const w=!!t.wrong[op]; h+='<button class="tf kb-opt'+(w?' kb-wrong':'')+'" onclick="kaboomPickTap('+i+')"'+(w||lock||t.done?' disabled':'')+'>'+esc(op)+'</button>'; });
      h+='</div>';
    }
  } else if(st.phase==="play"){
    
    const n=Math.min(8,st.jar.length); let sticks='';
    for(let i=0;i<n;i++) sticks+='<span class="kb-stick" style="height:'+(36+((i*7)%14))+'px"></span>';
    h+='<div style="margin:30px 0 6px"><button class="kb-jar'+(st.boomNow?' kb-boom':'')+'" onclick="kaboomDraw()"'+(lock||!st.jar.length?' disabled':'')+' aria-label="Draw a stick"><span class="kb-sticks">'+sticks+'</span><span class="kb-lbl">'+(st.boomNow?'\u{1F4A5} KABOOM!':'\u{1F3FA} Draw a stick')+'</span></button></div>';
  }
  if(st.phase!=="done"){
    h+='<div class="kb-pile" aria-label="Your pile">'+(st.pile.length?st.pile.map(p=>'<span class="kb-won">'+_kbCardVis(st,p,_kbAct(st,p))+'</span>').join(''):'<span style="font-size:12px;font-weight:700;color:var(--muted);align-self:center">your pile \u{2014} the sticks you keep</span>')+'</div>';
  }
  return h+'</div>';
}






















let hangState=null;   
let _hmRandom=Math.random;   
const HM_MIN=4, HM_ROUND=6, HM_MISSES=6, HM_HINT=3, HM_CLEAN=1, HM_LEN_MIN=3, HM_LEN_MAX=14, HM_BEAT=1100, HM_BEAT_FAIL=1800;
const HM_KEYS="abcdefghijklmnopqrstuvwxyz".split("");
function _hmItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid):[]; }
function _hmShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_hmRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function _hmPlain(s){ return (typeof _matchPlain==="function")?_matchPlain(s):String(s==null?"":s).replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/\s+/g," ").trim(); }
function hangDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"hang",deck); }

function hmFold(ch){ const f=String(ch||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase(); return /^[a-z]$/.test(f)?f:""; }

function hmLetters(word){
  const w=_hmPlain(word); if(!w) return null;
  const out=[]; let n=0, words=1;
  for(const ch of w){
    if(ch===" "){ words++; out.push({ch:" ",key:""}); continue; }
    if(ch==="-"||ch==="\u2010"||ch==="'"||ch==="\u2019"){ out.push({ch:ch,key:""}); continue; }
    const k=hmFold(ch); if(!k) return null;
    out.push({ch:ch,key:k}); n++;
  }
  if(n<HM_LEN_MIN||n>HM_LEN_MAX||words>3) return null;
  const seen={}; let distinct=0; out.forEach(l=>{ if(l.key&&!seen[l.key]){ seen[l.key]=1; distinct++; } });
  return distinct>=2?out:null;
}

function hmCue(kid,it){
  let b=""; try{ b=_hmPlain((typeof owRuleBack==="function")?owRuleBack(kid,it):it.answer); }catch(e){ b=_hmPlain(it&&it.answer); }
  if(!b){ try{ if(typeof mastGetDef==="function") b=_hmPlain(mastGetDef(kid,_hmPlain(it.prompt),it.subject)); }catch(e){} }
  if(!b||b.charAt(0)==="/") return "";
  const f=_hmPlain(it.prompt).toLowerCase(), bl=b.toLowerCase();
  if(bl===f||bl.indexOf(f)>=0) return "";   
  return b;
}
function _hmLeftOut(it,kid){
  if(!it||(it.status!=="active"&&it.status!=="introduction")||it.dir==="prod") return true;
  try{ if(typeof _whichLeftOut==="function"&&_whichLeftOut(it,kid)) return true; }catch(e){}   
  try{ if(typeof mastKnowledgeType==="function"&&mastKnowledgeType(it)==="procedure_fluency") return true; }catch(e){}
  try{ if(typeof envtWaitsForCheckin==="function"&&envtWaitsForCheckin(kid,it.subject)) return true; }catch(e){}   
  try{ if(typeof cpceHidItem==="function"&&cpceHidItem(kid,it)) return true; }catch(e){}   
  try{ if(typeof cpSecOffItem==="function"&&cpSecOffItem(kid,it)) return true; }catch(e){}   
  return false;
}

function hangLevelOk(kid){ if(typeof dcLevel!=="function") return true; try{ const l=dcLevel(kid); return l!=="little"&&l!=="early"; }catch(e){ return true; } }

function hangPools(items,kid){
  kid=kid||masteryKid;
  const by={}, seen={};
  (items||[]).forEach(i=>{
    if(_hmLeftOut(i,kid)) return;
    const word=_hmPlain(i.prompt); if(!hmLetters(word)) return;
    const cue=hmCue(kid,i); if(!cue) return;
    const d=i.subject||"Other", k=d+"|"+word.toLowerCase(); if(seen[k]) return; seen[k]=1;
    (by[d]||(by[d]=[])).push({pid:i.id,word:word,cue:cue});
  });
  const out={}; Object.keys(by).sort().forEach(d=>{ if(by[d].length>=HM_MIN&&hangDeckOn(kid,d)) out[d]=by[d]; });
  return out;
}
function hangDecks(items,kid){ return Object.keys(hangPools(items,kid)); }   
function hangAvail(kid){ return hangLevelOk(kid)&&hangDecks(_hmItems(kid),kid).length>0; }
function hmTurn(c,back){ return {pid:c.pid,word:c.word,cue:c.cue,letters:hmLetters(c.word),guessed:{},misses:0,wrong:{},done:false,found:false,first:false,fail:false,back:!!back,hint:false}; }
function hangStart(deck){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const pools=hangPools(_hmItems(),masteryKid), mix=deck===WHICH_MIX, names=Object.keys(pools);
  let cards=[]; if(mix) names.forEach(d=>{ cards=cards.concat(pools[d]); }); else cards=pools[deck]||[];
  if(cards.length<HM_MIN||(mix&&names.length<2)){ hangState=null; _mastRe(); return; }   
  const picks=_hmShuffle(cards.slice()).slice(0,HM_ROUND);
  hangState={kid:masteryKid,deck:deck,mix:mix,game:"hang",t0:Date.now(),turns:picks.map(c=>hmTurn(c,false)),i:0,phase:"play",first:0,of:picks.length,isPB:false,prevBest:null,lock:false,seq:0,msg:"",returned:{}};
  _mastRe();
}
function hangChangeDeck(){ hangState=null; _mastRe(); }   
function _hmCur(st){ return (st&&st.phase==="play"&&!st.lock)?st.turns[st.i]:null; }

function hmSolved(t){ return t.letters.every(l=>!l.key||t.guessed[l.key]); }

function hmClean(t){ return !!t&&!t.hint&&(t.misses||0)<=HM_CLEAN; }

function hmJudge(t,key){
  key=hmFold(key); if(!key||t.done||t.guessed[key]) return null;
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  t.guessed[key]=1;
  if(t.letters.some(l=>l.key===key)){ if(hmSolved(t)){ t.done=true; t.found=true; t.first=hmClean(t); return "solved"; } return "hit"; }
  t.misses++; t.wrong[key]=1;
  if(t.misses>=HM_MISSES){ t.done=true; t.first=false; t.fail=true; return "fail"; }
  return "miss";
}
function _hmSilent(st,t){ try{ const it=_hmItems(st.kid).find(x=>x&&x.id===t.pid); return typeof whichSilent==="function"&&whichSilent(it); }catch(e){ return false; } }
function _hmSay(st,t){ if(_hmSilent(st,t)) return; if(typeof mastView==="undefined"||mastView==="hang") try{ mastSpeak(t.word); }catch(e){} }
function hangGuess(key){
  const st=hangState, t=_hmCur(st); if(!t||t.done) return;
  const r=hmJudge(t,key); if(!r) return;
  if(r==="hit"){ try{ matchDing(); }catch(e){} st.msg="hit"; _mastRe(); return; }
  if(r==="miss"){ try{ matchBonk(); }catch(e){} st.msg="miss"; _mastRe(); return; }
  if(r==="solved"){ if(!t.back) st.first++; try{ matchDing(); }catch(e){} st.msg="solved"; _hmSay(st,t); }
  else {
    try{ matchBonk(); }catch(e){}
    st.msg="fail";   
    if(!t.back&&!st.returned[t.pid]){ st.returned[t.pid]=1; st.turns.push(hmTurn(t,true)); }   
  }
  st.lock=true; const seq=++st.seq;
  _mastRe();
  setTimeout(()=>{ if(hangState===st&&st.lock&&st.seq===seq) hangNext(st); },r==="fail"?HM_BEAT_FAIL:HM_BEAT);   
}

function hangHear(){ const st=hangState, t=_hmCur(st); if(!t||t.done||t.misses<HM_HINT||_hmSilent(st,t)) return; t.hint=true; try{ mastSpeak(t.word); }catch(e){} }
function _hmStep(st){ st.lock=false; st.msg=""; st.i++; if(st.i>=st.turns.length) hangFinish(st); }
function hangNext(st){ st=st||hangState; if(!st||st!==hangState) return; _hmStep(st); _mastRe(); }
function hangBestKey(deck){ return deck+" \u{00B7} hang"; }
function hangFinish(st){
  st.phase="done"; st.lock=false;
  const kid=st.kid||masteryKid;   
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=hangBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.first>0&&(prev==null||st.first>prev);
  if(st.isPB){
    s.match_best[key]=st.first;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.first});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  try{ if(st.of>0&&st.first===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F388} You found every word!",{noSong:true}); }catch(e){}
}

function hangResume(){ const st=hangState; if(!st||st.phase!=="play") return; if(st.lock) _hmStep(st); }
const HM_CSS='<style>.hm-word{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;row-gap:12px;margin:14px 0}.hm-box{width:30px;height:40px;border-bottom:3px solid #a8a29e;display:inline-flex;align-items:flex-end;justify-content:center;font-family:\'Fraunces\',serif;font-size:26px;font-weight:800;color:#292524;line-height:1}'+
  '.hm-box.hm-on{border-color:#16a34a;color:#15803d}.hm-box.hm-gap{border:none;width:14px}.hm-box.hm-mark{border:none;width:14px;color:#78716c}@media(min-width:560px){.hm-box{width:36px;height:46px;font-size:30px}}'+
  '.hm-balloons{display:flex;justify-content:center;gap:6px;font-size:28px;line-height:1;margin:6px 0}.hm-balloons span{transition:opacity .2s,transform .2s}.hm-balloons .hm-pop{opacity:.25;transform:scale(.7)}'+
  '.hm-cue{padding:14px 16px;border-radius:18px;background:#f8f7f4;border:2px solid #e2ddd6;font-size:17px;font-weight:700;color:#292524;text-align:center;line-height:1.35}'+
  '.hm-pad{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;max-width:420px;margin:12px auto 0}.hm-key{height:46px;border-radius:12px;border:2px solid #e2ddd6;background:#fff;font-family:\'DM Sans\',sans-serif;font-size:19px;font-weight:800;color:#292524;cursor:pointer;text-transform:uppercase;-webkit-tap-highlight-color:transparent;padding:0}'+
  '.hm-key[disabled]{cursor:default}.hm-key.hm-used{opacity:.3}.hm-key.hm-good{border-color:#86efac;background:#f0fdf4;color:#15803d;opacity:.8}'+
  '.hm-btn{padding:12px 22px;border-radius:999px;border:none;font-size:16px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif;-webkit-tap-highlight-color:transparent}.hm-btn[disabled]{opacity:.45;cursor:default}'+
  '.hm-ghost{padding:8px 14px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:13px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif}</style>';
function buildHangHtml(color){
  const q=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;");
  let h=HM_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const items=_hmItems(), pools=hangPools(items), decks=Object.keys(pools);
  if(!decks.length){ h+='<div class="mast-none">No decks ready for Hangman yet \u{2014} it needs '+HM_MIN+' or more word cards with a meaning on the back.</div></div>'; return h; }
  const st=hangState;
  const chip=(dk,lbl)=>{ const sel=st&&st.deck===dk; return '<button onclick="hangStart(\''+q(dk)+'\')" style="padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid '+(sel?color:'#e2ddd6')+';background:'+(sel?color:'#fff')+';color:'+(sel?'#fff':'#57534e')+';cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>'; };
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    decks.forEach(dk=>{ h+=chip(dk,esc(dk)+' <span style="opacity:.7;font-weight:700">'+pools[dk].length+'</span>'); });
    if(decks.length>1) h+=chip(WHICH_MIX,"\u{1F3B2} "+WHICH_MIX);
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F388} Pick a deck. Read the meaning, then tap letters to find the word before the balloons are gone!</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[hangBestKey(st.deck)];
  if(st.phase==="play"){
    const t=st.turns[st.i], m=st.msg, silent=_hmSilent(st,t);
    if(typeof gameCardShown==="function") gameCardShown(t);   
    h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 4px"><div style="display:flex;gap:6px;flex-wrap:wrap">';
    st.turns.forEach((x,ix)=>{ const cur=ix===st.i; h+='<span style="width:14px;height:14px;border-radius:50%;display:inline-block;'+(x.done?'background:'+(x.first?'#16a34a':'#f59e0b'):cur?'background:#fff;border:3px solid '+color:'background:#e7e5e4')+'"></span>'; });
    h+='</div><span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+esc(st.deck)+(best!=null?' \u{00B7} \u{1F3C6} '+best:'')+
      '<button onclick="hangChangeDeck()" style="padding:6px 12px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:\'DM Sans\',sans-serif">\u{1F5C2} Change deck</button></span></div>';
    h+='<div class="hm-balloons" aria-label="'+(HM_MISSES-t.misses)+' balloons left">'; for(let i=0;i<HM_MISSES;i++) h+='<span class="'+(i<t.misses?'hm-pop':'')+'">'+(i<t.misses?'\u{1F4A8}':'\u{1F388}')+'</span>'; h+='</div>';
    h+='<div class="hm-cue">'+(t.back?'<div style="font-size:12px;font-weight:800;color:#b45309;margin-bottom:4px">ONE MORE TIME</div>':'')+esc(t.cue)+'</div>';
    h+='<div class="hm-word" aria-label="'+t.letters.filter(l=>l.key).length+' letters">';
    t.letters.forEach(l=>{ if(!l.key) h+='<span class="hm-box '+(l.ch===" "?'hm-gap':'hm-mark')+'">'+(l.ch===" "?'':esc(l.ch))+'</span>'; else h+='<span class="hm-box'+(t.guessed[l.key]?' hm-on':'')+'">'+(t.guessed[l.key]?esc(l.ch):'')+'</span>'; });
    h+='</div>';
    h+='<div style="text-align:center;font-size:16px;font-weight:800;color:'+(m==="solved"?'#16a34a':m==="fail"?'#b45309':m==="miss"?'#b45309':'#57534e')+';margin:4px 0 6px;min-height:22px">'+
      (m==="solved"?'\u{2705} That\u2019s it!':m==="fail"?'We\u2019ll come back to that one.':m==="miss"?'Pop! Not that one.':m==="hit"?'Yes!':'Tap a letter')+'</div>';
    if(!silent&&t.misses>=HM_HINT&&!t.done) h+='<div style="display:flex;justify-content:center;margin-bottom:4px"><button class="hm-ghost" onclick="hangHear()"'+(st.lock?' disabled':'')+'>\u{1F50A} Hear it</button></div>';
    h+='<div class="hm-pad">';
    HM_KEYS.forEach(k=>{ const used=!!t.guessed[k], good=used&&t.letters.some(l=>l.key===k); h+='<button class="hm-key'+(used?(good?' hm-good':' hm-used'):'')+'" onclick="hangGuess(\''+k+'\')"'+(used||st.lock||t.done?' disabled':'')+' aria-label="'+k.toUpperCase()+'">'+k+'</button>'; });
    h+='</div>';
    return h+'</div>';
  }
  
  h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} '+(st.first===st.of?'You found every word!':'Round over!')+'</div>';
  h+='<div style="font-size:17px;font-weight:800;color:#57534e;margin-top:10px">\u{1F388} '+st.first+' of '+st.of+' words found'+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
  h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">';
  h+='<button onclick="hangStart(\''+q(st.deck)+'\')" class="hm-btn" style="background:'+color+';color:#fff;font-size:15px">\u{1F501} Play again</button>';
  if(decks.length>1&&!st.mix) h+='<button onclick="hangStart(\''+q(WHICH_MIX)+'\')" class="hm-btn" style="border:2px solid '+color+';background:#fff;color:'+color+';font-size:15px">\u{1F3B2} '+WHICH_MIX+'</button>';
  return h+'</div></div></div>';
}























let nameallState=null;   
const NA_MIN=5, NA_MAX=15, NA_CAT_MIN=3, NA_CAT_LABEL=40, NA_PER=12, NA_SECS_MIN=60;
function _naItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid,"nameall"):[]; }   
function _naPlain(s){ return (typeof _matchPlain==="function")?_matchPlain(s):String(s==null?"":s).replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/\s+/g," ").trim(); }
function _naE(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function _naQ(s){ return String(s==null?"":s).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/"/g,"&quot;"); }
function _naNorm(s){ return (typeof dumpNorm==="function")?dumpNorm(s):_naPlain(s).toLowerCase(); }
function nameallDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"nameall",deck); }
function _naLeftOut(it,kid){
  if(!it||(it.status!=="active"&&it.status!=="introduction")||it.dir==="prod") return true;
  try{ if(typeof _whichLeftOut==="function"&&_whichLeftOut(it,kid)) return true; }catch(e){}   
  try{ if(typeof mastKnowledgeType==="function"&&mastKnowledgeType(it)==="procedure_fluency") return true; }catch(e){}
  try{ if(typeof envtWaitsForCheckin==="function"&&envtWaitsForCheckin(kid,it.subject)) return true; }catch(e){}   
  try{ if(typeof cpceHidItem==="function"&&cpceHidItem(kid,it)) return true; }catch(e){}   
  try{ if(typeof cpSecOffItem==="function"&&cpSecOffItem(kid,it)) return true; }catch(e){}   
  return false;
}

function _naBack(kid,it){
  let b=""; try{ b=_naPlain((typeof owRuleBack==="function")?owRuleBack(kid,it):it.answer); }catch(e){ b=_naPlain(it&&it.answer); }
  if(!b||b.charAt(0)==="/"||b.length>NA_CAT_LABEL||_naNorm(b)===_naNorm(it.prompt)) return "";
  return b;
}
function nameallLevelOk(kid){ if(typeof dcLevel!=="function") return true; try{ const l=dcLevel(kid); return l!=="little"&&l!=="early"; }catch(e){ return true; } }

function nameallLists(items,kid){
  kid=kid||masteryKid;
  if(typeof dumpNameable!=="function"||typeof dumpMatch!=="function") return [];
  const by={}, seen={};
  (items||[]).forEach(i=>{
    if(_naLeftOut(i,kid)) return;
    const front=_naPlain(i.prompt); if(!dumpNameable(front)) return;
    const d=i.subject||"Other", k=d+"|"+_naNorm(front); if(!k||seen[k]) return; seen[k]=1;
    (by[d]||(by[d]=[])).push({pid:i.id,front:front,back:_naBack(kid,i)});
  });
  const out=[];
  Object.keys(by).sort().forEach(d=>{
    if(!nameallDeckOn(kid,d)) return;   
    const cards=by[d], whole=cards.length>=NA_MIN&&cards.length<=NA_MAX;
    if(whole) out.push({key:d,deck:d,title:"Name all "+cards.length+" "+d+" cards",label:d,cards:cards.map(c=>({pid:c.pid,front:c.front}))});
    const cat={}; cards.forEach(c=>{ if(!c.back) return; const bk=_naNorm(c.back); (cat[bk]||(cat[bk]={label:c.back,cards:[]})).cards.push({pid:c.pid,front:c.front}); });
    Object.keys(cat).sort().forEach(bk=>{ const g=cat[bk]; if(g.cards.length>=NA_CAT_MIN&&g.cards.length<=NA_MAX&&!(whole&&g.cards.length===cards.length)) out.push({key:d+" \u00B7 "+g.label,deck:d,title:"Name all "+g.cards.length+" "+d+" cards that mean \u201C"+g.label+"\u201D",label:d+" \u00B7 "+g.label,cards:g.cards}); });
  });
  return out;
}
function nameallDecks(items,kid){ const o={}; nameallLists(items,kid).forEach(l=>{ o[l.deck]=1; }); return Object.keys(o).sort(); }   
function nameallAvail(kid){ return nameallLevelOk(kid)&&nameallLists(_naItems(kid),kid).length>0; }
function nameallSecs(n){ return Math.max(NA_SECS_MIN,n*NA_PER); }
function nameallElapsed(st,now){ now=now!=null?now:Date.now(); return Math.max(0,now-st.t0-(st.pausedTotal||0)-(st.pausedAt?now-st.pausedAt:0)-(st.offAt?now-st.offAt:0)); }

function nameallShowing(){ try{ if(typeof document==="undefined") return true; if(document.hidden) return false; return !!document.getElementById("na-clock"); }catch(e){ return true; } }

function nameallOffCheck(){ const st=nameallState; if(st&&st.phase==="play"&&!st.pausedAt&&!st.offAt&&!nameallShowing()) st.offAt=Date.now(); }
function _naFoldOff(st,now){ if(st&&st.offAt){ st.pausedTotal=(st.pausedTotal||0)+Math.max(0,(now!=null?now:Date.now())-st.offAt); st.offAt=null; } }
function nameallLeft(st,now){ return Math.max(0,st.secs*1000-nameallElapsed(st,now)); }
function nameallClock(ms){ const s=Math.ceil(ms/1000); return Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); }
function nameallStart(key){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}   
  const l=nameallLists(_naItems(),masteryKid).find(x=>x.key===key);
  if(!l){ nameallState=null; _mastRe(); return; }   
  nameallState={kid:masteryKid,deck:l.key,list:l.deck,title:l.title,game:"nameall",t0:Date.now(),secs:nameallSecs(l.cards.length),pausedTotal:0,pausedAt:null,offAt:null,cards:l.cards.slice(),named:{},typed:[],turns:[],phase:"play",count:0,of:l.cards.length,isPB:false,prevBest:null,gameLogged:false};
  try{ if(typeof window!=="undefined"&&!window._naVis&&typeof document!=="undefined"&&typeof document.addEventListener==="function"){ window._naVis=1; document.addEventListener("visibilitychange",nameallOffCheck); } }catch(e){}   
  _mastRe(); nameallTick(nameallState); nameallFocus();
}
function nameallChangeList(){ nameallState=null; _mastRe(); }   
function nameallFocus(){ try{ setTimeout(()=>{ const e=document.getElementById("na-in"); if(e) e.focus(); },0); }catch(e){} }


function nameallTick(st){
  if(typeof setInterval!=="function") return;
  if(window._naTick) clearInterval(window._naTick);
  window._naTick=setInterval(()=>{
    if(nameallState!==st||st.phase!=="play"||st.pausedAt){ clearInterval(window._naTick); window._naTick=null; return; }
    if(!nameallShowing()){ if(!st.offAt) st.offAt=Date.now(); return; }
    _naFoldOff(st);
    const left=nameallLeft(st);
    if(left<=0){ clearInterval(window._naTick); window._naTick=null; nameallStop(st); return; }
    const el=document.getElementById("na-clock"); if(el){ el.textContent=nameallClock(left); if(left<=10000) el.style.color="#b91c1c"; }
  },1000);
}

function nameallEnter(st,text){
  const raw=_naPlain(text); if(!raw||st.phase!=="play") return "";
  const m=dumpMatch(raw,st.cards,st.named);
  if(!m){ if(!st.typed.some(x=>x.pid==null&&_naNorm(x.text)===_naNorm(raw))) st.typed.push({text:raw,pid:null,how:"miss"}); return "miss"; }
  if(m.how==="dup") return "dup";
  st.named[m.card.pid]={how:m.how,text:raw}; st.typed.push({text:raw,pid:m.card.pid,how:m.how}); st.count++;
  return m.how;
}
function nameallAdd(){
  const st=nameallState; if(!st||st.phase!=="play") return;
  const el=document.getElementById("na-in"), text=el?el.value:"";
  const r=nameallEnter(st,text);
  if(el) el.value="";
  if(r==="hit"||r==="close"){ try{ matchDing(); }catch(e){} }
  else if(r==="miss"){ try{ matchBonk(); }catch(e){} }
  
  const slots=document.getElementById("na-slots"), cnt=document.getElementById("na-count"), note=document.getElementById("na-note");
  if(slots&&cnt&&note){
    if(r==="hit"||r==="close"){ const x=st.typed[st.typed.length-1], ix=st.cards.findIndex(c=>c.pid===x.pid), s=slots.children[ix]; if(s){ s.className="na-slot na-on"; s.textContent=st.cards[ix].front; } cnt.textContent=st.count+" of "+st.of; }
    note.textContent=r==="miss"?"\u201C"+_naPlain(text)+"\u201D is not on this list":r==="dup"?"Already named!":"";
  } else _mastRe();
  if(st.count>=st.of){ nameallStop(st); return; }
  nameallFocus();
}

function nameallStop(st){
  st=st||nameallState; if(!st||st.phase!=="play") return;
  if(typeof window!=="undefined"&&window._naTick){ clearInterval(window._naTick); window._naTick=null; }
  _naFoldOff(st);   
  st.turns=st.cards.map(c=>({pid:c.pid,done:true,first:!!st.named[c.pid],wrong:st.named[c.pid]?{}:{1:1},back:false}));
  nameallFinish(st); _mastRe();
}
function nameallBestKey(list){ return (list+" \u{00B7} nameall").replace(/[.#$\/\[\]]/g,"_"); }   
function nameallFinish(st){
  st.phase="done";
  const kid=st.kid||masteryKid;   
  if(st.count>0){ try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){} }   
  else st.unlogged=true;   
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=nameallBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.count>0&&(prev==null||st.count>prev);
  if(st.isPB){
    s.match_best[key]=st.count;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.count});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  try{ if(st.of>0&&st.count===st.of&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F4CB} You named them all!",{noSong:true}); }catch(e){}
}

function nameallPark(){ const st=nameallState; if(st&&st.phase==="play"&&!st.pausedAt){ st.pausedAt=st.offAt||Date.now(); st.offAt=null; } return st; }   
function nameallRestore(v){ nameallState=v||null; const st=nameallState; if(st&&st.pausedAt){ st.pausedTotal=(st.pausedTotal||0)+(Date.now()-st.pausedAt); st.pausedAt=null; } }
function nameallResume(){ const st=nameallState; if(st&&st.phase==="play"&&(typeof mastView==="undefined"||mastView==="nameall")) nameallTick(st); }
const NA_CSS='<style>.na-slots{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:12px 0}.na-slot{min-height:42px;border-radius:12px;border:2px dashed #d6d3d1;background:#fafaf9;display:flex;align-items:center;justify-content:center;padding:6px 8px;font-size:14px;font-weight:800;color:#292524;text-align:center;overflow-wrap:anywhere;line-height:1.15}'+
  '.na-slot.na-on{border-style:solid;border-color:#16a34a;background:#f0fdf4;color:#15803d}.na-slot.na-miss{border-style:solid;border-color:#e2ddd6;background:#fff;color:#a8a29e}'+
  '.na-in{width:100%;box-sizing:border-box;padding:14px 16px;border-radius:14px;border:3px solid #e2ddd6;font-size:20px;font-family:\'DM Sans\',sans-serif;outline:none}.na-in:focus{border-color:#0ea5e9}'+
  '.na-btn{padding:12px 22px;border-radius:999px;border:none;color:#fff;font-size:15px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif}.na-btn[disabled]{opacity:.45;cursor:default}'+
  '.na-ghost{padding:10px 16px;border-radius:999px;border:1.5px solid #e2ddd6;background:#fff;color:#57534e;font-size:13px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif}'+
  '.na-chip{padding:10px 14px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid #e2ddd6;background:#fff;color:#57534e;cursor:pointer;font-family:\'DM Sans\',sans-serif;text-align:left;line-height:1.2}</style>';
function buildNameallHtml(color){
  let h=NA_CSS+'<div style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const lists=nameallLists(_naItems(),masteryKid);
  if(!lists.length){ h+='<div class="mast-none">No lists ready for Name all yet \u{2014} it needs a small deck of '+NA_MIN+' to '+NA_MAX+' named cards, or '+NA_CAT_MIN+' or more cards that share one answer.</div></div>'; return h; }
  const st=nameallState;
  if(!st||st.phase==="done"){
    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px">';
    lists.forEach(l=>{ const sel=st&&st.deck===l.key; h+='<button class="na-chip" onclick="nameallStart(\''+_naQ(l.key)+'\')" style="'+(sel?'border-color:'+color+';background:'+color+';color:#fff':'')+'">'+_naE(l.label)+' <span style="opacity:.7;font-weight:700">'+l.cards.length+'</span></button>'; });
    h+='</div>';
  }
  if(!st){ h+='<div style="font-size:15px;font-weight:700;color:#57534e">\u{1F4CB} Pick a list, then name every card on it before the clock runs out \u{2014} one at a time, Enter after each.</div></div>'; return h; }
  const s=masteryData[st.kid+"_settings"]||{}, best=(s.match_best||{})[nameallBestKey(st.deck)];
  if(st.phase==="play"){
    if(typeof window!=="undefined"&&!window._naTick&&!st.pausedAt) nameallTick(st);   
    const left=nameallLeft(st);
    h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 10px;flex-wrap:wrap"><div style="font-family:\'Fraunces\',serif;font-size:20px;font-weight:800;color:#292524">'+_naE(st.title)+'</div>'+
      '<span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted)">'+(best!=null?'\u{1F3C6} '+best:'')+'<button class="na-ghost" onclick="nameallChangeList()">\u{1F5C2} Change list</button></span></div>';
    h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px"><span id="na-count" style="font-size:17px;font-weight:800;color:'+color+'">'+st.count+' of '+st.of+'</span><span id="na-clock" style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800;color:'+(left<=10000?'#b91c1c':'#292524')+'">\u{23F1} '+nameallClock(left)+'</span></div>';
    h+='<div style="display:flex;gap:8px;align-items:center"><input id="na-in" class="na-in" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Type one, press Enter" aria-label="A name you remember" onkeydown="if(event.key===\'Enter\'){event.preventDefault();nameallAdd();}">'+
      '<button class="na-btn" style="background:'+color+'" onclick="nameallAdd()">Add</button></div>';
    h+='<div id="na-note" style="min-height:20px;font-size:13px;font-weight:700;color:#78716c;margin-top:6px"></div>';
    h+='<div id="na-slots" class="na-slots">';
    st.cards.forEach((c,i)=>{ const n=st.named[c.pid]; h+='<div class="na-slot'+(n?' na-on':'')+'" aria-label="Slot '+(i+1)+'">'+(n?_naE(c.front):'')+'</div>'; });
    h+='</div>';
    h+='<div style="display:flex;justify-content:center"><button class="na-ghost" onclick="nameallStop()">\u{2714} I\u{2019}m done</button></div>';
    return h+'</div>';
  }
  
  h+='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(st.isPB?'#f0fdf4':'#f8f7f4')+';border:2px solid '+(st.isPB?'#16a34a':'#e2ddd6')+'">';
  if(st.count===0) h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F331} Not this time \u{2014} that\u{2019}s okay!</div>'+
    '<div id="na-unsaved" style="font-size:14px;font-weight:700;color:#57534e;margin-top:6px">Nothing was named, so this round isn\u{2019}t saved. Look over your '+_naE(st.list)+' cards, then try again.</div>';
  else h+='<div style="font-family:\'Fraunces\',serif;font-size:22px;font-weight:800">\u{1F389} You named '+st.count+' of '+st.of+(st.isPB?' \u{2014} \u{1F3C6} new best!':(st.prevBest!=null?' \u{00B7} best '+st.prevBest:''))+'</div>';
  h+='<div style="font-size:12px;font-weight:700;color:var(--muted);margin-top:4px">'+_naE(st.title)+' \u{00B7} '+nameallClock(Math.min(st.secs*1000,nameallElapsed(st)))+' used</div>';
  h+='<div class="na-slots" style="text-align:left">';
  st.cards.forEach(c=>{ const n=st.named[c.pid]; h+='<div class="na-slot '+(n?'na-on':'na-miss')+'">'+(n?'\u2713 '+_naE(c.front):'?')+'</div>'; });
  h+='</div>';
  if(st.count>0&&st.count<st.of) h+='<div style="font-size:13px;font-weight:700;color:#78716c;margin-top:4px">'+(st.of-st.count)+' more to find \u{2014} they\u{2019}re in your '+_naE(st.list)+' cards.</div>';
  const outside=st.typed.filter(x=>x.pid==null);
  if(outside.length) h+='<div style="text-align:left;font-size:12px;font-weight:700;color:#a8a29e;margin-top:4px">Not on this list: '+outside.map(x=>_naE(x.text)).join(", ")+'</div>';
  h+='<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap"><button class="na-btn" style="background:'+color+'" onclick="nameallStart(\''+_naQ(st.deck)+'\')">\u{1F501} Play again</button></div>';
  return h+'</div></div>';
}

























const JPM_BASE=200, JPM_DD_MIN=5, JPM_STEP=5;
function jeopMoneyOn(kid){ return typeof gameRule==="function"&&gameRule(kid,"jeop","mode")==="money"; }
function jpMoneyFmt(n){ n=Math.round(Number(n)||0); return (n<0?"−":"")+"$"+String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g,","); }

function jpMoneyVal(st,row){ return JPM_BASE*(row+1)*((st&&st.round===2)?2:1); }
function jpMoneyBestKey(deck){ return deck+" \u{00B7} jeop money"; }

function jpMoneyClamp(b,v){ v=Math.round((Number(v)||0)/JPM_STEP)*JPM_STEP; return Math.max(b.min,Math.min(b.max,v)); }

function jpMoneyBounds(st,kind){ return kind==="final"?{min:0,max:Math.max(0,st.bank)}:{min:JPM_DD_MIN,max:Math.max(st.bank,st.top)}; }

function jpMoneyDD(st,n){
  const cand=_jpShuffle(st.cells.filter(c=>c.row>0)), took=[], cols={};
  cand.forEach(c=>{ if(took.length<n&&!cols[c.col]){ took.push(c); cols[c.col]=1; } });
  cand.forEach(c=>{ if(took.length<n&&took.indexOf(c)<0) took.push(c); });
  took.forEach(c=>{ c.dd=true; });
}

function jpMoneyStart(st){
  if(!st||!jeopMoneyOn(st.kid)) return;
  st.money=true; st.round=1; st.bank=0; st.bets=[]; st.bet=null; st.final=null; st.result="";
  st.top=jpMoneyVal(st,st.rows-1);
  jpMoneyDD(st,1);
}

function jpMoneyPick(st,ci){
  const c=st&&st.cells[ci]; if(!c||!c.dd) return false;
  const b=jpMoneyBounds(st,"dd"); b.kind="dd"; b.ci=ci; b.val=jpMoneyClamp(b,jpMoneyVal(st,c.row)); st.bet=b;
  st.msg="Daily Double! How much do you bet?"; _jpSay(st,"Daily Double! How much do you bet?");
  return true;
}
function jeopBetSlide(v){   
  const st=jeopState; if(!st||!st.bet) return;
  st.bet.val=jpMoneyClamp(st.bet,v);
  try{ const a=document.getElementById("jp-bet-amt"), g=document.getElementById("jp-bet-go"); if(a) a.textContent=jpMoneyFmt(st.bet.val); if(g) g.textContent="Bet "+jpMoneyFmt(st.bet.val); }catch(e){}
}
function jeopBetStep(d){ const st=jeopState; if(!st||!st.bet) return; st.bet.val=jpMoneyClamp(st.bet,st.bet.val+d); _mastRe(); }
function jeopBetAll(){ const st=jeopState; if(!st||!st.bet||st.bank<Math.max(1,st.bet.min)) return; st.bet.val=jpMoneyClamp(st.bet,st.bank); jeopBetGo(); }   
function jeopBetGo(){
  const st=jeopState; if(!st||!st.money||!st.bet||st.lock||st.open||st.phase!=="play") return;
  const b=st.bet, amt=jpMoneyClamp(b,b.val); st.bet=null;
  if(b.kind==="dd"){ const c=st.cells[b.ci]; if(!c||c.done) return _mastRe(); _jpOpen(st,b.ci,c.pid,c.act,false); }
  else{ if(!st.final) return _mastRe(); _jpOpen(st,null,st.final.pid,st.final.act,false); }
  const t=st.turns[st.open.t]; t.bet=amt; if(b.kind==="dd") t.dd=true; else t.fin=true;
  st.msg="You bet "+jpMoneyFmt(amt)+". "+st.msg;
  _mastRe();
}

function jpMoneyAnswer(st,t){
  if(!st||!st.money||!t||t.back||t.paid!=null) return;
  const right=!!(t.done&&t.first), o=st.open, c=(o&&o.ci!=null)?st.cells[o.ci]:null;
  const amt=t.bet!=null?t.bet:(c?jpMoneyVal(st,c.row):0);
  t.paid=right?amt:-amt; st.bank+=t.paid;
  if(t.bet!=null) st.bets.push({round:st.round,kind:t.fin?"final":"dd",bet:t.bet,ok:right});
}

function jpMoneyMsg(st,t,r){
  if(!st||!st.money||!t||t.back) return "";
  if(r==="again") return t.dd?"That was your Daily Double — look again!":(t.paid<0?jpMoneyFmt(t.paid)+" · ":"")+"Almost — try again!";
  if(r==="fail") return t.dd?"That was your Daily Double — we’ll come back to that one.":"";
  if(r==="settle"&&t.first&&t.paid>0) return "That’s it! +"+jpMoneyFmt(t.paid);
  return "";
}

function jpMoneyRoundEnd(st){
  if(!st||!st.money) return false;
  if(st.round===1){ jpMoneyRound2(st); if(typeof jeoRoundShow==="function") jeoRoundShow(st); return true; }   
  if(st.round===2&&st.bank>0){ const fin=jpMoneyFinal(st); if(fin&&typeof jeoRoundShow==="function") jeoRoundShow(st); return fin; }   
  return false;
}
function jpMoneyRound2(st){
  const items=_jpItems(st.kid), modes=_jpModes(items,st.kid), pool=_jpWhichPool(items,st.kid), used={}, old=st.cells, cells=[];
  old.forEach(c=>{ used[c.pid]=1; });
  st.decks.forEach((d,col)=>{
    const all=pool.filter(i=>(i.subject||"Other")===d), fresh=all.filter(i=>!used[i.id]), from=fresh.length>=st.rows?fresh:all;
    if(!from.length){ old.filter(c=>c.col===col).forEach(c=>{ cells.push({col:col,row:c.row,pid:c.pid,act:c.act,done:false,first:false,fail:false}); }); return; }   
    jeopColumn(from,st.rows).forEach((it,row)=>{ cells.push({col:col,row:row,pid:it.id,act:jeopKind(it,modes[d]),done:false,first:false,fail:false}); });
  });
  st.cells=cells; st.of+=cells.length; st.round=2; st.top=jpMoneyVal(st,st.rows-1);
  jpMoneyDD(st,2);
  st.msg="Double Jeopardy! Every square is worth double now."; _jpSay(st,"Double Jeopardy! Every square is worth double now.");
  st.lock=true; const seq=++st.seq; setTimeout(()=>{ if(jeopState===st&&st.lock&&st.seq===seq) jeopNext(st); },JP_BEAT*2);
}

function jpMoneyFinal(st){
  const items=_jpItems(st.kid), modes=_jpModes(items,st.kid), seen={};
  const order=(typeof MAST_TIER_ORDER!=="undefined"&&MAST_TIER_ORDER)||["daily","every_other_day","every_third_day","weekly","bi_weekly","monthly","learned","graduated"];
  st.turns.forEach(t=>{ seen[t.pid]=1; });
  const pool=_jpShuffle(_jpWhichPool(items,st.kid).filter(i=>st.decks.indexOf(i.subject||"Other")>=0));
  if(!pool.length) return false;
  pool.sort((a,b)=>(order.indexOf(a.tier||"daily")-order.indexOf(b.tier||"daily"))||((seen[a.id]?1:0)-(seen[b.id]?1:0)));
  const it=pool[0], d=it.subject||"Other";
  st.final={pid:it.id,act:jeopKind(it,modes[d]),deck:d}; st.round=3;
  const b=jpMoneyBounds(st,"final"); b.kind="final"; b.val=jpMoneyClamp(b,st.bank/2); st.bet=b;
  st.msg="Final Jeopardy! The category is "+d+". How much do you bet?"; _jpSay(st,"Final Jeopardy! The category is "+d+". How much do you bet?");
  return true;
}

function jpMoneyFinish(st,kid){
  const s=masteryData[kid+"_settings"]||(masteryData[kid+"_settings"]={});
  if(!s.match_best) s.match_best={};
  const key=jpMoneyBestKey(st.deck), prev=s.match_best[key];
  st.prevBest=prev==null?null:prev;
  st.isPB=st.bank>0&&(prev==null||st.bank>prev);
  st.result=st.bank<=0?"out":(st.isPB?"record":"won");
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  if(st.isPB){
    s.match_best[key]=st.bank;
    if(db&&!_dryRun()) db.ref("mastery/"+kid+"_settings/match_best").update({[(typeof haKey==="function"?haKey(key):key)]:st.bank});   
    try{HA_LS.setItem("ha_mastery",JSON.stringify(masteryData));}catch(e){}
  }
  st.msg=st.result==="out"?"Out of money!":"You won "+jpMoneyFmt(st.bank)+"!"; st.say="";
  try{ if(st.isPB&&typeof _showCelebration==="function"&&document.getElementById("celeb-overlay")) _showCelebration(kid,"\u{1F3C6} New record! You won "+jpMoneyFmt(st.bank),{noSong:true}); }catch(e){}
}

function jpMoneyIntro(kid){ return jeopMoneyOn(kid)?"\u{1F4B5} Play money, like the TV show! Right adds the square’s dollars, wrong takes them away. Find the Daily Doubles, then it’s Double Jeopardy and Final Jeopardy.":""; }
function jpMoneyBest(st){ const s=masteryData[st.kid+"_settings"]||{}, v=(s.match_best||{})[jpMoneyBestKey(st.deck)]; return v==null?null:jpMoneyFmt(v); }
function jpMoneyCell(st,row){ return jpMoneyFmt(jpMoneyVal(st,row)); }
function jpMoneyBarHtml(st){
  const nm=st.round===3?"\u{1F3C1} Final Jeopardy!":st.round===2?"\u{1F4FA} Double Jeopardy!":"\u{1F4FA} Jeopardy!";
  return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:8px 0 0;padding:10px 16px;border-radius:18px;background:#1e3a8a;color:#fff"><span style="font-family:\'Fraunces\',serif;font-size:18px;font-weight:800">'+nm+'</span>'+
    '<span style="font-size:13px;font-weight:800;color:#bfdbfe">Bank <span style="font-family:\'Fraunces\',serif;font-size:28px;font-weight:800;color:'+(st.bank<0?'#fca5a5':'#fde68a')+'">'+jpMoneyFmt(st.bank)+'</span></span></div>';
}
function jpMoneyBetHtml(st,color){
  const b=st.bet; if(!b) return "";
  const dd=b.kind==="dd", c=dd?st.cells[b.ci]:null, cat=dd?(c?st.decks[c.col]:""):(st.final?st.final.deck:"");
  let h='<div style="margin:6px 0 12px;padding:16px;border-radius:18px;background:#fffbeb;border:3px solid #f59e0b;text-align:center">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:24px;font-weight:800;color:#92400e">'+(dd?'\u{1F3AF} Daily Double!':'\u{1F3C1} Final Jeopardy')+'</div>';
  h+='<div style="font-size:15px;font-weight:800;color:#57534e;margin-top:4px">Category: '+esc(cat)+'</div>';
  h+='<div style="font-size:13px;font-weight:700;color:#78716c;margin-top:4px">Your bank '+jpMoneyFmt(st.bank)+' \u{00B7} bet '+jpMoneyFmt(b.min)+' to '+jpMoneyFmt(b.max)+'</div>';
  h+='<div id="jp-bet-amt" style="font-family:\'Fraunces\',serif;font-size:40px;font-weight:800;color:#292524;margin:8px 0">'+jpMoneyFmt(b.val)+'</div>';
  h+='<input id="jp-bet-range" type="range" min="'+b.min+'" max="'+b.max+'" step="'+JPM_STEP+'" value="'+b.val+'" oninput="jeopBetSlide(this.value)" aria-label="Your bet" style="width:100%;max-width:420px;height:36px;accent-color:'+color+'">';
  h+='<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px"><button class="jp-chip" onclick="jeopBetStep(-100)"'+(b.val<=b.min?' disabled':'')+'>− $100</button><button class="jp-chip" onclick="jeopBetStep(100)"'+(b.val>=b.max?' disabled':'')+'>+ $100</button></div>';
  h+='<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px"><button id="jp-bet-go" class="jp-btn" onclick="jeopBetGo()" style="background:'+color+';color:#fff;font-size:18px">Bet '+jpMoneyFmt(b.val)+'</button>';
  if(st.bank>0&&st.bank>=b.min) h+='<button class="jp-btn" onclick="jeopBetAll()" style="background:#fff;color:#92400e;border:2px solid #f59e0b">'+(dd?'\u{1F525} True Daily Double':'\u{1F525} Bet it all')+' ('+jpMoneyFmt(st.bank)+')</button>';
  return h+'</div></div>';
}
function jpMoneyFinishHtml(st){
  const out=st.result==="out", rec=st.result==="record";
  let h='<div style="margin-top:6px;text-align:center;padding:16px;border-radius:18px;background:'+(rec?'#f0fdf4':out?'#fffbeb':'#f8f7f4')+';border:2px solid '+(rec?'#16a34a':out?'#f59e0b':'#e2ddd6')+'">';
  h+='<div style="font-family:\'Fraunces\',serif;font-size:24px;font-weight:800">'+(out?'\u{1F4B8} Out of money':rec?'\u{1F3C6} New record! You won '+jpMoneyFmt(st.bank):'\u{1F389} You won '+jpMoneyFmt(st.bank))+'</div>';
  if(out) h+='<div style="font-size:16px;font-weight:800;color:#92400e;margin-top:8px">Bank '+jpMoneyFmt(st.bank)+(st.final?'':' \u{2014} no Final Jeopardy this time')+'. Try again!</div>';
  if(st.prevBest!=null) h+='<div style="font-size:14px;font-weight:800;color:#57534e;margin-top:8px">'+(rec?'Your old record: ':'Record to beat: ')+jpMoneyFmt(st.prevBest)+'</div>';
  if(st.bets&&st.bets.length) h+='<div style="font-size:14px;font-weight:700;color:#57534e;margin-top:8px">'+st.bets.map(x=>(x.kind==="final"?'\u{1F3C1} Final ':'\u{1F3AF} Daily Double ')+(x.ok?'+':'−')+jpMoneyFmt(x.bet)).join(' \u{00B7} ')+'</div>';
  h+='<div style="font-size:14px;font-weight:700;color:var(--muted);margin-top:8px">\u{1F4FA} '+st.first+' of '+st.of+' squares on the first try</div>';
  return h+'</div>';
}















function jpJudgeStart(st){
  if(!st||!st.money||typeof gameJudgeMode!=="function") return;
  st.judge=gameJudgeMode(st.kid); st.nch=gameJudgeChoices(st.kid);
}

function jpJudgeOpen(st,t){
  if(!st||!st.money||!st.judge||!t||t.act!=="say"||typeof gameJudgeAct!=="function") return;
  const it=_jpIt(st,t.pid); if(!it) return;
  const lead=t.back?"One more time. ":"", name=jeopName(it), deck=it.subject||"Other";
  const names=_jpWhichPool(_jpItems(st.kid),st.kid).filter(x=>x&&x.id!==it.id&&(x.subject||"Other")===deck).map(x=>jeopName(x));
  if(gameJudgeAct(st,t,{kid:st.kid,deck:deck,right:name,names:names,mode:st.judge,n:st.nch,shuffle:_jpShuffle,
    live:()=>jeopState===st&&_jpTurn(st,"say")===t, line:s=>{ st.msg=lead+s; },
    onRight:x=>jpJudgeSettle(st,x,true), onWrong:(x,g)=>jpJudgeSettle(st,x,false,g)})) t.judge=st.judge;   
}

function jpJudgeSaid(st,t){ if(t.judge==="pick") gameJudgeSaid(); }
function jpJudgeHtml(st,t,color,lock){ return gameJudgeHtml(t,color,lock); }

function jpJudgeSettle(st,t,right,given){
  if(typeof gameCardAnswered==="function") gameCardAnswered(t);   
  const name=jeopName(_jpIt(st,t.pid));
  t.done=true; t.first=!!right; t.verdict=right?"right":"wrong";
  if(!right){ t.tries=1; t.fail=true; t.wrong[(given!=null&&String(given)!=="")?String(given):"1"]=1; }
  if(typeof jpMoneyAnswer==="function") jpMoneyAnswer(st,t);
  if(right){ _jpSettle(st,t,"",name); return; }
  try{ matchBonk(); }catch(e){}
  const lead=(t.dd?"That was your Daily Double! ":t.fin?"That was Final Jeopardy! ":"")+"It’s "+name+".";
  _jpSettle(st,t,lead);   
  if(t.paid<0&&typeof jpMoneyFmt==="function") st.msg=lead+" "+jpMoneyFmt(t.paid);
  const seq=++st.seq; setTimeout(()=>{ if(jeopState===st&&st.lock&&st.seq===seq) jeopNext(st); },JP_BEAT*2);   
}




























let jigState=null;   
let _jigRandom=Math.random;   
const JIG_PIECES={1:4,2:6,3:9}, JIG_MAX_LEVEL=3, JIG_SNAP=0.45, JIG_CHOICES=3;   
const _jigLast={};   
function _jigShuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(_jigRandom()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function _jigItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid):[]; }
function _jigPlain(p){ return String(p==null?"":p).replace(/<[^>]*>/g,"").replace(/&nbsp;/g," ").trim(); }
function _jigE(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function jigDeckOn(kid,deck){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"jigsaw",deck); }

function jigPic(it,kid){ if(!it||typeof mastLiveImg!=="function") return ""; try{ return String(mastLiveImg(it,kid)||""); }catch(e){ return ""; } }
function _jigInPlay(i){ return !!i&&(i.status==="active"||i.status==="introduction")&&i.dir!=="prod"; }

function jigPool(items,kid){ kid=kid||masteryKid; return (items||[]).filter(i=>_jigInPlay(i)&&!!_jigPlain(i.prompt)&&!!jigPic(i,kid)&&jigDeckOn(kid,i.subject||"Other")); }
function jigDecks(items,kid){ const o={}; jigPool(items,kid).forEach(i=>{ o[i.subject||"Other"]=1; }); return Object.keys(o).sort(); }
function jigAvail(kid){ return jigPool(_jigItems(kid),kid).length>0; }

function jigPick(pool,lastPid){
  const lrn=(pool||[]).filter(i=>i.status==="introduction"||!i.tier||i.tier==="daily"), from=lrn.length?lrn:(pool||[]);
  const fresh=from.filter(i=>String(i.id)!==String(lastPid)), list=fresh.length?fresh:from;
  return list.length?list[Math.floor(_jigRandom()*list.length)]:null;
}

function jigGrid(n){ n=Number(n)||4; if(n===6) return {cols:3,rows:2}; const c=Math.max(1,Math.round(Math.sqrt(n))); return {cols:c,rows:Math.ceil(n/c)}; }



function jigTiles(n,ar){
  const g=jigGrid(n), C=g.cols, R=g.rows, a=ar>0&&isFinite(ar)?ar:1, iw=a>=1?a:1, ih=a>=1?1:1/a, ox=(iw-1)/2, oy=(ih-1)/2, sw=iw*C, sh=ih*R, r2=x=>Math.round(x*100)/100, out=[];
  for(let r=0;r<R;r++) for(let c=0;c<C;c++)
    out.push({i:r*C+c,col:c,row:r,x:c/C,y:r/R,w:1/C,h:1/R,bgSize:r2(sw*100)+"% "+r2(sh*100)+"%",bgPos:r2(sw>1?(ox*C+c)/(sw-1)*100:0)+"% "+r2(sh>1?(oy*R+r)/(sh-1)*100:0)+"%"});
  return out;
}


function jigSnap(tile,x,y){ return !!tile&&Math.abs(x-tile.x)<=JIG_SNAP*tile.w+1e-9&&Math.abs(y-tile.y)<=JIG_SNAP*tile.h+1e-9; }


function jigNames(it,items){
  const own=_jigPlain(it&&it.prompt), key=w=>w.toLowerCase(), seen={[key(own)]:1}, deck=it&&it.subject, out=[];
  const take=list=>{ _jigShuffle(list.slice()).forEach(i=>{ const w=_jigPlain(i.prompt); if(!w||seen[key(w)]) return; seen[key(w)]=1; out.push(w); }); };
  const live=(items||[]).filter(_jigInPlay);
  take(live.filter(i=>i.subject===deck)); take(live.filter(i=>i.subject!==deck));
  return out;
}

function jigChoiceN(kid){ return (typeof isPreK==="function"&&isPreK(kid))?JIG_CHOICES:((typeof gameJudgeChoices==="function")?gameJudgeChoices(kid):JIG_CHOICES); }

function jigLogRounds(kid){
  const G=((typeof masteryData!=="undefined"&&masteryData&&masteryData.gameLog)||{})[kid]||{}, seen={}, out=[];
  Object.keys(G).forEach(day=>{ const D=G[day]||{}; Object.keys(D).forEach(k=>{ const e=D[k]; if(!e||e.game!=="jigsaw"||e.level==null) return; const id=(Number(e.at)||0)+"|"+JSON.stringify(e.items||[]); if(seen[id]) return; seen[id]=1; out.push(e); }); });
  return out.sort((a,b)=>(Number(a.at)||0)-(Number(b.at)||0));
}

function jigLevelFrom(rounds){
  let lvl=1, streak=0;
  (rounds||[]).forEach(e=>{ if(!e||Number(e.level)!==lvl) return; if(e.clean){ streak++; if(streak>=2&&lvl<JIG_MAX_LEVEL){ lvl++; streak=0; } } else streak=0; });
  return lvl;
}
function jigPin(kid){ const v=(typeof gameRule==="function")?gameRule(kid,"jigsaw","pieces"):null, L=Object.keys(JIG_PIECES).find(k=>String(JIG_PIECES[k])===String(v)); return L?Number(L):null; }
function jigLevel(kid){ kid=kid||masteryKid; return jigPin(kid)||jigLevelFrom(jigLogRounds(kid)); }
function _jigSay(text){ if(!text) return; try{ if(typeof mastSpeak==="function") mastSpeak(String(text)); }catch(e){} }
function jigStart(){
  const kid=masteryKid, items=_jigItems(kid), it=jigPick(jigPool(items,kid),_jigLast[kid]);
  if(!it){ jigState=null; _mastRe(); return; }
  _jigLast[kid]=it.id;
  const level=jigLevel(kid), n=JIG_PIECES[level]||4, tray=_jigShuffle(Array.from({length:n},(x,i)=>i)), tilt={};
  tray.forEach(i=>{ tilt[i]=Math.round((_jigRandom()*2-1)*8); });
  if(n>1&&tray.every((x,i)=>x===i)) tray.push(tray.shift());   
  const word=_jigPlain(it.prompt);
  jigState={kid:kid,deck:it.subject||"Other",game:"jigsaw",t0:Date.now(),level:level,pid:it.id!=null?String(it.id):null,word:word,img:jigPic(it,kid),ar:1,n:n,tray:tray,placed:{},tilt:tilt,sel:null,bounce:null,snap:null,
    phase:"play",names:jigNames(it,items),judge:null,msg:"",turns:[{pid:it.id!=null?String(it.id):null,L:word,wrong:{},done:false,first:false,fail:false}],clean:null,levelBefore:level,levelAfter:null,seq:0};
  _jigLoadAr(jigState);
  _mastRe();
}

let _jigDragging=false;
function _jigLoadAr(st){
  try{ if(typeof Image==="undefined"||!st.img) return; const im=new Image();
    im.onload=()=>{ if(jigState!==st||!im.naturalWidth||!im.naturalHeight) return; st.ar=im.naturalWidth/im.naturalHeight; if(!_jigDragging&&(typeof mastView==="undefined"||mastView==="jigsaw")) _mastRe(); };
    im.src=st.img; }catch(e){}
}

function jigDropJudge(st,i,x,y){
  if(!st||st.phase!=="play"||i==null||i<0||i>=st.n||st.placed[i]) return null;
  st.sel=null;
  const t=jigTiles(st.n,st.ar)[i];
  if(x==null||y==null||!jigSnap(t,x,y)){ st.bounce=i; st.snap=null; return "back"; }
  st.placed[i]=1; st.snap=i; st.bounce=null;
  return "snap";
}
function jigDrop(i,x,y){
  const st=jigState, r=jigDropJudge(st,i,x,y); if(!r) return;
  if(r==="back"){ _mastRe(); return; }
  try{ matchDing(); }catch(e){}
  if(Object.keys(st.placed).length>=st.n) jigAsk(st);   
  _mastRe();
}

function jigTapPiece(i){ const st=jigState; if(!st||st.phase!=="play"||st.placed[i]) return; st.sel=st.sel===i?null:i; st.bounce=null; st.snap=null; _mastRe(); }
function jigFrameTap(ev){
  const st=jigState; if(!st||st.phase!=="play"||st.sel==null||!ev||!ev.currentTarget) return;
  const f=ev.currentTarget, b=f.getBoundingClientRect(), g=jigGrid(st.n), fx=(ev.clientX-b.left-(f.clientLeft||0))/(f.clientWidth||b.width), fy=(ev.clientY-b.top-(f.clientTop||0))/(f.clientHeight||b.height);
  const c=Math.max(0,Math.min(g.cols-1,Math.floor(fx*g.cols))), r=Math.max(0,Math.min(g.rows-1,Math.floor(fy*g.rows)));
  jigDrop(st.sel,c/g.cols,r/g.rows);
}

function jigDown(ev,i){
  const st=jigState; if(!st||st.phase!=="play"||!ev||ev.button>0) return;
  const el=ev.currentTarget; if(!el) return;
  if(typeof haDragStart==="function") haDragStart(ev);   
  const x0=ev.clientX, y0=ev.clientY, pid=ev.pointerId; let moved=false;
  try{ el.setPointerCapture(pid); }catch(e){}
  const move=e=>{ const dx=e.clientX-x0, dy=e.clientY-y0; if(!moved&&Math.hypot(dx,dy)<8) return; moved=true; _jigDragging=true; el.classList.add("jig-drag"); el.style.transform="translate("+dx+"px,"+dy+"px)"; };
  const up=e=>{
    el.removeEventListener("pointermove",move); el.removeEventListener("pointerup",up); el.removeEventListener("pointercancel",up);
    try{ el.releasePointerCapture(pid); }catch(x){}
    _jigDragging=false; if(typeof haDragOff==="function") haDragOff();
    if(!moved){ jigTapPiece(i); return; }
    let x=null, y=null;
    try{ const f=document.getElementById("jig-frame"), b=f&&f.getBoundingClientRect(), r=el.getBoundingClientRect(), fw=f&&(f.clientWidth||b.width), fh=f&&(f.clientHeight||b.height); if(b&&fw&&e.type!=="pointercancel"){ x=(r.left-b.left-(f.clientLeft||0))/fw; y=(r.top-b.top-(f.clientTop||0))/fh; } }catch(x2){}
    el.style.transform=""; el.classList.remove("jig-drag");
    jigDrop(i,x,y);
  };
  el.addEventListener("pointermove",move); el.addEventListener("pointerup",up); el.addEventListener("pointercancel",up);
}

function jigAsk(st){
  st=st||jigState; if(!st||st.phase!=="play") return;
  st.sel=null; st.bounce=null; st.seq++;
  const t=st.turns[0], kid=st.kid, n=jigChoiceN(kid), mode=(typeof gameJudgeMode==="function")?gameJudgeMode(kid):null;
  st.phase="ask";
  const on=!!t&&typeof gameJudgeAct==="function"&&gameJudgeAct(st,t,{kid:kid,deck:st.deck,right:st.word,names:(st.names||[]).slice(0,Math.max(1,n-1)),mode:mode,n:n,shuffle:_jigShuffle,speakerChips:true,
    live:()=>jigState===st&&st.phase==="ask"&&!t.done, line:x=>{ st.msg=x; },
    onRight:x=>_jigJudged(st,x,true), onWrong:(x,g)=>_jigJudged(st,x,false,g)});
  if(!on){ if(t) t.nolog=true; _jigSay(st.word); jigFinish(st); return; }   
  st.judge=t.gj.mode;   
  _jigSay("What is it?");
}

function _jigJudged(st,t,right,given){
  t.done=true; t.first=!!right;
  if(right){ try{ matchDing(); }catch(e){} }
  else { t.fail=true; t.wrong[(given!=null&&String(given)!=="")?String(given):"1"]=1; try{ matchBonk(); }catch(e){} }
  _jigSay(right?st.word:"It’s "+st.word+".");
  jigFinish(st);
}
function jigHear(){ const st=jigState; if(!st) return; if(st.phase==="ask") _jigSay("What is it?"); else if(st.phase==="done") _jigSay(st.word); }   
function jigFinish(st){
  st.phase="done"; st.seq++;
  st.clean=st.turns.every(t=>t.done&&t.first);
  try{ if(typeof gameLogRound==="function") gameLogRound(st); }catch(e){}   
  st.levelAfter=jigLevel(st.kid);
}

function jigPark(){ const st=jigState; if(st) st.seq++; _jigDragging=false; return st; }
function jigResume(){ const st=jigState; if(!st) return; st.sel=null; st.bounce=null; st.snap=null; }
const JIG_CSS='<style>.jig-board{--jig-s:min(84vw,46vh,400px);display:flex;flex-direction:column;align-items:center}'+
  '#jig-frame{position:relative;width:var(--jig-s);height:var(--jig-s);border-radius:14px;border:3px dashed #a8a29e;background:#fafaf9;box-sizing:content-box;touch-action:manipulation}'+
  '.jig-ghost{position:absolute;inset:0;background-image:var(--jig-img);background-size:cover;background-position:center;opacity:.18;border-radius:11px}'+
  '.jig-cell{position:absolute;box-sizing:border-box;border:1.5px dashed rgba(120,113,108,.45)}'+
  '.jig-pc{background-image:var(--jig-img);background-repeat:no-repeat;box-sizing:border-box}'+
  '.jig-in{position:absolute;border-radius:2px}.jig-snap{animation:jigSnap .35s ease-out}@keyframes jigSnap{0%{transform:scale(1.12)}60%{transform:scale(.96)}100%{transform:none}}'+
  '.jig-tray{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;padding:14px 8px;margin-top:14px;border-radius:18px;background:#f5f5f4;width:100%;box-sizing:border-box}'+
  '.jig-tp{border:3px solid #fff;border-radius:8px;box-shadow:0 3px 8px rgba(0,0,0,.18);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;cursor:grab;transition:box-shadow .15s}'+
  '.jig-tp.jig-sel{box-shadow:0 0 0 4px #2563eb}.jig-tp.jig-drag{transition:none;z-index:30;position:relative;box-shadow:0 14px 28px rgba(0,0,0,.3);pointer-events:none}'+
  '.jig-back{animation:jigBack .45s ease-out}@keyframes jigBack{0%{transform:translateY(-60px) scale(1.05)}70%{transform:translateY(5px)}100%{transform:none}}'+
  '.jig-whole{position:absolute;inset:0;background-image:var(--jig-img);background-size:cover;background-position:center;border-radius:11px;animation:jigSnap .5s ease-out}'+
  '.jig-word{font-family:\'Fraunces\',serif;font-size:clamp(30px,8vw,48px);font-weight:800;color:#292524;margin:14px 0 4px;text-align:center}</style>';

function _jigUrl(u){ return 'url(&quot;'+_jigE(String(u||"").replace(/["\\\n\r]/g,ch=>encodeURIComponent(ch)))+'&quot;)'; }
function buildJigHtml(color){
  let h=JIG_CSS+'<div class="ha-nosel" style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const kid=masteryKid;
  if(!jigAvail(kid)){ h+='<div class="mast-none">The Picture Puzzle needs cards with pictures \u{2014} add a picture to a card and it can be a puzzle.</div></div>'; return h; }
  const st=jigState&&jigState.kid===kid?jigState:null, btn=(fn,lbl)=>'<button onclick="'+fn+'" style="padding:14px 30px;border-radius:999px;border:none;background:'+color+';color:#fff;font-size:18px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>';
  const hear='<button onclick="jigHear()" aria-label="Hear it" style="width:46px;height:46px;flex:none;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:20px;cursor:pointer">\u{1F50A}</button>';
  if(!st){
    const lvl=jigLevel(kid);
    h+='<div style="text-align:center;margin:18px 0 10px"><div style="font-size:64px;line-height:1">\u{1F9E9}</div><div style="font-family:\'Fraunces\',serif;font-size:24px;font-weight:800;color:#292524;margin:6px 0 4px">Picture Puzzle</div>';
    h+='<div style="font-size:15px;font-weight:700;color:#57534e;margin-bottom:16px">'+(JIG_PIECES[lvl]||4)+' pieces \u{00B7} put the picture back together!</div>'+btn("jigStart()","\u{1F9E9} Let\u{2019}s go!")+'</div></div>';
    return h;
  }
  const tiles=jigTiles(st.n,st.ar), g=jigGrid(st.n), pct=x=>Math.round(x*10000)/100+'%';
  const pc=(t,extra)=>'background-size:'+t.bgSize+';background-position:'+t.bgPos+';'+(extra||'');
  h+='<div class="jig-board" style="--jig-img:'+_jigUrl(st.img)+'">';
  h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;margin:8px 0 8px"><span style="font-size:14px;font-weight:800;color:#57534e">\u{1F9E9} '+Object.keys(st.placed).length+' of '+st.n+' pieces</span><span style="font-size:12px;font-weight:800;color:var(--muted)">'+st.n+' pieces</span></div>';
  h+='<div id="jig-frame"'+(st.phase==="play"?' onclick="jigFrameTap(event)"':'')+' role="img" aria-label="Puzzle frame">';
  if(st.phase==="play"){
    if(st.level===1){ h+='<div class="jig-ghost"></div>'; tiles.forEach(t=>{ h+='<div class="jig-cell" style="left:'+pct(t.x)+';top:'+pct(t.y)+';width:'+pct(t.w)+';height:'+pct(t.h)+'"></div>'; }); }   
    tiles.forEach(t=>{ if(st.placed[t.i]) h+='<div class="jig-pc jig-in'+(st.snap===t.i?' jig-snap':'')+'" style="'+pc(t,'left:'+pct(t.x)+';top:'+pct(t.y)+';width:'+pct(t.w)+';height:'+pct(t.h))+'"></div>'; });
  } else h+='<div class="jig-whole"></div>';
  h+='</div>';
  if(st.phase==="play"){
    h+='<div style="display:flex;align-items:center;justify-content:center;gap:10px;margin-top:12px"><span style="font-size:17px;font-weight:800;color:#57534e;text-align:center">'+(st.sel!=null?'Now tap where it goes!':'Drag each piece into the frame!')+'</span></div>';
    h+='<div class="jig-tray">';
    st.tray.forEach(i=>{ if(st.placed[i]) return; const t=tiles[i];
      h+='<div class="jig-pc jig-tp'+(st.sel===i?' jig-sel':'')+(st.bounce===i?' jig-back':'')+'" role="button" aria-label="Puzzle piece" onpointerdown="jigDown(event,'+i+')" style="'+pc(t,'width:calc(var(--jig-s) / '+g.cols+');height:calc(var(--jig-s) / '+g.rows+');'+(st.sel===i||st.bounce===i?'':'transform:rotate('+(st.tilt[i]||0)+'deg)'))+'"></div>'; });
    return h+'</div></div></div>';
  }
  const t=st.turns[0];
  if(st.phase==="ask"){
    h+='<div style="display:flex;align-items:center;justify-content:center;gap:10px;margin:14px 0 6px"><span class="jig-word" style="margin:0">What is it?</span>'+hear+'</div>';
    if(st.msg) h+='<div class="jig-msg" style="text-align:center;font-size:15px;font-weight:700;color:#57534e;margin-bottom:10px">'+_jigE(st.msg)+'</div>';
    h+='<div style="width:100%">'+((t&&t.gj&&typeof gameJudgeHtml==="function")?gameJudgeHtml(t,color,false):'')+'</div>';
    return h+'</div></div>';
  }
  
  const right=!!(t&&((t.done&&t.first)||t.nolog));   
  h+='<div class="jig-word">'+(right?'\u{1F389} '+_jigE(st.word)+'!':'It’s '+_jigE(st.word)+'.')+'</div>';
  if(t&&t.gj&&t.gj.done&&typeof gameJudgeHtml==="function") h+='<div style="width:100%;margin-bottom:10px">'+gameJudgeHtml(t,color,true)+'</div>';
  if(st.levelAfter&&st.levelAfter>st.levelBefore) h+='<div style="font-size:18px;font-weight:800;color:#16a34a;margin-bottom:10px">\u{2B06} '+(JIG_PIECES[st.levelAfter]||"")+' pieces next time!</div>';
  h+='<div style="margin-top:8px">'+btn("jigStart()","\u{1F501} Play again")+'</div>';
  return h+'</div></div>';
}














const JR_MS=4200;

function jeoRoundText(st){
  if(!st||!st.money||!(st.round===2||st.round===3)) return null;
  const played=(st.turns||[]).filter(t=>t&&!t.back&&t.done).length;
  const stats=[{label:"Your bank",value:jpMoneyFmt(st.bank),neg:st.bank<0},{label:"Right the first time",value:(st.first||0)+" of "+played}];
  if(st.round===2){
    const lines=["Every square is worth double now: "+jpMoneyFmt(jpMoneyVal(st,0))+" to "+jpMoneyFmt(jpMoneyVal(st,st.rows-1))+"."];
    const dd=(st.cells||[]).filter(c=>c.dd).length;
    if(dd) lines.push(dd===1?"1 Daily Double is hiding on the board.":dd+" Daily Doubles are hiding on the board.");
    return {kicker:"Round 2",name:"Double Jeopardy!",lines:lines,stats:stats};
  }
  const b=jpMoneyBounds(st,"final");
  return {kicker:"Round 3",name:"Final Jeopardy!",lines:["One last question. The category is "+((st.final&&st.final.deck)||"")+".","Bet from "+jpMoneyFmt(b.min)+" up to "+jpMoneyFmt(b.max)+" — your whole bank."],stats:stats};
}

function jeoRoundShow(st){
  if(!jeoRoundText(st)) return false;
  st.jrDone=st.jrDone||{}; if(st.jrDone[st.round]) return false;
  st.jrDone[st.round]=1;
  const seq=(st.jrSeq||0)+1; st.jrSeq=seq; st.jr={round:st.round,t0:Date.now(),seq:seq};
  try{ if(typeof _matchTone==="function") _matchTone(st.round===3?[392,523,659,784]:[523,659,784,1047,1319],st.round===3?0.3:0.2,0.14); }catch(e){}   
  setTimeout(()=>{ if(st.jr&&st.jr.seq===seq) jeoRoundGo(st); },JR_MS);
  return true;
}

function jeoRoundGo(st){
  st=st||jeopState; if(!st||!st.jr) return;
  st.jr=null;
  if(st===jeopState&&(typeof mastView==="undefined"||mastView==="jeop")) _mastRe();
}
function jeoRoundClear(st){ if(st) st.jr=null; }   
const JR_CSS='<style>.jr-ov{position:fixed;inset:0;z-index:19990;display:flex;align-items:center;justify-content:center;padding:24px 16px;box-sizing:border-box;overflow-x:hidden;overflow-y:auto;cursor:pointer;'+
  'background:radial-gradient(ellipse at 50% 40%,#1d4ed8 0,#1e3a8a 55%,#0f1d4a 100%);color:#fff;font-family:\'DM Sans\',sans-serif;text-align:center;-webkit-tap-highlight-color:transparent;animation:jrIn .35s ease-out both;animation-delay:var(--jr-t)}'+
  '.jr-ov::before{content:"";position:absolute;top:0;bottom:0;left:-40%;width:40%;background:linear-gradient(100deg,transparent,rgba(253,230,138,.28),transparent);animation:jrSweep 1.1s ease-in-out both;animation-delay:calc(var(--jr-t) + .25s);pointer-events:none}'+
  '.jr-box{position:relative;max-width:1700px;width:100%;margin:auto}'+
  '.jr-kick{font-size:clamp(22px,min(4vw,6vh),68px);font-weight:800;color:#bfdbfe;letter-spacing:.12em;text-transform:uppercase;animation:jrUp .45s ease-out both;animation-delay:calc(var(--jr-t) + .1s)}'+
  '.jr-name{font-family:\'Fraunces\',serif;font-size:clamp(46px,min(10.5vw,15vh),200px);font-weight:800;line-height:1.02;color:#fde68a;text-shadow:0 4px 0 #92400e,0 0 40px rgba(253,230,138,.45);margin:.08em 0 .18em;animation:jrPop .7s cubic-bezier(.2,1.4,.4,1) both;animation-delay:calc(var(--jr-t) + .2s)}'+
  '.jr-line{font-size:clamp(19px,min(2.9vw,4.4vh),52px);font-weight:800;color:#fff;line-height:1.25;margin:.15em auto;max-width:28em;animation:jrUp .45s ease-out both;animation-delay:calc(var(--jr-t) + .6s)}'+
  '.jr-stats{display:flex;gap:clamp(12px,2.5vw,48px);justify-content:center;flex-wrap:wrap;margin:clamp(14px,min(3vw,4vh),52px) 0 clamp(12px,min(2.4vw,3.4vh),40px);animation:jrUp .45s ease-out both;animation-delay:calc(var(--jr-t) + .9s)}'+
  '.jr-stat{min-width:min(42vw,420px);padding:clamp(10px,1.6vw,28px) clamp(14px,2.4vw,40px);border-radius:clamp(16px,2vw,32px);background:rgba(255,255,255,.1);border:3px solid #fde68a;box-sizing:border-box}'+
  '.jr-stat-l{font-size:clamp(14px,min(1.8vw,2.8vh),32px);font-weight:800;color:#bfdbfe}.jr-stat-v{font-family:\'Fraunces\',serif;font-size:clamp(32px,min(5.6vw,8.5vh),104px);font-weight:800;color:#fde68a;line-height:1.1}.jr-stat-v.jr-neg{color:#fca5a5}'+
  '.jr-go{padding:clamp(14px,1.6vw,28px) clamp(30px,3.6vw,64px);border-radius:999px;border:none;background:#fde68a;color:#1e3a8a;font-family:\'DM Sans\',sans-serif;font-size:clamp(20px,min(2.6vw,4vh),46px);font-weight:800;cursor:pointer;animation:jrUp .45s ease-out both;animation-delay:calc(var(--jr-t) + 1.1s)}'+
  '.jr-bar{position:absolute;left:0;bottom:0;height:clamp(6px,.7vw,12px);width:100%;background:#fde68a;transform-origin:left;animation:jrBar linear both;animation-duration:'+JR_MS+'ms;animation-delay:var(--jr-t)}'+
  '@keyframes jrIn{from{opacity:0}to{opacity:1}}@keyframes jrUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}'+
  '@keyframes jrPop{0%{opacity:0;transform:scale(.3)}70%{opacity:1;transform:scale(1.08)}100%{opacity:1;transform:none}}'+
  '@keyframes jrSweep{from{left:-40%}to{left:110%}}@keyframes jrBar{from{transform:scaleX(1)}to{transform:scaleX(0)}}'+
  '@media (prefers-reduced-motion:reduce){.jr-ov,.jr-ov *{animation:none!important}.jr-ov::before,.jr-bar{display:none}}</style>';

function jeoRoundHtml(st){
  const tx=st&&st.jr?jeoRoundText(st):null; if(!tx) return "";
  const el=Math.max(0,Date.now()-st.jr.t0); if(el>=JR_MS){ st.jr=null; return ""; }
  let h=JR_CSS+'<div class="jr-ov" role="dialog" aria-modal="true" aria-label="'+esc(tx.kicker+": "+tx.name)+'" onclick="jeoRoundGo()" style="--jr-t:-'+el+'ms"><div class="jr-box">';
  h+='<div class="jr-kick">'+esc(tx.kicker)+'</div><div class="jr-name">'+esc(tx.name)+'</div>';
  tx.lines.forEach(l=>{ h+='<div class="jr-line">'+esc(l)+'</div>'; });
  h+='<div class="jr-stats">'+tx.stats.map(s=>'<div class="jr-stat"><div class="jr-stat-l">'+esc(s.label)+'</div><div class="jr-stat-v'+(s.neg?' jr-neg':'')+'">'+esc(s.value)+'</div></div>').join("")+'</div>';
  h+='<button class="jr-go" onclick="event.stopPropagation();jeoRoundGo()">Let’s go!</button>';
  return h+'</div><div class="jr-bar"></div></div>';
}






let ntrainState=null;   
const NTRAIN_LINE={1:"pick the number that comes next!",2:"numbers to 20 \u{2014} pick the one that comes next!",3:"start anywhere \u{2014} pick the one that comes next!",
  4:"count back \u{2014} pick the one that comes next!",5:"count by tens \u{2014} pick the one that comes next!"};
const NTRAIN_RANGE={1:[1,10],2:[1,20],3:[0,100],4:[0,100],5:[0,100]}, NTRAIN_STEP={1:1,2:1,3:1,4:-1,5:10}, NTRAIN_CHOICES={1:3};   
function _ntrItems(kid){ return (typeof _gamesItems==="function")?_gamesItems(kid||masteryKid,"ntrain"):[]; }
function _ntrNum(it){ const p=_trainPlain(it&&it.prompt); return /^\d{1,3}$/.test(p)&&+p<=100?+p:null; }


function ntrainNumbers(kid,items){
  const allow=(typeof ntrainHeld==="function")?ntrainHeld(kid):null;   
  const cards={};
  (items||[]).forEach(it=>{ if(!it||it.subject!=="Numbers"||it.status==="parked") return; const n=_ntrNum(it); if(n==null||(allow&&!allow[String(n)])) return;
    if(!cards[n]||(cards[n].status==="retired"&&it.status!=="retired")) cards[n]=it; });
  const nums=Object.keys(cards).map(Number).sort((a,b)=>a-b);
  return nums.length?{deck:"Numbers",cards:cards,nums:nums}:null;
}


function ntrainRuns(nums,level,len,from){
  const has={}; (nums||[]).forEach(n=>{ has[n]=1; });
  const d=NTRAIN_STEP[level], R=NTRAIN_RANGE[level], out=[]; if(!d||!R) return out;
  (nums||[]).forEach(v0=>{ if(level===5&&((v0%10===0)!==(from!=="any"))) return;
    const vals=[]; for(let k=0;k<len;k++){ const v=v0+k*d; if(!has[v]||v<R[0]||v>R[1]) return; vals.push(v); }
    if(level===2&&Math.max.apply(null,vals)<=10) return;
    out.push({vals:vals}); });
  return out;
}

function ntrainCrosses(r,coupled,d){ return r.vals.slice(coupled).some(v=>d>0?v%10===0:v%10===9); }

function ntrainLevels(nums){ const len=2+TRAIN_STEPS; return [1,2,3,4,5].filter(l=>ntrainRuns(nums,l,len,"tens").length>0||(l===5&&ntrainRuns(nums,5,len,"any").length>0)); }


function ntrainLevelFor(nums,rounds){
  const av=ntrainLevels(nums); if(!av.length) return null;
  const fl=av[0], up=trainLevelFrom((rounds||[]).filter(e=>e&&Number(e.level)>=fl).map(e=>Object.assign({},e,{level:Number(e.level)-fl+1})))+fl-1;
  const ok=av.filter(l=>l<=up); return ok.length?ok[ok.length-1]:fl;
}

function ntrainTensAny(rounds){ return (rounds||[]).filter(e=>e&&Number(e.level)===5&&e.clean).length>=2; }

function ntrainChoices(v,d,n,nums){
  const has={}; (nums||[]).forEach(x=>{ has[x]=1; });
  const s=Math.abs(d), cand=s===1?[v+d,v-d,v+10,v-10,v+2*d,v-2*d]:[v+d,v-d,v+1,v-1,v+2*d,v-2*d], seen={}, pool=[]; seen[v]=1;
  cand.concat((nums||[]).slice().sort((a,b)=>(Math.abs(a-v)-Math.abs(b-v))||(a-b))).forEach(x=>{ if(has[x]&&!seen[x]){ seen[x]=1; pool.push(x); } });
  const lures=_trainShuffle(pool.slice(0,Math.max(n+1,4))).slice(0,Math.max(0,n-1));
  return _trainShuffle([v].concat(lures));
}

function ntrainRound(level,nums,cards,o){
  level=Math.max(1,Math.min(5,Number(level)||1)); o=o||{};
  const d=NTRAIN_STEP[level], n=NTRAIN_CHOICES[level]||4, c0=_trainRandom()<0.5?2:3;
  let pick=null;
  [c0,5-c0].some(coupled=>{ const len=coupled+TRAIN_STEPS;
    const froms=level===5?(o.tensAny?["any","tens"]:["tens","any"]):["tens"];
    return froms.some(from=>{ let runs=ntrainRuns(nums,level,len,from); if(!runs.length) return false;
      if(level>=2&&level<=4){ const x=runs.filter(r=>ntrainCrosses(r,coupled,d)); if(x.length) runs=x; }
      pick={r:runs[Math.floor(_trainRandom()*runs.length)],coupled:coupled,from:level===5?from:null}; return true; }); });
  if(!pick) return null;
  const vals=pick.r.vals, turns=vals.slice(pick.coupled).map(v=>{ const c=cards&&cards[v];
    return {L:v,pid:c&&c.id!=null?String(c.id):null,choices:ntrainChoices(v,d,n,nums),wrong:{},done:false,first:false,fail:false}; });
  return {level:level,start:vals[0],step:d,from:pick.from,coupled:pick.coupled,on:vals.slice(0,pick.coupled),turns:turns};
}
function ntrainDeckOn(kid){ return (typeof _gdRaw!=="undefined"&&_gdRaw)||typeof gameDeckOn!=="function"||gameDeckOn(kid,"ntrain","Numbers"); }
function ntrainDecks(items,kid){ kid=kid||masteryKid; const N=ntrainNumbers(kid,items); return (N&&ntrainLevels(N.nums).length&&ntrainDeckOn(kid))?["Numbers"]:[]; }
function ntrainDeck(kid){ const N=ntrainNumbers(kid,_ntrItems(kid)); return (N&&ntrainLevels(N.nums).length&&ntrainDeckOn(kid))?N:null; }
function ntrainAvail(kid){ return !!ntrainDeck(kid); }
function ntrainLevel(kid){ kid=kid||masteryKid; const N=ntrainNumbers(kid,_ntrItems(kid)); return N?ntrainLevelFor(N.nums,trainLogRounds(kid,"ntrain")):null; }
function ntrainStart(){
  try{ if(typeof bbAudioUnlock==="function") bbAudioUnlock(); }catch(e){}
  const kid=masteryKid, N=ntrainDeck(kid), level=N?ntrainLevelFor(N.nums,trainLogRounds(kid,"ntrain")):null;
  const r=level?ntrainRound(level,N.nums,N.cards,{tensAny:ntrainTensAny(trainLogRounds(kid,"ntrain"))}):null;
  ntrainState=r?{kid:kid,deck:N.deck,game:"ntrain",g:"n",t0:Date.now(),level:r.level,start:r.start,step:r.step,from:r.from,coupled:r.coupled,on:r.on.slice(),turns:r.turns,
    i:0,lock:false,seq:0,bounce:null,roll:null,phase:"play",clean:null,levelBefore:level,levelAfter:null,song:null}:null;
  _mastRe();
}
function ntrainHearAll(){ const st=ntrainState; if(st&&st.phase==="done") _trainSay(st.on.join(", ")); }

function ntrainPark(){ const st=ntrainState; if(st) st.seq++; return st; }
function ntrainResume(){ const st=ntrainState; if(st&&st.phase==="play"&&st.lock) trainNext(st); }
function buildNtrainHtml(color){
  let h=TRAIN_CSS+'<div class="ha-nosel" style="padding:4px 14px 24px;max-width:720px;margin:0 auto">';
  const kid=masteryKid, N=ntrainDeck(kid);
  if(!N) return h+'<div class="mast-none">The Number Train needs number cards \u{2014} six numbers in a row in a Numbers deck the kid has started.</div></div>';
  const st=ntrainState&&ntrainState.kid===kid?ntrainState:null, btn=(fn,lbl)=>'<button onclick="'+fn+'" style="padding:14px 30px;border-radius:999px;border:none;background:'+color+';color:#fff;font-size:18px;font-weight:800;cursor:pointer;font-family:\'DM Sans\',sans-serif">'+lbl+'</button>';
  if(!st){
    const lvl=ntrainLevelFor(N.nums,trainLogRounds(kid,"ntrain"))||1;
    h+='<div style="text-align:center;margin:18px 0 10px"><div style="font-size:64px;line-height:1">\u{1F682}</div><div style="font-family:\'Fraunces\',serif;font-size:24px;font-weight:800;color:#292524;margin:6px 0 4px">Number Train</div>';
    return h+'<div style="font-size:15px;font-weight:700;color:#57534e;margin-bottom:16px">Level '+lvl+' \u{00B7} '+NTRAIN_LINE[lvl]+'</div>'+btn("ntrainStart()","\u{1F682} Let\u{2019}s go!")+'</div></div>';
  }
  if(st.phase==="play") return h+_trainChooseHtml(st,{cards:null},color)+'</div>';   
  
  h+='<div id="ntr-finish" style="text-align:center;margin-top:6px"><div style="font-family:\'Fraunces\',serif;font-size:clamp(20px,5.5vw,30px);font-weight:800;color:#292524;margin:10px 0 4px">\u{1F389} You built the train!</div>';
  h+='<div class="trn-track"><div class="trn-trackin trn-in"><span class="trn-eng" aria-label="Engine">\u{1F682}</span>';
  st.on.forEach(v=>{ h+=_trainCarHtml(v,{}); });
  h+='</div></div><button onclick="ntrainHearAll()" aria-label="Hear the train" style="width:46px;height:46px;border-radius:50%;border:3px solid '+color+';background:#fff;color:'+color+';font-size:20px;cursor:pointer;margin-bottom:12px">\u{1F50A}</button>';
  if(st.levelAfter&&st.levelAfter>st.levelBefore) h+='<div style="font-size:18px;font-weight:800;color:#16a34a;margin-bottom:10px">\u{2B06} Level '+st.levelAfter+' next time!</div>';
  return h+'<div>'+btn("ntrainStart()","\u{1F501} Play again")+'</div></div></div>';
}


if(typeof window!=="undefined") window._haLazy_games=true;
