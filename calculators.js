"use strict";
/* ============================================================
   PetroConvert - الحاسبات الهندسية
   كل حاسبة: fields (المدخلات) + compute(ctx) تُرجع { results, warnings, formula }.
   ctx.n(id)  : قيمة الحقل بوحدة الأساس SI (أو الرقم الخام للحقول بلا وحدة)، أو NaN إن كان فارغاً/غير صالح
   ctx.seg(id): القيمة المختارة في حقل الاختيار
   ctx.u(id)  : رمز الوحدة المختارة للحقل
   النتائج: { label, cat, base, unit }  (كمية بوحدة قابلة للتغيير)
            { label, plain, digits }     (رقم بلا وحدة)
            { label, text }              (نص)
   ============================================================ */
const MISSING = { results: [], warnings: [{ level: "info", text: "أدخل القيم المطلوبة لعرض النتيجة." }] };
const fin = (...xs) => xs.every(Number.isFinite);
const err = text => ({ level: "err", text });
const warn = text => ({ level: "warn", text });

const MUD_K_FIELD = 0.052;
const MUD_K_EXACT = K.PPG * K.G0 * K.FT / K.PSI;   // ≈ 0.051948 psi/ft لكل ppg

const CALCS = [
  /* ---------- 1) psia ↔ psig ---------- */
  {
    id: "gauge",
    title: "الضغط المطلق والقياسي (psia / psig)",
    desc: "تحويل بين الضغط القياسي (Gauge) والمطلق (Absolute) باستخدام الضغط الجوي المرجعي.",
    fields: [
      { id: "mode", kind: "seg", label: "اتجاه التحويل", def: "g2a", options: [["g2a", "قياسي ← مطلق"], ["a2g", "مطلق ← قياسي"]] },
      { id: "p", kind: "num", cat: "pressure", unit: "psi", def: "100",
        label: s => s.mode === "g2a" ? "الضغط القياسي (Gauge)" : "الضغط المطلق (Absolute)" },
      { id: "patm", kind: "num", cat: "pressure", unit: "psi", def: "14.696", label: "الضغط الجوي المرجعي",
        hint: "القيمة القياسية عند مستوى البحر 14.696 psi؛ تنخفض مع الارتفاع عن سطح البحر." },
      { id: "sea", kind: "btn", label: "ضبط على مستوى البحر (14.696 psi)", run: c => c.set("patm", 14.696, "psi") }
    ],
    compute(c) {
      const p = c.n("p"), atm = c.n("patm");
      if (!fin(p, atm)) return MISSING;
      const abs = c.seg("mode") === "g2a" ? p + atm : p;
      const gauge = c.seg("mode") === "g2a" ? p : p - atm;
      const unit = c.u("p");
      const w = [];
      if (atm <= 0) w.push(err("الضغط الجوي يجب أن يكون أكبر من الصفر."));
      else if (atm < 60000 || atm > 110000) w.push(warn("الضغط الجوي المُدخل خارج المدى الأرضي المعتاد (≈ 60–110 kPa)."));
      if (abs < 0) w.push(err("الضغط المطلق لا يمكن أن يكون سالباً (الفراغ لا يتجاوز الضغط الجوي)."));
      const first = c.seg("mode") === "g2a"
        ? [{ label: "الضغط المطلق (psia)", cat: "pressure", base: abs, unit }, { label: "الضغط القياسي (psig)", cat: "pressure", base: gauge, unit }]
        : [{ label: "الضغط القياسي (psig)", cat: "pressure", base: gauge, unit }, { label: "الضغط المطلق (psia)", cat: "pressure", base: abs, unit }];
      return { results: first, warnings: w, formula: "P(abs) = P(gauge) + P(atm)" };
    }
  },

  /* ---------- 2) تحويلات الغاز ---------- */
  {
    id: "gas",
    title: "حجم الغاز بين ظروفين (P, T, Z)",
    desc: "تحويل حجم الغاز بين ظروف ضغط وحرارة مختلفة مع معامل الانحراف Z. استخدم الضغط المطلق (abs) دائماً.",
    fields: [
      { id: "v1", kind: "num", cat: "volume", unit: "ft³", def: "1000", label: "الحجم V₁ عند الظروف الأولى" },
      { id: "p1", kind: "num", cat: "pressure", unit: "psi", def: "3000", label: "الضغط P₁ (مطلق psia)" },
      { id: "t1", kind: "num", cat: "temperature", unit: "°F", def: "200", label: "الحرارة T₁" },
      { id: "z1", kind: "num", def: "0.85", label: "معامل Z₁" },
      { id: "gg", kind: "num", def: "0.65", label: "الكثافة النسبية للغاز γg (الهواء = 1)", hint: "تُستخدم فقط لتقدير Z (غاز خالٍ من CO₂ وH₂S)." },
      { id: "ez1", kind: "btn", label: "قدّر Z₁ تلقائياً", run: c => c.estimateZ("z1", c.n("p1"), c.n("t1")) },
      { id: "target", kind: "seg", label: "الظروف المستهدفة", def: "api",
        options: [["api", "قياسي API"], ["iso", "قياسي ISO"], ["custom", "مخصص"]] },
      { id: "info", kind: "info", show: s => s.target !== "custom",
        text: s => s.target === "api" ? "الظروف القياسية API: 14.696 psia و60°F." : "الظروف القياسية ISO: 101.325 kPa و15°C." },
      { id: "p2", kind: "num", cat: "pressure", unit: "psi", def: "14.696", label: "الضغط P₂ (مطلق psia)", show: s => s.target === "custom" },
      { id: "t2", kind: "num", cat: "temperature", unit: "°F", def: "60", label: "الحرارة T₂", show: s => s.target === "custom" },
      { id: "z2", kind: "num", def: "1", label: "معامل Z₂", hint: "عند الظروف القياسية Z ≈ 1." },
      { id: "ez2", kind: "btn", label: "قدّر Z₂ تلقائياً", run: c => {
          const t = c.seg("target");
          const p = t === "custom" ? c.n("p2") : (t === "api" ? K.ATM_PSI * K.PSI : 101325);
          const T = t === "custom" ? c.n("t2") : (t === "api" ? (60 + 459.67) * 5 / 9 : 288.15);
          c.estimateZ("z2", p, T);
        } }
    ],
    compute(c) {
      const t = c.seg("target");
      const v1 = c.n("v1"), p1 = c.n("p1"), t1 = c.n("t1"), z1 = c.n("z1"), z2 = c.n("z2");
      let p2, t2;
      if (t === "api") { p2 = K.ATM_PSI * K.PSI; t2 = (60 + 459.67) * 5 / 9; }
      else if (t === "iso") { p2 = 101325; t2 = 288.15; }
      else { p2 = c.n("p2"); t2 = c.n("t2"); }
      if (!fin(v1, p1, t1, z1, z2, p2, t2)) return MISSING;
      const w = [];
      if (p1 <= 0 || p2 <= 0) w.push(err("الضغط المطلق يجب أن يكون أكبر من الصفر."));
      if (t1 <= 0 || t2 <= 0) w.push(err("درجة الحرارة المطلقة يجب أن تكون أكبر من الصفر (أعلى من الصفر المطلق)."));
      if (z1 <= 0 || z2 <= 0) w.push(err("معامل Z يجب أن يكون أكبر من الصفر."));
      if (v1 < 0) w.push(err("الحجم لا يمكن أن يكون سالباً."));
      if (z1 > 2 || z2 > 2) w.push(warn("قيمة Z أكبر من 2 غير معتادة للغاز الطبيعي، راجع المدخلات."));
      if (w.some(x => x.level === "err")) return { results: [], warnings: w };
      const v2 = v1 * (p1 / p2) * (t2 / t1) * (z2 / z1);
      const res = [{ label: "الحجم V₂ عند الظروف الثانية", cat: "volume", base: v2, unit: c.u("v1") }];
      if (t !== "custom") res.push({ label: "الحجم V₂ بوحدات الغاز القياسية", cat: "gasvol", base: v2, unit: t === "api" ? "scf" : "Sm³" });
      res.push({ label: "نسبة التمدد V₂ / V₁", plain: v2 / v1, digits: 4 });
      if (v1 > 0) res.push({ label: "معامل حجم الغاز Bg = V₁ / V₂", plain: v1 / v2, digits: 6 });
      return { results: res, warnings: w, formula: "P₁V₁ / (Z₁T₁) = P₂V₂ / (Z₂T₂)    (T مطلقة بالكلفن)" };
    }
  },

  /* ---------- 3) اللزوجة ---------- */
  {
    id: "visc",
    title: "اللزوجة الديناميكية ↔ الحركية",
    desc: "التحويل بين اللزوجة الديناميكية μ والحركية ν باستخدام الكثافة: ν = μ / ρ.",
    fields: [
      { id: "mode", kind: "seg", label: "اتجاه التحويل", def: "m2k", options: [["m2k", "ديناميكية ← حركية"], ["k2m", "حركية ← ديناميكية"]] },
      { id: "mu", kind: "num", cat: "viscosity", unit: "cP", def: "5", label: "اللزوجة الديناميكية μ", show: s => s.mode === "m2k" },
      { id: "nu", kind: "num", cat: "kinematic", unit: "cSt", def: "5", label: "اللزوجة الحركية ν", show: s => s.mode === "k2m" },
      { id: "rho", kind: "num", cat: "density", unit: "g/cm³", def: "0.85", label: "الكثافة ρ",
        hint: "يجب أن تكون عند نفس درجة حرارة قياس اللزوجة." }
    ],
    compute(c) {
      const rho = c.n("rho");
      const x = c.seg("mode") === "m2k" ? c.n("mu") : c.n("nu");
      if (!fin(rho, x)) return MISSING;
      const w = [];
      if (rho <= 0) w.push(err("الكثافة يجب أن تكون أكبر من الصفر."));
      if (x < 0) w.push(err("اللزوجة لا يمكن أن تكون سالبة."));
      if (w.length) return { results: [], warnings: w };
      return c.seg("mode") === "m2k"
        ? { results: [{ label: "اللزوجة الحركية ν", cat: "kinematic", base: x / rho, unit: "cSt" }], warnings: w, formula: "ν = μ / ρ" }
        : { results: [{ label: "اللزوجة الديناميكية μ", cat: "viscosity", base: x * rho, unit: "cP" }], warnings: w, formula: "μ = ν × ρ" };
    }
  },

  /* ---------- 4) Mud Weight & Hydrostatic ---------- */
  {
    id: "mud",
    title: "وزن الطين والضغط الهيدروستاتيكي",
    desc: "حساب الضغط الهيدروستاتيكي (Hydrostatic Pressure) ووزن الطين المكافئ (EMW) والعمق وفرق الضغط.",
    fields: [
      { id: "mode", kind: "seg", label: "المطلوب حسابه", def: "ph",
        options: [["ph", "الضغط"], ["emw", "EMW"], ["dep", "العمق"], ["ob", "Overbalance"]] },
      { id: "k", kind: "seg", label: "ثابت التحويل", def: "field", options: [["field", "0.052 (حقلي)"], ["exact", "0.05195 (دقيق)"]] },
      { id: "mw", kind: "num", cat: "density", unit: "ppg", def: "10", label: "وزن الطين MW", show: s => s.mode !== "emw" },
      { id: "tvd", kind: "num", cat: "length", unit: "ft", def: "10000", label: "العمق الرأسي الحقيقي TVD", show: s => s.mode !== "dep" },
      { id: "pr", kind: "num", cat: "pressure", unit: "psi", def: "5200", label: "الضغط الهيدروستاتيكي", show: s => s.mode === "emw" || s.mode === "dep" },
      { id: "pp", kind: "num", cat: "pressure", unit: "psi", def: "4800", label: "ضغط المسام Pore Pressure", show: s => s.mode === "ob" }
    ],
    compute(c) {
      const m = c.seg("mode");
      const Kc = c.seg("k") === "field" ? MUD_K_FIELD : MUD_K_EXACT;
      const mw = c.n("mw") / K.PPG, tvd = c.n("tvd") / K.FT, pr = c.n("pr") / K.PSI, pp = c.n("pp") / K.PSI;
      const needs = { ph: [mw, tvd], emw: [tvd, pr], dep: [mw, pr], ob: [mw, tvd, pp] }[m];
      if (!fin(...needs)) return MISSING;
      const w = [];
      if (needs.some(x => x <= 0) && m !== "ob") w.push(err("القيم يجب أن تكون أكبر من الصفر."));
      if (m === "ob" && (mw <= 0 || tvd <= 0)) w.push(err("وزن الطين والعمق يجب أن يكونا أكبر من الصفر."));
      if (w.length) return { results: [], warnings: w };
      const res = [];
      let formula = `P = ${Kc === MUD_K_FIELD ? "0.052" : "0.05195"} × MW(ppg) × TVD(ft)`;
      if (m === "ph" || m === "ob") {
        const p = Kc * mw * tvd;
        res.push({ label: "الضغط الهيدروستاتيكي", cat: "pressure", base: p * K.PSI, unit: "psi" });
        res.push({ label: "تدرج الضغط", cat: "pgrad", base: Kc * mw * K.PSI / K.FT, unit: "psi/ft" });
        if (m === "ob") {
          const d = p - pp;
          res.push({ label: "فرق الضغط (Overbalance)", cat: "pressure", base: d * K.PSI, unit: "psi" });
          res.push({ label: "الحالة", text: d > 0 ? "Overbalanced — ضغط الطين أعلى من ضغط المسام (آمن)." : d < 0 ? "Underbalanced — ضغط الطين أقل من ضغط المسام." : "Balanced — الضغطان متساويان." });
          if (d < 0) w.push(err("خطر تدفق السوائل من التكوين (Kick). ارفع وزن الطين أو راجع بيانات ضغط المسام."));
          formula += "    ΔP = P(hyd) − P(pore)";
        }
      } else if (m === "emw") {
        const e = pr / (Kc * tvd);
        res.push({ label: "وزن الطين المكافئ EMW", cat: "density", base: e * K.PPG, unit: "ppg" });
        res.push({ label: "تدرج الضغط", cat: "pgrad", base: pr / tvd * K.PSI / K.FT, unit: "psi/ft" });
        formula = `EMW(ppg) = P / (${Kc === MUD_K_FIELD ? "0.052" : "0.05195"} × TVD(ft))`;
      } else {
        res.push({ label: "العمق TVD", cat: "length", base: pr / (Kc * mw) * K.FT, unit: "ft" });
        formula = `TVD(ft) = P / (${Kc === MUD_K_FIELD ? "0.052" : "0.05195"} × MW(ppg))`;
      }
      return { results: res, warnings: w, formula };
    }
  },

  /* ---------- 5) API Gravity / SG ---------- */
  {
    id: "api",
    title: "API Gravity ↔ Specific Gravity",
    desc: "التحويل بين درجة API والكثافة النوعية (SG عند 60°F/60°F) مع الكثافة بوحدات مختلفة.",
    fields: [
      { id: "mode", kind: "seg", label: "اتجاه التحويل", def: "a2s", options: [["a2s", "API ← SG"], ["s2a", "SG ← API"]] },
      { id: "api", kind: "num", def: "35", label: "كثافة API (°API)", show: s => s.mode === "a2s" },
      { id: "sg", kind: "num", def: "0.85", label: "الكثافة النوعية SG", show: s => s.mode === "s2a" }
    ],
    compute(c) {
      const a2s = c.seg("mode") === "a2s";
      const x = a2s ? c.n("api") : c.n("sg");
      if (!fin(x)) return MISSING;
      const w = [];
      if (a2s && x <= -131.5) return { results: [], warnings: [err("قيمة API غير صالحة (يجب أن تكون أكبر من −131.5).")] };
      if (!a2s && x <= 0) return { results: [], warnings: [err("الكثافة النوعية يجب أن تكون أكبر من الصفر.")] };
      const sg = a2s ? 141.5 / (131.5 + x) : x;
      const api = a2s ? x : 141.5 / x - 131.5;
      if (api < 5 || api > 70) w.push(warn("درجة API خارج المدى الشائع للنفط الخام (≈ 5–70)."));
      const cls = api > 31.1 ? "نفط خفيف (Light)" : api >= 22.3 ? "نفط متوسط (Medium)" : api >= 10 ? "نفط ثقيل (Heavy)" : "فائق الثقل (Extra heavy) — أثقل من الماء أو قريب منه";
      const rho = sg * K.WATER60F;
      return {
        results: [
          a2s ? { label: "الكثافة النوعية SG", plain: sg, digits: 5 } : { label: "كثافة API", plain: api, digits: 3 },
          { label: "الكثافة", cat: "density", base: rho, unit: "kg/m³" },
          { label: "الكثافة", cat: "density", base: rho, unit: "ppg" },
          { label: "الكثافة", cat: "density", base: rho, unit: "lb/ft³" },
          { label: "التصنيف التقريبي", text: cls }
        ],
        warnings: w, formula: "SG = 141.5 / (131.5 + °API)    ،    °API = 141.5 / SG − 131.5"
      };
    }
  },

  /* ---------- 6) Annular Volume & Capacity ---------- */
  {
    id: "annular",
    title: "السعة والحجم الحلقي (Annulus)",
    desc: "سعة الأنبوب والحيّز الحلقي بين البئر والأنبوب وحجم السائل لطول معين، مع إزاحة معدن الأنبوب.",
    fields: [
      { id: "dh", kind: "num", cat: "length", unit: "in", def: "12.25", label: "القطر الداخلي للبئر/الغلاف (Hole ID)" },
      { id: "dpo", kind: "num", cat: "length", unit: "in", def: "5", label: "القطر الخارجي للأنبوب (Pipe OD)" },
      { id: "dpi", kind: "num", cat: "length", unit: "in", def: "4.276", label: "القطر الداخلي للأنبوب (Pipe ID) — اختياري",
        hint: "اتركه فارغاً إن لم تحتج سعة الأنبوب وإزاحته." },
      { id: "len", kind: "num", cat: "length", unit: "ft", def: "1000", label: "الطول" }
    ],
    compute(c) {
      const dh = c.n("dh"), dpo = c.n("dpo"), dpi = c.n("dpi"), len = c.n("len");
      if (!fin(dh, dpo, len)) return MISSING;
      const w = [];
      if (dh <= 0 || dpo < 0 || len < 0) w.push(err("الأقطار والطول يجب أن تكون قيماً موجبة."));
      if (dpo >= dh) w.push(err("قطر الأنبوب الخارجي يجب أن يكون أصغر من قطر البئر."));
      if (Number.isFinite(dpi) && dpi <= 0) w.push(err("القطر الداخلي للأنبوب يجب أن يكون أكبر من الصفر."));
      if (Number.isFinite(dpi) && dpi >= dpo) w.push(err("القطر الداخلي للأنبوب يجب أن يكون أصغر من قطره الخارجي."));
      if (w.length) return { results: [], warnings: w };
      const area = d => Math.PI / 4 * d * d;           // م² (لأن d بالمتر) = م³/م
      const metric = ["mm", "cm", "m"].includes(c.u("dh"));
      const capU = metric ? "L/m" : "bbl/ft", volU = metric ? "m³" : "bbl";
      const ann = area(dh) - area(dpo);
      const res = [
        { label: "السعة الحلقية (Annular Capacity)", cat: "capacity", base: ann, unit: capU },
        { label: "الحجم الحلقي (Annular Volume)", cat: "volume", base: ann * len, unit: volU }
      ];
      if (Number.isFinite(dpi)) {
        res.push({ label: "سعة الأنبوب من الداخل (Pipe Capacity)", cat: "capacity", base: area(dpi), unit: capU });
        res.push({ label: "الحجم داخل الأنبوب", cat: "volume", base: area(dpi) * len, unit: volU });
        res.push({ label: "إزاحة المعدن (Metal Displacement)", cat: "capacity", base: area(dpo) - area(dpi), unit: capU });
        res.push({ label: "حجم إزاحة المعدن", cat: "volume", base: (area(dpo) - area(dpi)) * len, unit: volU });
      }
      return { results: res, warnings: w, formula: "C(bbl/ft) = D² / 1029.4  ،  Annulus = (Dh² − Dp²) / 1029.4   (الأقطار بالبوصة)" };
    }
  }
];
