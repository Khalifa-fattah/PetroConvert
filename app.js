"use strict";
/* ============================================================
   PetroConvert - واجهة التطبيق
   الأقسام: أدوات مساعدة | التخزين | القوائم والحوارات | المحول | الوحدات | المعاملات | الحاسبات | التنقل
   ============================================================ */

/* ---------- أدوات مساعدة ---------- */
const $ = id => document.getElementById(id);
const SVG_NS = "http://www.w3.org/2000/svg";

function icon(d) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", d);
  svg.append(path);
  return svg;
}
const ICON_CHEV = "M6 9l6 6 6-6";
const ICON_CHECK = "M5 12.5l4.5 4.5L19 7.5";

/* إنشاء عناصر DOM بأمان (بدون innerHTML) */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(kid));
  }
  return el;
}

/* قراءة رقم مع دعم الأرقام العربية والفاصلة العشرية */
function parseNum(raw) {
  if (raw == null) return NaN;
  let s = String(raw).trim();
  if (!s) return NaN;
  s = s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0)
       .replace(/[٬\s]/g, "").replace(/٫/g, ".").replace(/[−–]/g, "-");
  // 1,000 و 1,234,567.5 فواصل آلاف، أما 1,5 و 0,125 ففاصلة عشرية
  s = /^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? Number(s) : NaN;
}
/* عزل الأرقام مع الدرجات (60°F) كي لا ينعكس ترتيبها داخل النص العربي */
// كل مقطع لاتيني/رقمي (مثل °API أو 8.337 ppg) يُعزل ليُقرأ من اليسار إلى اليمين
const LTR_RUN = /[°µ−]?[A-Za-z0-9](?:[A-Za-z0-9°µ²³⁻⁶₂·\/.,%\-]| (?=[A-Za-z0-9°µ−])| [=≈×] (?=[A-Za-z0-9°µ−]))*(?<![.,\- ])/g;
const bidi = s => s.replace(LTR_RUN, "\u2066$&\u2069");
const plainNum = n => String(Number(n.toPrecision(10)));
const finite = Number.isFinite;

/* ---------- التخزين المحلي (آمن عند الحجب) ---------- */
const Store = {
  key: "petroconvert.v2",
  data: { phase: {}, gas: { p: "14.696", t: "60", z: "" }, theme: null, cat: "volume", precision: 4, units: {}, recents: [], favs: [], calc: "gauge", calcState: {} },
  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(this.key) || "null");
      if (raw && typeof raw === "object") Object.assign(this.data, raw);
    } catch (e) { /* التخزين غير متاح */ }
    if (!Engine.catById(this.data.cat)) this.data.cat = "volume";
    if (![2, 4, 6, 8, 10, 12].includes(this.data.precision)) this.data.precision = 4;
    if (!Array.isArray(this.data.recents)) this.data.recents = [];
    if (!this.data.phase || typeof this.data.phase !== "object") this.data.phase = {};
    if (!this.data.gas || typeof this.data.gas !== "object") this.data.gas = { p: "14.696", t: "60", z: "" };
    delete this.data.showFormula;
    if (!Array.isArray(this.data.favs)) this.data.favs = [];
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { /* تجاهل */ } }
};

/* ---------- رسائل Toast ---------- */
function toast(message, type) {
  const t = $("toast");
  t.textContent = message;
  t.className = "show" + (type ? " " + type : "");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.className = ""; }, 2300);
}

/* ============================================================
   القوائم المنسدلة والحوارات (بنفس تصميم الموقع)
   ============================================================ */
const Sheet = (() => {
  const ov = $("overlay"), sheet = $("sheet"), titleEl = $("sheetTitle"), body = $("sheetBody"),
        search = $("sheetSearch"), actions = $("sheetActions");
  let opener = null;

  function open(title, asDialog) {
    opener = document.activeElement;
    titleEl.textContent = title;
    sheet.classList.toggle("is-dialog", !!asDialog);
    ov.classList.toggle("center", !!asDialog);
    ov.hidden = false;
    document.body.classList.add("lock");
    sheet.scrollTop = 0;
  }
  function close() {
    if (ov.hidden) return;
    ov.hidden = true;
    document.body.classList.remove("lock");
    search.hidden = true; search.value = ""; search.oninput = null;
    actions.hidden = true; actions.replaceChildren(); body.replaceChildren();
    if (opener && document.contains(opener) && opener.focus) opener.focus();
    opener = null;
  }

  /* قائمة اختيار: items = [{value,label,chip?,mono?,group?,keywords?}] */
  function pick({ title, items, selected, searchable, onPick }) {
    open(title, false);
    body.setAttribute("role", "listbox");
    search.hidden = !searchable;
    const render = q => {
      const query = (q || "").trim().toLowerCase();
      body.replaceChildren();
      let lastGroup = null, count = 0, selectedEl = null;
      for (const it of items) {
        if (query && !`${it.label} ${it.keywords || ""}`.toLowerCase().includes(query)) continue;
        if (it.group && it.group !== lastGroup) { body.append(h("div", { class: "opt-group", text: it.group })); lastGroup = it.group; }
        const isSel = it.value === selected;
        const btn = h("button", { type: "button", class: "opt", role: "option", "aria-selected": isSel ? "true" : "false",
          onclick: () => { close(); onPick(it.value); } },
          it.chip ? h("span", { class: "cat-chip", text: it.chip }) : null,
          h("span", { class: "o-label" + (it.mono ? " o-sym" : ""), text: it.label }),
          icon(ICON_CHECK));
        btn.lastChild.classList.add("o-check");
        if (isSel) selectedEl = btn;
        body.append(btn); count++;
      }
      if (!count) body.append(h("div", { class: "opt-empty", text: "لا توجد نتائج مطابقة" }));
      return selectedEl;
    };
    const sel = render("");
    search.oninput = () => render(search.value);
    (sel || sheet).scrollIntoView?.({ block: "center" });
    sheet.focus({ preventScroll: true });
  }

  /* حوار رسالة/تأكيد: actions = [{label, primary?, danger?, cb?}] */
  function dialog({ title, message, buttons }) {
    open(title, true);
    body.removeAttribute("role");
    body.replaceChildren(h("p", { class: "dlg-text", text: message }));
    actions.replaceChildren(...buttons.map(b => h("button", {
      type: "button", class: b.primary ? "primary-btn" + (b.danger ? " danger" : "") : "ghost-btn", text: b.label,
      onclick: () => { close(); if (b.cb) b.cb(); } })));
    actions.hidden = false;
    sheet.focus({ preventScroll: true });
  }

  ov.addEventListener("click", e => { if (e.target === ov) close(); });
  $("sheetClose").addEventListener("click", close);
  document.addEventListener("keydown", e => {
    if (ov.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); close(); }
    if (e.key === "Tab") {           // إبقاء التركيز داخل النافذة
      const f = [...sheet.querySelectorAll("button:not([hidden]),input:not([hidden])")].filter(x => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  return { pick, dialog, close };
})();

function setSelectBtn(btn, text, chip) {
  btn.replaceChildren(
    h("span", { class: "sb-main" }, chip ? h("span", { class: "cat-chip", text: chip }) : null, h("span", { class: "sb-text", text })),
    icon(ICON_CHEV));
}
const groupName = id => GROUPS.find(g => g.id === id)?.name || "";
function categoryItems(withAll) {
  const items = CATEGORIES.map(c => ({ value: c.id, label: c.name, chip: c.sym, group: groupName(c.group), keywords: c.units.map(x => x.s).join(" ") }));
  return withAll ? [{ value: "all", label: "كل التصنيفات", chip: "الكل" }, ...items] : items;
}
const unitItems = cat => Engine.convertible(cat).map(x => ({ value: x.s, label: x.s, mono: true, keywords: `${x.en} ${x.ar}` }));
const PRECISIONS = [2, 4, 6, 8, 10, 12];
function pickPrecision(onChange) {
  Sheet.pick({ title: "عدد الخانات العشرية", selected: Store.data.precision,
    items: PRECISIONS.map(p => ({ value: p, label: String(p), mono: true })),
    onPick: v => { Store.data.precision = v; Store.save(); onChange(); } });
}

/* ============================================================
   المحول
   ============================================================ */
const S = { cat: null, phase: null, from: "", to: "" };
let recentTimer = null;
let userActed = false;   // لا نسجل القيمة الافتراضية في آخر التحويلات

/* تصنيف المحول حسب نوع المائع (null = لا يختلف بين الزيت والغاز) */
function converterCat(id, phase) {
  if (!PHASES[id]) return Engine.catById(id) || CATEGORIES[0];
  if (id === "density" && phase === "gas") {
    const g = Store.data.gas;
    return Engine.gasDensityCat(parseNum(g.p), parseNum(g.t), String(g.z).trim() ? parseNum(g.z) : undefined);
  }
  return PHASES[id][phase];
}
/* اختيار النوع الذي يحتوي الوحدتين (للفتح من المعاملات والوحدات والمحفوظات) */
function phaseFor(id, from, to, wanted) {
  if (!PHASES[id]) return null;
  if (wanted) return wanted;
  const has = p => [from, to].every(s => !s || Engine.unitOf(converterCat(id, p), s));
  const current = Store.data.phase[id] || "oil";
  return has(current) ? current : (["oil", "gas"].find(has) || "oil");
}
const unitsKey = () => (S.phase === "gas" ? `${S.cat.id}:gas` : S.cat.id);

function selectCategory(id, opts = {}) {
  const catId = Engine.catById(id) ? id : CATEGORIES[0].id;
  S.phase = phaseFor(catId, opts.from, opts.to, opts.phase);
  if (S.phase) Store.data.phase[catId] = S.phase;
  S.cat = converterCat(catId, S.phase);
  const list = Engine.convertible(S.cat).map(x => x.s);
  const saved = Store.data.units[unitsKey()] || {};
  const pick = (want, fallback) => (list.includes(want) ? want : fallback);
  S.from = pick(opts.from || saved.from, pick(S.cat.def[0], list[0]));
  S.to = pick(opts.to || saved.to, pick(S.cat.def[1], list[1] || list[0]));
  if (opts.from && opts.to === undefined && S.to === S.from) S.to = list.find(x => x !== S.from) || S.to;
  if (opts.value !== undefined) $("inputValue").value = opts.value;
  Store.data.cat = S.cat.id;
  setSelectBtn($("catBtn"), S.cat.name, S.cat.sym);
  showNote(0);
  updateConverter();
}

/* ---------- بطاقة الملاحظات: الأولى خاصة بالتصنيف ثم الملاحظات العامة ---------- */
let noteIndex = 0, noteTimer = null;
function showNote(i) {
  const list = [{ t: S.cat.note, f: S.cat.f }, ...NOTES];
  noteIndex = (i + list.length) % list.length;
  const note = list[noteIndex];
  $("categoryNote").textContent = bidi(note.t);
  showFormula($("noteFormula"), note.f || "");
  $("noteFormula").hidden = !note.f;
  $("noteCount").textContent = `${noteIndex + 1} / ${list.length}`;
  const slide = $("noteSlide");                  // إعادة تشغيل حركة الظهور
  slide.classList.remove("note-in"); void slide.offsetWidth; slide.classList.add("note-in");
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => showNote(noteIndex + 1), 60000);
}
function initNotes() {
  const box = $("noteBox");
  let start = null;
  box.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") showNote(noteIndex + 1);
    if (e.key === "ArrowRight") showNote(noteIndex - 1);
  });
  box.addEventListener("pointerdown", e => { start = { x: e.clientX, y: e.clientY }; });
  box.addEventListener("pointercancel", () => { start = null; });
  box.addEventListener("pointerup", e => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    start = null;
    // الواجهة من اليمين لليسار: السحب لليمين = التالية
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) showNote(noteIndex + (dx > 0 ? 1 : -1));
  });
}

function updateConverter() {
  const digits = Store.data.precision;
  const value = parseNum($("inputValue").value);
  setSelectBtn($("fromBtn"), S.from);
  setSelectBtn($("toBtn"), S.to);
  setSelectBtn($("precBtn"), String(digits));
  $("resultUnit").textContent = S.to;
  $("phaseCard").hidden = !S.phase;
  document.querySelectorAll("[data-phase]").forEach(b => b.setAttribute("aria-checked", b.dataset.phase === S.phase ? "true" : "false"));
  $("gasConds").hidden = !S.cat.gas;
  const warn = $("convWarn");
  const raw = $("inputValue").value.trim();
  if (!finite(value)) {
    $("resultValue").textContent = "—";
    $("resultEquation").textContent = raw ? "أدخل قيمة رقمية صحيحة" : "";
    warn.hidden = !raw; warn.textContent = raw ? "القيمة المدخلة ليست رقماً صحيحاً." : "";
  } else {
    const result = Engine.convert(S.cat, value, S.from, S.to);
    $("resultValue").textContent = Engine.fmt(result, digits);
    $("resultEquation").textContent = `${Engine.fmt(value, digits)} ${S.from} = ${Engine.fmt(result, Math.min(12, digits + 2))} ${S.to}`;
    const w = Engine.sanityWarning(S.cat, value, S.from) || (!finite(result) ? "تعذر حساب النتيجة لهذه القيمة." : null);
    warn.hidden = !w; warn.textContent = w || "";
  }
  renderFormula(value);
  if (S.cat.gas) {
    const w = gasWarning(value);
    if (w) { warn.hidden = false; warn.textContent = w; }
  }
  const fav = isFav(S.cat.id, S.from, S.to, S.phase);
  $("favBtn").setAttribute("aria-pressed", fav ? "true" : "false");
  $("favBtn").setAttribute("aria-label", fav ? "إزالة من المفضلة" : "إضافة إلى المفضلة");
  Store.data.units[unitsKey()] = { from: S.from, to: S.to };
  Store.save();
  clearTimeout(recentTimer);
  if (userActed && finite(value)) recentTimer = setTimeout(() => pushRecent(value), 1500);
}

/* عرض المعادلة مع رسم القسمة على شكل بسط ومقام */
function formulaNodes(text) {
  const tokens = [];
  let depth = 0, cur = "";
  for (const ch of text) {                       // تقسيم بالمسافات مع إبقاء الأقواس قطعة واحدة
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === " " && !depth) { tokens.push(cur); cur = ""; } else cur += ch;
  }
  tokens.push(cur);
  const bare = t => (t.length === 1 && /^\(.*\)$/.test(t[0]) ? t[0].slice(1, -1) : t.join(" "));
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] !== "÷" && tokens[i] !== "/") { out.push(tokens[i]); continue; }
    const num = [out.pop()];
    while (out[out.length - 1] === "×") num.unshift(out.splice(-2, 1)[0], out.pop());
    out.push({ num: bare(num), den: bare([tokens[++i]]) });
  }
  return out.map(t => typeof t === "string" ? h("span", { text: t })
    : h("span", { class: "frac" }, h("span", { class: "frac-num", text: t.num }), h("span", { class: "sr-only", text: " ÷ " }), h("span", { text: t.den })));
}
function showFormula(el, text) {
  el.classList.add("formula");
  el.setAttribute("dir", "ltr");               // المعادلة تُقرأ دائماً من اليسار إلى اليمين
  el.replaceChildren(...formulaNodes(text));
}

function renderFormula(value) {
  $("formulaCard").hidden = false;
  // الناتج في آخر المعادلة: "المدخل ... = الناتج"
  const [lhs, rhs] = Engine.formula(S.cat, S.from, S.to).split(" = ");
  showFormula($("resultFormula"), `${rhs} = ${lhs}`);
  const sub = $("formulaSub");
  let text = "";
  if (S.cat.gas && (S.from === "γg" || S.to === "γg") && finite(value)) {
    const g = S.cat.gas;
    const z = g.zFor(S.from === "γg" ? value : Engine.convert(S.cat, value, S.from, S.to));
    if (finite(z) && finite(g.pPsia) && finite(g.tR))
      text = `P = ${Engine.fmt(g.pPsia, 3)} psia ، T = ${Engine.fmt(g.tR, 2)} °R ، Z = ${Engine.fmt(z, 4)}`;
  }
  sub.textContent = text;
  sub.hidden = !text;
}
function gasWarning(value) {
  const g = S.cat.gas;
  if (!(g.pPsia > 0)) return "أدخل ضغطاً مطلقاً أكبر من الصفر (psia).";
  if (!(g.tR > 0)) return "أدخل درجة حرارة صحيحة (°F).";
  if (g.zManual !== undefined && !(g.zManual > 0)) return "معامل Z يجب أن يكون أكبر من الصفر (أو اتركه فارغاً).";
  if (!finite(value)) return null;
  if (value <= 0) return "الكثافة يجب أن تكون أكبر من الصفر.";
  const gamma = S.from === "γg" ? value : Engine.convert(S.cat, value, S.from, "γg");
  if (g.zManual === undefined) {
    if (!(gamma >= 0.55 && gamma <= 1.7)) return "تقدير Z التلقائي يعمل فقط لغاز γg بين 0.55 و1.7. أدخل Z يدوياً.";
    const r = Engine.zFactor(g.pPsia, g.tR, gamma);
    if (r.tpr < 1.2 || r.tpr > 3 || r.ppr > 30) return "الظروف خارج المدى المعتمد لتقدير Z، فالنتيجة تقريبية.";
  }
  return null;
}

function pushRecent(value) {
  const item = { cat: S.cat.id, phase: S.phase, from: S.from, to: S.to, value: plainNum(value) };
  const list = Store.data.recents.filter(r => !(r.cat === item.cat && r.phase === item.phase && r.from === item.from && r.to === item.to && r.value === item.value));
  list.unshift(item);
  Store.data.recents = list.slice(0, 8);
  Store.save();
  renderSaved();
}
const sameFav = (f, cat, from, to, phase) => f.cat === cat && f.from === from && f.to === to && (f.phase || "oil") === (phase || "oil");
const isFav = (cat, from, to, phase) => Store.data.favs.some(f => sameFav(f, cat, from, to, phase));
function toggleFav() {
  if (isFav(S.cat.id, S.from, S.to, S.phase)) {
    Store.data.favs = Store.data.favs.filter(f => !sameFav(f, S.cat.id, S.from, S.to, S.phase));
    toast("أُزيل من المفضلة");
  } else {
    Store.data.favs.unshift({ cat: S.cat.id, phase: S.phase, from: S.from, to: S.to });
    Store.data.favs = Store.data.favs.slice(0, 30);
    toast("أُضيف إلى المفضلة", "ok");
  }
  Store.save(); updateConverter(); renderSaved();
}

let savedTab = "recent";
function renderSaved() {
  const isRecent = savedTab === "recent";
  $("tabRecent").setAttribute("aria-selected", isRecent);
  $("tabFav").setAttribute("aria-selected", !isRecent);
  const list = isRecent ? Store.data.recents : Store.data.favs;
  const box = $("savedList");
  box.replaceChildren();
  if (!list.length) {
    box.append(h("p", { class: "empty", text: isRecent ? "لا توجد تحويلات سابقة بعد." : "لم تضف أي تحويل إلى المفضلة. اضغط ★ في بطاقة النتيجة." }));
  }
  for (const it of list) {
    const cat = Engine.catById(it.cat);
    if (!cat) continue;
    box.append(h("button", { type: "button", class: "saved-item", onclick: () => openConverter(it.cat, it.from, it.to, it.value ?? "1", it.phase) },
      h("span", { class: "si-main", text: `${it.value ?? 1} ${it.from} → ${it.to}` }),
      h("span", { class: "si-cat", text: cat.name + (it.phase === "gas" ? " • غاز" : "") })));
  }
  $("clearSaved").hidden = !list.length;
}

function openConverter(catId, from, to, value, phase) {
  userActed = true;
  selectCategory(catId, { from, to, phase, value: value === undefined ? undefined : String(value) });
  if (location.hash !== "#/convert") location.hash = "#/convert"; else window.scrollTo(0, 0);
}

function initConverter() {
  $("catBtn").addEventListener("click", () => Sheet.pick({ title: "اختر التصنيف", searchable: true, selected: S.cat.id, items: categoryItems(false),
    onPick: id => { userActed = true; selectCategory(id); } }));
  const unitPicker = which => () => Sheet.pick({ title: which === "from" ? "من وحدة" : "إلى وحدة", searchable: true,
    selected: S[which], items: unitItems(S.cat), onPick: v => { userActed = true; S[which] = v; updateConverter(); } });
  $("fromBtn").addEventListener("click", unitPicker("from"));
  $("toBtn").addEventListener("click", unitPicker("to"));
  $("swapBtn").addEventListener("click", () => { userActed = true; [S.from, S.to] = [S.to, S.from]; updateConverter(); });
  $("precBtn").addEventListener("click", () => pickPrecision(() => { updateConverter(); if (rendered.calc) runCompute(); }));
  $("inputValue").addEventListener("input", () => { userActed = true; updateConverter(); });
  $("signBtn").addEventListener("click", () => {
    const el = $("inputValue");
    el.value = el.value.trim().startsWith("-") ? el.value.trim().slice(1) : "-" + el.value.trim();
    userActed = true; updateConverter(); el.focus();
  });
  $("favBtn").addEventListener("click", toggleFav);
  document.querySelectorAll("[data-phase]").forEach(b => b.addEventListener("click", () => {
    userActed = true; selectCategory(S.cat.id, { phase: b.dataset.phase });
  }));
  for (const [id, key] of [["gasP", "p"], ["gasT", "t"], ["gasZ", "z"]]) {
    $(id).value = Store.data.gas[key];
    $(id).addEventListener("input", () => {
      userActed = true; Store.data.gas[key] = $(id).value;
      S.cat = converterCat("density", "gas"); updateConverter();
    });
  }
  $("copyBtn").addEventListener("click", () => copyText(`${plainResult()} ${S.to}`));
  $("tabRecent").addEventListener("click", () => { savedTab = "recent"; renderSaved(); });
  $("tabFav").addEventListener("click", () => { savedTab = "fav"; renderSaved(); });
  $("clearSaved").addEventListener("click", () => {
    const isRecent = savedTab === "recent";
    Sheet.dialog({ title: "تأكيد المسح", message: isRecent ? "هل تريد مسح قائمة آخر التحويلات؟" : "هل تريد مسح جميع التحويلات المفضلة؟",
      buttons: [{ label: "إلغاء" }, { label: "مسح", primary: true, danger: true, cb: () => {
        if (isRecent) Store.data.recents = []; else Store.data.favs = [];
        Store.save(); renderSaved(); updateConverter(); toast("تم المسح"); } }] });
  });
}
/* النتيجة كرقم خام بدون فواصل آلاف (مناسب للصق في Excel) */
function plainResult() {
  const v = parseNum($("inputValue").value);
  if (!finite(v)) return "";
  return Engine.fmt(Engine.convert(S.cat, v, S.from, S.to), Store.data.precision, false);
}
async function copyText(text) {
  if (!text) { toast("لا توجد نتيجة للنسخ", "err"); return; }
  try { await navigator.clipboard.writeText(text); toast("تم نسخ النتيجة", "ok"); }
  catch (e) {
    try {   // بديل للمتصفحات التي تمنع Clipboard API
      const ta = h("textarea", { style: "position:fixed;opacity:0" }); ta.value = text; document.body.append(ta); ta.select();
      const okCopy = document.execCommand("copy"); ta.remove();
      toast(okCopy ? "تم نسخ النتيجة" : "تعذر النسخ في هذا المتصفح", okCopy ? "ok" : "err");
    } catch (e2) { toast("تعذر النسخ في هذا المتصفح", "err"); }
  }
}

/* ============================================================
   صفحة الوحدات
   ============================================================ */
const unitsState = { cat: null };
function renderUnits() {
  const catId = unitsState.cat || S.cat.id;
  unitsState.cat = catId;
  setSelectBtn($("unitsCatBtn"), catId === "all" ? "كل التصنيفات" : Engine.catById(catId).name, catId === "all" ? "الكل" : Engine.catById(catId).sym);
  const q = $("unitsSearch").value.trim().toLowerCase();
  const box = $("unitsList");
  box.replaceChildren();
  const cats = catId === "all" ? CATEGORIES : [Engine.catById(catId)];
  let total = 0;
  for (const cat of cats) {
    const units = cat.units.filter(x => !q || `${x.s} ${x.en} ${x.ar} ${cat.name}`.toLowerCase().includes(q));
    if (!units.length) continue;
    total += units.length;
    if (catId === "all" || q) box.append(h("div", { class: "group-title" }, h("span", { class: "cat-chip", text: cat.sym }), cat.name));
    else {
      box.append(h("p", { class: "cat-note", text: bidi(cat.note) }));
      if (cat.f) { const eq = h("p", { class: "cat-note ltr" }); showFormula(eq, cat.f); box.append(eq); }
    }
    for (const x of units) {
      const body = [
        h("span", { class: "u-sym", text: x.s }),
        h("span", { class: "u-names" }, h("span", { class: "u-en", text: x.en }),
          h("span", { class: "u-ar" }, x.ar, x.ref ? h("span", { class: "badge", text: "مرجعية — تُحسب في الحاسبات" }) : null))
      ];
      box.append(x.ref ? h("div", { class: "unit-card is-ref" }, ...body)
        : h("button", { type: "button", class: "unit-card", onclick: () => openConverter(cat.id, x.s, undefined, "1") }, ...body));
    }
  }
  if (!total) box.append(h("p", { class: "empty", text: "لا توجد وحدات مطابقة للبحث." }));
}
function initUnits() {
  $("unitsCatBtn").addEventListener("click", () => Sheet.pick({ title: "اختر التصنيف", searchable: true, selected: unitsState.cat, items: categoryItems(true),
    onPick: id => { unitsState.cat = id; renderUnits(); window.scrollTo(0, 0); } }));
  $("unitsSearch").addEventListener("input", renderUnits);
}

/* ============================================================
   صفحة معاملات التحويل
   ============================================================ */
const factorsState = { cat: "all", rows: null };
function buildFactors() {
  return FACTORS.map(([cat, from, to, star, formula]) => {
    const c = Engine.catById(cat);
    const one = Engine.convert(c, 1, from, to);
    let main, sub;
    if (formula) { main = formula; sub = `مثال: 100 ${from} = ${Engine.fmtSig(Engine.convert(c, 100, from, to))} ${to}`; }
    else {
      main = `1 ${from} = ${Engine.fmtSig(one)} ${to}`;
      sub = `1 ${to} = ${Engine.fmtSig(Engine.convert(c, 1, to, from))} ${from}`;
    }
    return { cat, c, from, to, star: !!star, main, sub, search: `${from} ${to} ${c.name} ${main}`.toLowerCase() };
  });
}
function renderFactors() {
  if (!factorsState.rows) factorsState.rows = buildFactors();
  const catId = factorsState.cat;
  setSelectBtn($("factorsCatBtn"), catId === "all" ? "كل التصنيفات" : Engine.catById(catId).name, catId === "all" ? "الكل" : Engine.catById(catId).sym);
  const q = $("factorsSearch").value.trim().toLowerCase();
  const rows = factorsState.rows.filter(r => (catId === "all" || r.cat === catId) && (!q || r.search.includes(q)));
  const box = $("factorsList");
  box.replaceChildren();
  const row = r => h("button", { type: "button", class: "factor", onclick: () => openConverter(r.cat, r.from, r.to, "1") },
    h("span", { class: "f-main" }, r.star ? h("span", { class: "f-star", "aria-label": "الأكثر استخداماً", title: "الأكثر استخداماً", text: "★" }) : null, r.main),
    h("span", { class: "f-sub", text: r.sub }), h("span", { class: "f-cat", text: r.c.name }));
  if (!rows.length) { box.append(h("p", { class: "empty", text: "لا توجد معاملات مطابقة للبحث." })); return; }
  if (catId === "all" && !q) {
    box.append(h("div", { class: "group-title", text: "★ الأكثر استخداماً" }));
    rows.filter(r => r.star).forEach(r => box.append(row(r)));
  }
  for (const cat of CATEGORIES) {
    const list = rows.filter(r => r.cat === cat.id && (catId !== "all" || q ? true : !r.star));
    if (!list.length) continue;
    box.append(h("div", { class: "group-title" }, h("span", { class: "cat-chip", text: cat.sym }), cat.name));
    list.sort((a, b) => b.star - a.star).forEach(r => box.append(row(r)));
  }
}
function initFactors() {
  $("factorsCatBtn").addEventListener("click", () => Sheet.pick({ title: "اختر التصنيف", searchable: true, selected: factorsState.cat,
    items: categoryItems(true).filter(i => i.value === "all" || FACTORS.some(f => f[0] === i.value)),
    onPick: id => { factorsState.cat = id; renderFactors(); window.scrollTo(0, 0); } }));
  $("factorsSearch").addEventListener("input", renderFactors);
}

/* ============================================================
   الحاسبات
   ============================================================ */
const DOMAINS = [["general", "الحاسبات الهندسية"], ["well", "التحكم في البئر"], ["custom", "معادلاتي"]];
const domain = () => (DOMAINS.some(d => d[0] === Store.data.domain) ? Store.data.domain : "general");
const calcState = { current: null };
const getCalc = () => CALCS.find(c => c.id === Store.data.calc) || CALCS[0];

function stateFor(calc) {
  const all = Store.data.calcState;
  const st = all[calc.id] || (all[calc.id] = { vals: {}, seg: {}, resU: {} });
  for (const f of calc.fields) {
    if (f.kind === "seg" && st.seg[f.id] === undefined) st.seg[f.id] = f.def;
    if (f.kind === "seg" && !f.options.some(o => o[0] === st.seg[f.id])) st.seg[f.id] = f.def;
    if (f.kind === "num") {
      const v = st.vals[f.id] || (st.vals[f.id] = { v: f.def, u: f.unit });
      if (f.cat && !Engine.unitOf(Engine.catById(f.cat), v.u)) v.u = f.unit;
    }
  }
  return st;
}

function makeCtx(calc, st) {
  const fields = Object.fromEntries(calc.fields.map(f => [f.id, f]));
  const ctx = {
    seg: id => st.seg[id],
    u: id => st.vals[id]?.u,
    n: id => {
      const f = fields[id], cell = st.vals[id];
      if (!f || !cell) return NaN;
      const x = parseNum(cell.v);
      if (!finite(x)) return NaN;
      return f.cat ? Engine.toBase(f.cat, x, cell.u) : x;
    },
    set: (id, value, unit) => {
      const cell = st.vals[id]; if (!cell) return;
      cell.v = plainNum(value); if (unit) cell.u = unit;
    },
    estimateZ: (zId, pBase, tBase) => {
      const gamma = ctx.n("gg");
      const pPsia = pBase / K.PSI, tR = tBase * 1.8;
      if (!finite(gamma) || !finite(pPsia) || !finite(tR) || gamma < 0.55 || gamma > 1.7 || pPsia <= 0 || tR <= 0) {
        toast("أدخل الضغط والحرارة وكثافة الغاز النسبية (0.55–1.7) أولاً", "err"); return;
      }
      const r = Engine.zFactor(pPsia, tR, gamma);
      if (!finite(r.z)) { toast("تعذر تقدير Z لهذه الظروف", "err"); return; }
      ctx.set(zId, Number(r.z.toFixed(4)));
      toast(r.inRange ? `Z ≈ ${r.z.toFixed(4)} (Hall-Yarborough)` : `Z ≈ ${r.z.toFixed(4)} — خارج المدى المعتمد، النتيجة تقريبية`, r.inRange ? "ok" : "");
    }
  };
  return ctx;
}

function renderCalcForm() {
  setSelectBtn($("domainBtn"), DOMAINS.find(d => d[0] === domain())[1]);
  $("calcLbl").textContent = domain() === "general" ? "اختر الحاسبة" : "اختر المعادلة";
  if (domain() === "well") return WellUI.render();
  if (domain() === "custom") return CustomUI.render();
  const calc = getCalc(), st = stateFor(calc);
  calcState.current = calc;
  setSelectBtn($("calcBtn"), calc.title);
  $("calcDesc").textContent = calc.desc;
  const form = $("calcForm");
  form.replaceChildren();
  const labelOf = f => (typeof f.label === "function" ? f.label(st.seg) : f.label);
  for (const f of calc.fields) {
    if (f.show && !f.show(st.seg)) continue;
    if (f.kind === "seg") {
      form.append(h("div", { class: "calc-field" }, h("span", { class: "lbl", text: f.label }),
        h("div", { class: "seg", role: "radiogroup", "aria-label": f.label },
          f.options.map(([val, text]) => h("button", { type: "button", role: "radio", "aria-checked": st.seg[f.id] === val ? "true" : "false",
            onclick: () => { st.seg[f.id] = val; Store.save(); renderCalcForm(); } }, text)))));
    } else if (f.kind === "num") {
      const cell = st.vals[f.id], inputId = `cf-${calc.id}-${f.id}`;
      const input = h("input", { id: inputId, class: "num-input", type: "text", inputmode: "decimal", autocomplete: "off", dir: "ltr", value: cell.v });
      input.addEventListener("input", () => { cell.v = input.value; Store.save(); runCompute(); });
      const sign = h("button", { type: "button", class: "swap-btn", "aria-label": "تبديل الإشارة (+/−)", title: "تبديل الإشارة",
        onclick: () => { const s = input.value.trim(); input.value = s.startsWith("-") ? s.slice(1) : "-" + s; cell.v = input.value; Store.save(); runCompute(); input.focus(); } }, "±");
      sign.style.fontWeight = "700"; sign.style.fontSize = "18px";
      const row = h("div", { class: "input-unit" + (f.cat ? "" : " no-unit") }, input);
      row.style.gridTemplateColumns = f.cat ? "1fr 44px 104px" : "1fr 44px";
      row.append(sign);
      if (f.cat) {
        const ubtn = h("button", { type: "button", class: "select-btn unit-btn", "aria-label": `وحدة: ${labelOf(f)}`, "aria-haspopup": "dialog" });
        setSelectBtn(ubtn, cell.u);
        ubtn.addEventListener("click", () => Sheet.pick({ title: "اختر الوحدة", searchable: true, selected: cell.u, items: unitItems(Engine.catById(f.cat)),
          onPick: nu => {
            const x = parseNum(input.value);
            if (finite(x)) { input.value = plainNum(Engine.convert(f.cat, x, cell.u, nu)); cell.v = input.value; }
            cell.u = nu; setSelectBtn(ubtn, nu); Store.save(); runCompute();
          } }));
        row.append(ubtn);
      }
      form.append(h("div", { class: "calc-field" }, h("label", { class: "lbl", for: inputId, text: labelOf(f) }), row,
        f.hint ? h("p", { class: "hint", text: f.hint }) : null));
    } else if (f.kind === "btn") {
      form.append(h("button", { type: "button", class: "ghost-btn", text: f.label,
        onclick: () => { f.run(makeCtx(calc, st)); Store.save(); renderCalcForm(); } }));
    } else if (f.kind === "info") {
      form.append(h("p", { class: "msg msg-info", text: f.text(st.seg) }));
    }
  }
  runCompute();
}

function runCompute() {
  if (domain() === "well") return WellUI.compute();
  if (domain() === "custom") return CustomUI.compute();
  const calc = calcState.current || getCalc(), st = stateFor(calc);
  const out = calc.compute(makeCtx(calc, st)) || { results: [], warnings: [] };
  const digits = Store.data.precision;
  const msgs = $("calcMessages"), resBox = $("calcResults"), formula = $("calcFormula");
  msgs.replaceChildren(h("div", { class: "calc-msgs" }, (out.warnings || []).map(w =>
    h("p", { class: "msg msg-" + (w.level === "err" ? "err" : w.level === "warn" ? "warn" : "info"), role: w.level === "err" ? "alert" : null, text: w.text }))));
  resBox.replaceChildren();
  if (out.results.length) {
    const card = h("div", { class: "res-card" });
    out.results.forEach((r, i) => {
      const row = h("div", { class: "res-row" }, h("div", { class: "res-label", text: r.label }));
      if (r.text != null) row.append(h("div", { class: "res-text", text: r.text }));
      else {
        let text, unit = "", rawText, unitBtn = null;
        if (r.cat) {
          const key = `${r.label}#${i}`;
          unit = st.resU[key] && Engine.unitOf(Engine.catById(r.cat), st.resU[key]) ? st.resU[key] : r.unit;
          const val = Engine.fromBase(r.cat, r.base, unit);
          text = Engine.fmt(val, digits);
          rawText = Engine.fmt(val, digits, false);
          unitBtn = h("button", { type: "button", class: "res-unit", "aria-haspopup": "dialog", "aria-label": `تغيير وحدة النتيجة: ${r.label}`,
            onclick: () => Sheet.pick({ title: "وحدة النتيجة", searchable: true, selected: unit, items: unitItems(Engine.catById(r.cat)),
              onPick: nu => { st.resU[key] = nu; Store.save(); runCompute(); } }) }, unit, icon(ICON_CHEV));
        } else { text = Engine.fmt(r.plain, r.digits ?? digits); rawText = Engine.fmt(r.plain, r.digits ?? digits, false); }
        row.append(h("div", { class: "res-val" },
          h("button", { type: "button", class: "res-num", title: "اضغط للنسخ", "aria-label": `${r.label}: ${text} ${unit}. اضغط للنسخ`,
            onclick: () => copyText(`${rawText}${unit ? " " + unit : ""}`), text }), unitBtn));
      }
      card.append(row);
    });
    resBox.append(card);
  }
  formula.hidden = !out.formula;
  formula.textContent = out.formula || "";
}

function initCalc() {
  $("domainBtn").addEventListener("click", () => Sheet.pick({ title: "اختر المجال", selected: domain(),
    items: DOMAINS.map(([value, label]) => ({ value, label })), onPick: id => { Store.data.domain = id; Store.save(); renderCalcForm(); window.scrollTo(0, 0); } }));
  $("calcBtn").addEventListener("click", () => domain() === "well" ? WellUI.choose() : domain() === "custom" ? CustomUI.choose() : Sheet.pick({ title: "اختر الحاسبة", selected: getCalc().id,
    items: CALCS.map(c => ({ value: c.id, label: c.title })), onPick: id => { Store.data.calc = id; Store.save(); renderCalcForm(); window.scrollTo(0, 0); } }));
}

/* ============================================================
   التنقل، الثيم، الشبكة، التثبيت، Service Worker
   ============================================================ */
const PAGES = ["convert", "units", "factors", "calc"];
const rendered = {};
function route() {
  const name = location.hash.replace(/^#\/?/, "").split("/")[0];
  const page = PAGES.includes(name) ? name : "convert";
  for (const p of PAGES) $("page-" + p).hidden = p !== page;
  document.querySelectorAll("[data-nav]").forEach(a => {
    if (a.dataset.nav === page) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  if (page === "units") renderUnits();
  if (page === "factors") renderFactors();
  if (page === "calc" && !rendered.calc) { renderCalcForm(); rendered.calc = true; }
  window.scrollTo(0, 0);
}

function applyTheme() {
  const dark = document.documentElement.dataset.theme === "dark";
  document.querySelector('meta[name="theme-color"]').setAttribute("content", dark ? "#0c1a27" : "#102a43");
  $("themeBtn").setAttribute("aria-pressed", dark ? "true" : "false");
}
function initTheme() {
  if (Store.data.theme) document.documentElement.dataset.theme = Store.data.theme;
  applyTheme();
  $("themeBtn").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next; Store.data.theme = next; Store.save(); applyTheme();
  });
}

function updateNetwork() {
  const online = navigator.onLine, el = $("networkStatus");
  el.classList.toggle("off", !online);
  el.lastChild.textContent = online ? "متصل" : "دون اتصال";
}

let deferredPrompt = null;
function initInstall() {
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
  if (!standalone && isIOS) $("installBtn").hidden = false;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredPrompt = e; if (!standalone) $("installBtn").hidden = false; });
  window.addEventListener("appinstalled", () => { $("installBtn").hidden = true; toast("تم تثبيت التطبيق", "ok"); });
  $("installBtn").addEventListener("click", async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $("installBtn").hidden = true;
    } else {
      Sheet.dialog({ title: "تثبيت التطبيق", message: "في Safari: اضغط زر المشاركة، ثم اختر «إضافة إلى الشاشة الرئيسية».", buttons: [{ label: "حسناً", primary: true }] });
    }
  });
}

function initServiceWorker() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").then(reg => {
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w?.addEventListener("statechange", () => {
          if (w.state === "installed" && navigator.serviceWorker.controller) toast("تم تحميل نسخة أحدث، ستظهر عند إعادة فتح التطبيق");
        });
      });
    }).catch(err => console.warn("SW registration failed", err));
  });
}

/* ---------- البدء ---------- */
Store.load();
initTheme();
initConverter();
initUnits();
initFactors();
initCalc();
initNotes();
initInstall();
initServiceWorker();
window.addEventListener("hashchange", route);
window.addEventListener("online", updateNetwork);
window.addEventListener("offline", updateNetwork);
updateNetwork();
$("inputValue").value = "1";
selectCategory(Store.data.cat);
renderSaved();
route();
