// A pretend Firebase for practice.html: everything stays in this one browser tab. No sign-in, no server, no real family.
(function(){
  var KEY='ha_practice_db', store={};
  try{ store=JSON.parse(sessionStorage.getItem(KEY)||'{}')||{}; }catch(e){}
  function parts(p){ return String(p||'').split('/').filter(Boolean); }
  function get(p){ return parts(p).reduce(function(o,k){ return o==null?null:(o[k]===undefined?null:o[k]); },store); }
  function copy(v){ return v==null?null:JSON.parse(JSON.stringify(v)); }
  function clean(v){ if(v===null||v===undefined) return null; if(typeof v!=='object') return v; var out=Array.isArray(v)?[]:{}, n=0; Object.keys(v).forEach(function(k){ var x=clean(v[k]); if(x!==null){ out[k]=x; n++; } }); return n?out:null; }
  function put(p,v){ var k=parts(p), l=k.pop(), o=store; if(l===undefined){ store=clean(copy(v))||{}; return; } k.forEach(function(x){ if(o[x]==null||typeof o[x]!=='object') o[x]={}; o=o[x]; }); v=clean(copy(v)); if(v===null) delete o[l]; else o[l]=v; }
  put('homes/uPractice',{familyId:'fam-practice'}); put('families/fam-practice',{name:'Practice Family',dbUrl:'https://practice.invalid.firebaseio.com'}); put('allowed/uPractice',true);
  var t=null; function save(){ t=null; try{ sessionStorage.setItem(KEY,JSON.stringify(store)); window.__practiceFull=false; }catch(e){ window.__practiceFull=true; } }
  function later(){ if(!t) t=setTimeout(save,250); }
  window.addEventListener('pagehide',save); window.addEventListener('beforeunload',save); window.__practiceStore=function(){ return store; }; window.__practiceSave=save;
  var subs=[], n=0;
  function snap(p){ var v=/\.info\/connected$/.test(p)?true:/\.info\/serverTimeOffset$/.test(p)?0:copy(get(p)); return {key:parts(p).pop()||null,val:function(){ return v; },exists:function(){ return v!=null; },child:function(c){ return snap(p+'/'+c); },hasChild:function(c){ return !!(v&&v[c]!=null); },forEach:function(f){ if(v&&typeof v==='object') Object.keys(v).some(function(k){ return f(snap(p+'/'+k))===true; }); },numChildren:function(){ return v&&typeof v==='object'?Object.keys(v).length:0; }}; }
  function fire(){ subs.slice().forEach(function(s){ var j=JSON.stringify(get(s.p)); if(j!==s.j){ s.j=j; setTimeout(function(){ if(subs.indexOf(s)>=0) s.f(snap(s.p)); },0); } }); later(); }
  function done(cb){ if(typeof cb==='function') setTimeout(function(){ cb(null); },0); return Promise.resolve(); }
  function ref(p){ p=parts(p).join('/');
    var r={key:parts(p).pop()||null,path:p,toString:function(){ return p; },child:function(c){ return ref(p+'/'+c); },
      on:function(e,f){ var s={p:p,f:f,j:JSON.stringify(get(p))}; subs.push(s); setTimeout(function(){ if(subs.indexOf(s)>=0) f(snap(p)); },5); return f; },
      off:function(e,f){ subs=subs.filter(function(s){ return !(s.p===p&&(!f||s.f===f)); }); },
      once:function(e,f){ return new Promise(function(y){ setTimeout(function(){ var q=snap(p); if(typeof f==='function') f(q); y(q); },5); }); },
      get:function(){ return r.once(); },
      set:function(v,cb){ put(p,v); fire(); return done(cb); },
      update:function(o,cb){ Object.keys(o||{}).forEach(function(k){ put(p+'/'+k,o[k]); }); fire(); return done(cb); },
      remove:function(cb){ return r.set(null,cb); },
      push:function(v){ var q=ref(p+'/p'+Date.now().toString(36)+(n++)); if(v!==undefined) q.set(v); return q; },
      transaction:function(fn,cb){ var v=fn(copy(get(p))), ok=v!==undefined; if(ok) r.set(v); var s=snap(p); if(typeof cb==='function') setTimeout(function(){ cb(null,ok,s); },0); return Promise.resolve({committed:ok,snapshot:s}); },
      onDisconnect:function(){ var z=function(){ return Promise.resolve(); }; return {set:z,remove:z,update:z,cancel:z}; } };
    ['orderByKey','orderByChild','orderByValue','limitToLast','limitToFirst','startAt','endAt','equalTo'].forEach(function(k){ r[k]=function(){ return r; }; }); return r; }
  var db={ref:ref,goOnline:function(){},goOffline:function(){}}, user={uid:'uPractice',email:'practice@example.com',getIdToken:function(){ return Promise.resolve('practice'); }};
  var auth={currentUser:user,onAuthStateChanged:function(f){ setTimeout(function(){ f(auth.currentUser); },5); return function(){}; },setPersistence:function(){ return Promise.resolve(); },signOut:function(){ try{ if(window.__practiceForget) window.__practiceForget(); }catch(e){} store={}; window.removeEventListener('pagehide',save); window.removeEventListener('beforeunload',save); save=function(){}; return Promise.resolve(); }};
  var no=function(){ return Promise.reject(new Error('Practice page: files are not kept')); };
  var file=function(){ return {child:file,put:no,putString:no,getDownloadURL:no,delete:no,listAll:no}; };
  var app={database:function(){ return db; },auth:function(){ return auth; },storage:function(){ return {ref:file}; },options:{}};
  window.firebase={apps:[],initializeApp:function(){ this.apps.push(app); return app; },app:function(){ return app; },database:function(){ return db; },auth:function(){ return auth; },storage:app.storage};
  window.firebase.database.INTERNAL={forceLongPolling:function(){}}; window.firebase.database.ServerValue={TIMESTAMP:Date.now()}; window.firebase.auth.Auth={Persistence:{LOCAL:'local'}};
})();
