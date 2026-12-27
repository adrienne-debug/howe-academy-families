



















































(function () {
"use strict";



const KINDS = [
  { k: "bed",        em: "🟩", t: "Raised bed",                          grow: true },
  { k: "rows",       em: "🟫", t: "In-ground rows",                      grow: true },
  { k: "container",  em: "🪣", t: "Containers or grow bags",             grow: true, many: true },
  { k: "herb",       em: "🌿", t: "Herb bed",                            grow: true, raise: true },
  { k: "trellis",    em: "🪜", t: "Trellis or arbor",                    grow: true },
  { k: "perennial",  em: "🌱", t: "Perennial bed (like asparagus)",      grow: true, raise: true },
  { k: "berry",      em: "🍓", t: "Berry patch",                         grow: true, raise: true },
  { k: "vines",      em: "🍇", t: "Vines (like grapes)",                 grow: true },
  { k: "trees",      em: "🍑", t: "Fruit or nut trees",                  grow: true },
  { k: "flowers",    em: "🌼", t: "Flower strip for bees",               grow: true, raise: true },
  { k: "greenhouse", em: "🏠", t: "Greenhouse or hoop house",            grow: true },
  { k: "cold-frame", em: "🧊", t: "Cold frame",                          grow: true },
  { k: "shelf",      em: "💡", t: "Seed-starting shelf indoors",         grow: true, indoor: true },
  { k: "compost",    em: "♻️", t: "Compost" },
  { k: "barrel",     em: "🛢", t: "Rain barrel" },
  { k: "potting",    em: "🧰", t: "Potting and tool spot" },
  { k: "fence",      em: "🚧", t: "Fence" }
];
const MULCH = [["bare", "Bare soil"], ["organic", "Straw, leaves or wood chips"], ["fabric", "Fabric or plastic"], ["living", "Living mulch (like clover)"]];
const WATER = [["hand", "By hand (hose or can)"], ["drip", "Drip line or soaker hose"], ["overhead", "Sprinkler"], ["none", "Rain only"]];
const MULCH_SHORT = { bare: "bare soil", organic: "straw or chip mulch", fabric: "fabric", living: "living mulch" };
const WATER_SHORT = { hand: "watered by hand", drip: "drip", overhead: "sprinkler", none: "rain only" };
const SID_RE = /^s-[a-z0-9]{4,24}$/;
const KEYS = ["name", "kind", "w", "l", "sqft", "count", "sun", "mulch", "water", "raised", "order", "ts", "hid", "x", "y", "turn"];   
const LIM = { side: 1000, sqft: 100000, count: 500, sun: 24, name: 40, order: 1000000, yard: 999 };
const HANDLERS = ["gdnSpcAdd", "gdnSpcEdit", "gdnSpcKind", "gdnSpcSave", "gdnSpcNo", "gdnSpcMove", "gdnSpcRemove", "gdnSpcSet", "gdnSec"];

function kindOf(k) { return KINDS.find(x => x.k === k) || null; }
function growing(s) { const K = s && kindOf(s.kind); return !!(K && K.grow); }
function isIso(s) { return /^\d{4}-\d\d-\d\d$/.test(String(s || "")); }
function isNum(v, lo, hi, step) { return typeof v === "number" && isFinite(v) && v >= lo && v <= hi && (!step || Math.abs(v / step - Math.round(v / step)) < 1e-6); }
function nameOk(v) { return typeof v === "string" && !!v.trim() && v.length <= LIM.name && v === v.trim() && !/[\u0000-\u001f<>]/.test(v); }
function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
function n1(v) { return String(Math.round(v * 10) / 10); }



function recOk(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return false;
  if (Object.keys(r).some(k => KEYS.indexOf(k) < 0 || r[k] === null || r[k] === undefined)) return false;
  const K = kindOf(r.kind);
  if (!K || !nameOk(r.name)) return false;
  const hasW = "w" in r, hasL = "l" in r, hasS = "sqft" in r;
  if (hasW !== hasL || (hasW && hasS)) return false;                       
  if (hasW && !(isNum(r.w, 0.1, LIM.side, 0.1) && isNum(r.l, 0.1, LIM.side, 0.1))) return false;
  if (hasS && !isNum(r.sqft, 0.1, LIM.sqft, 0.1)) return false;
  if ("count" in r && !(K.many && Number.isInteger(r.count) && r.count >= 1 && r.count <= LIM.count)) return false;
  if ("sun" in r && !(K.grow && !K.indoor && isNum(r.sun, 0, LIM.sun, 0.5))) return false;
  if ("mulch" in r && !MULCH.some(x => x[0] === r.mulch)) return false;
  if ("water" in r && !WATER.some(x => x[0] === r.water)) return false;
  if ("raised" in r && typeof r.raised !== "boolean") return false;
  if (!(Number.isInteger(r.order) && r.order >= 0 && r.order <= LIM.order)) return false;
  if (!(typeof r.ts === "number" && isFinite(r.ts) && r.ts > 0)) return false;
  if ("hid" in r && !isIso(r.hid)) return false;
  
  if (("x" in r) !== ("y" in r)) return false;
  if ("x" in r && !(Number.isInteger(r.x) && r.x >= 0 && r.x <= LIM.yard && Number.isInteger(r.y) && r.y >= 0 && r.y <= LIM.yard)) return false;
  if ("turn" in r && r.turn !== true) return false;
  return true;
}

function putOk(a, val, ctx) {
  ctx = ctx || {};
  if (!ctx.can || !Array.isArray(a) || a[0] !== "garden") return false;
  if (a[1] === "spaces" && a.length === 3) return SID_RE.test(a[2]) && (val === null || recOk(val));
  if (a[1] === "plantings" && a.length === 4 && a[3] === "space") {
    if (!((ctx.plantings || {})[a[2]])) return false;                         
    if (val === null) return true;
    if (typeof val !== "string" || !SID_RE.test(val)) return false;
    const s = (ctx.spaces || {})[val];
    return !!(s && typeof s === "object" && !s.hid && growing(s));
  }
  return false;
}


function list(spaces, withHidden) {   
  const S = spaces || {};
  return Object.keys(S).filter(sid => S[sid] && typeof S[sid] === "object" && kindOf(S[sid].kind) && (withHidden || !S[sid].hid))
    .map(sid => Object.assign({ sid }, S[sid]))
    .sort((a, b) => ((+a.order || 0) - (+b.order || 0)) || String(a.name).localeCompare(String(b.name)) || (a.sid < b.sid ? -1 : 1));
}
function nextOrder(spaces) { const S = spaces || {}; return Object.keys(S).reduce((m, k) => Math.max(m, (S[k] && Number.isInteger(S[k].order)) ? S[k].order + 1 : m), 0); }
function usedBy(plantings, sid) { const P = plantings || {}; return Object.keys(P).filter(pid => P[pid] && P[pid].space === sid); }
function inYear(plantings, sid, year) { const P = plantings || {}; return usedBy(P, sid).filter(pid => +P[pid].year === +year); }


function onCard(plantings, sid, year) {
  const P = plantings || {}, done = p => !!(p.did && p.did.done);
  return usedBy(P, sid).filter(pid => !done(P[pid]) || +P[pid].year === +year)
    .sort((a, b) => ((+P[a].year || 0) - (+P[b].year || 0)) || (a < b ? -1 : 1));
}
function area(s) {   
  if (!s) return 0;
  if (+s.sqft > 0) return +s.sqft;
  const a = (+s.w || 0) * (+s.l || 0);
  return a > 0 ? a : 0;
}
function sizeWords(s) {
  if (!s) return "";
  const K = kindOf(s.kind) || {}, one = +s.w > 0 && +s.l > 0 ? n1(+s.w) + " × " + n1(+s.l) + " ft" : +s.sqft > 0 ? n1(+s.sqft) + " sq ft" : "";
  if (K.many && +s.count > 0) return s.count + (s.count === 1 ? " container" : " containers") + (one ? ", " + one + (s.count === 1 ? "" : " each") : "");
  return one;
}
function detailWords(s) {   
  const K = kindOf(s && s.kind);
  if (!K) return "";
  const L = [K.t], sz = sizeWords(s);
  if (sz) L.push(sz);
  if (s.raised === true && K.raise) L.push("raised");
  if (typeof s.sun === "number") L.push(n1(s.sun) + " h sun");
  if (s.mulch) L.push(MULCH_SHORT[s.mulch] || "");
  if (s.water) L.push(WATER_SHORT[s.water] || "");
  return L.filter(Boolean).join(" · ");
}


function range(v) {
  const m = /^\s*(\d+(?:\.\d+)?)\s*(?:[–-]\s*(\d+(?:\.\d+)?))?\s*$/.exec(String(v == null ? "" : v));
  if (!m) return null;
  const a = +m[1], b = m[2] ? +m[2] : a;
  return a > 0 && b >= a ? [a, b] : null;
}



function spacingOf(c) {
  if (!c || typeof c !== "object") return null;
  const s = c.space || {}, rw = s.rows && s.rows.v != null ? range(s.rows.v) : null, sq = s.sqft && s.sqft.v != null ? range(s.sqft.v) : null;
  const more = o => { if (rw) o.rows = { lo: rw[0], hi: rw[1] }; if (sq) o.sqft = { lo: sq[0], hi: sq[1], sure: s.sqft.sure || "guess", src: s.sqft.src }; return o; };
  if (c.ncs && c.ncs.space) { const r = range(c.ncs.space); if (r) return more({ by: "in", lo: r[0], hi: r[1], sure: "ncs" }); }
  if (s.inRow && s.inRow.v != null) { const r = range(s.inRow.v); if (r) return more({ by: "in", lo: r[0], hi: r[1], sure: s.inRow.sure || "guess", src: s.inRow.src }); }
  if (sq) return { by: "sqft", lo: sq[0], hi: sq[1], sure: s.sqft.sure || "guess", src: s.sqft.src };
  return null;
}
const THICK = 6;   
function side(feet, f) { const k = Math.floor(feet / f + 1e-9); return k > 0 ? k : (feet >= f / 2 - 1e-9 ? 1 : 0); }
function inRows(s, inch, rowIn) {   
  const f = inch / 12, r = rowIn / 12;
  if (+s.w > 0 && +s.l > 0) {
    const sh = Math.min(+s.w, +s.l), lg = Math.max(+s.w, +s.l), k = Math.floor(sh / r + 1e-9) || (sh >= f / 2 - 1e-9 ? 1 : 0);
    return k * side(lg, f);
  }
  const A = area(s), n = Math.floor(A / (f * r) + 1e-9);
  return n > 0 ? n : (A >= f * f / 4 - 1e-9 ? 1 : 0);
}
function perOne(s, inch) {   
  const f = inch / 12;
  if (+s.w > 0 && +s.l > 0) return side(+s.w, f) * side(+s.l, f);
  const A = area(s), n = Math.floor(A / (f * f) + 1e-9);
  return n > 0 ? n : (A >= f * f / 4 - 1e-9 ? 1 : 0);
}

function fit(s, sp) {
  const K = kindOf(s && s.kind);
  if (!K || !K.grow) return { n: null, why: "notgrow", words: "Nothing is planted in this kind of space." };
  if (K.indoor) return { n: null, why: "shelf", words: "Seedlings sit close together on a shelf, so there's no plant count." };
  const A = area(s);
  if (!(A > 0)) return { n: null, why: "nosize", words: "Add this space's size to see how many plants fit." };
  if (!sp) return { n: null, why: "nospace", words: "There's no spacing for this crop, so there's no plant count." };
  const cnt = K.many && +s.count > 0 ? +s.count : 1, rg = (a, b) => a === b ? n1(a) : n1(a) + "–" + n1(b);
  let lo, hi, how;
  if (sp.by === "in" && !sp.rows && sp.lo < THICK && !sp.sqft) {   
    const pf = rg(12 / sp.hi, 12 / sp.lo), who = sp.sure === "ncs" ? "NC State gives" : sp.sure === "yours" ? "Your spacing is" : "This spacing is";
    return { n: null, why: "perfoot", sure: "calc", perFoot: [12 / sp.hi, 12 / sp.lo],
      words: "Sown in rows: about " + pf + " plants per foot of row. " + who + (sp.sure === "ncs" ? " the spacing along the row only" : " along the row only") + ", so no total is worked out.",
      because: "worked out from " + rg(sp.lo, sp.hi) + " inches between plants along the row" };
  }
  if (sp.by === "in" && !sp.rows && sp.lo < THICK && sp.sqft) sp = Object.assign({ by: "sqft" }, sp.sqft);   
  if (sp.by === "sqft") {
    lo = Math.floor(A * sp.lo + 1e-9) * cnt; hi = Math.floor(A * sp.hi + 1e-9) * cnt;
    how = rg(sp.lo, sp.hi) + " plants a square foot";
  } else if (sp.rows) {
    lo = inRows(s, sp.hi, sp.rows.hi) * cnt; hi = inRows(s, sp.lo, sp.rows.lo) * cnt;
    how = rg(sp.lo, sp.hi) + " inches apart in rows " + rg(sp.rows.lo, sp.rows.hi) + " inches apart";
  } else {
    lo = perOne(s, sp.hi) * cnt; hi = perOne(s, sp.lo) * cnt;
    how = rg(sp.lo, sp.hi) + " inches apart each way";
  }
  const because = "worked out from " + sizeWords(s) + ", plants " + how;
  if (hi <= 0) return { n: 0, lo: 0, hi: 0, sure: "calc", because, words: "Too small: each plant needs about " + n1(sp.by === "sqft" ? 1 / sp.hi : sp.lo) + (sp.by === "sqft" ? " sq ft" : " inches each way") + "." };
  const num = lo === hi ? String(hi) : lo + "–" + hi;
  return { n: hi, lo, hi, sure: "calc", because, words: "Up to about " + num + (hi === 1 ? " plant fits" : " plants fit") };
}
function fitShort(f) { return f && f.n > 0 ? "up to about " + (f.lo === f.hi ? f.hi : f.lo + "–" + f.hi) + " fit" : f && f.n === 0 ? "too small for one" : f && f.why === "perfoot" ? "about " + (n1(f.perFoot[0]) === n1(f.perFoot[1]) ? n1(f.perFoot[0]) : n1(f.perFoot[0]) + "–" + n1(f.perFoot[1])) + " per foot of row" : f && f.why === "nospace" ? "no spacing to count from" : ""; }


function squares(s, c) {
  const K = kindOf(s && s.kind), I = v => Number.isInteger(v) && v >= 0;
  if (!K || !K.grow || K.indoor || K.many || !(+s.w > 0 && +s.l > 0) || !c || ![c.x, c.y, c.w, c.h].every(I) || !c.w || !c.h) return null;
  if (c.x + c.w > Math.ceil(s.w - 1e-9) || c.y + c.h > Math.ceil(s.l - 1e-9)) return null;
  return s.turn === true ? { w: c.h, h: c.w } : { w: c.w, h: c.h };
}
function cellsFit(c, sp) { return fit({ kind: "bed", w: c.w, l: c.h }, sp); }   
function squaresWords(s, c, sp) {   
  const q = squares(s, c); if (!q) return "";
  const f = cellsFit(c, sp), w = fitShort(f);
  return q.w + " × " + q.h + " ft" + (f.why === "perfoot" ? " (a row)" : "") + (w ? " — " + w : "");
}
function plantFit(s, p, c) { const sp = spacingOf(c), q = squares(s, p && p.cells); return { q, sp, f: q ? cellsFit(p.cells, sp) : fit(s, sp) }; }
function counted(f) { return !!f && (f.n > 0 || f.why === "perfoot"); }   


function numIn(v) {   
  const t = String(v == null ? "" : v).trim().replace(",", ".");
  if (!t) return "";
  return /^\d+(\.\d+)?$/.test(t) ? +t : NaN;
}


function fromForm(v, base, at) {
  v = v || {}; at = at || {};
  const K = kindOf(v.kind), name = String(v.name || "").trim().replace(/[\u0000-\u001f<>]/g, "").slice(0, LIM.name).trim();
  if (!name) return { err: "Give the space a name, like Bed 1 or Patio pots." };
  if (!K) return { err: "Pick what kind of space it is." };
  const rec = { name, kind: K.k };
  if (K.grow) {
    const w = numIn(v.w), l = numIn(v.l), sq = numIn(v.sqft);
    if ([w, l, sq].some(x => x !== "" && isNaN(x))) return { err: "Sizes are numbers of feet, like 4 or 3.5." };
    if ((w === "") !== (l === "")) return { err: "Give both the width and the length, in feet." };
    if (w !== "" && sq !== "") return { err: "Use width and length, or square feet — not both." };
    if (w !== "") {
      if (!(w >= 0.1 && w <= LIM.side && l >= 0.1 && l <= LIM.side)) return { err: "Width and length: between 0.1 and " + LIM.side + " feet." };
      rec.w = +n1(w); rec.l = +n1(l);
    } else if (sq !== "") {
      if (!(sq >= 0.1 && sq <= LIM.sqft)) return { err: "Square feet: between 0.1 and " + LIM.sqft + "." };
      rec.sqft = +n1(sq);
    }
    if (K.many) {
      const c = numIn(v.count);
      if (c !== "") { if (!(Number.isInteger(c) && c >= 1 && c <= LIM.count)) return { err: "How many containers: a whole number from 1 to " + LIM.count + "." }; rec.count = c; }
    }
    if (!K.indoor) {
      const s = numIn(v.sun);
      if (s !== "") { if (!(s >= 0 && s <= LIM.sun)) return { err: "Hours of sun: from 0 to 24." }; rec.sun = Math.round(s * 2) / 2; }
      if (MULCH.some(x => x[0] === v.mulch)) rec.mulch = v.mulch;
      if (WATER.some(x => x[0] === v.water)) rec.water = v.water;
      if (K.raise && v.raised === true) rec.raised = true;
    }
  }
  rec.order = base && Number.isInteger(base.order) ? base.order : (Number.isInteger(at.order) ? at.order : 0);
  rec.ts = typeof at.ts === "number" && at.ts > 0 ? at.ts : (base && base.ts) || 1;
  if (base && Number.isInteger(base.x) && Number.isInteger(base.y)) { rec.x = base.x; rec.y = base.y; if (base.turn === true) rec.turn = true; }   
  return recOk(rec) ? { rec } : { err: "Something in that doesn't look right — check the numbers." };
}

function removePlan(spaces, plantings, sid, today) {
  const s = (spaces || {})[sid];
  if (!s || !SID_RE.test(sid) || !isIso(today)) return null;
  const n = usedBy(plantings, sid).length, keep = clone(s), path = "garden/spaces/" + sid;
  delete keep.hid;
  if (n) return { path, val: Object.assign(clone(s), { hid: today }), keep, hide: true, n, text: "Put away " + s.name + " — " + (n === 1 ? "its planting keeps" : "its " + n + " plantings keep") + " its name." };
  return { path, val: null, keep, hide: false, n: 0, text: "🗑 Removed " + s.name + "." };
}

function move(spaces, sid, dir) {
  const L = list(spaces), i = L.findIndex(x => x.sid === sid), j = i + (dir < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= L.length) return [];
  const a = L[i], b = L[j], rec = x => { const r = Object.assign({}, x); delete r.sid; return r; };
  let oa = b.order, ob = a.order;
  if (oa === ob) { if (dir < 0) { oa = Math.max(0, a.order - 1); ob = oa + 1; } else { ob = Math.max(0, a.order); oa = ob + 1; } }
  return [{ path: "garden/spaces/" + a.sid, val: Object.assign(rec(a), { order: oa }) }, { path: "garden/spaces/" + b.sid, val: Object.assign(rec(b), { order: ob }) }];
}



function cropLabel(ctx, id) { const c = ctx.crop ? ctx.crop(id) : null; return c ? (c.emoji ? c.emoji + " " : "") + c.name : "A crop"; }
function opts(L, cur, blank) { return (blank ? '<option value="">' + blank + '</option>' : "") + L.map(([v, t]) => '<option value="' + v + '"' + (v === cur ? " selected" : "") + ">" + t + "</option>").join(""); }
function formHTML(ctx, base) {
  const e = ctx.esc, F = ctx.form || {}, d = F.draft || base || {}, K = kindOf(F.kind || d.kind) || KINDS[0];
  const box = (id, label, val, w, more) => '<label style="display:inline-block;margin:0 6px 0 0">' + label + ' <input class="gdn-in" id="' + id + '" inputmode="decimal" maxlength="7" style="width:' + (w || 5) + 'em" value="' + e(val == null ? "" : val) + '"' + (more || "") + "></label>";
  let h = '<div class="gdn-form"><label>Name <input class="gdn-in wide" id="gdn-spn" maxlength="' + LIM.name + '" placeholder="Like Bed 1, Back rows, Patio pots" value="' + e(d.name || "") + '"></label>';
  h += '<label>Kind <select class="gdn-in" id="gdn-spk" onchange="gdnSpcKind(this.value)">' + KINDS.map(x => '<option value="' + x.k + '"' + (x.k === K.k ? " selected" : "") + ">" + x.em + " " + e(x.t) + "</option>").join("") + "</select></label>";
  if (K.grow) {
    h += '<div style="margin:6px 0 2px;font-weight:700">' + (K.many ? "Size of one container" : "Size") + ' <span class="gdn-note" style="font-weight:600">(feet; leave empty if you don\'t know)</span></div>'
      + '<div class="gdn-pick">' + box("gdn-spw", "Width", d.w) + box("gdn-spl", "× length", d.l) + "<span>or</span>" + box("gdn-sps", "square feet", d.sqft, 5.5) + "</div>";
    if (K.many) h += '<div class="gdn-pick">' + box("gdn-spc", "How many containers", d.count, 4, ' inputmode="numeric"') + "</div>";
    if (!K.indoor) {
      h += '<div class="gdn-pick">' + box("gdn-spu", "Hours of sun on a summer day", d.sun, 4) + "</div>";
      h += '<label>Mulch <select class="gdn-in" id="gdn-spm">' + opts(MULCH, d.mulch, "Not set") + "</select></label>";
      h += '<label>Watering <select class="gdn-in" id="gdn-spa">' + opts(WATER, d.water, "Not set") + "</select></label>";
      if (K.raise) h += '<label class="gdn-tick"><input type="checkbox" id="gdn-spr"' + (d.raised === true ? " checked" : "") + "><span>Raised up (built-up soil or a frame)</span></label>";
    }
  }
  if (ctx.msg) h += '<div class="gdn-msg">' + e(ctx.msg) + "</div>";
  return h + '<div class="gdn-btns"><button class="gdn-btn main" onclick="gdnSpcSave()">Save</button><button class="gdn-btn" onclick="gdnSpcNo()">Cancel</button></div></div>';
}
function listHTML(ctx) {
  const e = ctx.esc, q = ctx.q, F = ctx.form, L = list(ctx.spaces), P = ctx.plantings || {}, calc = ctx.badge ? ctx.badge("calc") : "";
  let h = '<div class="gdn-h3">🧺 Spaces</div><div class="gdn-sub">Your beds, rows, pots and other garden spots. Give a planting a space and you\'ll see about how many plants fit: the most that fit with plants the crop\'s spacing apart every way. Wider rows or paths hold fewer. Crops sown thickly in rows show plants per foot of row instead.</div>';
  if (ctx.top) h += ctx.top;   
  if (!L.length && !(F && F.sid === "new")) h += '<div class="gdn-empty">No spaces yet. Add each bed, row, group of pots or other spot you grow in — only a name is needed.</div>';
  L.forEach((s, i) => {
    const K = kindOf(s.kind);
    if (F && F.sid === s.sid) { h += '<div class="gdn-line">' + formHTML(ctx, s) + "</div>"; return; }
    h += '<div class="gdn-line"><div class="gdn-lt"><b>' + K.em + " " + e(s.name) + '</b></div><div class="gdn-note">' + e(detailWords(s)) + "</div>";
    if (K.grow) {
      const Y = onCard(P, s.sid, ctx.year);
      if (!Y.length) h += '<div class="gdn-note">Nothing in it.</div>';
      else {
        let any = false;
        const parts = Y.map(pid => { const F = plantFit(s, P[pid], ctx.crop ? ctx.crop(P[pid].crop) : null), w = F.q ? squaresWords(s, P[pid].cells, F.sp) : fitShort(F.f);
          if (counted(F.f)) any = true;   
          const yr = +P[pid].year && +P[pid].year !== +ctx.year ? " — " + (+P[pid].year) : "";
          return e(cropLabel(ctx, P[pid].crop)) + yr + (P[pid].did && P[pid].did.done ? " (finished)" : "") + (w ? " — " + e(w) : ""); });
        h += '<div class="gdn-rw" style="margin-top:4px"><b>In it:</b> ' + parts.join(" · ") + (any ? " " + calc : "") + "</div>";
        if (!(area(s) > 0) && !K.indoor) h += '<div class="gdn-note">Add its size to see how many plants fit.</div>';
      }
      if (ctx.more) h += ctx.more(s.sid) || "";   
    }
    if (ctx.can) h += '<div class="gdn-btns"><button class="gdn-btn sm" onclick="gdnSpcEdit(' + q(s.sid) + ')">✏️ Change</button>'
      + (i > 0 ? '<button class="gdn-btn sm" aria-label="Move up" onclick="gdnSpcMove(' + q(s.sid) + ',-1)">▲</button>' : "")
      + (i < L.length - 1 ? '<button class="gdn-btn sm" aria-label="Move down" onclick="gdnSpcMove(' + q(s.sid) + ',1)">▼</button>' : "")
      + '<button class="gdn-btn sm" onclick="gdnSpcRemove(' + q(s.sid) + ')">🗑 Remove</button></div>';
    h += "</div>";
  });
  if (ctx.can) h += F && F.sid === "new" ? '<div class="gdn-line">' + formHTML(ctx, null) + "</div>" : '<button class="gdn-btn" onclick="gdnSpcAdd()">＋ Add a space</button>';
  return h;
}

function whereHTML(ctx, pid) {
  const e = ctx.esc, q = ctx.q, P = ctx.plantings || {}, p = P[pid];
  if (!p) return "";
  const S = ctx.spaces || {}, L = list(S).filter(growing), cur = p.space && S[p.space] ? Object.assign({ sid: p.space }, S[p.space]) : null;
  let h = '<div class="gdn-set"><div class="gdn-sl"><b>📍 Where it grows</b></div>';
  if (!L.length && !cur) return h + '</div><div class="gdn-sub">' + (p.space ? "Its space was removed. " : "") + (ctx.can ? 'Add your beds and pots under <button class="gdn-lnk" onclick="gdnSec(\'mine\')">⚙ My garden</button>, then pick one here.' : "No spaces yet.") + "</div>";
  const nm = s => (kindOf(s.kind) || {}).em + " " + s.name + (s.hid ? " (put away)" : "");
  if (ctx.can) {
    h += '<select class="gdn-in" onchange="gdnSpcSet(' + q(pid) + ',this.value)"><option value="">Not set</option>'
      + (cur && (cur.hid || !growing(cur)) ? '<option value="' + e(cur.sid) + '" selected>' + e(nm(cur)) + "</option>" : "")
      + L.map(s => '<option value="' + e(s.sid) + '"' + (cur && cur.sid === s.sid ? " selected" : "") + ">" + e(nm(s)) + "</option>").join("") + "</select>";
  } else h += "<span>" + e(cur ? nm(cur) : "Not set") + "</span>";
  h += "</div>";
  if (p.space && !cur) h += '<div class="gdn-note">Its space was removed.</div>';
  if (cur) {
    const F = plantFit(cur, p, ctx.crop ? ctx.crop(p.crop) : null), f = F.f;
    const b = ctx.badge ? ctx.badge("calc") : "";
    if (F.q) h += '<div class="gdn-note">On the map: ' + e(squaresWords(cur, p.cells, F.sp)) + " of " + e(cur.name) + (counted(f) ? " " + b : "") + (f.because ? " — " + e(f.because) : "") + ".</div>";   
    else h += '<div class="gdn-note">' + (f.n != null ? e(f.words) + " in " + e(cur.name) + " " + b + " — " + e(f.because) + "." : f.why === "perfoot" ? e(f.words) + " " + b : e(f.words)) + "</div>";
  }
  return h;
}
function whereWord(ctx, pid) {   
  const p = (ctx.plantings || {})[pid], s = p && p.space ? (ctx.spaces || {})[p.space] : null;
  return s ? "in " + s.name + (s.hid ? " (put away)" : "") : "";
}

const API = { version: 1, KINDS, MULCH, WATER, SID_RE, KEYS, LIM, HANDLERS,
  kindOf, growing, recOk, putOk, list, nextOrder, usedBy, inYear, onCard, area, sizeWords, detailWords,
  range, spacingOf, fit, fitShort, squares, cellsFit, squaresWords, fromForm, removePlan, move, formHTML, listHTML, whereHTML, whereWord };
if (typeof window !== "undefined") window.HA_GARDEN_SPACES = API;
if (typeof module !== "undefined" && module.exports) module.exports = API;
})();

