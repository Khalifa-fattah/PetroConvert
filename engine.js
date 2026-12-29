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

  /* معادلة التحويل العامة (نص) بين وحدتين */
  const TEMP = {
    "°C>°F": "°F = °C × 1.8 + 32", "°F>°C": "°C = (°F − 32) ÷ 1.8",
    "°C>K": "K = °C + 273.15", "K>°C": "°C = K − 273.15",
    "°C>°R": "°R = (°C + 273.15) × 1.8", "°R>°C": "°C = °R ÷ 1.8 − 273.15",
    "°F>K": "K = (°F + 459.67) ÷ 1.8", "K>°F": "°F = K × 1.8 − 459.67",
    "°F>°R": "°R = °F + 459.67", "°R>°F": "°F = °R − 459.67",
    "K>°R": "°R = K × 1.8", "°R>K": "K = °R ÷ 1.8"
  };
  function formula(cat, from, to) {
    if (from === to) return `${to} = ${from}`;
    if (cat.gas && (from === "γg" || to === "γg")) {
      if (from === "γg") {
        const k = 1 / unitOf(cat, to).f * LBFT3;
        return `${to} = 2.699 × γg × P ÷ (Z × T)` + (Math.abs(k - 1) < 1e-12 ? "" : ` × ${fmtSig(k, 7)}`);
      }
      const k = unitOf(cat, from).f / LBFT3;
      return `γg = ${Math.abs(k - 1) < 1e-12 ? from : `(${from} × ${fmtSig(k, 7)})`} × Z × T ÷ (2.699 × P)`;
    }
    if (cat.id === "temperature") return TEMP[`${from}>${to}`];
    const a = unitOf(cat, from), b = unitOf(cat, to);
    if (from === "°API") {
      const k = K.WATER60F / b.f;
      return `${to} = 141.5 ÷ (131.5 + °API)` + (Math.abs(k - 1) < 1e-12 ? "" : ` × ${fmtSig(k, 7)}`);
    }
    if (to === "°API") {
      const k = a.f / K.WATER60F;
      return `°API = 141.5 ÷ ${Math.abs(k - 1) < 1e-12 ? from : `(${from} × ${fmtSig(k, 7)})`} − 131.5`;
    }
    return `${to} = ${from} × ${fmtSig(a.f / b.f, 7)}`;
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

  /* ---------- كثافة الغاز: ρ = 2.699 × γg × P / (Z × T) ---------- */
  const LBFT3 = K.LBM / K.FT3;                // 1 lb/ft³ بوحدة kg/m³
  const GAS_C = 28.9647 / 10.7316;            // كتلة الهواء المولية / ثابت الغازات
  function gasDensityCat(pPsia, tF, zManual) {
    const tR = tF + 459.67;
    const zFor = g => {
      if (Number.isFinite(zManual)) return zManual;
      return g >= 0.55 && g <= 1.7 ? zFactor(pPsia, tR, g).z : NaN;
    };
    const rho = g => GAS_C * g * pPsia / (zFor(g) * tR) * LBFT3;
    const gamma = kgm3 => {                    // العملية العكسية (Z يعتمد على γg)
      if (Number.isFinite(zManual)) return kgm3 / LBFT3 * zManual * tR / (GAS_C * pPsia);
      let lo = 0.55, hi = 1.7;                 // تنصيف داخل مدى تقدير Z
      if (!(kgm3 >= rho(lo) * (1 - 1e-9) && kgm3 <= rho(hi) * (1 + 1e-9))) return NaN;
      for (let i = 0; i < 50; i++) {
        const mid = (lo + hi) / 2;
        if (rho(mid) < kgm3) lo = mid; else hi = mid;
      }
      return (lo + hi) / 2;
    };
    const lin = s => catById("density").units.find(x => x.s === s);
    return {
      ...catById("density"), f: undefined, gas: { pPsia, tF, tR, zManual, zFor, gamma }, def: ["γg", "lb/ft³"],
      note: "كثافة الغاز تعتمد على الضغط والحرارة و Z. و γg كثافة نسبية للهواء وليست للماء، ولا توجد للغاز درجة °API.",
      units: [{ s: "γg", en: "Gas specific gravity (air = 1)", ar: "الكثافة النسبية للغاز", toB: rho, fromB: gamma },
              lin("lb/ft³"), lin("kg/m³"), lin("g/cm³"), lin("ppg")]
    };
  }

  return { gasDensityCat, catById, convertible, unitOf, toBase, fromBase, convert, fmt, fmtSig, sanityWarning, formula, zFactor };
})();
