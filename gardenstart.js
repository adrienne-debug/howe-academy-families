


















































(function () {
"use strict";


const MDAYS = [31,28,31,30,31,30,31,31,30,31,30,31];
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const CUM = MDAYS.reduce((a, n, i) => { a.push(a[i] + n); return a; }, [0]);   
const pad = n => (n < 10 ? "0" : "") + n;
function mdNorm(s) {                       
  const m = /^(\d\d)-(\d\d)$/.exec(typeof s === "string" ? s : "");
  if (!m) return null;
  const mo = +m[1], d = +m[2];
  if (mo < 1 || mo > 12 || d < 1) return null;
  if (mo === 2 && d === 29) return "02-28";
  return d <= MDAYS[mo - 1] ? s : null;
}
function mdToDoy(s) { const n = mdNorm(s); if (!n) return NaN; return CUM[+n.slice(0, 2) - 1] + +n.slice(3); }   
function doyToMd(n) {                      
  n = ((Math.round(n) - 1) % 365 + 365) % 365 + 1;
  let mo = 0; while (n > CUM[mo + 1]) mo++;
  return pad(mo + 1) + "-" + pad(n - CUM[mo]);
}
function mdAdd(s, days) { const d = mdToDoy(s); return isNaN(d) ? null : doyToMd(d + days); }
function mdFmt(s) { const n = mdNorm(s); return n ? MON[+n.slice(0, 2) - 1] + " " + +n.slice(3) : ""; }   

const isLeap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const dayOf = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;
function isoParse(iso) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(typeof iso === "string" ? iso : "");
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (mo < 1 || mo > 12 || d < 1 || d > (mo === 2 && isLeap(y) ? 29 : MDAYS[mo - 1])) return null;
  return { y, m: mo, d };
}
function isoDay(iso) { const p = isoParse(iso); return p ? dayOf(p.y, p.m, p.d) : NaN; }
function dayIso(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }





const PROFILES = {
  "nc-central": { lastFreeze:"04-06", lastFrost:"04-18", frostFree:"04-15", safe:"05-01", firstFrost:"10-22", firstFreeze:"10-30",
                  lat:35.69, safeMode:false, src:"NOAA 1991–2020 normals, a central NC station (plan §3.1)" }
};
const MD_FIELDS = ["lastFreeze", "lastFrost", "frostFree", "safe", "firstFrost", "firstFreeze"];


function profileDefault(pack, own) {
  const base = (pack && pack.profile) || (pack && PROFILES[pack.id]) || { lastFreeze:null, lastFrost:null, frostFree:null, safe:null,
    firstFrost:null, firstFreeze:null, lat:null, safeMode:false, src:"" };
  const out = Object.assign({}, base);
  if (own && typeof own === "object") Object.keys(own).forEach(k => {
    const v = own[k];
    if (v === undefined) return;
    if (MD_FIELDS.indexOf(k) >= 0) { const n = mdNorm(v); if (n) out[k] = n; return; }
    if (k === "safeMode") { out.safeMode = !!v; return; }
    out[k] = v;
  });
  return out;
}




const HOW_PLACE = { seed:"seed", transplant:"plant", bulb:"plant", crown:"plant", tuber:"plant" };
function more(crop) { return (crop && crop.more) || {}; }
function startInfo(crop, pack) {
  const m = more(crop), st = m.start || {}, wins = (pack && typeof pack.windows === "function") ? pack.windows(crop) : [];
  const hasT = wins.some(w => w.code === "T");
  const cls = st.v || (hasT ? "either" : "direct");
  const out = { cls, indoors: cls !== "direct" && cls !== "vegetative", indoorsOnly: !!(crop && crop.ncs && crop.ncs.indoorsOnly) };
  if (cls === "direct") { out.why = st.why || "the region calendar gives seed only"; out.whySure = st.whySure || (st.why ? st.sure : "calc"); }
  if (cls === "vegetative") { out.why = "planted as " + kindWords(crop, wins) + ", not grown from seed"; out.whySure = "calc"; }
  if (m.pretreat && m.pretreat.v) { out.prep = m.pretreat.v; out.prepSrc = m.pretreat.src; out.prepSure = m.pretreat.sure; }
  return out;
}
function kindOf(crop, code) {
  const veg = more(crop).start && more(crop).start.v === "vegetative";
  if (code === "T") return veg ? "slips" : "transplants";
  if (code === "B") return veg ? "cloves" : "sets or transplants";
  if (code === "C") return "crowns";
  if (code === "Tu") return "tubers";
  return "";
}
function kindWords(crop, wins) {
  const k = []; wins.filter(w => w.how !== "seed").forEach(w => { const x = kindOf(crop, w.code); if (x && k.indexOf(x) < 0) k.push(x); });
  return k.join(" or ") || "plants";
}
const isTender = crop => { const f = more(crop).frost; return !!(f && f.v && f.v.cls === "tender"); };




const PLACE_ORDER = { indoors:0, seed:1, plant:2 };
const ROW_CODES = ["S", "T", "B", "C", "Tu"];
function cmpRows(a, b) {
  if (a.season !== b.season) return a.season === "spring" ? -1 : 1;
  const pa = PLACE_ORDER[a.place] === undefined ? 9 : PLACE_ORDER[a.place], pb = PLACE_ORDER[b.place] === undefined ? 9 : PLACE_ORDER[b.place];
  if (pa !== pb) return pa - pb;
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
}



function keyer() {
  const seen = {};
  return (place, season) => { const k = place + "-" + season; seen[k] = (seen[k] || 0) + 1; return seen[k] === 1 ? k : k + "-" + seen[k]; };
}
function setWraps(r) { if (mdToDoy(r.from) > mdToDoy(r.to)) r.wraps = true; else delete r.wraps; return r; }
function addNote(r, t) { r.note = r.note ? r.note + " · " + t : t; }
function applyChange(r, ch) {             
  if (!ch || typeof ch !== "object") return false;
  const f = mdNorm(ch.from), t = mdNorm(ch.to);
  if (!f && !t) return false;
  r.orig = { from: r.from, to: r.to };
  r.from = f || r.from; r.to = t || r.to; r.sure = "yours";
  setWraps(r);
  return true;
}

const ahead = (a, b) => (mdToDoy(b) - mdToDoy(a) + 365) % 365;
function lateAtLeastTo(r) { return r.late && ahead(r.from, r.late) >= ahead(r.from, r.to) ? r.late : r.to; }
function rowsFor(crop, pack, profile, changes) {
  if (!crop || !pack || typeof pack.windows !== "function") return [];
  profile = profile || profileDefault(pack);
  changes = (changes && typeof changes === "object") ? changes : {};
  const m = more(crop), info = startInfo(crop, pack);
  const wins = pack.windows(crop);
  const key = keyer();
  const rows = [], codeOf = new Map();
  
  
  
  
  wins.forEach(w => {
    const place = w.where === "indoors" ? "indoors" : (HOW_PLACE[w.how] || "plant");
    const r = { key: key(place, w.season), place, season: w.season, act: place === "plant" ? "plant" : "sow", from: w.from, to: w.to, sure: w.sure || "ncs", src: w.src || "NCS" };
    if (place === "plant") {
      r.note = kindOf(crop, w.code);
      if (info.cls === "vegetative" && info.prep) r.note += ". Before planting: " + info.prep;
    }
    if (place === "seed" && info.cls === "direct") r.why = info.why;
    if (w.wrap) {                         
      const other = wins.filter(o => o !== w && o.wrap && o.code === w.code)[0];
      if (other) { const a = w.season === "fall" ? w : other, b = w.season === "fall" ? other : w; addNote(r, "one NC State window, " + mdFmt(a.from) + " to " + mdFmt(b.to) + ", across New Year"); }
    }
    if (w.note) addNote(r, w.note);
    if (ROW_CODES.indexOf(w.code) >= 0) r.code = w.code;
    codeOf.set(r, w.code);
    rows.push(r);
  });
  
  const safe = mdNorm(profile.safe);
  if (profile.safeMode && safe && isTender(crop)) rows.forEach(r => {
    if (r.place !== "plant" || r.season !== "spring" || mdToDoy(r.from) >= mdToDoy(safe)) return;
    if (mdToDoy(safe) <= mdToDoy(r.to)) { r.orig = { from: r.from, to: r.to }; r.from = safe; r.sure = "calc"; addNote(r, "play it safe: not before " + mdFmt(safe)); }
    else addNote(r, "play it safe: " + mdFmt(safe) + " is after this window ends, so NC State's dates are kept");
  });
  
  rows.forEach(r => { applyChange(r, changes[r.key]); });
  
  if (info.indoors) {
    const w = m.weeks && Array.isArray(m.weeks.v) && m.weeks.v.length === 2 ? m.weeks : null;
    const wk = w ? w.v : (pack.seedlingWeeks || [6, 8]);
    const sure = !w || w.sure === "guess" ? "guess" : "calc";
    rows.filter(r => r.place === "plant" && (codeOf.get(r) === "T" || codeOf.get(r) === "B")).sort((a, b) => mdToDoy(a.from) - mdToDoy(b.from)).forEach(p => {
      const ir = { key: key("indoors", p.season), place: "indoors", season: p.season, act: "sow",
                   from: mdAdd(p.from, -7 * wk[1]), to: mdAdd(p.from, -7 * wk[0]), sure, src: w ? w.src : "NCS", feeds: p.key };
      ir.note = "sow " + wk[0] + "–" + wk[1] + " weeks before planting out on " + mdFmt(p.from) + (w ? (w.sure === "guess" ? " (weeks are a best guess)" : "") : " (the calendar's general 6–8 weeks; no figure for this crop)");
      if (info.indoorsOnly) ir.why = "NC State: grow these from transplants; don't seed them in the garden";
      if (p.orig) {                       
        const o = { from: mdAdd(p.orig.from, -7 * wk[1]), to: mdAdd(p.orig.from, -7 * wk[0]) };
        if (o.from !== ir.from || o.to !== ir.to) { ir.orig = o; addNote(ir, p.sure === "yours" ? "moved with your plant-out date" : "moved with play it safe"); }
      }
      setWraps(ir);
      ir.late = mdAdd(p.to, -7 * wk[0]);  
      rows.push(ir);
    });
  }
  
  rows.forEach(r => { if (r.place !== "indoors") return; applyChange(r, changes[r.key]); r.late = lateAtLeastTo(r); });
  return rows.sort(cmpRows);
}





function occ(r, y, wide) {
  const to = wide && mdNorm(r.late) ? r.late : r.to;
  const fd = mdToDoy(r.from), td = mdToDoy(to);
  if (isNaN(fd) || isNaN(td)) return null;
  const ey = fd > td ? y + 1 : y;
  const fm = +r.from.slice(0, 2), tm = +to.slice(0, 2);
  let tdd = +to.slice(3); if (tm === 2 && tdd === 28 && isLeap(ey)) tdd = 29;
  return { s: dayOf(y, fm, +r.from.slice(3)), e: dayOf(ey, tm, tdd) };
}
function occsNear(r, y, wide) { const o = []; for (let k = y - 2; k <= y + 1; k++) { const x = occ(r, k, wide); if (x) o.push(x); } return o; }
function occAt(r, day, y, wide) { return occsNear(r, y, wide).filter(o => o.s <= day && day <= o.e)[0] || null; }




function placeShown(place, has) {
  if (!has || typeof has !== "object") return true;
  if (place === "indoors") return !!has.shelf;
  if (place === "seed" || place === "plant") return true;
  if (place === "cover") return !!has.tunnel;
  return !!has[place] && has[place] !== "none";
}
function findCrop(packs, id) {
  for (let i = 0; i < packs.length; i++) {
    const p = packs[i]; if (!p) continue;
    const c = typeof p.byId === "function" ? p.byId(id) : (p.crops || []).filter(x => x.id === id)[0];
    if (c) return { crop: c, pack: p };
  }
  return null;
}
function seasonOn(pick, season) {
  if (season !== "spring" && season !== "fall") return true;   
  const s = pick.spring, f = pick.fall;
  if (s === undefined && f === undefined) return true;    
  return season === "spring" ? !!s : !!f;
}















const STATUS_RANK = { last:0, open:1, soon:2, later:3 };
const po = p => (PLACE_ORDER[p] === undefined ? 9 : PLACE_ORDER[p]);
function thisWeek(picks, pack, profile, changesByCrop, todayISO, opts) {
  opts = opts || {};
  const T = isoDay(todayISO);
  const out = { today: todayISO, items: [], missed: [], unknown: [] };
  if (isNaN(T)) { out.error = "today must be a real date, YYYY-MM-DD"; out.today = null; return out; }
  const Y = isoParse(todayISO).y;
  const packs = Array.isArray(pack) ? pack : [pack];
  changesByCrop = changesByCrop || {};
  Object.keys(picks || {}).sort().forEach(id => {
    const pick = picks[id];
    if (!pick || !pick.on) return;
    const found = findCrop(packs, id);
    if (!found) { out.unknown.push(id); return; }
    const crop = found.crop, cp = found.pack;
    const prof = profile || profileDefault(cp);
    const ch = changesByCrop[id] || {};
    let all = rowsFor(crop, cp, prof, ch);
    if (typeof opts.moreRows === "function") { const x = opts.moreRows(crop, cp, prof, ch); if (Array.isArray(x)) all = all.concat(x); }
    all = all.filter(r => placeShown(r.place, opts.has));
    const rows = all.filter(r => seasonOn(pick, r.season));
    const nextMd = r => mdAdd(r.to, 1);
    const succ = r => rows.filter(o => o !== r && o.place === r.place && o.from === nextMd(r))[0] || null;
    const pred = r => rows.filter(o => o !== r && o.place === r.place && nextMd(o) === r.from)[0] || null;
    const base = { crop: id, name: crop.name, emoji: crop.emoji || "" };
    rows.forEach(r => {
      const here = occAt(r, T, Y);
      if (here) {
        let end = here.e, cur = r, guard = 0;
        for (let n = succ(cur); n && guard < 12; n = succ(cur), guard++) { const o = occAt(n, end + 1, Y); if (!o) break; end = o.e; cur = n; }
        const left = end - T;
        out.items.push(Object.assign({}, base, { row: r, status: left <= 7 ? "last" : "open", daysLeft: left, start: dayIso(here.s), end: dayIso(end) }));
        return;
      }
      const wide = r.late ? occAt(r, T, Y, true) : null;
      if (wide) { out.items.push(Object.assign({}, base, { row: r, status: "later", daysLeft: wide.e - T, start: dayIso(wide.s), end: dayIso(wide.e) })); return; }
      const os = occsNear(r, Y);
      if (!pred(r)) {
        const up = os.filter(o => o.s > T && o.s - T <= 7)[0];
        if (up) { out.items.push(Object.assign({}, base, { row: r, status: "soon", daysUntil: up.s - T, start: dayIso(up.s), end: dayIso(up.e) })); return; }
      }
      if (!succ(r)) {
        const past = occsNear(r, Y, true).filter(o => o.e < T).sort((a, b) => b.e - a.e)[0];
        if (past && T - past.e <= 14) {
          let next = null;
          all.forEach(o => {
            occsNear(o, Y, true).concat([occ(o, Y + 2, true)]).forEach(x => {
              if (!x || x.e < T || (o === r && x.s === past.s)) return;
              const until = Math.max(0, x.s - T);
              if (!next || until < next.daysUntil || (until === next.daysUntil && po(o.place) < po(next.place)))
                next = { key: o.key, place: o.place, season: o.season, from: o.from, to: o.to, start: dayIso(x.s), daysUntil: until };
            });
          });
          out.missed.push(Object.assign({}, base, { row: r, daysAgo: T - past.e, ended: dayIso(past.e), next }));
        }
      }
    });
  });
  out.items.sort((a, b) => (STATUS_RANK[a.status] - STATUS_RANK[b.status])
    || ((a.status === "soon" ? a.daysUntil - b.daysUntil : a.daysLeft - b.daysLeft))
    || (po(a.row.place) - po(b.row.place)) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) || (a.row.key < b.row.key ? -1 : 1));
  out.missed.sort((a, b) => a.daysAgo - b.daysAgo || (a.name < b.name ? -1 : 1));
  return out;
}




const PLACE_WORDS = { indoors:"start indoors", seed:"sow outside", plant:"plant out" };
function lineFor(it) {
  const what = PLACE_WORDS[it.row.place] || ("plant in the " + it.row.place);
  const head = (it.emoji ? it.emoji + " " : "") + it.name + ": ";
  const endMd = it.end.slice(5), startMd = it.start.slice(5);
  if (it.status === "last") return it.daysLeft === 0 ? head + "last day to " + what
    : head + what + " by " + mdFmt(endMd) + " (" + it.daysLeft + (it.daysLeft === 1 ? " day" : " days") + " left)";
  if (it.status === "open") return head + what + " now, until " + mdFmt(endMd);
  return head + what + " from " + mdFmt(startMd) + (it.daysUntil === 1 ? " (tomorrow)" : " (in " + it.daysUntil + " days)");
}
function nowLines(week, opts) {
  if (!week || !Array.isArray(week.items)) {
    const a = Array.prototype.slice.call(arguments);
    week = thisWeek(a[0], a[1], a[2], a[3], a[4], a[5]); opts = a[6];
  }
  const max = Math.max(0, Math.min(3, (opts && opts.max !== undefined) ? opts.max : 3));
  return week.items.filter(it => it.status !== "later").slice(0, max).map(lineFor);
}

const API = {
  version: 1,
  profileDefault, startInfo, rowsFor, thisWeek, nowLines,
  placeShown,
  mdNorm, mdToDoy, doyToMd, mdAdd, mdFmt, isoDay, dayIso,
  PROFILES
};
if (typeof window !== "undefined") window.HA_GARDEN_START = API;
if (typeof module !== "undefined" && module.exports) module.exports = API;
})();

