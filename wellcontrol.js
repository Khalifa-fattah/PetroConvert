"use strict";
/* ============================================================
   PetroConvert - التحكم في البئر (Well Control)
   الحساب يتم بوحدات النظام المختار مباشرة: C = 0.052 (حقلي) أو 0.0981 (متري)
   ============================================================ */
const WC_UNITS = {          // q: [حقلي، متري، معامل (متري = حقلي × المعامل)]
  p:    ["psi", "bar", 0.0689475729],
  len:  ["ft", "m", 0.3048],
  mw:   ["ppg", "SG", 0.119826427],
  vol:  ["bbl", "L", 158.987295],
  cap:  ["bbl/ft", "L/m", 521.611857],
  out:  ["bbl/stk", "L/stk", 158.987295],
  grad: ["psi/ft", "bar/m", 0.226206],
  rate: ["psi/h", "bar/h", 0.0689475729],
  spm:  ["spm", "spm", 1], in: ["in", "in", 1], pct: ["%", "%", 1], stk: ["stk", "stk", 1]
};
const wcSys = metric => ({
  metric, C: metric ? 0.0981 : 0.052, unit: q => WC_UNITS[q][metric ? 1 : 0],
  capK: metric ? 0.5067 : 1 / 1029.4,                  // السعة = K × D² (D بالبوصة)
  pumpK: metric ? 0.03861 : 0.000243,                  // مضخة ثلاثية
  bar: metric ? 4.2 : 35,                              // كثافة الباريت
  mwDec: metric ? 100 : 10
});
const wcNum = (x, d = 2) => Engine.fmt(x, d, false);
const roundUp = (x, k) => Math.ceil(x * k - 1e-7) / k;
const roundDown = (x, k) => Math.floor(x * k + 1e-7) / k;

/* تعريف المدخلات المشتركة: القيمة تُكتب مرة واحدة وتستخدمها كل المعادلات */
const WC_IN = {
  mw: ["وزن الطين الحالي MW / OMW", "mw"], tvd: ["العمق الرأسي TVD", "len"], tmd: ["العمق المقاس MD", "len"],
  sidpp: ["ضغط أنبوب الحفر المغلق SIDPP", "p"], sicp: ["ضغط الغلاف المغلق SICP", "p"],
  scrp: ["ضغط الدوران البطيء SCRP", "p"], dpa: ["فاقد الاحتكاك في الحلقة ΔPa", "p"],
  gain: ["الزيادة في الحوض Pit Gain", "vol"], capdc: ["السعة الحلقية حول أنابيب الوزن DC", "cap"],
  capdp: ["السعة الحلقية حول أنابيب الحفر DP", "cap"], ldc: ["طول أنابيب الوزن DC", "len"],
  hv: ["الارتفاع الرأسي للتدفق (للمائل والأفقي)", "len"],
  tvds: ["العمق الرأسي لحذاء الغلاف Shoe TVD", "len"], lot: ["ضغط الاختبار على السطح LOT / FIT", "p"],
  lotmw: ["وزن الطين أثناء الاختبار", "mw"], mamw: ["أقصى وزن طين مسموح عند الحذاء (EMW)", "mw"],
  kmw: ["وزن طين القتل KMW", "mw"], vmud: ["حجم الطين في النظام", "vol"],
  id: ["القطر الداخلي لأسطوانة المضخة (Liner)", "in"], stroke: ["طول الشوط", "in"], eff: ["الكفاءة الحجمية", "pct"],
  out: ["إنتاج المضخة لكل ضربة", "out"], spm: ["سرعة القتل", "spm"],
  p1: ["ضغط المضخة الحالي P₁", "p"], spm1: ["السرعة الحالية SPM₁", "spm"], spm2: ["السرعة الجديدة SPM₂", "spm"],
  mw2: ["وزن الطين الجديد", "mw"], dsicp: ["معدل ارتفاع SICP", "rate"],
  ba: ["الضغط الابتدائي للغاز P₁ (مطلق)", "p"], bv: ["الحجم الابتدائي V₁", "vol"], bp2: ["الضغط الجديد P₂ (مطلق)", "p"],
  margin: ["هامش الأمان المطلوب", "p"], lpull: ["طول الأنابيب المسحوبة", "len"],
  pcap: ["السعة الداخلية للأنبوب", "cap"], disp: ["إزاحة معدن الأنبوب", "cap"], ccap: ["سعة الغلاف", "cap"],
  dh: ["قطر البئر أو الغلاف الداخلي", "in"], od: ["القطر الخارجي للأنبوب", "in"], pid: ["القطر الداخلي للأنبوب", "in"],
  dinc: ["مقدار زيادة ضغط أنبوب الحفر", "p"], pf: ["ضغط المكمن", "p"],
  qm: ["معدل ضخ الطين (bbl/h أو L/h)", "vol"], qg: ["معدل دخول الغاز (bbl/h أو L/h)", "vol"],
  ki: ["شدة الدفقة (الزيادة المكافئة في ضغط المكمن)", "mw"], gi: ["تدرج الغاز", "grad"],
  dpcap: ["سعة DP الداخلية", "cap"], hwcap: ["سعة HWDP الداخلية (اختياري)", "cap"], hwlen: ["طول HWDP (اختياري)", "len"],
  dccap: ["سعة DC الداخلية", "cap"], surf: ["حجم خطوط السطح (اختياري)", "vol"],
  ohdc: ["السعة الحلقية DC / البئر المفتوح", "cap"], ohdp: ["السعة الحلقية DP / البئر المفتوح", "cap"],
  csdp: ["السعة الحلقية DP / الغلاف", "cap"], shoemd: ["العمق المقاس للحذاء Shoe MD", "len"],
  kopmd: ["نقطة بدء الانحناء KOP (MD)", "len"], koptvd: ["KOP (TVD)", "len"],
  eobmd: ["نهاية الانحناء EOB (MD)", "len"], eobtvd: ["EOB (TVD)", "len"]
};
const WC_OPTIONAL = ["hv", "hwcap", "hwlen", "surf"];
const WC_NEGATIVE_OK = [];

/* كل معادلة: inputs ثم run(v, s, well) وتُرجع { rows:[{label,val,q,d,f,sub}], notes:[{level,text}], table } */
const row = (label, val, q, f, sub, d) => ({ label, val, q, f, sub, d });
const warnN = text => ({ level: "warn", text }), errN = text => ({ level: "err", text }), infoN = text => ({ level: "info", text });
const kmwOf = (v, s) => roundUp(v.sidpp / (s.C * v.tvd) + v.mw, s.mwDec);

const WC_CALCS = [
  { id: "hp", title: "الضغط الهيدروستاتيكي وتدرج الضغط", inputs: ["mw", "tvd"], run(v, s) {
    return { rows: [
      row("الضغط الهيدروستاتيكي", s.C * v.mw * v.tvd, "p", `${s.C} × MW × TVD = P`, `${s.C} × ${wcNum(v.mw)} × ${wcNum(v.tvd)}`),
      row("تدرج الضغط", s.C * v.mw, "grad", `${s.C} × MW = Gradient`, `${s.C} × ${wcNum(v.mw)}`, 4)] };
  } },
  { id: "ecd", title: "الكثافة المكافئة للدوران ECD", inputs: ["mw", "tvd", "dpa"], run(v, s) {
    const hp = s.C * v.mw * v.tvd;
    return { rows: [
      row("ECD", v.dpa / (s.C * v.tvd) + v.mw, "mw", `ΔPa ÷ (${s.C} × TVD) + MW = ECD`, `${wcNum(v.dpa)} ÷ (${s.C} × ${wcNum(v.tvd)}) + ${wcNum(v.mw)}`),
      row("ضغط القاع أثناء الدوران", hp + v.dpa, "p", "HP + ΔPa = BHP", `${wcNum(hp)} + ${wcNum(v.dpa)}`)] };
  } },
  { id: "pf", title: "ضغط المكمن / ضغط قاع البئر", inputs: ["sidpp", "mw", "tvd"], run(v, s) {
    return { rows: [row("ضغط المكمن (= BHP والبئر مغلق)", v.sidpp + s.C * v.mw * v.tvd, "p", `SIDPP + ${s.C} × OMW × TVD = Pf`, `${wcNum(v.sidpp)} + ${s.C} × ${wcNum(v.mw)} × ${wcNum(v.tvd)}`)] };
  } },
  { id: "kmw", title: "وزن طين القتل KMW وتدرجه", inputs: ["sidpp", "tvd", "mw"], run(v, s) {
    const exact = v.sidpp / (s.C * v.tvd) + v.mw, up = roundUp(exact, s.mwDec);
    return { rows: [
      row("KMW (الدقيق)", exact, "mw", `SIDPP ÷ (${s.C} × TVD) + OMW = KMW`, `${wcNum(v.sidpp)} ÷ (${s.C} × ${wcNum(v.tvd)}) + ${wcNum(v.mw)}`, 3),
      row("KMW المعتمد (مقرب للأعلى)", up, "mw"),
      row("تدرج طين القتل", v.sidpp / v.tvd + s.C * v.mw, "grad", "SIDPP ÷ TVD + ρm = ρk", `${wcNum(v.sidpp)} ÷ ${wcNum(v.tvd)} + ${wcNum(s.C * v.mw, 4)}`, 4)] };
  } },
  { id: "icp", title: "ضغط الدوران الابتدائي والنهائي ICP / FCP", inputs: ["scrp", "sidpp", "tvd", "mw"], run(v, s) {
    const k = kmwOf(v, s);
    return { rows: [
      row("ICP", v.scrp + v.sidpp, "p", "SCRP + SIDPP = ICP", `${wcNum(v.scrp)} + ${wcNum(v.sidpp)}`),
      row("KMW المعتمد", k, "mw"),
      row("FCP", v.scrp * k / v.mw, "p", "SCRP × KMW ÷ OMW = FCP", `${wcNum(v.scrp)} × ${wcNum(k)} ÷ ${wcNum(v.mw)}`)] };
  } },
  { id: "influx", title: "ارتفاع التدفق ونوعه", inputs: ["gain", "capdc", "ldc", "capdp", "mw", "sidpp", "sicp", "hv"], run(v, s, well) {
    const dcVol = v.capdc * v.ldc, split = v.gain > dcVol;
    const h = split ? v.ldc + (v.gain - dcVol) / v.capdp : v.gain / v.capdc;
    const rows = [row("طول التدفق في الحلقة", h, "len",
      split ? "(V − V_DC) ÷ C_DP + L_DC = h" : "V ÷ C_DC = h",
      split ? `(${wcNum(v.gain)} − ${wcNum(dcVol)}) ÷ ${wcNum(v.capdp, 5)} + ${wcNum(v.ldc)}` : `${wcNum(v.gain)} ÷ ${wcNum(v.capdc, 5)}`)];
    const notes = [];
    if (split) notes.push(infoN("التدفق تجاوز أنابيب الوزن DC، فحُسب على مقطعين."));
    let hv = h;
    if (well !== "vert") {
      if (!Number.isFinite(v.hv)) {
        notes.push(warnN("في البئر المائل أو الأفقي أدخل الارتفاع الرأسي للتدفق (من بيانات المسار) لتحديد نوعه. وإذا كان التدفق كله في المقطع الأفقي يتساوى SICP تقريباً مع SIDPP ولا يمكن تحديد النوع."));
        return { rows, notes };
      }
      hv = v.hv;
    }
    if (!(hv > 0)) return { rows, notes: [...notes, errN("ارتفاع التدفق يجب أن يكون أكبر من الصفر.")] };
    const g = s.C * v.mw - (v.sicp - v.sidpp) / hv;
    const gf = s.metric ? g / WC_UNITS.grad[2] : g;    // المجالات معرفة بوحدة psi/ft
    const type = gf < 0.075 ? "القيمة أقل من تدرج الغاز المعتاد، راجع المدخلات" : gf <= 0.15 ? "غاز (Gas)"
      : gf < 0.3 ? "خليط / غير محدد (بين الغاز والنفط)" : gf <= 0.4 ? "نفط (Oil)"
      : gf < 0.47 ? "خليط / غير محدد (بين النفط والماء المالح)" : gf <= 0.52 ? "ماء مالح (Salt water)" : "أعلى من تدرج الماء المالح، راجع المدخلات";
    rows.push(row("تدرج التدفق", g, "grad", `${s.C} × MW − (SICP − SIDPP) ÷ h = Gi`, `${s.C} × ${wcNum(v.mw)} − ${wcNum(v.sicp - v.sidpp)} ÷ ${wcNum(hv)}`, 4));
    rows.push({ label: "نوع التدفق", text: type });
    return { rows, notes };
  } },
  { id: "bleed", title: "حجم النزف للحفاظ على ضغط القاع (هجرة الغاز)", inputs: ["dinc", "gain", "pf"], run(v) {
    if (v.pf <= v.dinc) return { rows: [], notes: [errN("ضغط المكمن يجب أن يكون أكبر من مقدار الزيادة.")] };
    return { rows: [row("حجم الطين الواجب تنفيسه", v.dinc * v.gain / (v.pf - v.dinc), "vol", "ΔP × Pit Gain ÷ (Pf − ΔP) = V", `${wcNum(v.dinc)} × ${wcNum(v.gain)} ÷ (${wcNum(v.pf)} − ${wcNum(v.dinc)})`)] };
  } },
  { id: "ratio", title: "نسبة الطين إلى الغاز في قاع البئر", inputs: ["qm", "qg"], run(v) {
    return { rows: [{ label: "Mud / Gas", val: v.qm / v.qg, f: "Mud rate ÷ Gas rate = Ratio", sub: `${wcNum(v.qm)} ÷ ${wcNum(v.qg)}` }] };
  } },
  { id: "lot", title: "اختبار التسرب LOT / FIT", inputs: ["lot", "tvds", "lotmw"], run(v, s) {
    const exact = v.lot / (s.C * v.tvds) + v.lotmw;
    return { rows: [
      row("الكثافة المكافئة EMW (مقربة للأسفل)", roundDown(exact, s.mwDec), "mw", `P ÷ (${s.C} × TVD) + MW = EMW`, `${wcNum(v.lot)} ÷ (${s.C} × ${wcNum(v.tvds)}) + ${wcNum(v.lotmw)}`),
      row("ضغط الكسر / الاختبار عند الحذاء", v.lot + s.C * v.lotmw * v.tvds, "p", `P + ${s.C} × MW × TVD = P_shoe`, `${wcNum(v.lot)} + ${s.C} × ${wcNum(v.lotmw)} × ${wcNum(v.tvds)}`)] };
  } },
  { id: "maasp", title: "أقصى ضغط حلقي مسموح MAASP", inputs: ["mamw", "mw", "tvds"], run(v, s) {
    const m = (v.mamw - v.mw) * s.C * v.tvds;
    return { rows: [row("MAASP", m, "p", `(EMW − MW) × ${s.C} × TVD_shoe = MAASP`, `(${wcNum(v.mamw)} − ${wcNum(v.mw)}) × ${s.C} × ${wcNum(v.tvds)}`)],
      notes: m <= 0 ? [errN("وزن الطين يساوي أو يتجاوز أقصى وزن مسموح عند الحذاء.")] : [infoN("يُعاد حساب MAASP كلما تغير وزن الطين.")] };
  } },
  { id: "kt", title: "تحمّل الدفقة Kick Tolerance (مبسط)", vertOnly: true, inputs: ["mamw", "mw", "tvds", "tvd", "ki", "gi", "capdc", "capdp"], run(v, s) {
    const maasp = (v.mamw - v.mw) * s.C * v.tvds;
    const h = (maasp - v.ki * s.C * v.tvd) / (s.C * v.mw - v.gi);
    if (!(h > 0)) return { rows: [], notes: [errN("لا يوجد تحمّل: شدة الدفقة وحدها تتجاوز ما يتحمله الحذاء، أو تدرج الغاز غير منطقي.")] };
    const pShoe = v.mamw * s.C * v.tvds, pf = (v.mw + v.ki) * s.C * v.tvd;
    const atShoe = h * v.capdp * pShoe / pf, atBottom = h * v.capdc;
    return { rows: [
      row("أقصى ارتفاع للغاز", h, "len", `(MAASP − KI × ${s.C} × TVD) ÷ (${s.C} × MW − Gi) = H`, `(${wcNum(maasp)} − ${wcNum(v.ki)} × ${s.C} × ${wcNum(v.tvd)}) ÷ (${s.C} × ${wcNum(v.mw)} − ${wcNum(v.gi, 4)})`),
      row("تحمّل الدفقة (الأصغر من الحالتين)", Math.min(atShoe, atBottom), "vol"),
      row("الحجم عند القاع (حول DC)", atBottom, "vol", "H × C_DC = V", `${wcNum(h)} × ${wcNum(v.capdc, 5)}`),
      row("حجم القاع المكافئ لفقاعة عند الحذاء", atShoe, "vol", "H × C_DP × P_shoe ÷ Pf = V", `${wcNum(h)} × ${wcNum(v.capdp, 5)} × ${wcNum(pShoe)} ÷ ${wcNum(pf)}`)],
      notes: [warnN("طريقة مبسطة (فقاعة واحدة، بئر عمودي، دون تأثير الحرارة و Z). اعتمد سياسة الشركة وبرنامج البئر.")] };
  } },
  { id: "cap", title: "السعات والإزاحة من الأقطار", inputs: ["dh", "od", "pid"], run(v, s) {
    if (!(v.dh > v.od && v.od > v.pid)) return { rows: [], notes: [errN("يجب أن يكون: قطر البئر > القطر الخارجي > القطر الداخلي.")] };
    const K2 = s.metric ? "0.5067 × " : "", tail = s.metric ? "" : " ÷ 1029.4";
    return { rows: [
      row("السعة الداخلية للأنبوب", s.capK * v.pid ** 2, "cap", `${K2}ID²${tail} = C`, `${K2}${wcNum(v.pid, 3)}²${tail}`, 5),
      row("السعة الحلقية", s.capK * (v.dh ** 2 - v.od ** 2), "cap", `${K2}(Dh² − OD²)${tail} = Ca`, `${K2}(${wcNum(v.dh, 3)}² − ${wcNum(v.od, 3)}²)${tail}`, 5),
      row("إزاحة المعدن", s.capK * (v.od ** 2 - v.pid ** 2), "cap", `${K2}(OD² − ID²)${tail} = Disp`, `${K2}(${wcNum(v.od, 3)}² − ${wcNum(v.pid, 3)}²)${tail}`, 5)] };
  } },
  { id: "pump", title: "إنتاج المضخة الثلاثية", inputs: ["id", "stroke", "eff"], run(v, s) {
    return { rows: [row("الإنتاج لكل ضربة", s.pumpK * v.id ** 2 * v.stroke * v.eff / 100, "out", `${s.pumpK} × D² × L × η = Output`, `${s.pumpK} × ${wcNum(v.id, 3)}² × ${wcNum(v.stroke)} × ${wcNum(v.eff / 100, 3)}`, 4)] };
  } },
  { id: "strokes", title: "عدد الضربات وزمن الدوران", inputs: ["tmd", "shoemd", "dpcap", "hwcap", "hwlen", "dccap", "ldc", "surf", "ohdc", "ohdp", "csdp", "out", "spm"], run(v) {
    const hw = v.hwlen || 0, dpLen = v.tmd - v.ldc - hw, ohLen = v.tmd - v.shoemd - v.ldc;
    if (dpLen < 0 || ohLen < 0) return { rows: [], notes: [errN("أطوال الأنابيب أو عمق الحذاء لا تتفق مع العمق المقاس MD.")] };
    const string = dpLen * v.dpcap + hw * (v.hwcap || v.dpcap) + v.ldc * v.dccap;
    const openHole = v.ldc * v.ohdc + ohLen * v.ohdp, cased = v.shoemd * v.csdp;
    const part = (name, vol) => [row(`${name}: الحجم`, vol, "vol"), row(`${name}: الضربات`, Math.round(vol / v.out), "stk", "Volume ÷ Output = Strokes", `${wcNum(vol)} ÷ ${wcNum(v.out, 4)}`, 0),
      { label: `${name}: الزمن (دقيقة)`, val: vol / v.out / v.spm, d: 1 }];
    return { rows: [...part("السطح ← لقمة الحفر", string + (v.surf || 0)), ...part("اللقمة ← الحذاء", openHole), ...part("اللقمة ← السطح", openHole + cased),
      ...part("الدورة الكاملة", string + (v.surf || 0) + openHole + cased)],
      notes: [infoN("يفترض أن DC كلها في البئر المفتوح، وأن السعة الحلقية حول HWDP مثل DP.")] };
  } },
  { id: "killsheet", title: "Kill Sheet وجدول ضغط أنبوب الحفر", killsheet: true,
    inputs: well => ["mw", "tvd", ...(well === "vert" ? [] : ["tmd", "kopmd", "koptvd", "eobmd", "eobtvd"]), "sidpp", "scrp", "dpcap", "hwcap", "hwlen", "dccap", "ldc", "surf", "out", "spm"],
    run(v, s, well) {
      const tmd = well === "vert" ? v.tvd : v.tmd, hw = v.hwlen || 0, dpLen = tmd - v.ldc - hw;
      if (dpLen < 0) return { rows: [], notes: [errN("أطوال HWDP و DC أكبر من عمق البئر.")] };
      let points = [{ name: "السطح", md: 0, tvd: 0 }];
      if (well !== "vert") {
        if (!(v.kopmd <= v.eobmd && v.eobmd <= tmd && v.koptvd <= v.eobtvd && v.eobtvd <= v.tvd * 1.001 && v.koptvd <= v.kopmd && v.eobtvd <= v.eobmd && v.tvd <= tmd))
          return { rows: [], notes: [errN("راجع بيانات المسار: KOP ثم EOB ثم العمق الكلي، وكل TVD لا يتجاوز MD.")] };
        points.push({ name: "KOP", md: v.kopmd, tvd: v.koptvd }, { name: "EOB", md: v.eobmd, tvd: v.eobtvd });
      }
      points.push({ name: "اللقمة", md: tmd, tvd: v.tvd });
      const k = kmwOf(v, s), icp = v.scrp + v.sidpp, fcp = v.scrp * k / v.mw;
      const vol = (v.surf || 0) + dpLen * v.dpcap + hw * (v.hwcap || v.dpcap) + v.ldc * v.dccap;
      const total = vol / v.out;
      const pAt = pt => v.scrp + (fcp - v.scrp) * pt.md / tmd + Math.max(0, v.sidpp - (k - v.mw) * s.C * pt.tvd);
      const table = [];
      const steps = well === "vert" ? 10 : 4;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        if (b.md <= a.md) continue;
        for (let j = (table.length ? 1 : 0); j <= steps; j++) {
          const t = j / steps, md = a.md + (b.md - a.md) * t;
          table.push([j === steps ? b.name : j === 0 ? a.name : "", Math.round(total * md / tmd), wcNum(md, 0), wcNum(pAt(a) + (pAt(b) - pAt(a)) * t, s.metric ? 1 : 0)]);
        }
      }
      const rows = [
        row("KMW المعتمد", k, "mw", `SIDPP ÷ (${s.C} × TVD) + OMW = KMW`, `${wcNum(v.sidpp)} ÷ (${s.C} × ${wcNum(v.tvd)}) + ${wcNum(v.mw)}`),
        row("ICP", icp, "p", "SCRP + SIDPP = ICP", `${wcNum(v.scrp)} + ${wcNum(v.sidpp)}`),
        row("FCP", fcp, "p", "SCRP × KMW ÷ OMW = FCP", `${wcNum(v.scrp)} × ${wcNum(k)} ÷ ${wcNum(v.mw)}`),
        row("ضربات السطح ← اللقمة", Math.round(total), "stk", undefined, undefined, 0),
        { label: "الزمن (دقيقة)", val: total / v.spm, d: 1 }];
      if (well === "vert" && total > 0) rows.push(row("هبوط الضغط لكل 100 ضربة", (icp - fcp) * 100 / total, "p", "(ICP − FCP) × 100 ÷ Strokes = ΔP", `(${wcNum(icp)} − ${wcNum(fcp)}) × 100 ÷ ${wcNum(total, 0)}`));
      return { rows, table: { head: ["النقطة", "الضربات", `MD (${s.unit("len")})`, `DPP (${s.unit("p")})`], body: table },
        notes: [infoN("الضربات موزعة على MD بافتراض سعة منتظمة للأنابيب. راجع الورقة مع ورقة القتل المعتمدة قبل أي استخدام ميداني.")] };
    } },
  { id: "kill_w", title: "الباريت وزيادة الحجم عند رفع وزن الطين", inputs: ["mw", "kmw", "vmud"], run(v, s) {
    if (!(v.kmw > v.mw && v.kmw < s.bar)) return { rows: [], notes: [errN("وزن القتل يجب أن يكون أكبر من الحالي وأقل من كثافة الباريت.")] };
    const ratio = (v.kmw - v.mw) / (s.bar - v.kmw), inc = v.vmud * ratio;
    const first = s.metric
      ? { label: "الباريت المطلوب (kg)", val: 4200 * ratio * v.vmud / 1000, d: 0, f: "4200 × (W₂ − W₁) ÷ (4.2 − W₂) × V ÷ 1000 = kg", sub: `4200 × ${wcNum(v.kmw - v.mw)} ÷ ${wcNum(s.bar - v.kmw)} × ${wcNum(v.vmud)} ÷ 1000` }
      : { label: "الباريت المطلوب (كيس 100 رطل)", val: 1470 * ratio * v.vmud / 100, d: 0, f: "1470 × (W₂ − W₁) ÷ (35 − W₂) × V ÷ 100 = sacks", sub: `1470 × ${wcNum(v.kmw - v.mw)} ÷ ${wcNum(s.bar - v.kmw)} × ${wcNum(v.vmud)} ÷ 100` };
    return { rows: [first, row("زيادة الحجم", inc, "vol", `V × (W₂ − W₁) ÷ (${s.bar} − W₂) = ΔV`, `${wcNum(v.vmud)} × ${wcNum(v.kmw - v.mw)} ÷ ${wcNum(s.bar - v.kmw)}`)] };
  } },
  { id: "spm", title: "ضغط المضخة عند تغيير السرعة أو وزن الطين", inputs: ["p1", "spm1", "spm2", "mw", "mw2"], run(v) {
    return { rows: [
      row("الضغط عند السرعة الجديدة (تقريبي)", v.p1 * (v.spm2 / v.spm1) ** 2, "p", "P₁ × SPM₂² ÷ SPM₁² = P₂", `${wcNum(v.p1)} × ${wcNum(v.spm2)}² ÷ ${wcNum(v.spm1)}²`),
      row("الضغط عند وزن الطين الجديد (تقريبي)", v.p1 * v.mw2 / v.mw, "p", "P₁ × MW₂ ÷ MW₁ = P₂", `${wcNum(v.p1)} × ${wcNum(v.mw2)} ÷ ${wcNum(v.mw)}`)] };
  } },
  { id: "migr", title: "معدل هجرة الغاز", inputs: ["dsicp", "mw"], run(v, s) {
    return { rows: [{ label: `معدل الهجرة (${s.unit("len")}/h)`, val: v.dsicp / (s.C * v.mw), f: `ΔSICP/h ÷ (${s.C} × MW) = Rate`, sub: `${wcNum(v.dsicp)} ÷ (${s.C} × ${wcNum(v.mw)})` }] };
  } },
  { id: "boyle", title: "قانون بويل (تمدد الغاز)", inputs: ["ba", "bv", "bp2"], run(v) {
    return { rows: [row("الحجم الجديد V₂", v.ba * v.bv / v.bp2, "vol", "P₁ × V₁ ÷ P₂ = V₂", `${wcNum(v.ba)} × ${wcNum(v.bv)} ÷ ${wcNum(v.bp2)}`)] };
  } },
  { id: "tripm", title: "هامش السحب Trip Margin", inputs: ["mw", "margin", "tvd"], run(v, s) {
    return { rows: [row("وزن الطين مع الهامش", roundUp(v.margin / (s.C * v.tvd) + v.mw, s.mwDec), "mw", `P_margin ÷ (${s.C} × TVD) + MW = MW_trip`, `${wcNum(v.margin)} ÷ (${s.C} × ${wcNum(v.tvd)}) + ${wcNum(v.mw)}`)] };
  } },
  { id: "tripdrop", title: "هبوط الضغط أثناء سحب الأنابيب", inputs: ["lpull", "disp", "pcap", "ccap", "mw"], run(v, s) {
    const dry = v.ccap - v.disp, wet = v.ccap - v.pcap - v.disp;
    if (!(dry > 0 && wet > 0)) return { rows: [], notes: [errN("سعة الغلاف يجب أن تكون أكبر من سعة الأنبوب وإزاحته.")] };
    return { rows: [
      row("سحب جاف (Dry)", v.lpull * v.disp * s.C * v.mw / dry, "p", `L × Disp × ${s.C} × MW ÷ (C_csg − Disp) = ΔP`, `${wcNum(v.lpull)} × ${wcNum(v.disp, 5)} × ${s.C} × ${wcNum(v.mw)} ÷ ${wcNum(dry, 5)}`),
      row("سحب رطب (Wet)", v.lpull * (v.pcap + v.disp) * s.C * v.mw / wet, "p", `L × (C_pipe + Disp) × ${s.C} × MW ÷ (C_csg − C_pipe − Disp) = ΔP`, `${wcNum(v.lpull)} × ${wcNum(v.pcap + v.disp, 5)} × ${s.C} × ${wcNum(v.mw)} ÷ ${wcNum(wet, 5)}`)],
      notes: [infoN("الحساب دون تعبئة البئر أثناء السحب.")] };
  } }
];

/* ---------- الواجهة ---------- */
const WellUI = (() => {
  const state = () => {
    const d = Store.data;
    if (!d.well || typeof d.well !== "object") d.well = {};
    const w = d.well;
    if (!["field", "metric"].includes(w.sys)) w.sys = "field";
    if (!["vert", "dev", "horiz"].includes(w.type)) w.type = "vert";
    if (!w.vals || typeof w.vals !== "object") w.vals = {};
    return w;
  };
  const current = () => WC_CALCS.find(c => c.id === state().calc) || WC_CALCS.find(c => c.id === "kmw");
  const inputsOf = c => (typeof c.inputs === "function" ? c.inputs(state().type) : c.inputs);

  function setSystem(sys) {                       // تحويل كل القيم المدخلة عند تبديل النظام
    const w = state();
    if (w.sys === sys) return;
    for (const [id, raw] of Object.entries(w.vals)) {
      const x = parseNum(raw), def = WC_IN[id];
      if (!def || !Number.isFinite(x)) continue;
      const k = WC_UNITS[def[1]][2];
      if (k !== 1) w.vals[id] = String(Number((sys === "metric" ? x * k : x / k).toPrecision(8)));
    }
    w.sys = sys; Store.save(); render();
  }

  const seg = (label, options, value, onPick) => h("div", { class: "calc-field" }, h("span", { class: "lbl", text: label }),
    h("div", { class: "seg", role: "radiogroup", "aria-label": label },
      options.map(([val, text]) => h("button", { type: "button", role: "radio", "aria-checked": value === val ? "true" : "false", onclick: () => onPick(val) }, text))));

  function render() {
    const w = state(), c = current(), s = wcSys(w.sys === "metric");
    setSelectBtn($("calcBtn"), c.title);
    $("calcDesc").textContent = "القيم المشتركة (مثل TVD و SIDPP) تُكتب مرة واحدة وتظهر في كل المعادلات.";
    const form = $("calcForm");
    form.replaceChildren(
      seg("الوحدات", [["field", "حقلية"], ["metric", "مترية"]], w.sys, setSystem),
      seg("نوع البئر", [["vert", "عمودي"], ["dev", "مائل"], ["horiz", "أفقي"]], w.type, t => { w.type = t; Store.save(); render(); }));
    for (const id of inputsOf(c)) {
      if (id === "hv" && w.type === "vert") continue;
      const [label, q] = WC_IN[id];
      const inputId = `wc-${id}`;
      const input = h("input", { id: inputId, class: "num-input", type: "text", inputmode: "decimal", autocomplete: "off", dir: "ltr", value: w.vals[id] ?? "" });
      input.addEventListener("input", () => { w.vals[id] = input.value; Store.save(); compute(); });
      form.append(h("div", { class: "calc-field" }, h("label", { class: "lbl", for: inputId, text: bidi(`${label} (${s.unit(q)})`) }), input));
    }
    form.append(h("button", { type: "button", class: "ghost-btn", text: "مسح القيم", onclick: () =>
      Sheet.dialog({ title: "مسح القيم", message: "مسح كل قيم التحكم في البئر المدخلة؟", buttons: [{ label: "إلغاء" }, { label: "مسح", primary: true, danger: true, cb: () => { w.vals = {}; Store.save(); render(); } }] }) }));
    compute();
  }

  function compute() {
    const w = state(), c = current(), s = wcSys(w.sys === "metric");
    const msgs = $("calcMessages"), box = $("calcResults");
    $("calcFormula").hidden = true;
    const notes = [], v = {};
    let missing = false, negative = false;
    for (const id of inputsOf(c)) {
      const x = parseNum(w.vals[id]);
      v[id] = x;
      if (!Number.isFinite(x)) { if (!WC_OPTIONAL.includes(id) || String(w.vals[id] || "").trim()) if (!(id === "hv" && w.type === "vert")) missing = missing || id !== "hv"; }
      else if (x < 0) negative = true;
    }
    let out = { rows: [], notes: [] };
    if (negative) notes.push(errN("القيم السالبة غير مقبولة."));
    else if (missing) notes.push(infoN("أدخل القيم المطلوبة لعرض النتيجة."));
    else if (c.vertOnly && w.type !== "vert") notes.push(warnN("هذه الحاسبة المبسطة للبئر العمودي فقط."));
    else out = c.run(v, s, w.type) || out;
    if (out.rows.some(r => r.text == null && !Number.isFinite(r.val))) { out = { rows: [] }; notes.push(errN("تعذر الحساب: تأكد أن القيم التي يُقسم عليها أكبر من الصفر.")); }
    if (!negative && !missing && v.sicp < v.sidpp) notes.push(warnN("SICP أقل من SIDPP، راجع القراءات."));
    msgs.replaceChildren(h("div", { class: "calc-msgs" }, [...notes, ...(out.notes || [])].map(n => h("p", { class: "msg msg-" + n.level, text: bidi(n.text) }))));
    box.replaceChildren();
    if (out.rows.length) {
      const card = h("div", { class: "res-card" });
      for (const r of out.rows) {
        const line = h("div", { class: "res-row" }, h("div", { class: "res-label", text: bidi(r.label) }));
        if (r.text != null) line.append(h("div", { class: "res-text", text: r.text }));
        else {
          const unit = r.q ? s.unit(r.q) : "", text = Engine.fmt(r.val, r.d ?? 2);
          line.append(h("div", { class: "res-val" }, h("button", { type: "button", class: "res-num", title: "اضغط للنسخ",
            onclick: () => copyText(`${Engine.fmt(r.val, r.d ?? 2, false)}${unit ? " " + unit : ""}`), text }), unit ? h("span", { class: "res-u ltr", text: unit }) : null));
        }
        card.append(line);
      }
      box.append(card);
    }
    const eqs = out.rows.filter(r => r.f);
    if (eqs.length) {
      const card = h("div", { class: "card formula-card" }, h("span", { class: "lbl", text: "المعادلات والتعويض" }));
      for (const r of eqs) {
        const [rhs, name] = r.f.split(" = ");
        const a = h("div", { class: "result-formula ltr" }), b = h("div", { class: "formula-sub ltr" });
        showFormula(a, `${rhs} = ${name}`);
        showFormula(b, `${r.sub} = ${Engine.fmt(r.val, r.d ?? 2)}`);
        card.append(h("div", { class: "eq-block" }, a, b));
      }
      box.append(card);
    }
    if (out.table) box.append(h("div", { class: "card table-card" }, h("span", { class: "lbl", text: "جدول ضغط أنبوب الحفر" }),
      h("table", { class: "ks-table" }, h("thead", null, h("tr", null, out.table.head.map(t => h("th", { text: bidi(t) })))),
        h("tbody", null, out.table.body.map(cells => h("tr", null, cells.map(t => h("td", { text: String(t) }))))))));
  }

  function choose() {
    Sheet.pick({ title: "اختر المعادلة", searchable: true, selected: current().id, items: WC_CALCS.map(c => ({ value: c.id, label: c.title })),
      onPick: id => { state().calc = id; Store.save(); render(); window.scrollTo(0, 0); } });
  }
  return { render, choose, compute };
})();
