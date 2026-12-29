




















const DUTY_ANCHOR="2026-12-10";   
const DUTY_CYCLE=[{down:"kida",up:"kidc"},{down:"kidb",up:"kida"},{down:"kida",up:"kidb"},{down:"kidb",up:"kidc"},{down:"@parent",up:"kidc"}];
const DUTY_DEFS=[
  {id:"trash_down",emoji:"🗑️",label:"Downstairs trash",short:"down",seat:"down",pts:20,sub:"All day: empty the downstairs trash when it is full"},
  {id:"trash_up",emoji:"🗑️",label:"Upstairs trash",short:"up",seat:"up",pts:15,buddy:"kidd",bpts:5,sub:"All day: empty the upstairs trash when it is full"},
   {id:"table",emoji:"🧽",label:"Kitchen table",short:"table",seat:"@kitchen",pts:10,buddy:"kidd",bpts:5,sub:"All day: spray and wipe the kitchen table so it stays clean"} 
];






function dutyTableWho(iso){ try{ if(typeof rtStepsFor!=="function"||typeof amIso!=="function"||typeof cadDueOn!=="function") return "";
    const D=(typeof DAYS_ALL!=="undefined"&&DAYS_ALL)||[], dn=D.filter(function(d){ return amIso(d)===iso; })[0]; if(!dn) return "";
    const K=((typeof SL_KIDS!=="undefined"&&SL_KIDS)||ROSTER||[]), S=["afternoon","evening"];
    for(let a=0;a<S.length;a++) for(let b=0;b<K.length;b++){ const st=rtStepsFor(S[a],K[b],false,dn)||[];
      if(st.some(function(x){ return x&&!x.hdHidden&&x.cad!=="none"&&x.cad!=="asneeded"&&/pick ?up/i.test(x.label||"")&&/kitchen/i.test(x.label||"")&&cadDueOn(x.cad||"daily",dn); })) return K[b]; }
  }catch(e){} return ""; }

let dutyData={}, _dutyDb=null;
function dutyOn(){ try{ if(typeof HA_IS_HOWE!=="undefined"&&!HA_IS_HOWE) return false; const R=(typeof ROSTER!=="undefined"&&ROSTER)||[]; return ["kida","kidb","kidc","kidd"].every(function(k){ return R.indexOf(k)>=0; }); }catch(e){ return false; } }
function dutyNum(iso){ const p=String(iso).split("-").map(Number); return Math.round(Date.UTC(p[0],p[1]-1,p[2])/864e5); }
function dutyIsIso(s){ return /^\d{4}-\d{2}-\d{2}$/.test(String(s||"")); }
function dutyName(w){ return w==="mom"?"Mom":w==="dad"?"Dad":(String(w||"").charAt(0).toUpperCase()+String(w||"").slice(1)); }

function dutyDay(iso){ if(!dutyIsIso(iso)) return []; const n=dutyNum(iso)-dutyNum(DUTY_ANCHOR), L=DUTY_CYCLE.length, i=((n%L)+L)%L, round=Math.floor(n/L), c=DUTY_CYCLE[i];
  return DUTY_DEFS.map(function(d){ let who=c[d.seat]; if(who==="@parent") who=(((round%2)+2)%2===0)?"mom":"dad";  if(d.seat==="@kitchen") who=dutyTableWho(iso);   const _w=dutyBaseWho(d,iso); if(_w!==null) who=_w; d=dutyBaseMerged(d);  return {id:d.id,emoji:d.emoji,label:d.label,short:d.short,sub:d.sub,who:who,pts:d.pts,buddy:(d.buddy&&d.buddy!==who)?d.buddy:"",bpts:d.bpts||0 ,alert:d.alert }; }).filter(function(d){ return !!d.who; }) .concat(dutyOwnDay(iso)) ; }

function dutyRows(who,iso){ if(!dutyOn()) return []; const out=[]; dutyDay(iso).forEach(function(d){
    if(d.who===who) out.push({id:d.id,emoji:d.emoji,label:d.label,short:d.short,sub:d.sub,role:"lead",mate:d.buddy,pts:(who==="mom"||who==="dad")?0:d.pts});
    else if(d.buddy===who) out.push({id:d.id,emoji:"🤝",label: d.own?"Help "+dutyName(d.who)+": "+d.label: "Help "+dutyName(d.who)+" with the "+d.label.toLowerCase(),short:d.short,sub:"All day: you are "+dutyName(d.who)+"’s buddy",role:"buddy",mate:d.who,pts:d.bpts}); });
  return out; }
function dutyRec(iso,id,who){ const a=dutyData&&dutyData[iso], b=a&&a[id]; return (b&&b[who])||null; }
function dutyToday(){ return (typeof _todayStr==="function")?_todayStr():""; }

function dutyAttach(){ try{ if(typeof db==="undefined"||!db||_dutyDb===db||!dutyOn()) return; _dutyDb=db; const t=dutyToday(), cut=dutyIsIso(t)?new Date((dutyNum(t)-14)*864e5).toISOString().slice(0,10):"";
    db.ref("duty").orderByKey().startAt(cut).on("value",function(s){ dutyData=s.val()||{};  _dutyHeard=true;  if(typeof renderAllSoon==="function") renderAllSoon(); },function(){}); }catch(e){} }

function dutyToggle(who,iso,id){
  if(!dutyOn()||iso!==dutyToday()) return false; const row=dutyRows(who,iso).filter(function(r){ return r.id===id; })[0]; if(!row) return false;
  const live=(typeof db!=="undefined"&&db&&!(typeof _dryRun==="function"&&_dryRun())), was=dutyRec(iso,id,who), path="duty/"+iso+"/"+id+"/"+who;
  if(was){ if(live){ if(was.bid&&typeof bankDirectRemove==="function") bankDirectRemove(who,was.bid); db.ref(path).remove(); }
    if(dutyData[iso]&&dutyData[iso][id]){ dutyData[iso]=Object.assign({},dutyData[iso]); dutyData[iso][id]=Object.assign({},dutyData[iso][id]); delete dutyData[iso][id][who]; } }
  else { const rec={ts:(typeof nowTs==="function")?nowTs():"",pts:row.pts||0};
    if(live&&row.pts>0&&typeof bankDirect==="function"){ const bid=bankDirect(who,row.pts,row.emoji+" "+row.label); if(bid) rec.bid=bid; }
    if(live) db.ref(path).set(rec);
    dutyData[iso]=Object.assign({},dutyData[iso]); dutyData[iso][id]=Object.assign({},dutyData[iso][id]); dutyData[iso][id][who]=rec; }
  if(typeof renderAll==="function") renderAll(); return true; }   
function dutyEsc(s){ return (typeof esc==="function")?esc(s):String(s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function dutyRowHTML(who,iso,r){ const d=dutyRec(iso,r.id,who), can=iso===dutyToday();
  const mate=r.role==="lead"&&r.mate?' <span style="font-weight:700;color:#6b7280">· 🤝 with '+dutyEsc(dutyName(r.mate))+'</span>':'';
  return '<div class="sl-check-row'+(d?" done":"")+'"'+(can?' onclick="dutyToggle(\''+who+'\',\''+iso+'\',\''+r.id+'\')"':' style="cursor:default"')+'>'
    +'<div class="sl-checkbox'+(d?" done":"")+'">'+(d?"✓":"")+'</div>'
    +'<div><div class="sl-slot-name">'+r.emoji+' '+dutyEsc(r.label)+(r.pts>0?' <span style="font-weight:800;color:#b45309">+'+r.pts+' ⭐</span>':'')+mate+'</div>'
    +'<div class="sl-slot-sub">'+dutyEsc(r.sub)+'</div>'+(d&&d.ts?'<div class="sl-slot-ts">Checked '+dutyEsc(d.ts)+'</div>':'')+'</div></div>'; }

function dutyKidHTML(kid,iso){ if(!dutyOn()) return ''; dutyAttach(); iso=iso||dutyToday(); if(!dutyIsIso(iso)) return '';
  const rows=dutyRows(kid,iso), done=rows.filter(function(r){ return dutyRec(iso,r.id,kid); }).length;
  let h='<div class="duty-list" style="margin:14px 0 8px"><div style="display:flex;align-items:center;gap:8px;font-size:15px;font-weight:800;margin-bottom:6px"><span>🧹 Ongoing</span><span style="font-size:11px;font-weight:700;color:#6b7280">all day</span>'
    +(rows.length?'<span style="margin-left:auto;font-size:12px;font-weight:800;color:#6b7280">'+done+'/'+rows.length+'</span>':'')+'</div>';
  h+=rows.length?rows.map(function(r){ return dutyRowHTML(kid,iso,r); }).join(''):'<div style="font-size:12.5px;color:var(--muted);padding:2px 2px 6px">No all-day job today.</div>';
  return h+'</div>'; }


function dutyMateKt(r){ return r.mate?(r.role==="buddy"?' 🤝 helps ':' + ')+dutyEsc(dutyName(r.mate)):''; }



function dutyLedger(kid,iso,heldBy){ if(!dutyOn()||!dutyIsIso(iso)) return null; dutyAttach(); const t=dutyToday(); if(!_dutyHeard||iso>t||iso<DUTY_MISS_FROM||iso<dutyIsoAdd(t,-13)) return null;
  const rows=dutyRows(kid,iso).map(function(r){ const d=dutyRec(iso,r.id,kid), nm=r.emoji+" "+r.label+(r.role==="lead"&&r.mate?" + "+dutyName(r.mate):"");
    if(!d) return {ic:iso===t?"○":"✖",nm:nm,id:"",c:0,want:r.pts,note:iso===t?"not checked off yet, all day":"not checked off"};
    const held=!!(heldBy&&d.bid&&heldBy(kid,d.bid)); return held?{ic:"⏸",nm:nm,id:"",c:1,held:d.pts||0,ts:d.ts||"",note:"waiting for your ✓ · "+(d.pts||0)+" ⭐"}:{ic:"✅",nm:nm,id:"",c:1,pts:d.pts||0,ts:d.ts||""}; });
  return rows.length?{slot:"duty",title:"🧹 Ongoing, all day",rows:rows,done:rows.filter(function(r){ return r.c===1; }).length,tot:rows.length}:null; }

function dutyKtHTML(kid,iso){ if(!dutyOn()||!dutyIsIso(iso)) return ''; dutyAttach(); const all=dutyRows(kid,iso), one=function(r){ return '<b>'+r.short+'</b>'+dutyMateKt(r)+(dutyRec(iso,r.id,kid)?' <span style="color:#16a34a;font-weight:800">✓</span>':''); };
  const rows=all.filter(function(r){ return  !dutyOwnIs(r.id)&& r.id!=="table"; }), tb=all.filter(function(r){ return r.id==="table"; });
  const t=rows.length?rows.map(one).join(' · '):'<b>none</b>';
  return '<span>🗑️ '+t+'</span>'+ (tb.length?'<span>🧽 '+one(tb[0])+'</span>':'') + dutyOwnKtHTML(kid,iso,all) + dutyMissKtHTML(kid,iso) ; }












const DUTY_MISS_FROM="2026-12-15";
let _dutyHeard=false;
function dutyIsoAdd(iso,n){ return new Date((dutyNum(iso)+n)*864e5).toISOString().slice(0,10); }

function dutyMissed(iso){ if(!dutyOn()||!dutyIsIso(iso)||iso<DUTY_MISS_FROM) return [];
  return dutyDay(iso).filter(function(d){ return  d.alert &&!dutyRec(iso,d.id,d.who); }).map(function(d){ return {id:d.id,label:d.label,short:d.short,who:d.who ,own:!/^trash_/.test(d.id),emoji:d.emoji }; }); }
function dutyMissSeenKey(){ return "ha_dutymiss_seen"; }
function dutyMissSeen(iso){ try{ return (typeof HA_LS!=="undefined"&&HA_LS&&HA_LS.getItem(dutyMissSeenKey())===iso); }catch(e){ return false; } }
function dutyMissGotIt(iso){ try{ if(dutyIsIso(iso)&&typeof HA_LS!=="undefined"&&HA_LS) HA_LS.setItem(dutyMissSeenKey(),iso); }catch(e){} if(typeof renderAll==="function") renderAll(); }

function dutyMissHTML(who,iso){ try{ if(who!=="mom"||!_dutyHeard||iso!==dutyToday()) return ''; const y=dutyIsoAdd(iso,-1), M=dutyMissed(y); if(!M.length||dutyMissSeen(y)) return '';
    const dn=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][new Date(y+"T12:00:00Z").getUTCDay()];
    return '<div class="duty-miss" style="display:flex;align-items:flex-start;gap:8px;margin:4px 0 8px;padding:8px 10px;border:1.5px solid #fca5a5;background:#fef2f2;border-radius:10px">'
      +'<div style="flex:1;min-width:0"><div style="font-size:12.5px;font-weight:800;color:#b91c1c">'+ (M.some(function(m){ return m.own; })?'⚠️ Not checked off yesterday (': '🗑️ Trash not checked off yesterday (')+dn+')</div>'
      +'<div style="font-size:12.5px;color:#7f1d1d;margin-top:2px">'+M.map(function(m){ return dutyEsc( M.some(function(z){ return z.own; })?(m.own?m.emoji+" "+m.label:"🗑️ "+m.label): m.label.replace(/ trash$/i,""))+': <b>'+dutyEsc(dutyName(m.who))+'</b>'; }).join(' · ')+'</div></div>'
      +'<button onclick="dutyMissGotIt(\''+y+'\')" style="flex:0 0 auto;border:1.5px solid #fca5a5;background:#fff;color:#b91c1c;border-radius:9px;padding:4px 10px;font-size:12px;font-weight:800;cursor:pointer">✓ Got it</button></div>';
  }catch(e){ return ''; } }

function dutyMissKtHTML(kid,iso){ try{ if(!_dutyHeard||iso!==dutyToday()) return ''; const M=dutyMissed(dutyIsoAdd(iso,-1)).filter(function(m){ return m.who===kid; });
    return  M.filter(function(m){ return m.own; }).map(function(m){ return '<span class="duty-miss-kt" style="color:#b91c1c;font-weight:800">'+dutyEsc(m.emoji+" "+m.label)+' missed yesterday</span>'; }).join('')+ (M.some(function(m){ return !m.own; })?'<span class="duty-miss-kt" style="color:#b91c1c;font-weight:800">🗑️ missed yesterday</span>':''); }catch(e){ return ''; } }


















const DUTY_OWN_EMOJI=["🔁","🐶","🐱","🐔","🍽️","🧹","🧺","🪴","📬","💡","🧽","🚗"];
const DUTY_OWN_STEPS=[[1,"Every day"],[2,"Every 2 days"],[7,"Every week"]];
function dutyRaw(){ try{ const D=(typeof householdData!=="undefined"&&householdData&&householdData.duties); return (D&&typeof D==="object")?D:{}; }catch(e){ return {}; } }
function dutyOwnAll(){ const D=dutyRaw(), o={}; Object.keys(D).forEach(function(k){ if(!dutyBaseDef(k)) o[k]=D[k]; }); return o; }   
function dutyOwnOkWho(w){ return w==="mom"||w==="dad"||(((typeof ROSTER!=="undefined"&&ROSTER)||[]).indexOf(w)>=0); }
function dutyOwnPeople(V){ const p=V&&V.people, a=Array.isArray(p)?p:(p&&typeof p==="object")?Object.keys(p).sort(function(x,y){ return x-y; }).map(function(k){ return p[k]; }):[]; return a.filter(dutyOwnOkWho); }

function dutyOwnVer(d,iso){ const v=(d&&d.v&&typeof d.v==="object")?d.v:{}, ks=Object.keys(v).filter(function(k){ return dutyIsIso(k)&&k<=iso; }).sort(); if(!ks.length) return null;
  const k=ks[ks.length-1], P=dutyOwnPeople(v[k]); return P.length?{iso:k,people:P,step:Math.max(1,parseInt(v[k].step,10)||1)}:null; }

function dutyOwnWho(d,iso){ if(!d||!dutyIsIso(iso)||(d.from&&iso<d.from)||(d.off&&iso>=d.off)) return ""; const V=dutyOwnVer(d,iso); if(!V) return "";
  return V.people[Math.floor((dutyNum(iso)-dutyNum(V.iso))/V.step)%V.people.length]; }
function dutyOwnInt(x,max){ const n=parseInt(x,10); return (n>0)?Math.min(n,max||500):0; }
function dutyOwnDay(iso){ const D=dutyOwnAll(); return Object.keys(D).sort().map(function(id){ const d=D[id], who=dutyOwnWho(d,iso); if(!who) return null; const label=String(d.label||"Duty");
    return {id:id,emoji:String(d.emoji||"🔁"),label:label,short:label,sub:String(d.sub||"All day: it is your turn today"),who:who,pts:dutyOwnInt(d.pts),buddy:(d.buddy&&d.buddy!==who&&dutyOwnOkWho(d.buddy))?d.buddy:"",bpts:dutyOwnInt(d.bpts),own:true,alert:d.alert!==false}; }).filter(Boolean); }
function dutyOwnIs(id){ return !/^trash_/.test(id)&&id!=="table"; }

function dutyOwnKtHTML(kid,iso,all){ return all.filter(function(r){ return dutyOwnIs(r.id); }).map(function(r){ return '<span>'+dutyEsc(r.role==="buddy"?"🤝":r.emoji)+' <b>'+dutyEsc(r.short)+'</b>'+dutyMateKt(r)+(dutyRec(iso,r.id,kid)?' <span style="color:#16a34a;font-weight:800">✓</span>':'')+'</span>'; }).join(''); }

let dutyEd=null;   
function dutyEdMom(){ return typeof momHere!=="function"||momHere(); }
function dutyEdLive(){ return typeof db!=="undefined"&&db&&!(typeof _dryRun==="function"&&_dryRun()); }
function dutyEdToast(m){ if(typeof mwToast==="function") try{ mwToast(m); }catch(e){} }
function dutyEdWho(){ return ((typeof ROSTER!=="undefined"&&ROSTER)||[]).concat(["mom","dad"]); }
function dutyEdTicked(id,iso){ const a=dutyData&&dutyData[iso], b=a&&a[id]; return !!(b&&Object.keys(b).length); }

function dutyEdEff(id){ const t=dutyToday(), d=dutyOwnAll()[id];  if(dutyBaseDef(id)) return dutyIsoAdd(t,1);  if(!d) return t; const ks=Object.keys(d.v||{});
  return (d.from===t&&ks.every(function(k){ return k===t; })&&!dutyEdTicked(id,t))?t:dutyIsoAdd(t,1); }
function dutyEdOpen(id,aid){ if(!dutyOn()||!dutyEdMom()||!dutyIsIso(dutyToday())) return false; const d=id&&id!=="__new"?dutyOwnAll()[id]:null;
  if(id==="__new"){ dutyEd={id:"__new",d:{label:"",emoji:"🔁",pts:10,sub:"",buddy:"",bpts:5,alert:true,step:1,people:[]}};  dutyEd.d.animals={}; if(aid&&dutyAnOk(aid)){ dutyEd.d.animals[aid]=true; dutyEd.d.emoji=dutyAnEmoji(aid); }  }
   else if(dutyBaseDef(id)) dutyEd=dutyBaseDraft(id); 
  else if(d){ const L=dutyOwnVer(d,"9999-12-31")||{people:[],step:1}; dutyEd={id:id,d:{label:String(d.label||""),emoji:String(d.emoji||"🔁"),pts:dutyOwnInt(d.pts),sub:String(d.sub||""),buddy:d.buddy||"",bpts:dutyOwnInt(d.bpts),alert:d.alert!==false,step:L.step,people:L.people.slice() ,animals:dutyAnMap(d) }}; }
  else dutyEd={id:""};
  dutyEdDraw(); return true; }
function dutyEdClose(){ dutyEd=null; dutyEdDraw(); }
function dutyEdSet(f,v){ if(!dutyEd||!dutyEd.d) return; dutyEd.d[f]=v; dutyEd.sure=false; dutyEdDraw(); }
function dutyEdField(f,el){ if(!dutyEd||!dutyEd.d||!el) return; const v=String(el.value==null?"":el.value); dutyEd.d[f]=(f==="pts"||f==="bpts")?dutyOwnInt(v):v.replace(/\s+/g," ").trim().slice(0,f==="emoji"?8:80); }
function dutyEdAddP(w){ if(!dutyEd||!dutyEd.d||!dutyOwnOkWho(w)||dutyEd.d.people.length>=14) return; dutyEd.d.people.push(w); dutyEdDraw(); }
function dutyEdOutP(i){ if(!dutyEd||!dutyEd.d) return; dutyEd.d.people.splice(i,1); dutyEdDraw(); }
function dutyEdMoveP(i,dir){ if(!dutyEd||!dutyEd.d) return; const P=dutyEd.d.people, k=i+dir; if(i<0||k<0||i>=P.length||k>=P.length) return; const x=P[i]; P[i]=P[k]; P[k]=x; dutyEdDraw(); }

function dutyEdNext(){  if(dutyEd&&dutyEd.base) return dutyBaseNext();  if(!dutyEd||!dutyEd.d||!dutyEd.d.people.length) return []; const t=dutyToday(), old=dutyEd.id!=="__new"?dutyOwnAll()[dutyEd.id]:null, eff=old?dutyEdEff(dutyEd.id):t;
  const tmp={from:old?old.from:t,v:Object.assign({},old&&old.v)}; if(!old||dutyEdTurnNew(old)){ tmp.v[eff]={people:dutyEd.d.people.slice(),step:dutyEd.d.step}; }
  const out=[]; for(let i=0;i<7;i++){ const iso=dutyIsoAdd(t,i); out.push({iso:iso,who:dutyOwnWho(tmp,iso)}); } return out; }
function dutyEdTurnNew(old){  if(dutyEd.base) return dutyBaseKey(dutyEd.d)!==dutyEd.t0;  const L=dutyOwnVer(old,"9999-12-31"); return !L||JSON.stringify(L.people)!==JSON.stringify(dutyEd.d.people)||L.step!==Math.max(1,parseInt(dutyEd.d.step,10)||1); }
function dutyEdPut(id,rec){ if(typeof householdData==="undefined"||!householdData) return; householdData.duties=Object.assign({},householdData.duties); if(rec) householdData.duties[id]=rec; else delete householdData.duties[id];
  if(typeof householdOnValue==="function") try{ householdOnValue(householdData); }catch(e){} }

function dutyEdSave(){ if(!dutyEd||!dutyEd.d||!dutyOn()||!dutyEdMom()) return null; const x=dutyEd.d, t=dutyToday(), label=String(x.label||"").trim();
  if(!label){ dutyEdToast("Give the duty a name first"); return null; }
  if(x.people.length<2 &&!(dutyEd.base&&x.follow) ){ dutyEdToast("Put at least two turns in the order"); return null; }
  const step=Math.max(1,parseInt(x.step,10)||1), base={label:label,emoji:String(x.emoji||"🔁"),pts:dutyOwnInt(x.pts),sub:String(x.sub||""),buddy:dutyOwnOkWho(x.buddy)?x.buddy:"",bpts:dutyOwnInt(x.bpts),alert:x.alert!==false};
   const _an=dutyAnMap(x), _anHas=Object.keys(_an).length>0; 
  let id=dutyEd.id;
  if(id==="__new"){ id="own_"+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36); const rec=Object.assign({},base,{from:t,v:{}});  if(_anHas) rec.animals=_an;  rec.v[t]={people:x.people.slice(),step:step};
    dutyEdPut(id,rec); if(dutyEdLive()) db.ref("household/duties/"+id).set(rec); dutyEdToast("🔁 "+label+" starts today with "+dutyName(x.people[0])); }
  else { const old= dutyEd.base?(dutyRaw()[id]||{}): dutyOwnAll()[id]; if(!old) return null; const upd=Object.assign({},base), rec=Object.assign({},old,base);
     if(dutyEd.base&&dutyBaseDef(id).seat==="@kitchen"){ upd.follow=!!x.follow; rec.follow=!!x.follow; } 
     if(JSON.stringify(_an)!==JSON.stringify(dutyAnMap(old))){ upd.animals=_anHas?_an:null; if(_anHas) rec.animals=_an; else delete rec.animals; } 
    if(dutyEdTurnNew(old) &&!(dutyEd.base&&x.follow) ){ const eff=dutyEdEff(id), V={people:x.people.slice(),step:step}; upd["v/"+eff]=V; rec.v=Object.assign({},old.v); rec.v[eff]=V; dutyEdToast(eff===t?"Saved":"Saved. The new order starts tomorrow"); } else dutyEdToast("Saved");
    dutyEdPut(id,rec); if(dutyEdLive()) db.ref("household/duties/"+id).update(upd); }
  dutyEd={id:""}; dutyEdDraw(); if(typeof renderAll==="function") renderAll(); return id; }

function dutyEdStop(id){ const _b= !!dutyBaseDef(id) , d=_b?(dutyRaw()[id]||{}):dutyOwnAll()[id]; if(!d||!dutyEdMom()||!dutyOn()) return false; if(!dutyEd||!dutyEd.sure){ if(dutyEd){ dutyEd.sure=true; dutyEdDraw(); } return false; }
  const t=dutyToday();  if(_b){ const r=Object.assign({},d,{off:t}); delete r.on; dutyEdPut(id,r); if(dutyEdLive()) db.ref("household/duties/"+id).update({off:t,on:null}); } else { dutyEdPut(id,Object.assign({},d,{off:t})); if(dutyEdLive()) db.ref("household/duties/"+id+"/off").set(t); } dutyEdToast("Stopped"); dutyEd={id:""}; dutyEdDraw(); if(typeof renderAll==="function") renderAll(); return true; }
function dutyEdStart(id){  if(dutyBaseDef(id)) return dutyBaseStart(id);  const d=dutyOwnAll()[id]; if(!d||!d.off||!dutyEdMom()||!dutyOn()) return false; const t=dutyToday(), rec=Object.assign({},d,{from:t}); delete rec.off;
  dutyEdPut(id,rec); if(dutyEdLive()) db.ref("household/duties/"+id).update({off:null,from:t}); dutyEdToast("On again from today"); dutyEdDraw(); if(typeof renderAll==="function") renderAll(); return true; }
function dutyEdHTML(){ if(!dutyEd||!dutyOn()||!dutyEdMom()) return ''; const t=dutyToday(), D=dutyOwnAll(), E=dutyEsc;
  const chip=function(on,txt,click){ return '<button class="ce-chip'+(on?' sel':'')+'"'+(click?' onclick="'+click+'"':'')+' style="padding:4px 10px;font-size:11.5px'+(click?'':';cursor:default')+'">'+txt+'</button>'; };
  const lbl=function(l,x){ return '<div class="ce-sheet-lbl" style="margin:12px 0 4px">'+l+'</div><div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">'+x+'</div>'; };
  const note=function(x){ return '<div style="font-size:11px;color:var(--muted);margin-top:4px">'+x+'</div>'; };
  const btn=function(on,txt,solid,col){ col=col||"#2B7A78"; return '<button onclick="'+on+'" style="padding:7px 12px;border-radius:9px;border:1.5px solid '+col+';background:'+(solid?col:'#fff')+';color:'+(solid?'#fff':col)+';font-size:12.5px;font-weight:800;cursor:pointer">'+txt+'</button>'; };
  const dayNm=function(iso){ return ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date(iso+"T12:00:00Z").getUTCDay()]; };
  let h='<div class="ce-sheet open" onclick="if(event.target===this)dutyEdClose()"><div class="ce-sheet-box duty-ed-box">';
  const head=function(title,back){ return '<div style="display:flex;align-items:center;gap:8px">'+(back?'<button onclick="dutyEdOpen()" style="border:1px solid var(--border);background:#fff;border-radius:8px;height:30px;padding:0 9px;font-size:12px;font-weight:800;cursor:pointer;color:var(--muted)">‹ All</button>':'')+'<div class="ce-sheet-title" style="flex:1;margin-bottom:0">'+title+'</div><button onclick="dutyEdClose()" style="border:1px solid var(--border);background:#fff;border-radius:8px;width:30px;height:30px;font-size:15px;cursor:pointer;color:var(--muted)">✕</button></div>'; };
  if(!dutyEd.d){   
    h+=head('🔁 Rotating duties')+note('An all-day job that takes turns. The turn moves to the next person by the date, whether or not the last person did it.');
    const ids=Object.keys(D).sort(function(a,b){ return String(D[a].label||"").localeCompare(String(D[b].label||"")); }), on=ids.filter(function(id){ return !D[id].off; }), off=ids.filter(function(id){ return !!D[id].off; });
    const row=function(id){ const d=D[id], L=dutyOwnVer(d,"9999-12-31")||{people:[],step:1}, who=dutyOwnWho(d,t), st=(DUTY_OWN_STEPS.filter(function(s){ return s[0]===L.step; })[0]||[0,"Every "+L.step+" days"])[1];
      return '<div style="display:flex;align-items:center;gap:8px;padding:9px 10px;margin-top:8px;border:1.5px solid var(--border);border-radius:11px;background:#fff'+(d.off?';opacity:.7':'')+'">'
        +'<div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:800">'+E(String(d.emoji||"🔁"))+' '+E(String(d.label||"Duty"))+(dutyOwnInt(d.pts)?' <span style="color:#b45309">+'+dutyOwnInt(d.pts)+' ⭐</span>':'')+'</div>'
        +'<div style="font-size:11.5px;color:var(--muted);margin-top:2px">'+L.people.map(function(p){ return E(dutyName(p)); }).join(' → ')+' · '+E(st.toLowerCase())+(d.off?' · stopped':who?' · today: <b>'+E(dutyName(who))+'</b>':'')+ dutyAnLine(d) +'</div></div>'
        +(d.off?btn("dutyEdStart('"+id+"')",'↩ Start again'):btn("dutyEdOpen('"+id+"')",'✎ Change'))+'</div>'; };
    h+=on.map(row).join('')+(on.length?'':'<div style="font-size:12.5px;color:var(--muted);padding:12px 2px 2px">None of your own yet.</div>');
    h+='<div style="margin-top:12px">'+btn("dutyEdOpen('__new')",'＋ New rotating duty',true)+'</div>';
     h+='<div class="ce-sheet-lbl" style="margin:16px 0 0">Built in</div>'+note('These came with the app. ✎ Change sets their stars, order, buddy and missed-turn note the same way.')+DUTY_DEFS.filter(function(b){ return !dutyBaseOff(b.id,t); }).map(function(b){ return dutyBaseRowHTML(b,t,btn); }).join('');
    const boff=DUTY_DEFS.filter(function(b){ return dutyBaseOff(b.id,t); }); 
    if(off.length||boff.length) h+='<div class="ce-sheet-lbl" style="margin:16px 0 0">Stopped</div>'+off.map(row).join('')+boff.map(function(b){ return dutyBaseRowHTML(b,t,btn); }).join('');
    return h+'</div></div>'; }
  const x=dutyEd.d, isNew=dutyEd.id==="__new", old=isNew?null:D[dutyEd.id];
  h+=head(isNew?'＋ New rotating duty':'✎ '+E(x.emoji+' '+(x.label||'Duty')),true);
  h+='<div style="display:flex;gap:6px;margin-top:10px"><input class="ce-sheet-input" value="'+E(x.emoji)+'" onchange="dutyEdField(\'emoji\',this)" style="flex:none;width:48px;text-align:center">'
    +'<input class="ce-sheet-input" id="duty-ed-label" value="'+E(x.label)+'" placeholder="What is the duty? (Feed the dog)" onchange="dutyEdField(\'label\',this)">'
    +'<input type="number" class="ce-sheet-input" value="'+x.pts+'" min="0" max="500" title="stars" onchange="dutyEdField(\'pts\',this)" style="flex:none;width:64px"></div>';
  h+='<div style="display:flex;gap:3px;flex-wrap:wrap;margin-top:6px">'+DUTY_OWN_EMOJI.map(function(e){ return '<button onclick="dutyEdSet(\'emoji\',\''+e+'\')" style="width:30px;height:28px;border-radius:7px;border:1.5px solid '+(e===x.emoji?'#2B7A78':'#e5e7eb')+';background:'+(e===x.emoji?'#e6f4f3':'#fff')+';font-size:16px;padding:0;cursor:pointer">'+e+'</button>'; }).join('')+'</div>';
  h+=note('The number is the stars a kid earns for a checked-off turn. Mom and Dad earn none.');
  h+=lbl('What to do (shows under the name)','<input class="ce-sheet-input" value="'+E(x.sub)+'" placeholder="All day: it is your turn today" onchange="dutyEdField(\'sub\',this)">');
   h+=dutyAnFormHTML(x,chip,lbl,note); 
   if(dutyEd.base&&dutyBaseDef(dutyEd.id).seat==="@kitchen") h+=lbl('Whose turn',chip(!!x.follow,'Whoever has “Pickup kitchen” that day',"dutyEdSet('follow',true)")+chip(!x.follow,'Its own order',"dutyEdSet('follow',false)"));
  if(!(dutyEd.base&&x.follow)){ 
  h+=lbl('The order of turns',x.people.length?x.people.map(function(p,i){ return '<span style="display:inline-flex;gap:2px;align-items:center;border:1.5px solid #2B7A78;border-radius:9px;padding:3px 6px;font-size:12px;font-weight:800;color:#1f2937">'+(i+1)+'. '+E(dutyName(p))
      +(i?'<button onclick="dutyEdMoveP('+i+',-1)" title="Earlier" style="border:none;background:none;cursor:pointer;font-size:12px;padding:0 3px;color:#475569">◀</button>':'')+(i<x.people.length-1?'<button onclick="dutyEdMoveP('+i+',1)" title="Later" style="border:none;background:none;cursor:pointer;font-size:12px;padding:0 3px;color:#475569">▶</button>':'')
      +'<button onclick="dutyEdOutP('+i+')" title="Take out" style="border:none;background:none;cursor:pointer;font-size:12px;padding:0 3px;color:#b91c1c">✕</button></span>'; }).join(' '):'<span style="font-size:12px;color:var(--muted)">Nobody yet. Tap names below in the order you want.</span>');
  h+=lbl('Add a turn',dutyEdWho().map(function(w){ return chip(false,'＋ '+E(dutyName(w)),"dutyEdAddP('"+w+"')"); }).join(''))+note('Tap a name once for each turn. A name can be in the order more than once.');
  h+=lbl('The turn moves',DUTY_OWN_STEPS.map(function(s){ return chip(+x.step===s[0],s[1],"dutyEdSet('step',"+s[0]+")"); }).join(''))+note('By the date, done or not. A missed turn is not handed to the next person and does not wait.');
   } 
  const nx=dutyEdNext(); if(nx.length) h+=lbl( (dutyEd.base&&x.follow)?'The next 7 days': 'Whose turn',nx.map(function(n,i){ return '<span style="font-size:11.5px;font-weight:800">'+(i?dayNm(n.iso):'Today')+' '+E(n.who?dutyName(n.who):'—')+ (n.clash?' ⚠️':'') +'</span>'; }).join(' · ')) +(nx.some(function(n){ return n.clash; })?note('⚠️ That person also has the other trash floor that day.'):'') ;
  if((old ||dutyEd.base )&&dutyEdTurnNew(old)&&dutyEdEff(dutyEd.id)!==t) h+=note('The new order starts tomorrow. Today’s turn stays as it is.');
  const kids=((typeof ROSTER!=="undefined"&&ROSTER)||[]);
  h+=lbl('🤝 Buddy (helps every day, optional)',chip(!x.buddy,'No buddy',"dutyEdSet('buddy','')")+kids.map(function(k){ return chip(x.buddy===k,E(dutyName(k)),"dutyEdSet('buddy','"+k+"')"); }).join('')
    +(x.buddy?' <span style="font-size:11.5px">stars</span> <input type="number" class="ce-sheet-input" value="'+x.bpts+'" min="0" max="500" onchange="dutyEdField(\'bpts\',this)" style="flex:none;width:60px;padding:5px 8px">':''));
  if(x.buddy) h+=note('On a day that is '+E(dutyName(x.buddy))+'’s own turn there is no buddy.');
  h+=lbl('If a turn is missed',chip(x.alert!==false,'Tell Mom the next day',"dutyEdSet('alert',true)")+chip(x.alert===false,'Say nothing',"dutyEdSet('alert',false)"));
  h+='<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:18px">'+btn("dutyEdSave()",isNew?'💾 Add it':'💾 Save',true)+btn("dutyEdOpen()",'Cancel',false,'#64748b')
    +(isNew?'':'<span style="flex:1"></span>'+(dutyEd.sure?'<span style="font-size:12px;font-weight:800;color:#b91c1c">Stop this duty from today?</span> '+btn("dutyEdStop('"+dutyEd.id+"')",'Yes, stop it',true,'#b91c1c'):btn("dutyEdStop('"+dutyEd.id+"')",'⏹ Stop this duty',false,'#b91c1c')))+'</div>';
  return h+'</div></div>'; }

function dutyEdDraw(){ try{ if(typeof document==="undefined"||!document.body) return; let host=document.getElementById("duty-ed-host");
    if(!dutyEd){ if(host) host.innerHTML=''; return; }
    if(!host){ host=document.createElement("div"); host.id="duty-ed-host"; document.body.appendChild(host); }
    const b=host.querySelector(".duty-ed-box"), top=b?(b.scrollTop||0):0; host.innerHTML=dutyEdHTML(); const n=host.querySelector(".duty-ed-box"); if(n&&top) n.scrollTop=top;
  }catch(e){} }

function dutyEdDoorHTML(who){ if(who!=="mom"||typeof momHere!=="function"||!momHere()) return ''; const n=Object.keys(dutyOwnAll()).filter(function(id){ return !dutyOwnAll()[id].off; }).length;
  return '<div style="margin:6px 0 2px"><button onclick="dutyEdOpen()" style="border:1.5px dashed #2B7A78;background:#fff;color:#2B7A78;border-radius:9px;padding:5px 10px;font-size:12px;font-weight:800;cursor:pointer">🔁 Rotating duties'+(n?' ('+n+')':'')+'</button></div>'; }















function dutyBaseDef(id){ for(let i=0;i<DUTY_DEFS.length;i++) if(DUTY_DEFS[i].id===id) return DUTY_DEFS[i]; return null; }
function dutyBaseRec(id){ const o=dutyRaw()[id]; return (o&&typeof o==="object")?o:null; }
function dutyBaseOff(id,iso){ const o=dutyBaseRec(id); return !!(o&&o.off&&iso>=o.off&&!(o.on&&o.on>=o.off&&iso>=o.on)); }
function dutyBaseMerged(d){ const o=dutyBaseRec(d.id); if(!o) return Object.assign({},d,{alert:/^trash_/.test(d.id)});
  return Object.assign({},d,{emoji:String(o.emoji||d.emoji),label:String(o.label||d.label),sub:String(o.sub||d.sub),pts:("pts" in o)?dutyOwnInt(o.pts):d.pts,buddy:("buddy" in o)?(dutyOwnOkWho(o.buddy)?o.buddy:""):(d.buddy||""),bpts:("bpts" in o)?dutyOwnInt(o.bpts):(d.bpts||0),alert:("alert" in o)?o.alert!==false:/^trash_/.test(d.id)}); }

function dutyBaseWho(d,iso){ const o=dutyBaseRec(d.id); if(!o) return null; if(dutyBaseOff(d.id,iso)) return ""; if(d.seat==="@kitchen"&&o.follow!==false) return null;
  const V=dutyOwnVer(o,iso); return V?V.people[Math.floor((dutyNum(iso)-dutyNum(V.iso))/V.step)%V.people.length]:null; }
function dutyBaseWhoOn(id,iso){ const x=dutyDay(iso).filter(function(d){ return d.id===id; })[0]; return x?x.who:""; }

function dutyBaseSeq(id,from){ const S=[]; for(let i=0;i<20;i++){ const w=dutyBaseWhoOn(id,dutyIsoAdd(from,i)); if(!w) return []; S.push(w); }
  for(let p=1;p<=10;p++){ if(S.every(function(w,i){ return w===S[i%p]; })) return S.slice(0,p); } return S.slice(0,10); }
function dutyBaseKey(x){ return JSON.stringify(x.follow?[[],1,true]:[x.people,Math.max(1,parseInt(x.step,10)||1),false]); }
function dutyBaseDraft(id){ const b=dutyBaseDef(id), m=dutyBaseMerged(b), o=dutyBaseRec(id)||{}, t=dutyToday(), follow=b.seat==="@kitchen"&&o.follow!==false, L=dutyOwnVer(o,"9999-12-31");
  const x={label:m.label,emoji:m.emoji,pts:m.pts,sub:m.sub,buddy:m.buddy||"",bpts:m.bpts||0,alert:m.alert,step:L?L.step:1,people:L?L.people.slice():(follow?[]:dutyBaseSeq(id,dutyIsoAdd(t,1))),animals:dutyAnMap(o),follow:follow};
  return {id:id,base:true,d:x,t0:dutyBaseKey(x)}; }
function dutyBaseNext(){ const id=dutyEd.id, x=dutyEd.d, t=dutyToday(), eff=dutyIsoAdd(t,1), chg=dutyEdTurnNew(), st=Math.max(1,parseInt(x.step,10)||1), other=id==="trash_down"?"trash_up":id==="trash_up"?"trash_down":"", out=[];
  for(let i=0;i<7;i++){ const iso=dutyIsoAdd(t,i); let who=dutyBaseWhoOn(id,iso);
    if(chg&&iso>=eff){ who=x.follow?dutyTableWho(iso):(x.people.length?x.people[Math.floor((dutyNum(iso)-dutyNum(eff))/st)%x.people.length]:""); }
    out.push({iso:iso,who:who,clash:!!(other&&who&&dutyBaseWhoOn(other,iso)===who)}); }
  return out; }
function dutyBaseStart(id){ const d=dutyBaseRec(id); if(!d||!d.off||!dutyEdMom()||!dutyOn()) return false; const t=dutyToday();
  dutyEdPut(id,Object.assign({},d,{on:t})); if(dutyEdLive()) db.ref("household/duties/"+id).update({on:t}); dutyEdToast("On again from today"); dutyEdDraw(); if(typeof renderAll==="function") renderAll(); return true; }
function dutyBaseRowHTML(b,t,btn){ const m=dutyBaseMerged(b), o=dutyBaseRec(b.id)||{}, off=dutyBaseOff(b.id,t), who=off?"":dutyBaseWhoOn(b.id,t), follow=b.seat==="@kitchen"&&o.follow!==false, S=follow?[]:dutyBaseSeq(b.id,t);
  return '<div style="display:flex;align-items:center;gap:8px;padding:9px 10px;margin-top:8px;border:1.5px solid var(--border);border-radius:11px;background:#fff'+(off?';opacity:.7':'')+'">'
    +'<div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:800">'+dutyEsc(m.emoji)+' '+dutyEsc(m.label)+(m.pts?' <span style="color:#b45309">+'+m.pts+' ⭐</span>':'')+'</div>'
    +'<div style="font-size:11.5px;color:var(--muted);margin-top:2px">'+(follow?'goes with the kitchen pickup':S.map(function(p){ return dutyEsc(dutyName(p)); }).join(' → '))+(off?' · stopped':who?' · today: <b>'+dutyEsc(dutyName(who))+'</b>':' · today: nobody')+dutyAnLine(o)+'</div></div>'
    +(off?btn("dutyEdStart('"+b.id+"')",'↩ Start again'):btn("dutyEdOpen('"+b.id+"')",'✎ Change'))+'</div>'; }









function dutyAnIds(){ try{ return (typeof anIds==="function")?anIds():[]; }catch(e){ return []; } }
function dutyAnOk(aid){ return !!aid&&dutyAnIds().indexOf(String(aid))>=0; }
function dutyAnOne(aid){ try{ return ((typeof anList==="function")?anList():{})[aid]||null; }catch(e){ return null; } }
function dutyAnEmoji(aid){ const a=dutyAnOne(aid); return (a&&a.emoji)||"🐾"; }
function dutyAnMap(d){ const o={}, M=d&&d.animals; if(M&&typeof M==="object") Object.keys(M).sort().forEach(function(k){ if(M[k]&&dutyAnOk(k)) o[k]=true; }); return o; }
function dutyAnNames(d){ return Object.keys(dutyAnMap(d)).map(function(k){ const a=dutyAnOne(k); return dutyAnEmoji(k)+" "+String((a&&a.name)||""); }); }
function dutyAnLine(d){ const n=dutyAnNames(d); return n.length?' · for '+n.map(dutyEsc).join(', '):''; }
function dutyEdAnimal(aid){ if(!dutyEd||!dutyEd.d||!dutyAnOk(aid)) return; const M=dutyEd.d.animals=Object.assign({},dutyEd.d.animals); if(M[aid]) delete M[aid]; else M[aid]=true; dutyEdDraw(); }
function dutyAnFormHTML(x,chip,lbl,note){ const ids=dutyAnIds(); if(!ids.length) return ''; const M=x.animals||{};
  return lbl('🐾 For which animal (optional)',ids.map(function(k){ const a=dutyAnOne(k); return chip(!!M[k],dutyEsc(dutyAnEmoji(k)+" "+String((a&&a.name)||"")),"dutyEdAnimal('"+k+"')"); }).join(''))+note('It then also shows on that animal’s page.'); }

function dutyAnimalHTML(aid){ try{ if(!dutyOn()||!dutyAnOk(aid)) return ''; dutyAttach(); const t=dutyToday(), D=dutyOwnAll(), mom=typeof momHere==="function"&&momHere();
    const ids=Object.keys(D).sort().filter(function(id){ return !D[id].off&&dutyAnMap(D[id])[aid]; }); if(!ids.length&&!mom) return '';
    const b='border:1.5px solid #A0622D;background:#fff;color:#A0622D;border-radius:8px;padding:5px 9px;font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap';
    let h='<div class="duty-animal" style="background:#fff;border:1px solid var(--border);border-radius:14px;padding:12px 14px;margin-bottom:12px"><div style="display:flex;align-items:center;gap:8px;font-size:14px;font-weight:800;margin-bottom:4px"><span style="flex:1">🔁 Rotating duties</span>'
      +(mom?'<button onclick="dutyEdOpen(\'__new\',\''+aid+'\')" style="'+b+'">＋ Rotating duty</button>':'')+'</div>';
    h+=ids.length?ids.map(function(id){ const d=D[id], who=dutyOwnWho(d,t), done=who&&dutyRec(t,id,who);
        return '<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid #f1f5f9"><div style="flex:1;min-width:0;font-size:13px"><b>'+dutyEsc(String(d.emoji||"🔁")+" "+String(d.label||"Duty"))+'</b>'
          +'<div style="font-size:11.5px;color:var(--muted)">'+(who?'Today: <b>'+dutyEsc(dutyName(who))+'</b>'+(done?' <span style="color:#16a34a;font-weight:800">✓ done</span>':' · not checked off yet'):'Starts later')+'</div></div>'
          +(mom?'<button onclick="dutyEdOpen(\''+id+'\')" style="'+b+'">✎ Change</button>':'')+'</div>'; }).join('')
      :'<div style="font-size:12px;color:var(--muted);padding:4px 0">None yet. A rotating duty is an all-day job that takes turns by the date.</div>';
    return h+'</div>'; }catch(e){ return ''; } }



function dutyParentHTML(who,iso){ if(!dutyOn()||!dutyIsIso(iso)) return ''; dutyAttach(); return  dutyMissHTML(who,iso)+ dutyRows(who,iso).map(function(r){ return dutyRowHTML(who,iso,r); }).join('') +dutyEdDoorHTML(who) ; }

if(typeof window!=="undefined") window._haLazy_duty=true;
