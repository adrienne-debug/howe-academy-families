














(function(){
"use strict";
const HSV_FIRST="2027-01", HSV_AGAIN_DAYS=3;
const HSV_MO=["January","February","March","April","May","June","July","August","September","October","November","December"];
let D=null, loaded=false, on=false, diff=false, typed="";
const isIso=v=>/^20\d{2}-\d{2}-\d{2}$/.test(String(v||""))&&!isNaN(new Date(v+"T12:00:00"));
const cents=n=>Math.round((+n||0)*100)/100;
function num(v){ v=String(v==null?"":v).replace(/[$,\s]/g,""); return /^\d*\.?\d+$|^\d+\.$/.test(v)?cents(+v):null; }   
function usd(n){ return "$"+cents(n).toFixed(2).replace(/\.00$/,"").replace(/\B(?=(\d{3})+(?!\d))/g,","); }
function addDays(iso,n){ const d=new Date(iso+"T12:00:00"); d.setDate(d.getDate()+n); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function nextYm(ym){ let y=+ym.slice(0,4), m=+ym.slice(5,7)+1; if(m>12){ m=1; y++; } return y+"-"+String(m).padStart(2,"0"); }
function moName(ym){ return HSV_MO[+ym.slice(5,7)-1]; }
function dayName(iso){ const d=new Date(iso+"T12:00:00"); return HSV_MO[d.getMonth()]+" "+d.getDate()+(iso.slice(0,4)!==_todayStr().slice(0,4)?", "+iso.slice(0,4):""); }
function ansSum(P){ const A=(P&&P.ans)||{}; return cents(Object.keys(A).reduce((s,k)=>s+(+((A[k]||{}).amt)||0),0)); }


function calc(P,t){
  if(!P||!(+P.goal>0)||!isIso(P.by)) return null;
  const ans=P.ans||{}, goal=cents(P.goal), saved=cents((+P.had||0)+ansSum(P)), left=Math.max(0,cents(goal-saved));
  const ym=t.slice(0,7), over=t>P.by, months=[];
  if(!over) for(let m=ym>HSV_FIRST?ym:HSV_FIRST; m<=P.by.slice(0,7); m=nextYm(m)) if(!ans[m]) months.push(m);
  const n=months.length, auto=n?Math.min(left,Math.ceil(cents(left/n))):0;   
  const own=+P.monthly>0?cents(P.monthly):null, amt=own!=null?Math.min(own,left):auto;
  const later=isIso(P.later)&&P.later>t?P.later:"";
  return {goal,saved,left,by:P.by,over,months,n,auto,own,amt,later,ym,ask:!over&&left>0&&months[0]===ym&&!later};
}
function now(){ return loaded?calc(D,_todayStr()):null; }


function listen(){
  if(on) return; on=true;
  if(typeof db==="undefined"||!db){ on=false; return; }
  db.ref("holidaySave").on("value",s=>{ D=s.val()||null; loaded=true; repaint(); });
}
function repaint(){   
  try{ hbAlertsSoon(); }catch(e){}
  try{ if(tab!=="moms-plan") return;
    if(mpSubView==="gifts"){ if(window.gfHsRepaint) gfHsRepaint(true); }
    else if(giftHomeBase()) renderAllSoon(); }catch(e){}
}
function draw(){ if(tab==="moms-plan"&&mpSubView==="gifts"&&window.gfHsRepaint) gfHsRepaint(); else renderAll(); }
function put(up){   
  const P=D=Object.assign({},D||{}); P.ans=Object.assign({},P.ans||{});
  Object.keys(up).forEach(k=>{ const v=up[k]; if(k.indexOf("ans/")===0) P.ans[k.slice(4)]=v; else if(v==null) delete P[k]; else P[k]=v; });
  if(db&&!_dryRun()) db.ref("holidaySave").update(up,failed);
}
function failed(err){ if(err) say("⚠ That didn't save. Check the internet and try again."); }
function say(m){ try{ mwToast(m); }catch(e){} }   
const what=()=>(D&&D.name)||"Christmas", face=()=>(D&&D.emoji)||"🎄";   
function text(q){ return "Set aside "+usd(q.amt)+" for "+what()+" this month?"; }

function hsvQ(){   
  listen(); const q=now(); return q&&q.ask?{key:"hsave_"+q.ym+"_"+((D&&D.later)||""),label:face()+" "+text(q)}:null;
}
function row(q){
  const b=(k,l,main)=>'<button onclick="hsvAns(\''+q.ym+'\',\''+k+'\')" style="flex:1 1 auto;min-height:40px;padding:8px 12px;border-radius:10px;border:1.5px solid #166534;background:'+(main?"#166534;color:#fff":"#fff;color:#166534")+';font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;white-space:nowrap">'+l+'</button>';
  let h='<div id="hsave-row" style="padding:10px;background:#f0fdf4;border-left:3px solid #166534;border-radius:8px;margin-bottom:6px"><div style="font-size:13px;font-weight:700;margin-bottom:8px">'+esc(face()+" "+text(q))+'</div>';
  if(diff===q.ym) h+='<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><span style="font-size:13px">$</span><input id="hsv-amt" inputmode="decimal" autocomplete="off" aria-label="How much did you set aside?" placeholder="How much did you set aside?" value="'+esc(typed)+'" oninput="hsvType(this.value)" onkeydown="if(event.key===\'Enter\')hsvAns(\''+q.ym+'\',\'amt\')" style="flex:1 1 150px;min-width:0;box-sizing:border-box;padding:9px 10px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:16px;font-family:inherit">'+b("amt","Save",true)+b("back","Back")+'</div>';
  else h+='<div style="display:flex;flex-wrap:wrap;gap:6px">'+b("yes","Yes, saved",true)+b("diff","Different amount")+b("later","Not yet")+'</div>';
  return h+'</div>';
}
function hsvNow(){ listen(); const q=now(); return q&&q.ask?{n:1,html:'<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.4px;color:#6b6560;margin:10px 0 6px">'+esc(face()+" "+what())+' savings</div>'+row(q)}:{n:0,html:""}; }
function hsvType(v){ typed=v; }
function hsvAns(ym,k){
  const q=now();
  if(!q||!q.ask||q.ym!==ym){ diff=false; draw(); return; }   
  if(k==="diff"||k==="back"){ diff=k==="diff"?ym:false; typed=""; draw(); if(diff) setTimeout(()=>{ const i=document.getElementById("hsv-amt"); if(i) i.focus(); },30); return; }
  if(k==="later"){ diff=false; put({later:addDays(_todayStr(),HSV_AGAIN_DAYS)}); say("No rush. I'll ask again in "+HSV_AGAIN_DAYS+" days."); draw(); return; }
  let amt=q.amt;
  if(k==="amt"){ amt=num(typed); if(amt==null){ say("Type how much you set aside. 0 is okay."); return; } }
  const up={later:null}; up["ans/"+ym]={amt,at:Date.now()}; if(amt!==q.amt) up.monthly=null;
  diff=false; typed=""; put(up); say(kind(amt,amt!==q.amt)); draw();
}
function kind(amt,changed){   
  const q=now();
  if(!q.left) return "🎉 You did it! All "+usd(q.goal)+" is set aside.";
  if(!changed&&q.n) return "✓ "+usd(amt)+" set aside. "+usd(q.saved)+" of "+usd(q.goal)+" so far.";
  if(!q.n) return "✓ "+usd(q.saved)+" of "+usd(q.goal)+" set aside. Every bit helps.";
  return (amt?"✓ "+usd(amt)+" set aside, and every bit helps. ":"That's okay, some months are like that. ")+"The rest is now "+usd(q.amt)+(q.n===1?" in "+moName(q.months[0])+".":" a month.");
}


function hsvForm(fresh){
  const P=fresh?null:D, q=P&&calc(P,_todayStr()), s=v=>v==null?"":String(v);
  const has=P&&(P.had!=null||P.ans), f={goal:s(P&&P.goal),saved:has?s(cents((+P.had||0)+ansSum(P))):"",by:s(P&&P.by),monthly:q&&q.own!=null?s(q.own):"",fresh:!!fresh};
  f.was={goal:f.goal,saved:f.saved,by:f.by,monthly:f.monthly}; return f;
}
function hsvCheck(f){   
  const g=num(f.goal), t=_todayStr();
  if(String(f.goal).trim()?!(g>0):!(D&&+D.goal>0&&!f.fresh)) return "type the goal";
  if(String(f.saved).trim()&&num(f.saved)==null) return "saved so far should be a number";
  if(!isIso(f.by)) return "pick the date";
  if(f.by!==f.was.by&&(f.by<t||f.by.slice(0,7)<HSV_FIRST)) return "pick a date "+(t.slice(0,7)<HSV_FIRST?"in January 2027 or later":"that's still ahead");
  if(String(f.monthly).trim()&&!(num(f.monthly)>0)) return "the monthly amount should be a number";
  return "";
}
function hsvSave(f){   
  const why=hsvCheck(f); if(why) return why;
  const up={}, W=f.was;
  if(f.fresh){
    D={goal:num(f.goal),had:num(f.saved)||0,by:f.by}; if(num(f.monthly)>0) D.monthly=num(f.monthly);
    if(db&&!_dryRun()) db.ref("holidaySave").set(D,failed);
    f.fresh=false;
  }else{
    if(f.goal!==W.goal) up.goal=num(f.goal);
    if(f.by!==W.by) up.by=f.by;
    if(f.monthly!==W.monthly) up.monthly=num(f.monthly);
    if(f.saved!==W.saved) up.had=cents((+((D||{}).had)||0)+(num(f.saved)||0)-(num(W.saved)||0));
    if(Object.keys(up).length) put(up);
  }
  f.was={goal:f.goal,saved:f.saved,by:f.by,monthly:f.monthly};
  try{ hbAlertsSoon(); }catch(e){}
  return "";
}
function draft(f){ const P=f.fresh?{}:(D||{}); return calc({goal:num(f.goal),had:cents((num(f.saved)||0)-ansSum(P)),by:f.by,monthly:num(f.monthly),ans:P.ans},_todayStr()); }
function hsvAuto(f){ const q=draft(Object.assign({},f,{monthly:""})); return q&&q.n&&q.left?usd(q.auto):""; }
function hsvMath(f){   
  const q=draft(f); if(!q||q.over||!q.n&&q.left) return "Type the goal and the date, and the monthly amount is worked out here.";
  if(!q.left) return "That's all of it. There's nothing left to set aside.";
  const span=q.n===1?"1 month to go ("+moName(q.months[0])+")":q.n+" months to go, "+moName(q.months[0])+" to "+moName(q.months[q.n-1]);
  let h=span+": <b>"+usd(q.auto)+" a month</b>.";
  if(q.own!=null){ const end=cents(q.own*q.n); h+=" At "+usd(q.own)+" a month you'd "+(end>=q.left?"get there.":"have "+usd(q.saved+end)+" by then. That's fine, and you can change it any time."); }
  return h;
}
function hsvCard(){   
  listen(); if(!loaded) return "";
  const q=now(), wrap=b=>'<div class="gf-card" id="hsave-card"><div class="gf-ghd"><span>'+esc(face()+" "+what())+' savings</span>'+(q&&!q.over?'<button class="gf-tool" onclick="gfHs()" aria-label="Change the savings goal">✏️</button>':'')+'</div><div class="gf-bd">'+b+'</div></div>';
  if(!q) return wrap('<div class="gf-line">Set a goal and the app asks once a month if you put some aside. It only keeps count and never moves money.</div><button class="gf-tool" style="margin-top:8px" onclick="gfHs()">Set a savings goal</button>');
  const p=Math.min(100,q.saved/q.goal*100);
  let h='<div class="gf-bar"><i style="width:'+p.toFixed(1)+'%;background:#166534"></i></div><div class="gf-line"><b>'+usd(q.saved)+'</b> of '+usd(q.goal)+' set aside · by '+dayName(q.by)+'</div>';
  if(q.ask) return wrap(h+'<div style="height:8px"></div>'+row(q));
  let t="";
  if(!q.left) t="🎉 All of it is set aside.";
  else if(q.over) t="That date has passed.";
  else if(q.later&&q.months[0]===q.ym) t=q.later<=q.by?"I'll ask again "+dayName(q.later)+".":"";
  else if(q.n) t=(D.ans&&D.ans[q.ym]?moName(q.ym)+" is done. ":"")+usd(q.amt)+" a month. Next question: "+moName(q.months[0])+" 1.";
  else t="That was the last month. Every bit helped.";
  h+='<div class="gf-line">'+t+'</div>';
  if(q.over) h+='<button class="gf-tool" style="margin-top:8px" onclick="gfHs(true)">Start a new savings goal</button>';
  return wrap(h);
}

function hsvSum(goal,by){ return calc({goal,by,had:0},_todayStr()); }
function hsvLive(){ const q=now(); return q&&!q.over?{goal:q.goal,saved:q.saved,what:what(),occ:(D&&D.occ)||""}:null; }
function hsvWhose(){ return D&&D.occ&&now()&&!now().over?D.occ:""; }
function hsvGoal(r){   
  const was=D?JSON.parse(JSON.stringify(D)):null; hsvBack(Object.assign({had:0},r)); return was;
}
function hsvBack(r){ D=r?JSON.parse(JSON.stringify(r)):null; if(db&&!_dryRun()) db.ref("holidaySave").set(D,failed); try{ hbAlertsSoon(); }catch(e){} }
function hsvRaise(goal){ const was=D?JSON.parse(JSON.stringify(D)):null; put({goal}); return was; }   
Object.assign(window,{hsvSum,hsvLive,hsvWhose,hsvGoal,hsvBack,hsvRaise,hsvIn:()=>{ listen(); return loaded; }});

Object.assign(window,{hsvQ,hsvNow,hsvAns,hsvType,hsvForm,hsvSave,hsvMath,hsvAuto,hsvCard});
window._hsvTest={calc,num,data:()=>D};
})();
