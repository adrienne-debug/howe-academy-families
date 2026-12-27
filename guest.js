






































const GUEST_KID="you";   
const GUEST_GAMES=["memory","bingo","race"];
const GUEST_COLOR="#2B7A78";
let guestS={at:"home"};   
function guestKey(){ return "ha_guest"+location.pathname.replace(/index\.html$/,""); }   

function guestCards(){
  const out=[], add=function(subject,list){ list.forEach(function(p,i){ out.push({id:"g_"+subject+"_"+i,prompt:String(p),subject:subject,status:"active"}); }); };
  add("Animals",Object.keys((typeof MAST_ANIMAL_EMOJI!=="undefined"&&MAST_ANIMAL_EMOJI)||{}));
  add("Colors",Object.keys((typeof MAST_COLOR_MAP!=="undefined"&&MAST_COLOR_MAP)||{}).filter(function(c){ return c!=="White"; }));
  add("Shapes",["Circle","Star","Heart","Triangle","Square","Rectangle","Diamond","Oval","Pentagon","Hexagon"]);
  add("Numbers",Array.from({length:20},function(_,i){ return i+1; }));
  add("Letters","ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""));
  return out;
}
function guestGame(key){ return GUEST_GAMES.indexOf(key)<0?null:(GAMES_LIST.find(function(g){ return g.key===key; })||null); }

function guestStart(){
  if(!window.HA_GUEST) return false;
  try{ haMomOff(); }catch(e){}   
  renderAll=guestPaint; renderAllSoon=guestPaint; _mastRe=guestPaint;   
  tab="guest"; mastView="guest"; masteryData={}; masteryData[GUEST_KID]=guestCards(); masteryKid=GUEST_KID;
  masteryData[GUEST_KID+"_settings"]={match_then:"none"};   
  try{ document.title="\u{1F9F8} Guest screen"; }catch(e){}
  const b=document.body; while(b.firstChild) b.removeChild(b.firstChild);   
  const css=document.getElementById("ha-guest-css"); if(css&&css.parentNode) css.parentNode.removeChild(css);
  const root=document.createElement("div"); root.id="ha-guest"; b.appendChild(root);
  guestS={at:"home"}; guestPaint();
  return true;
}
const GUEST_CSS='<style>#ha-guest{min-height:100vh;background:#f5f2ec;font-family:\'DM Sans\',sans-serif;color:#292524}'+
  '#ha-guest .hg-top{display:flex;align-items:center;gap:10px;padding:10px 12px;background:#fff;border-bottom:3px solid '+GUEST_COLOR+';position:sticky;top:0;z-index:5}'+
  '#ha-guest .hg-ttl{flex:1;min-width:0;font-family:\'Fraunces\',serif;font-size:22px;font-weight:800;color:'+GUEST_COLOR+'}'+
  '#ha-guest .hg-back{min-height:48px;padding:0 16px;border-radius:14px;border:2px solid #e7e5e4;background:#fff;font-size:18px;font-weight:800;cursor:pointer;font-family:inherit}'+
  '#ha-guest .hg-mom{width:40px;height:40px;border-radius:50%;border:1.5px solid #e7e5e4;background:#fff;font-size:16px;cursor:pointer;opacity:.6}'+
  '#ha-guest .hg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:18px;padding:22px;max-width:980px;margin:0 auto}'+
  '#ha-guest .hg-tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:190px;border-radius:26px;border:4px solid #e7e5e4;background:#fff;cursor:pointer;font-family:inherit;font-size:24px;font-weight:800;color:#292524;box-shadow:0 4px 16px rgba(0,0,0,.08)}'+
  '#ha-guest .hg-tile span{font-size:76px;line-height:1}'+
  '#ha-guest .hg-game{padding:8px 6px 30px;max-width:1240px;margin:0 auto}</style>';

function guestPaint(){
  const root=document.getElementById("ha-guest"); if(!root) return;
  const g=guestS.at==="home"?null:guestGame(guestS.at);
  let h=GUEST_CSS+'<div class="hg-top">';
  h+=g?'<button class="hg-back" onclick="guestOpen(\'home\')" aria-label="Back">⬅️ Back</button><div class="hg-ttl">'+g.emoji+' '+g.label+'</div>'
    :'<div class="hg-ttl">\u{1F9F8} Hi! Pick something to do</div>';
  h+='<button class="hg-mom" onclick="guestLeave()" aria-label="For Mom">\u{1F512}</button></div>';
  if(!g){
    h+='<div class="hg-grid"><button class="hg-tile" onclick="guestOpen(\'draw\')"><span>\u{1F3A8}</span>Draw</button>';
    GUEST_GAMES.forEach(function(k){ const x=guestGame(k); if(x) h+='<button class="hg-tile" onclick="guestOpen(\''+k+'\')"><span>'+x.emoji+'</span>'+x.label+'</button>'; });
    h+='</div>';
  } else {
    let body;
    if(!gamesLoaded(g.key)) body=GAMES_LOADING;
    else { try{ body=g.render(GUEST_COLOR); }catch(e){ console.error("[HA] 🧸 guest game",e); body='<div class="mast-none">Oops — tap ⬅️ Back and try again.</div>'; } }
    h+='<div class="hg-game">'+body+'</div>';
  }
  root.innerHTML=h;
}
function guestOpen(what){
  if(what==="draw"){
    guestS={at:"home"}; mastView="guest";   
    haLazyLoad("draw").then(function(){ guestDrawHooks(); kcdOpen(GUEST_KID); },function(){ guestSay("That didn’t open — try again"); });
    return;
  }
  const g=what==="home"?null:guestGame(what); if(what!=="home"&&!g) return;
  guestS={at:g?g.key:"home"};
  mastView=g?g.view:"guest";   
  if(g&&g.style){ matchStyle=g.style; matchPairMode="same"; matchState=null; }   
  if(g&&!gamesLoaded(g.key)) haLazyLoad("games").then(function(){ guestPaint(); },function(){ guestSay("That didn’t open — try again"); });
  guestPaint();
  try{ window.scrollTo(0,0); }catch(e){}
}
function guestSay(msg){ try{ alert(msg); }catch(e){} }


function guestDrawHooks(){
  if(window._hgDraw) return; window._hgDraw=1;
  kcdWipSave=function(){ return Promise.resolve(); }; kcdWipClear=function(){ return Promise.resolve(); };
  const paint=kcdPaint;
  kcdPaint=function(){
    const S=kcdS; if(S&&S.view!=="draw"){ S.view="draw"; S.cur=null; }   
    paint();
    const top=S&&S.root&&S.root.querySelector(".kcd-top");
    if(top) top.innerHTML='<button class="kcd-b" onclick="guestDrawBack()" aria-label="Back">⬅️</button><div class="kcd-ttl">\u{1F3A8} Draw</div>';
  };
}
async function guestDrawBack(){
  const S=kcdS; if(!S) return false;
  if(S.dirty&&!(await kcdAsk("Leave your picture? It won’t be kept.","Leave it","Keep drawing"))) return false;
  if(kcdS===S) kcdClose();   
  return true;
}

function guestCodeKnown(){ try{ return !!(_pinStr(APP_PIN)||_pinStr(ADMIN_PIN)); }catch(e){ return true; } }
function guestLeaveNow(){
  try{ localStorage.removeItem(window.HA_GUEST||guestKey()); }catch(e){}
  try{ haMomOff(); }catch(e){}   
  window.HA_GUEST=null;
  let u=location.href; try{ const x=new URL(location.href); if(x.searchParams.get("kiosk")==="guest") x.searchParams.delete("kiosk"); u=x.href; }catch(e){}
  location.replace(u);
}
function guestLeave(){
  if(!guestCodeKnown()){ guestLeaveNow(); return; }   
  kitPinGate(guestLeaveNow,"Leaving the guest screen is for Mom.");
}

function guestTurnOn(){
  if(!(typeof momHere==="function"&&momHere())) return false;
  if(!confirm("Make this device a guest screen?\n\nIt will show only \u{1F3A8} Draw and a few games — nothing of the family’s — even after a reload. To leave, tap \u{1F512} in the corner and enter your Mom PIN.")) return false;
  try{ localStorage.setItem(guestKey(),"1"); }catch(e){ return false; }
  try{ haMomOff(); }catch(e){}
  location.reload();
  return true;
}

if(typeof window!=="undefined") window._haLazy_guest=true;   
