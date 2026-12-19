// Writes RECORDING-SHEET.md: what to record and how to name each file.
// Run after editing content.js:  npm run audio:sheet
import fs from "node:fs";
import path from "node:path";
import { ROOT, loadContent } from "./content.mjs";

const { byId } = loadContent();
let done = new Set();
try { done = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "public/audio/list.json"))).files.map(f => f.id)); } catch {}

const rows = [...byId.values()].map(d =>
  `| ${done.has(d.id) ? "✅" : "⬜"} | **${d.id}** | ${d.text} | ${d.n > 1 ? `مرة واحدة (التطبيق يكررها ${d.n})` : "مرة واحدة"} | ${d.lists.join("، ")} |`);

const md = `# ورقة التسجيل — أذكار تطبيق «لمسة»

<div dir="rtl">

**${byId.size} ذكراً للتسجيل · ${done.size} جاهزة**

## تعليمات للقارئ
1. سجّل **كل ذكر في ملف مستقل**، **مرة واحدة فقط** (التطبيق يكرر تلقائياً العدد المطلوب).
2. سمِّ الملف **باسم الرقم** في الجدول: \`d01\`، \`d02\` … (الامتداد لا يهم: m4a, wav, mp3, ogg).
3. مكان هادئ (غرفة فيها أثاث أو خزانة ملابس أفضل من غرفة فارغة)، الهاتف على بعد 20–30 سم من الفم.
4. اترك ثانية صمت قبل وبعد القراءة (تُقص تلقائياً). لا موسيقى ولا مؤثرات.
5. نفس الصوت ونفس المكان لكل الأذكار، بإيقاع هادئ واضح.
6. أرسل الملفات كما هي (ملف وليس رسالة صوتية مضغوطة إن أمكن).

## القائمة

| ✓ | الملف | النص | التسجيل | يظهر في |
|---|---|---|---|---|
${rows.join("\n")}

</div>
`;
fs.writeFileSync(path.join(ROOT, "RECORDING-SHEET.md"), md);
console.log(`RECORDING-SHEET.md written: ${byId.size} adhkar, ${done.size} recorded.`);
