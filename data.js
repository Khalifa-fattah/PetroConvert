"use strict";
/* ============================================================
   PetroConvert - بيانات الوحدات
   كل وحدة: s = الاختصار، en = الاسم بالإنجليزي، ar = الاسم بالعربي،
   f = معامل التحويل إلى وحدة الأساس للتصنيف (SI).
   وحدات خاصة: toB / fromB (غير خطية)، وref = وحدة مرجعية للعرض فقط.
   ============================================================ */

/* ثوابت التحويل (قيم دقيقة حسب التعريفات القياسية) */
const K = {
  BBL: 0.158987294928,      // برميل نفطي (42 US gal) بالمتر المكعب
  GAL: 0.003785411784,      // جالون أمريكي بالمتر المكعب
  FT: 0.3048,               // قدم بالمتر
  IN: 0.0254,               // بوصة بالمتر
  FT3: 0.028316846592,      // قدم مكعب بالمتر المكعب
  PSI: 6894.757293168,      // psi بالباسكال
  LBM: 0.45359237,          // رطل كتلة بالكيلوجرام
  LBF: 4.4482216153,        // رطل قوة بالنيوتن
  G0: 9.80665,              // تسارع الجاذبية القياسي
  DAY: 86400,
  WATER60F: 999.016,        // كثافة الماء عند 60°F (كجم/م³) - أساس SG وAPI
  ATM_PSI: 14.696,          // الضغط الجوي القياسي (psi)
  PPG: 0.45359237 / 0.003785411784 // 1 ppg بكجم/م³ ≈ 119.8264273
};

const u = (s, en, ar, f) => ({ s, en, ar, f });
const ref = (s, en, ar) => ({ s, en, ar, ref: true });

const GROUPS = [
  { id: "general",   name: "عام" },
  { id: "pressure",  name: "الضغط والقوى" },
  { id: "drilling",  name: "الحفر" },
  { id: "reservoir", name: "المكامن والإنتاج" },
  { id: "fluids",    name: "السوائل والطاقة" }
];

const CATEGORIES = [
  /* ---------------- عام ---------------- */
  { id: "length", group: "general", name: "الطول والمسافة", sym: "ft", def: ["ft", "m"],
    note: "القدم والبوصة هما الأكثر استخداماً في مواصفات الحفر وأقطار الأنابيب وأعماق الآبار.",
    units: [
      u("m", "Meter", "متر", 1), u("km", "Kilometer", "كيلومتر", 1000), u("cm", "Centimeter", "سنتيمتر", 0.01),
      u("mm", "Millimeter", "ملليمتر", 0.001), u("µm", "Micrometer (micron)", "ميكرومتر", 1e-6),
      u("ft", "Foot", "قدم", K.FT), u("in", "Inch", "بوصة", K.IN), u("yd", "Yard", "ياردة", 0.9144),
      u("mi", "Mile", "ميل", 1609.344), u("nmi", "Nautical mile", "ميل بحري", 1852)
    ] },
  { id: "area", group: "general", name: "المساحة", sym: "m²", def: ["acre", "m²"], positive: true,
    note: "وحدات المساحة مفيدة في حسابات المساحات السطحية ومساحات الحقول.",
    units: [
      u("m²", "Square meter", "متر مربع", 1), u("km²", "Square kilometer", "كيلومتر مربع", 1e6),
      u("cm²", "Square centimeter", "سنتيمتر مربع", 1e-4), u("ft²", "Square foot", "قدم مربع", 0.09290304),
      u("in²", "Square inch", "بوصة مربعة", 0.00064516), u("acre", "Acre", "أكر", 4046.8564224),
      u("ha", "Hectare", "هكتار", 10000), u("mi²", "Square mile", "ميل مربع", 2589988.110336)
    ] },
  { id: "volume", group: "general", name: "الحجم", sym: "bbl", def: ["bbl", "L"], positive: true,
    note: "البرميل النفطي (bbl) = 42 جالوناً أمريكياً = 158.987 لتر. STB برميل مقاس عند الظروف القياسية. Mbbl = ألف برميل، وMMbbl = مليون برميل.",
    units: [
      u("bbl", "Oilfield barrel", "برميل نفطي", K.BBL), u("STB", "Stock tank barrel", "برميل خزان التخزين", K.BBL),
      u("Mbbl", "Thousand barrels", "ألف برميل", K.BBL * 1e3), u("MMbbl", "Million barrels", "مليون برميل", K.BBL * 1e6),
      u("m³", "Cubic meter", "متر مكعب", 1), u("L", "Liter", "لتر", 1e-3), u("mL", "Milliliter", "مليلتر", 1e-6),
      u("cm³", "Cubic centimeter", "سنتيمتر مكعب", 1e-6), u("US gal", "US gallon", "جالون أمريكي", K.GAL),
      u("UK gal", "Imperial gallon", "جالون بريطاني", 0.00454609), u("qt", "US quart", "ربع جالون أمريكي (كوارت)", K.GAL / 4),
      u("ft³", "Cubic foot", "قدم مكعب", K.FT3), u("in³", "Cubic inch", "بوصة مكعبة", 1.6387064e-5),
      u("acre·ft", "Acre-foot", "أكر-قدم", 1233.48183754752)
    ] },
  { id: "mass", group: "general", name: "الكتلة والوزن", sym: "kg", def: ["lbm", "kg"], positive: true,
    note: "انتبه للفرق بين الكتلة (kg, lbm) والقوة/الوزن (N, lbf). كيس الباريت القياسي 100 رطل.",
    units: [
      u("kg", "Kilogram", "كيلوجرام", 1), u("g", "Gram", "جرام", 0.001), u("tonne", "Metric tonne", "طن متري", 1000),
      u("lbm", "Pound-mass", "رطل كتلة", K.LBM), u("oz", "Ounce", "أونصة", 0.028349523125),
      u("short ton", "US short ton", "طن أمريكي قصير", 907.18474), u("long ton", "Imperial long ton", "طن بريطاني طويل", 1016.0469088),
      u("sack", "Sack (100 lb)", "كيس (100 رطل)", 100 * K.LBM)
    ] },
  { id: "time", group: "general", name: "الزمن", sym: "h", def: ["day", "h"], positive: true,
    note: "مفيدة في تقارير الحفر ومعدلات الإنتاج والتوقفات التشغيلية. السنة هنا 365.25 يوماً.",
    units: [
      u("ms", "Millisecond", "ملّي ثانية", 1e-3), u("s", "Second", "ثانية", 1), u("min", "Minute", "دقيقة", 60),
      u("h", "Hour", "ساعة", 3600), u("day", "Day", "يوم", 86400), u("week", "Week", "أسبوع", 604800),
      u("yr", "Year (365.25 days)", "سنة", 31557600)
    ] },
  { id: "speed", group: "general", name: "السرعة ومعدل الاختراق", sym: "ft/hr", def: ["ft/hr", "m/h"],
    note: "ROP هو معدل الاختراق (Rate of Penetration)، ويُعرض غالباً بوحدة ft/hr أو m/hr.",
    units: [
      u("m/s", "Meter per second", "متر/ثانية", 1), u("m/min", "Meter per minute", "متر/دقيقة", 1 / 60),
      u("m/h", "Meter per hour", "متر/ساعة", 1 / 3600), u("ft/s", "Foot per second", "قدم/ثانية", K.FT),
      u("ft/min", "Foot per minute", "قدم/دقيقة", K.FT / 60), u("ft/hr", "Foot per hour", "قدم/ساعة", K.FT / 3600),
      u("in/min", "Inch per minute", "بوصة/دقيقة", K.IN / 60), u("km/h", "Kilometer per hour", "كيلومتر/ساعة", 1 / 3.6),
      u("mph", "Mile per hour", "ميل/ساعة", 0.44704), u("kn", "Knot", "عقدة", 1852 / 3600)
    ] },
  { id: "angle", group: "general", name: "الزاوية", sym: "°", def: ["deg", "rad"],
    note: "الدرجات شائعة في اتجاهية الآبار (Directional Drilling)، والراديان في الحسابات الرياضية.",
    units: [
      u("rad", "Radian", "راديان", 1), u("deg", "Degree", "درجة", Math.PI / 180), u("grad", "Gradian (gon)", "غراد", Math.PI / 200),
      u("rev", "Revolution", "دورة كاملة", 2 * Math.PI), u("arcmin", "Arcminute", "دقيقة قوسية", Math.PI / 10800),
      u("arcsec", "Arcsecond", "ثانية قوسية", Math.PI / 648000)
    ] },
  { id: "temperature", group: "general", name: "درجة الحرارة", sym: "°C", def: ["°C", "°F"],
    note: "تحويل الحرارة يتضمن إزاحة (offset) وليس معامل ضرب فقط. الصفر المطلق = −273.15°C. للحسابات الغازية استخدم دائماً درجة الحرارة المطلقة (K أو °R).",
    units: [
      { s: "°C", en: "Degree Celsius", ar: "درجة سلسيوس", toB: v => v + 273.15, fromB: b => b - 273.15 },
      { s: "°F", en: "Degree Fahrenheit", ar: "درجة فهرنهايت", toB: v => (v - 32) * 5 / 9 + 273.15, fromB: b => (b - 273.15) * 9 / 5 + 32 },
      { s: "K", en: "Kelvin", ar: "كلفن", toB: v => v, fromB: b => b },
      { s: "°R", en: "Degree Rankine", ar: "درجة رانكين", toB: v => v * 5 / 9, fromB: b => b * 9 / 5 }
    ] },

  /* ---------------- الضغط والقوى ---------------- */
  { id: "pressure", group: "pressure", name: "الضغط", sym: "psi", def: ["psi", "bar"],
    note: "الوحدات هنا مطلقة التعريف. psia وpsig يحتاجان الضغط الجوي المرجعي، استخدم حاسبة psia/psig في صفحة الحاسبات.",
    units: [
      u("Pa", "Pascal", "باسكال", 1), u("kPa", "Kilopascal", "كيلوباسكال", 1e3), u("MPa", "Megapascal", "ميجاباسكال", 1e6),
      u("bar", "Bar", "بار", 1e5), u("mbar", "Millibar", "مليبار", 100),
      u("psi", "Pound-force per square inch", "رطل قوة/بوصة مربعة", K.PSI),
      u("ksi", "Kilopound-force per square inch", "ألف رطل قوة/بوصة مربعة", K.PSI * 1e3),
      u("atm", "Standard atmosphere", "ضغط جوي معياري", 101325),
      u("kgf/cm²", "Kilogram-force per square cm", "كجم قوة/سم مربع", 98066.5),
      u("mmHg", "Millimeter of mercury", "ملليمتر زئبق", 133.322387415), u("inHg", "Inch of mercury", "بوصة زئبق", 3386.38864),
      u("mH2O", "Meter of water", "متر ماء", 9806.65), u("ftH2O", "Foot of water", "قدم ماء", 9806.65 * K.FT),
      ref("psia", "Pounds per square inch absolute", "ضغط مطلق (قياس من الفراغ)"),
      ref("psig", "Pounds per square inch gauge", "ضغط قياسي (قياس من الضغط الجوي)"),
      ref("bara", "Bar absolute", "بار مطلق"), ref("barg", "Bar gauge", "بار قياسي")
    ] },
  { id: "pgrad", group: "pressure", name: "تدرج الضغط", sym: "psi/ft", def: ["psi/ft", "kPa/m"],
    note: "تدرج الضغط الهيدروستاتيكي لسائل = الكثافة × الجاذبية. للماء العذب ≈ 0.433 psi/ft.",
    units: [
      u("Pa/m", "Pascal per meter", "باسكال/متر", 1), u("kPa/m", "Kilopascal per meter", "كيلوباسكال/متر", 1e3),
      u("bar/m", "Bar per meter", "بار/متر", 1e5), u("psi/ft", "Psi per foot", "psi/قدم", K.PSI / K.FT),
      u("psi/m", "Psi per meter", "psi/متر", K.PSI), u("psi/100ft", "Psi per 100 feet", "psi/100 قدم", K.PSI / (100 * K.FT))
    ] },
  { id: "force", group: "pressure", name: "القوة والحمل", sym: "lbf", def: ["klbf", "kN"],
    note: "تُستخدم لحمل الخطاف (Hook Load) والشد (Tension). لا تخلط القوة (N) بالكتلة (kg).",
    units: [
      u("N", "Newton", "نيوتن", 1), u("kN", "Kilonewton", "كيلونيوتن", 1e3), u("MN", "Meganewton", "ميجانيوتن", 1e6),
      u("daN", "Decanewton", "ديكانيوتن", 10), u("kgf", "Kilogram-force", "كيلوجرام قوة", K.G0),
      u("tf", "Tonne-force", "طن قوة", K.G0 * 1000), u("lbf", "Pound-force", "رطل قوة", K.LBF),
      u("klbf", "Kilopound-force", "ألف رطل قوة", K.LBF * 1e3)
    ] },
  { id: "torque", group: "pressure", name: "عزم الدوران", sym: "ft·lbf", def: ["ft·lbf", "N·m"],
    note: "عزم الدوران (Torque) مهم في الحفر وشد وصلات الأنابيب. فُصل عن القوة لأن تحويل N إلى N·m غير صحيح فيزيائياً.",
    units: [
      u("N·m", "Newton meter", "نيوتن متر", 1), u("kN·m", "Kilonewton meter", "كيلونيوتن متر", 1e3),
      u("kgf·m", "Kilogram-force meter", "كجم قوة متر", K.G0), u("ft·lbf", "Foot pound-force", "قدم رطل قوة", K.LBF * K.FT),
      u("klbf·ft", "Kilopound-force foot", "ألف رطل قوة قدم", K.LBF * K.FT * 1e3), u("in·lbf", "Inch pound-force", "بوصة رطل قوة", K.LBF * K.IN)
    ] },
  { id: "stress", group: "pressure", name: "إجهاد القص (Yield Point)", sym: "Pa", def: ["lbf/100ft²", "Pa"],
    note: "Yield Point وGel Strength في الطين تُقاس عادةً بوحدة lbf/100ft². 1 lbf/100ft² ≈ 0.4788 Pa.",
    units: [
      u("Pa", "Pascal", "باسكال", 1), u("kPa", "Kilopascal", "كيلوباسكال", 1e3),
      u("lbf/100ft²", "Pound-force per 100 sq ft", "رطل قوة/100 قدم مربع", K.LBF / (100 * K.FT * K.FT)),
      u("lbf/ft²", "Pound-force per sq ft", "رطل قوة/قدم مربع", K.LBF / (K.FT * K.FT)),
      u("dyn/cm²", "Dyne per sq cm", "داين/سم مربع", 0.1)
    ] },

  /* ---------------- الحفر ---------------- */
  { id: "density", group: "drilling", name: "الكثافة ووزن الطين", sym: "ppg", def: ["ppg", "SG"], positive: true,
    note: "ppg = رطل/جالون أمريكي. SG نسبة إلى الماء عند 60°F (الماء العذب ≈ 8.337 ppg؛ وتظهر 8.345 عند اعتماد 1 جم/سم³). °API غير خطي.",
    f: "SG = 141.5 / (131.5 + °API)",
    units: [
      u("ppg", "Pound per US gallon", "رطل/جالون أمريكي", K.PPG), u("SG", "Specific gravity (60°F)", "الكثافة النوعية", K.WATER60F),
      { s: "°API", en: "API gravity", ar: "كثافة API",
        toB: v => K.WATER60F * 141.5 / (131.5 + v), fromB: b => 141.5 * K.WATER60F / b - 131.5 },
      u("kg/m³", "Kilogram per cubic meter", "كجم/م³", 1), u("g/cm³", "Gram per cubic centimeter", "جم/سم³", 1000),
      u("lb/ft³", "Pound per cubic foot", "رطل/قدم³", K.LBM / K.FT3), u("lb/bbl", "Pound per barrel", "رطل/برميل", K.LBM / K.BBL)
    ] },
  { id: "capacity", group: "drilling", name: "السعة الخطية (Capacity)", sym: "bbl/ft", def: ["bbl/ft", "L/m"], positive: true,
    note: "حجم السائل لكل وحدة طول داخل أنبوب أو حلقة. سعة الأنبوب بوحدة bbl/ft تُحسب من القطر الداخلي ID بالبوصة.",
    f: "Capacity = ID² / 1029.4",
    units: [
      u("m³/m", "Cubic meter per meter", "م³/متر", 1), u("L/m", "Liter per meter", "لتر/متر", 1e-3),
      u("bbl/ft", "Barrel per foot", "برميل/قدم", K.BBL / K.FT), u("bbl/m", "Barrel per meter", "برميل/متر", K.BBL),
      u("gal/ft", "US gallon per foot", "جالون/قدم", K.GAL / K.FT), u("ft³/ft", "Cubic foot per foot", "قدم³/قدم", K.FT * K.FT)
    ] },
  { id: "linwt", group: "drilling", name: "وزن الأنبوب لكل طول", sym: "lb/ft", def: ["lb/ft", "kg/m"], positive: true,
    note: "وزن أنابيب الحفر والتغليف (ppf) يُعطى عادةً بوحدة lb/ft.",
    units: [
      u("kg/m", "Kilogram per meter", "كجم/متر", 1), u("g/m", "Gram per meter", "جم/متر", 1e-3),
      u("lb/ft", "Pound per foot", "رطل/قدم", K.LBM / K.FT), u("lb/in", "Pound per inch", "رطل/بوصة", K.LBM / K.IN)
    ] },
  { id: "dls", group: "drilling", name: "شدة الانحناء (Dogleg)", sym: "°/100ft", def: ["°/100ft", "°/30m"],
    note: "Dogleg Severity في الآبار الاتجاهية تُعطى عادةً بالدرجات لكل 100 قدم أو لكل 30 متر.",
    units: [
      u("°/100ft", "Degree per 100 feet", "درجة/100 قدم", (Math.PI / 180) / (100 * K.FT)),
      u("°/30m", "Degree per 30 meters", "درجة/30 متر", (Math.PI / 180) / 30),
      u("°/10m", "Degree per 10 meters", "درجة/10 أمتار", (Math.PI / 180) / 10),
      u("°/m", "Degree per meter", "درجة/متر", Math.PI / 180), u("rad/m", "Radian per meter", "راديان/متر", 1)
    ] },

  /* ---------------- المكامن والإنتاج ---------------- */
  { id: "flow", group: "reservoir", name: "معدل التدفق", sym: "bbl/d", def: ["bbl/day", "m³/day"],
    note: "تحويلات التدفق الحجمية لا تراعي اختلاف ظروف القياس للغاز (ضغط/حرارة/معامل انضغاط). للغاز استخدم حاسبة الغاز.",
    units: [
      u("m³/s", "Cubic meter per second", "م³/ثانية", 1), u("m³/h", "Cubic meter per hour", "م³/ساعة", 1 / 3600),
      u("m³/day", "Cubic meter per day", "م³/يوم", 1 / K.DAY), u("L/s", "Liter per second", "لتر/ثانية", 1e-3),
      u("L/min", "Liter per minute", "لتر/دقيقة", 1e-3 / 60), u("bbl/day", "Barrel per day", "برميل/يوم", K.BBL / K.DAY),
      u("Mbbl/day", "Thousand barrels per day", "ألف برميل/يوم", K.BBL * 1e3 / K.DAY),
      u("bbl/h", "Barrel per hour", "برميل/ساعة", K.BBL / 3600), u("bbl/min", "Barrel per minute", "برميل/دقيقة", K.BBL / 60),
      u("gpm", "US gallon per minute", "جالون/دقيقة", K.GAL / 60), u("ft³/min", "Cubic foot per minute", "قدم³/دقيقة", K.FT3 / 60),
      u("scf/day", "Standard cubic foot per day", "قدم³ قياسي/يوم", K.FT3 / K.DAY),
      u("Mscf/day", "Thousand scf per day", "ألف قدم³ قياسي/يوم", K.FT3 * 1e3 / K.DAY),
      u("MMscf/day", "Million scf per day", "مليون قدم³ قياسي/يوم", K.FT3 * 1e6 / K.DAY)
    ] },
  { id: "gasvol", group: "reservoir", name: "حجم الغاز القياسي", sym: "scf", def: ["MMscf", "Sm³"], positive: true,
    note: "أحجام الغاز عند الظروف القياسية. Mscf = ألف قدم³ وMMscf = مليون قدم³. يعامل التحويل بين scf وSm³ ظروف 60°F و15°C كمتقاربة (فرق ≈ 0.2%). للتحويل بين ظروف مختلفة استخدم حاسبة الغاز.",
    units: [
      u("scf", "Standard cubic foot", "قدم مكعب قياسي", K.FT3), u("Mscf", "Thousand standard cubic feet", "ألف قدم مكعب قياسي", K.FT3 * 1e3),
      u("MMscf", "Million standard cubic feet", "مليون قدم مكعب قياسي", K.FT3 * 1e6),
      u("Bscf", "Billion standard cubic feet", "مليار قدم مكعب قياسي", K.FT3 * 1e9),
      u("Tscf", "Trillion standard cubic feet", "تريليون قدم مكعب قياسي", K.FT3 * 1e12),
      u("Sm³", "Standard cubic meter (15°C)", "متر مكعب قياسي (15°م)", 1),
      u("Nm³", "Normal cubic meter (0°C)", "متر مكعب عادي (0°م)", 288.15 / 273.15)
    ] },
  { id: "gor", group: "reservoir", name: "نسبة الغاز إلى النفط GOR", sym: "scf/STB", def: ["scf/STB", "Sm³/Sm³"], positive: true,
    note: "Gas-Oil Ratio: حجم الغاز القياسي المصاحب لكل برميل نفط في خزان التخزين.",
    units: [
      u("Sm³/Sm³", "Standard m³ per standard m³", "م³ قياسي/م³ قياسي", 1), u("scf/STB", "Standard cubic foot per stock tank barrel", "قدم³ قياسي/برميل", K.FT3 / K.BBL),
      u("Mscf/STB", "Thousand scf per stock tank barrel", "ألف قدم³ قياسي/برميل", K.FT3 * 1e3 / K.BBL)
    ] },
  { id: "cgr", group: "reservoir", name: "نسبة المكثفات إلى الغاز CGR", sym: "STB/MMscf", def: ["STB/MMscf", "Sm³/Sm³"], positive: true,
    note: "Condensate-Gas Ratio: حجم المكثفات السائلة لكل وحدة حجم من الغاز القياسي.",
    units: [
      u("Sm³/Sm³", "Standard m³ per standard m³", "م³ قياسي/م³ قياسي", 1),
      u("STB/MMscf", "Stock tank barrel per million scf", "برميل/مليون قدم³ قياسي", K.BBL / (K.FT3 * 1e6)),
      u("STB/Mscf", "Stock tank barrel per thousand scf", "برميل/ألف قدم³ قياسي", K.BBL / (K.FT3 * 1e3)),
      u("Sm³/MMSm³", "Standard m³ per million standard m³", "م³ قياسي/مليون م³ قياسي", 1e-6)
    ] },
  { id: "fvf", group: "reservoir", name: "معامل حجم التكوين FVF", sym: "rb/STB", def: ["rb/scf", "rm³/Sm³"], positive: true,
    note: "Formation Volume Factor: حجم المائع عند ظروف المكمن لكل وحدة حجم قياسي. Bo للنفط (rb/STB) وBg للغاز (rb/scf أو rft³/scf).",
    units: [
      u("rm³/Sm³", "Reservoir m³ per standard m³", "م³ مكمن/م³ قياسي", 1), u("rb/STB", "Reservoir barrel per stock tank barrel", "برميل مكمن/برميل قياسي", 1),
      u("rb/scf", "Reservoir barrel per standard cubic foot", "برميل مكمن/قدم³ قياسي", K.BBL / K.FT3),
      u("rb/Mscf", "Reservoir barrel per thousand scf", "برميل مكمن/ألف قدم³ قياسي", K.BBL / (K.FT3 * 1e3)),
      u("rft³/scf", "Reservoir cubic foot per scf", "قدم³ مكمن/قدم³ قياسي", 1)
    ] },
  { id: "pi", group: "reservoir", name: "مؤشر الإنتاجية PI", sym: "STB/d/psi", def: ["STB/d/psi", "Sm³/d/bar"], positive: true,
    note: "Productivity Index: معدل الإنتاج لكل وحدة هبوط في الضغط (Drawdown).",
    units: [
      u("m³/s/Pa", "Cubic meter per second per Pa", "م³/ثانية/باسكال", 1),
      u("Sm³/d/bar", "Standard m³ per day per bar", "م³/يوم/بار", 1 / K.DAY / 1e5),
      u("Sm³/d/kPa", "Standard m³ per day per kPa", "م³/يوم/كيلوباسكال", 1 / K.DAY / 1e3),
      u("STB/d/psi", "Stock tank barrel per day per psi", "برميل/يوم/psi", K.BBL / K.DAY / K.PSI),
      u("STB/d/bar", "Stock tank barrel per day per bar", "برميل/يوم/بار", K.BBL / K.DAY / 1e5)
    ] },
  { id: "comp", group: "reservoir", name: "الانضغاطية", sym: "1/psi", def: ["1/psi", "1/kPa"], positive: true,
    note: "انضغاطية الصخر والمائع (Compressibility) بوحدات عكس الضغط. µsip = 10⁻⁶ لكل psi.",
    units: [
      u("1/Pa", "Per pascal", "لكل باسكال", 1), u("1/kPa", "Per kilopascal", "لكل كيلوباسكال", 1e-3),
      u("1/MPa", "Per megapascal", "لكل ميجاباسكال", 1e-6), u("1/bar", "Per bar", "لكل بار", 1e-5),
      u("1/psi", "Per psi", "لكل psi", 1 / K.PSI), u("µsip", "Micro reciprocal psi (10⁻⁶/psi)", "ميكرو لكل psi", 1e-6 / K.PSI)
    ] },
  { id: "permeability", group: "reservoir", name: "النفاذية", sym: "mD", def: ["mD", "µm²"], positive: true,
    note: "دارسي (D) وميلي دارسي (mD) شائعتان لنفاذية الصخور. nD لصخور الغاز الصخري (Shale). 1 D ≈ 0.987 µm².",
    units: [
      u("m²", "Square meter", "متر مربع", 1), u("µm²", "Square micrometer", "ميكرومتر مربع", 1e-12),
      u("D", "Darcy", "دارسي", 9.869233e-13), u("mD", "Millidarcy", "ميلي دارسي", 9.869233e-16),
      u("µD", "Microdarcy", "ميكرو دارسي", 9.869233e-19), u("nD", "Nanodarcy", "نانو دارسي", 9.869233e-22)
    ] },
  { id: "frac", group: "reservoir", name: "المسامية والتشبع", sym: "%", def: ["%", "frac"], positive: true,
    note: "المسامية (φ) والتشبع (S) تُعطى ككسر عشري أو كنسبة مئوية. p.u. = وحدة مسامية = 1%.",
    units: [
      u("frac", "Fraction", "كسر عشري", 1), u("%", "Percent", "نسبة مئوية", 0.01), u("p.u.", "Porosity unit", "وحدة مسامية", 0.01)
    ] },

  /* ---------------- السوائل والطاقة ---------------- */
  { id: "viscosity", group: "fluids", name: "اللزوجة الديناميكية", sym: "cP", def: ["cP", "Pa·s"], positive: true,
    note: "اللزوجة الديناميكية (cP) تختلف عن الحركية (cSt). التحويل بينهما يحتاج الكثافة، استخدم حاسبة اللزوجة.",
    units: [
      u("Pa·s", "Pascal second", "باسكال ثانية", 1), u("mPa·s", "Millipascal second", "ملي باسكال ثانية", 1e-3),
      u("cP", "Centipoise", "سنتيبواز", 1e-3), u("P", "Poise", "بواز", 0.1),
      u("lb/(ft·s)", "Pound per foot second", "رطل/(قدم ثانية)", K.LBM / K.FT)
    ] },
  { id: "kinematic", group: "fluids", name: "اللزوجة الحركية", sym: "cSt", def: ["cSt", "m²/s"], positive: true,
    note: "لا يمكن التحويل من اللزوجة الديناميكية إلى الحركية دون قيمة الكثافة، استخدم حاسبة اللزوجة.",
    units: [
      u("m²/s", "Square meter per second", "م²/ثانية", 1), u("mm²/s", "Square millimeter per second", "مم²/ثانية", 1e-6),
      u("cSt", "Centistokes", "سنتي ستوكس", 1e-6), u("St", "Stokes", "ستوكس", 1e-4),
      u("ft²/s", "Square foot per second", "قدم²/ثانية", K.FT * K.FT)
    ] },
  { id: "conc", group: "fluids", name: "التركيز والملوحة", sym: "ppm", def: ["lb/bbl", "kg/m³"], positive: true,
    note: "ppm وmg/L متساويان فقط للمحاليل المخففة (كثافة ≈ 1 جم/سم³). lb/bbl (ppb) هو تركيز إضافات الطين.",
    units: [
      u("ppm", "Parts per million", "جزء في المليون", 1), u("mg/L", "Milligram per liter", "ملجم/لتر", 1),
      u("g/L", "Gram per liter", "جرام/لتر", 1e3), u("kg/m³", "Kilogram per cubic meter", "كجم/م³", 1e3),
      u("lb/bbl", "Pound per barrel (ppb)", "رطل/برميل", K.LBM / K.BBL * 1e3), u("wt%", "Weight percent", "نسبة وزنية مئوية", 1e4)
    ] },
  { id: "energy", group: "fluids", name: "الطاقة والحرارة", sym: "BTU", def: ["BTU", "kJ"],
    note: "تحويلات طاقة عامة. MMBTU = مليون BTU (وحدة تسعير الغاز). عزم الدوران في تصنيف مستقل.",
    units: [
      u("J", "Joule", "جول", 1), u("kJ", "Kilojoule", "كيلوجول", 1e3), u("MJ", "Megajoule", "ميجاجول", 1e6), u("GJ", "Gigajoule", "جيجاجول", 1e9),
      u("cal", "Calorie", "سعرة حرارية", 4.184), u("kcal", "Kilocalorie", "كيلو سعرة", 4184),
      u("BTU", "British thermal unit", "وحدة حرارية بريطانية", 1055.05585262), u("MMBTU", "Million BTU", "مليون وحدة حرارية بريطانية", 1055055852.62),
      u("therm", "Therm", "ثيرم", 105505585.262), u("kWh", "Kilowatt hour", "كيلوواط ساعة", 3.6e6)
    ] },
  { id: "power", group: "fluids", name: "القدرة", sym: "hp", def: ["hp", "kW"],
    note: "قدرة المضخات والمحركات تُعطى بـ kW أو الحصان الميكانيكي (hp). الحصان المتري (PS) أصغر قليلاً.",
    units: [
      u("W", "Watt", "واط", 1), u("kW", "Kilowatt", "كيلوواط", 1e3), u("MW", "Megawatt", "ميجاواط", 1e6),
      u("hp", "Mechanical horsepower", "حصان ميكانيكي", 745.6998716), u("PS", "Metric horsepower", "حصان متري", 735.49875),
      u("BTU/h", "BTU per hour", "وحدة حرارية/ساعة", 0.29307107)
    ] },
  { id: "heat", group: "fluids", name: "القيمة الحرارية للغاز", sym: "BTU/scf", def: ["BTU/scf", "MJ/m³"], positive: true,
    note: "Heating Value للغاز الطبيعي لكل وحدة حجم (حوالي 1000 BTU/scf للغاز الطبيعي النموذجي).",
    units: [
      u("J/m³", "Joule per cubic meter", "جول/م³", 1), u("kJ/m³", "Kilojoule per cubic meter", "كيلوجول/م³", 1e3),
      u("MJ/m³", "Megajoule per cubic meter", "ميجاجول/م³", 1e6), u("kcal/m³", "Kilocalorie per cubic meter", "كيلو سعرة/م³", 4184),
      u("kWh/m³", "Kilowatt hour per cubic meter", "كيلوواط ساعة/م³", 3.6e6),
      u("BTU/scf", "BTU per standard cubic foot", "وحدة حرارية/قدم³ قياسي", 1055.05585262 / K.FT3)
    ] }
];

/* ============================================================
   الزيت والغاز: التصنيفات التي تختلف بحسب المائع.
   الزيت (السائل) = التصنيف الأصلي (أو قائمة وحداته أدناه)، والغاز = قائمة مستقلة.
   ============================================================ */
const PHASES = (() => {
  const base = id => CATEGORIES.find(c => c.id === id);
  const only = (cat, syms) => syms.map(s => cat.units.find(x => x.s === s));
  const variant = (id, syms, def, note, from = id) =>
    ({ ...base(id), units: only(base(from), syms), def, note });

  return {
    density: { oil: base("density") },   // الغاز يُبنى في engine.js لأنه يعتمد على P و T و Z
    volume: {
      oil: base("volume"),
      gas: variant("volume", ["scf", "Mscf", "MMscf", "Bscf", "Tscf", "Sm³", "Nm³"], ["MMscf", "Sm³"],
        "أحجام الغاز تُقاس عند ظروف قياسية. لتحويل الحجم بين ضغط وحرارة مختلفين استخدم حاسبة الغاز.", "gasvol")
    },
    flow: {
      oil: variant("flow", ["m³/s", "m³/h", "m³/day", "L/s", "L/min", "bbl/day", "Mbbl/day", "bbl/h", "bbl/min", "gpm", "ft³/min"],
        ["bbl/day", "m³/day"], "معدلات تدفق السوائل (النفط والماء وسوائل الحفر)."),
      gas: variant("flow", ["scf/day", "Mscf/day", "MMscf/day", "m³/day", "m³/h"], ["MMscf/day", "m³/day"],
        "معدلات الغاز هنا عند الظروف القياسية، و m³ تعني متراً مكعباً قياسياً.")
    },
    fvf: {
      oil: variant("fvf", ["rb/STB", "rm³/Sm³"], ["rb/STB", "rm³/Sm³"], "Bo: حجم النفط في المكمن لكل برميل في خزان التخزين."),
      gas: variant("fvf", ["rb/scf", "rb/Mscf", "rft³/scf", "rm³/Sm³"], ["rb/Mscf", "rft³/scf"], "Bg: حجم الغاز في المكمن لكل وحدة حجم قياسي.")
    }
  };
})();

/* ملاحظات عامة تتناوب في بطاقة الملاحظة الهندسية: t = النص، f = المعادلة (اختياري) */
const NOTES = [
  { t: "الضغط المطلق = الضغط القياسي + الضغط الجوي (14.696 psi عند مستوى البحر).", f: "psia = psig + 14.696" },
  { t: "الضغط الهيدروستاتيكي: MW بوحدة ppg والعمق بالقدم.", f: "P (psi) = 0.052 × MW × TVD" },
  { t: "استخدم العمق الرأسي الحقيقي TVD وليس العمق المقاس MD في حسابات الضغط الهيدروستاتيكي." },
  { t: "تدرج ضغط الماء العذب حوالي 0.433 psi لكل قدم.", f: "8.33 ppg × 0.052 ≈ 0.433 psi/ft" },
  { t: "كلما زادت درجة API خف النفط، وما فوق 10 يطفو على الماء.", f: "°API = 141.5 / SG − 131.5" },
  { t: "في حسابات الغاز استخدم دائماً الضغط المطلق ودرجة الحرارة المطلقة.", f: "°R = °F + 459.67" },
  { t: "سعة الأنبوب بالبرميل لكل قدم، والقطر الداخلي بالبوصة.", f: "Capacity = ID² / 1029.4" },
  { t: "البرميل النفطي 42 جالوناً أمريكياً.", f: "1 bbl = 158.987 L = 5.615 ft³" },
  { t: "السرعة الحلقية بوحدة ft/min، والتدفق بـ gpm والأقطار بالبوصة.", f: "AV = 24.51 × Q / (Dh² − Dp²)" },
  { t: "الكثافة المكافئة أثناء الدوران: APL هو فاقد الضغط في الحلقة بوحدة psi.", f: "ECD = MW + APL / (0.052 × TVD)" },
  { t: "معامل الطفو للأنابيب الفولاذية، حيث MW بوحدة ppg.", f: "BF = (65.5 − MW) / 65.5" },
  { t: "وزن طين القتل بوحدة ppg: يعتمد على ضغط الإغلاق في أنبوب الحفر SIDPP.", f: "KMW = MW + SIDPP / (0.052 × TVD)" }
];

/* الأسماء الشائعة لمعاملات التحويل (★ = الأكثر استخداماً). التحويل يُحسب من البيانات أعلاه. */
const FACTORS = [
  ["pressure", "bar", "psi", 1], ["pressure", "atm", "psi", 1], ["pressure", "psi", "kPa", 1], ["pressure", "atm", "kPa"],
  ["pressure", "MPa", "psi"], ["pressure", "kgf/cm²", "psi"], ["pressure", "psi", "mmHg"], ["pressure", "ksi", "MPa"],
  ["pgrad", "psi/ft", "kPa/m", 1], ["pgrad", "psi/ft", "bar/m"],
  ["volume", "bbl", "L", 1], ["volume", "bbl", "US gal", 1], ["volume", "m³", "bbl", 1], ["volume", "bbl", "ft³", 1],
  ["volume", "US gal", "L"], ["volume", "ft³", "L"], ["volume", "acre·ft", "bbl", 1],
  ["gasvol", "Sm³", "scf", 1], ["gasvol", "MMscf", "Sm³"], ["gasvol", "Nm³", "Sm³"],
  ["length", "ft", "m", 1], ["length", "in", "mm", 1], ["length", "mi", "km"], ["length", "yd", "m"],
  ["mass", "lbm", "kg", 1], ["mass", "tonne", "lbm"], ["mass", "sack", "kg"],
  ["density", "ppg", "kg/m³", 1], ["density", "SG", "ppg", 1], ["density", "ppg", "lb/ft³"], ["density", "SG", "lb/ft³"],
  ["density", "ppg", "lb/bbl", 1], ["density", "lb/ft³", "kg/m³"],
  ["flow", "bbl/day", "m³/day", 1], ["flow", "m³/h", "bbl/day"], ["flow", "gpm", "L/min", 1], ["flow", "gpm", "bbl/min"],
  ["flow", "gpm", "m³/h"], ["flow", "MMscf/day", "m³/day", 1], ["speed", "ft/hr", "m/h"], ["speed", "ft/min", "m/min"],
  ["viscosity", "cP", "Pa·s", 1], ["viscosity", "P", "cP"], ["kinematic", "cSt", "m²/s"], ["kinematic", "St", "cSt"],
  ["permeability", "D", "mD", 1], ["permeability", "mD", "m²"], ["permeability", "mD", "µm²"],
  ["force", "lbf", "N", 1], ["force", "klbf", "kN"], ["force", "tf", "kN"], ["force", "kgf", "N"],
  ["torque", "ft·lbf", "N·m", 1], ["torque", "klbf·ft", "kN·m"],
  ["energy", "BTU", "kJ", 1], ["energy", "kWh", "MJ"], ["energy", "MMBTU", "GJ"], ["energy", "kcal", "kJ"],
  ["power", "hp", "kW", 1], ["power", "PS", "kW"], ["power", "BTU/h", "W"],
  ["capacity", "bbl/ft", "L/m"], ["linwt", "lb/ft", "kg/m", 1], ["dls", "°/100ft", "°/30m", 1],
  ["stress", "lbf/100ft²", "Pa", 1], ["conc", "lb/bbl", "kg/m³"], ["conc", "wt%", "ppm"],
  ["gor", "scf/STB", "Sm³/Sm³"], ["cgr", "STB/MMscf", "Sm³/Sm³"], ["fvf", "rb/scf", "rm³/Sm³"],
  ["heat", "BTU/scf", "MJ/m³"], ["comp", "1/psi", "1/kPa"], ["pi", "STB/d/psi", "Sm³/d/bar"],
  ["area", "acre", "m²"], ["area", "ha", "acre"], ["frac", "%", "frac"], ["angle", "deg", "rad"],
  ["temperature", "°C", "°F", 1, "°F = °C × 1.8 + 32"], ["temperature", "°F", "°C", 0, "°C = (°F − 32) ÷ 1.8"],
  ["temperature", "°C", "K", 0, "K = °C + 273.15"], ["temperature", "°F", "°R", 0, "°R = °F + 459.67"]
];
