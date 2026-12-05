"use strict";
/* ============================================================
   PetroConvert - المحرك الحسابي (دوال نقية بدون DOM)
   ============================================================ */
const Engine = (() => {
  const catById = id => CATEGORIES.find(c => c.id === id);
  const convertible = cat => cat.units.filter(x => !x.ref);
  const unitOf = (cat, sym) => cat.units.find(x => x.s === sym && !x.ref);

  function toBase(cat, value, sym) {
    const un = unitOf(typeof cat === "string" ? catById(cat) : cat, sym);
    return un.toB ? un.toB(value) : value * un.f;
  }
  function fromBase(cat, base, sym) {
    const un = unitOf(typeof cat === "string" ? catById(cat) : cat, sym);
    return un.fromB ? un.fromB(base) : base / un.f;
  }
  const convert = (cat, value, from, to) => fromBase(cat, toBase(cat, value, from), to);

  /* تنسيق الأرقام:
     - القيم الصغيرة جداً أو الكبيرة جداً بالصيغة العلمية (كي لا تظهر 0 خطأً)
     - القيم الأصغر من 1 تحتفظ بعدد digits من الخانات المعنوية */
  function fmt(n, digits = 4, grouping = true) {
    if (!Number.isFinite(n)) return "—";
    if (n === 0) return "0";
    const a = Math.abs(n);
    if (a < 1e-4 || a >= 1e12) {
      return n.toExponential(Math.min(digits, 12)).replace(/(\.\d*?)0+e/, "$1e").replace(/\.e/, "e");
    }
    const lead = a < 1 ? Math.floor(-Math.log10(a)) : 0;
    return new Intl.NumberFormat("en-US", {
      maximumFractionDigits: Math.min(20, digits + lead),
      useGrouping: grouping
    }).format(n);
  }
  /* رقم بخانات معنوية ثابتة (لصفحة المعاملات) */
  function fmtSig(n, sig = 6) {
    if (!Number.isFinite(n)) return "—";
    if (n === 0) return "0";
    const a = Math.abs(n);
    if (a < 1e-3 || a >= 1e9) return n.toExponential(sig - 1).replace(/(\.\d*?)0+e/, "$1e").replace(/\.e/, "e");
    return String(Number(n.toPrecision(sig)));
  }

  /* تحذير منطقي لقيمة مدخلة في المحول (أو null) */
  function sanityWarning(cat, value, fromSym) {
    if (!Number.isFinite(value)) return null;
    if (cat.id === "temperature") {
      return toBase(cat, value, fromSym) < 0 ? "القيمة أقل من الصفر المطلق (−273.15°C)، وهذا غير ممكن فيزيائياً." : null;
    }
    if (cat.positive && value < 0) return "قيمة سالبة غير منطقية لهذه الكمية الفيزيائية.";
    if (cat.id === "density" && fromSym === "°API" && value <= -131.5) return "قيمة API غير صالحة (يجب أن تكون أكبر من −131.5).";
    if (cat.id === "density" && fromSym === "SG" && value <= 0) return "الكثافة النوعية يجب أن تكون أكبر من الصفر.";
    return null;
  }

  /* ---------- معامل الانحراف Z (Hall-Yarborough + Sutton pseudo-criticals) ---------- */
  function zFactor(pPsia, tRankine, gamma) {
    const ppc = 756.8 - 131.0 * gamma - 3.6 * gamma * gamma;   // psia
    const tpc = 169.2 + 349.5 * gamma - 74.0 * gamma * gamma;  // °R
    const ppr = pPsia / ppc, tpr = tRankine / tpc;
    const t = 1 / tpr;
    const A = 0.06125 * t * Math.exp(-1.2 * (1 - t) ** 2);
    const B = 14.76 * t - 9.76 * t * t + 4.58 * t ** 3;
    const C = 90.7 * t - 242.2 * t * t + 42.4 * t ** 3;
    const D = 2.18 + 2.82 * t;
    const F = y => -A * ppr + (y + y * y + y ** 3 - y ** 4) / (1 - y) ** 3 - B * y * y + C * y ** D;
    let lo = 1e-7, hi = null, prev = lo;
    for (let y = 1e-7; y < 0.99; y *= 1.02) {
      if (F(y) >= 0) { hi = y; lo = prev; break; }
      prev = y;
    }
    if (hi === null) return { z: NaN, ppr, tpr };
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (F(mid) < 0) lo = mid; else hi = mid;
    }
    const y = (lo + hi) / 2;
    return { z: A * ppr / y, ppr, tpr, inRange: tpr >= 1.2 && tpr <= 3 && ppr >= 0.2 && ppr <= 30 };
  }

  return { catById, convertible, unitOf, toBase, fromBase, convert, fmt, fmtSig, sanityWarning, zFactor };
})();
