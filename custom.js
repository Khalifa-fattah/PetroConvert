"use strict";
/* ============================================================
   PetroConvert - "معادلاتي": معادلات يضيفها المستخدم (تُحفظ على الجهاز)
   المحلل لا يستخدم eval: أرقام ومتغيرات و + − × ÷ ^ وأقواس ودوال محددة.
   ============================================================ */
const Expr = (() => {
  const FUNCS = { sqrt: Math.sqrt, ln: Math.log, log: Math.log10, exp: Math.exp, abs: Math.abs, min: Math.min, max: Math.max };
  function parse(src) {
    const text = String(src).replace(/×/g, "*").replace(/÷/g, "/").replace(/[−–]/g, "-").trim();
    const tokens = text.match(/\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+|[A-Za-z_]\w*|\S/g) || [];
    if (!tokens.length) throw new Error("اكتب المعادلة أولاً.");
    if (tokens.length > 300) throw new Error("المعادلة طويلة جداً.");
    let i = 0;
    const vars = new Set();
    const eat = t => { if (tokens[i] !== t) throw new Error(`متوقع "${t}" في المعادلة.`); i++; };
    const sum = () => { let a = term(); while (tokens[i] === "+" || tokens[i] === "-") a = { op: tokens[i++], a, b: term() }; return a; };
    const term = () => { let a = unary(); while (tokens[i] === "*" || tokens[i] === "/") a = { op: tokens[i++], a, b: unary() }; return a; };
    const unary = () => { if (tokens[i] === "-") { i++; return { op: "neg", a: unary() }; } return power(); };
    const power = () => { const a = atom(); if (tokens[i] === "^") { i++; return { op: "^", a, b: unary() }; } return a; };
    const atom = () => {
      const t = tokens[i++];
      if (t === undefined) throw new Error("المعادلة ناقصة.");
      if (t === "(") { const a = sum(); eat(")"); return { op: "par", a }; }
      if (/^[\d.]/.test(t) && Number.isFinite(Number(t))) return { op: "num", v: Number(t) };
      if (Object.hasOwn(FUNCS, t)) {
        eat("(");
        const args = [sum()];
        while (tokens[i] === ",") { i++; args.push(sum()); }
        eat(")");
        return { op: "fn", name: t, args };
      }
      if (/^[A-Za-z]\w*$/.test(t)) { vars.add(t); return { op: "var", name: t }; }
      throw new Error(`رمز غير مقبول: ${t}`);
    };
    const tree = sum();
    if (i < tokens.length) throw new Error(`رمز زائد أو علامة ناقصة قرب: ${tokens[i]}`);
    return { tree, vars: [...vars] };
  }
  function evaluate(n, v) {
    switch (n.op) {
      case "num": return n.v;
      case "var": return v[n.name] ?? NaN;
      case "par": return evaluate(n.a, v);
      case "neg": return -evaluate(n.a, v);
      case "fn": return FUNCS[n.name](...n.args.map(a => evaluate(a, v)));
      default: {
        const a = evaluate(n.a, v), b = evaluate(n.b, v);
        return n.op === "+" ? a + b : n.op === "-" ? a - b : n.op === "*" ? a * b : n.op === "/" ? a / b : a ** b;
      }
    }
  }
  /* رسم المعادلة: القسمة بسط ومقام */
  function draw(n, v) {
    const s = t => h("span", { text: t }), group = (...kids) => h("span", { class: "eq-group" }, ...kids);
    const bare = x => (x.op === "par" ? x.a : x);
    switch (n.op) {
      case "num": return s(String(n.v));
      case "var": return s(v ? Engine.fmt(v[n.name], 4, false) : n.name);
      case "par": return group(s("("), draw(n.a, v), s(")"));
      case "neg": return group(s("−"), draw(n.a, v));
      case "fn": return group(s(n.name === "sqrt" ? "√(" : n.name + "("), ...n.args.flatMap((a, i) => [i ? s(",") : null, draw(a, v)]), s(")"));
      case "/": return h("span", { class: "frac" }, h("span", { class: "frac-num" }, draw(bare(n.a), v)), h("span", null, draw(bare(n.b), v)));
      case "^": return group(draw(n.a, v), h("sup", null, draw(bare(n.b), v)));
      default: return group(draw(n.a, v), s(n.op === "*" ? "×" : n.op === "-" ? "−" : "+"), draw(n.b, v));
    }
  }
  return { parse, evaluate, draw };
})();

const CustomUI = (() => {
  const str = (x, max) => String(x ?? "").slice(0, max);
  const clean = item => {                                   // للتحقق من البيانات المحفوظة أو المستوردة
    if (!item || typeof item !== "object") return null;
    const out = { id: str(item.id, 40) || "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: str(item.name, 80).trim(), result: str(item.result, 20).trim() || "Result", unit: str(item.unit, 20).trim(),
      expr: str(item.expr, 500), units: {} };
    try {
      const { vars } = Expr.parse(out.expr);
      for (const n of vars) out.units[n] = str(item.units && Object.hasOwn(item.units, n) ? item.units[n] : "", 20);
    } catch (e) { return null; }
    return out.name ? out : null;
  };
  const list = () => {
    if (!Array.isArray(Store.data.custom)) Store.data.custom = [];
    return Store.data.custom;
  };
  const vals = {};
  let draft = null;                                          // null = وضع الاستخدام
  const current = () => list().find(c => c.id === Store.data.customId) || list()[0];

  const textField = (label, value, onInput, attrs = {}) => {
    const input = h("input", { class: "num-input", type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", value, "aria-label": label, ...attrs });
    input.addEventListener("input", () => onInput(input.value));
    return h("label", { class: "calc-field" }, h("span", { class: "lbl", text: label }), input);
  };
  const button = (text, onclick, cls = "ghost-btn") => h("button", { type: "button", class: cls, text, onclick });
  const clearOutput = () => { $("calcMessages").replaceChildren(); $("calcResults").replaceChildren(); };
  const message = (level, text) => $("calcMessages").replaceChildren(h("div", { class: "calc-msgs" }, h("p", { class: "msg msg-" + level, text: bidi(text) })));

  function render() {
    const c = current();
    $("calcFormula").hidden = true;
    setSelectBtn($("calcBtn"), draft ? "معادلة جديدة أو تعديل" : c ? c.name : "لا توجد معادلات بعد");
    $("calcDesc").textContent = "معادلات أضفتها أنت، غير مُتحققة. تُحفظ على هذا الجهاز فقط، فصدّرها كنسخة احتياطية.";
    draft ? renderEditor() : renderUse(c);
  }

  function renderUse(c) {
    const form = $("calcForm");
    form.replaceChildren();
    clearOutput();
    if (c) {
      const v = (vals[c.id] ||= {});
      for (const [name, unit] of Object.entries(c.units))
        form.append(textField(unit ? `${name} (${unit})` : name, v[name] ?? "", x => { v[name] = x; compute(); }, { inputmode: "decimal", dir: "ltr" }));
      form.append(button("تعديل", () => { draft = structuredClone(c); render(); }),
        button("حذف", () => Sheet.dialog({ title: "حذف المعادلة", message: `حذف "${c.name}"؟`, buttons: [{ label: "إلغاء" }, { label: "حذف", primary: true, danger: true,
          cb: () => { Store.data.custom = list().filter(x => x.id !== c.id); Store.save(); render(); } }] })));
    }
    const file = h("input", { type: "file", accept: ".json,application/json", hidden: true });
    file.addEventListener("change", () => importFile(file.files[0]));
    form.append(button("➕ معادلة جديدة", () => { draft = { name: "", result: "", unit: "", expr: "", units: {} }; render(); }, "primary-btn"),
      button("تصدير معادلاتي", exportFile), button("استيراد من ملف", () => file.click()), file);
    compute();
  }

  function compute() {
    if (draft) return preview();
    const c = current();
    if (!c) return;
    clearOutput();
    const { tree, vars } = Expr.parse(c.expr);
    const v = Object.fromEntries(vars.map(n => [n, parseNum((vals[c.id] || {})[n])]));
    const ready = vars.every(n => Number.isFinite(v[n]));
    const result = ready ? Expr.evaluate(tree, v) : NaN;
    const card = h("div", { class: "card formula-card" }, h("span", { class: "lbl", text: "المعادلة (غير مُتحققة)" }),
      h("div", { class: "result-formula formula ltr" }, Expr.draw(tree), h("span", { text: "=" }), h("span", { text: c.result })));
    if (Number.isFinite(result)) {
      $("calcResults").append(h("div", { class: "res-card" }, h("div", { class: "res-row" }, h("div", { class: "res-label", text: c.result }),
        h("div", { class: "res-val" }, h("button", { type: "button", class: "res-num", text: Engine.fmt(result, Store.data.precision),
          onclick: () => copyText(Engine.fmt(result, Store.data.precision, false)) }), c.unit ? h("span", { class: "res-u ltr", text: c.unit }) : null))));
      card.append(h("div", { class: "formula-sub formula ltr" }, Expr.draw(tree, v), h("span", { text: "=" }), h("span", { text: Engine.fmt(result, Store.data.precision) })));
    } else message("info", ready ? "تعذر حساب النتيجة (قسمة على صفر أو قيمة غير صالحة)." : "أدخل قيم المتغيرات لعرض النتيجة.");
    $("calcResults").append(card);
  }

  function renderEditor() {
    const form = $("calcForm"), varsBox = h("div", null);
    let shown = "";
    const refreshVars = () => {
      let vars = [];
      try { vars = Expr.parse(draft.expr).vars; } catch (e) { /* تظهر الرسالة في المعاينة */ }
      if (vars.join() !== shown) {
        shown = vars.join();
        draft.test ||= {};
        varsBox.replaceChildren(...vars.map(n => h("div", { class: "var-row" },
          textField(`وحدة ${n}`, draft.units[n] || "", x => { draft.units[n] = x; }, { dir: "ltr" }),
          textField(`قيمة تجربة ${n}`, draft.test[n] || "", x => { draft.test[n] = x; preview(); }, { inputmode: "decimal", dir: "ltr" }))));
      }
      preview();
    };
    form.replaceChildren(
      textField("اسم المعادلة", draft.name, x => { draft.name = x; }),
      textField("رمز الناتج (مثل KMW)", draft.result, x => { draft.result = x; }, { dir: "ltr" }),
      textField("وحدة الناتج", draft.unit, x => { draft.unit = x; }, { dir: "ltr" }),
      textField("المعادلة (مثال: SIDPP / (0.052 * TVD) + OMW)", draft.expr, x => { draft.expr = x; refreshVars(); }, { dir: "ltr" }),
      h("p", { class: "hint", text: bidi("العلامات: + - * / ^ ( )  والدوال: sqrt ln log exp abs min max. أسماء المتغيرات بالإنجليزية بدون مسافات. لا يوجد تحويل تلقائي للوحدات.") }),
      varsBox,
      button("حفظ", save, "primary-btn"), button("إلغاء", () => { draft = null; render(); }));
    refreshVars();
  }

  function preview() {
    clearOutput();
    if (!draft.expr.trim()) return;
    let parsed;
    try { parsed = Expr.parse(draft.expr); } catch (e) { message("warn", e.message); return; }
    const v = Object.fromEntries(parsed.vars.map(n => [n, parseNum((draft.test || {})[n])]));
    const result = Expr.evaluate(parsed.tree, v);
    $("calcResults").append(h("div", { class: "card formula-card" }, h("span", { class: "lbl", text: "معاينة" }),
      h("div", { class: "result-formula formula ltr" }, Expr.draw(parsed.tree), h("span", { text: "=" }), h("span", { text: draft.result || "Result" })),
      Number.isFinite(result) ? h("div", { class: "formula-sub ltr", text: `نتيجة التجربة: ${Engine.fmt(result, 6)}` }) : null));
  }

  function save() {
    if (!draft.name.trim()) { toast("اكتب اسم المعادلة", "err"); return; }
    const item = clean(draft);
    if (!item) { toast("المعادلة غير صحيحة", "err"); return; }
    const all = list(), at = all.findIndex(x => x.id === item.id);
    if (at >= 0) all[at] = item; else all.push(item);
    Store.data.customId = item.id; delete vals[item.id]; draft = null; Store.save(); render(); toast("تم الحفظ", "ok");
  }

  function exportFile() {
    if (!list().length) { toast("لا توجد معادلات لتصديرها", "err"); return; }
    const url = URL.createObjectURL(new Blob([JSON.stringify(list(), null, 2)], { type: "application/json" }));
    const a = h("a", { href: url, download: "petroconvert-formulas.json" });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importFile(f) {
    if (!f) return;
    try {
      if (f.size > 500000) throw new Error();
      const items = JSON.parse(await f.text()).map(clean).filter(Boolean);
      if (!items.length) throw new Error();
      const all = list();
      for (const it of items) { const at = all.findIndex(x => x.id === it.id); if (at >= 0) all[at] = it; else all.push(it); }
      Store.save(); render(); toast(`تم استيراد ${items.length}`, "ok");
    } catch (e) { toast("الملف غير صالح", "err"); }
  }

  function choose() {
    if (!list().length) { toast("أضف معادلة أولاً"); return; }
    Sheet.pick({ title: "معادلاتي", searchable: true, selected: current()?.id, items: list().map(c => ({ value: c.id, label: c.name })),
      onPick: id => { Store.data.customId = id; draft = null; Store.save(); render(); } });
  }
  return { render, choose, compute };
})();
