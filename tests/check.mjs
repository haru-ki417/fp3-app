// 問題データと計算ドリルのテスト
// 使い方: node tests/check.mjs [生成回数]   （既定は 1 パターンあたり 2000 回）
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = p => readFileSync(join(root, p), "utf8");
const RUNS = Number(process.argv[2] || 2000);

let failed = 0;
const ok = (cond, msg) => { if (!cond) { failed++; console.error("  NG: " + msg); } };
const section = name => console.log("■ " + name);

// 乱数を固定して、失敗したときに同じ問題を再現できるようにする
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const math = Object.create(Math);
math.random = mulberry32(20261212);
const ctx = vm.createContext({ Math: math, console });
vm.runInContext(["topics", "questions", "drills"].map(f => read(`js/${f}.js`)).join("\n") +
  "\n;globalThis.__ = {FIELDS, TOPICS, TOPIC, Q, GENS, frac, cm, man, fmt, COEF, incomeTax, gtax, GT_S, GT_G};", ctx);
const { FIELDS, TOPICS, TOPIC, Q, GENS, frac, cm, man, fmt, COEF, incomeTax, gtax, GT_S, GT_G } = ctx.__;
new vm.Script(read("js/app.js")); // 画面のコードは文法だけ確かめる

section("分野");
const ids = FIELDS.map(f => f.id);
ok(ids.length === 6 && new Set(ids).size === 6, "分野が6つでないか、id が重複している");
ok(FIELDS.reduce((s, f) => s + f.m, 0) === 60, "学科の模擬試験の配分の合計が 60 問でない");
for (const f of FIELDS) {
  const ox = Q.filter(q => q.f === f.id && q.ox).length, tri = Q.filter(q => q.f === f.id && !q.ox).length;
  const g = GENS.filter(x => TOPIC[x.t].f === f.id).length;
  ok(ox >= f.m / 2, `${f.id}: 模擬試験に出す○×問題が足りない（${ox}）`);
  ok(tri >= f.m / 2 && g >= 2, `${f.id}: 模擬試験に出す三択・計算が足りない（三択${tri}・計算${g}）`);
}

section(`出題範囲の項目 ${TOPICS.length} 個`);
const tids = TOPICS.map(t => t.id);
ok(new Set(tids).size === tids.length, "項目の id が重複している");
for (const t of TOPICS) {
  ok(ids.includes(t.f), `${t.id}: 分野 ${t.f} がない`);
  ok(Array.isArray(t.n) && t.n.length > 0, `${t.id}: 要点がない`);
  const n = Q.filter(q => q.t === t.id).length + GENS.filter(g => g.t === t.id).length;
  ok(n >= 5, `${t.id}（${t.name}）: 問題が ${n} 個しかない`);
}

section(`知識問題 ${Q.length} 問（○× ${Q.filter(q => q.ox).length}・三択 ${Q.filter(q => !q.ox).length}）`);
const seen = new Set();
Q.forEach((q, i) => {
  const at = `知識問題 ${i + 1}（${q.q.slice(0, 20)}…）`;
  ok(TOPIC[q.t] !== undefined, `${at}: 項目 ${q.t} がない`);
  ok(ids.includes(q.f), `${at}: 分野 ${q.f} がない`);
  if (q.ox) ok(q.c.length === 2 && (q.a === 0 || q.a === 1), `${at}: ○×の形がおかしい`);
  else ok(q.c.length === 3 && new Set(q.c).size === 3, `${at}: 三択の選択肢が3つでないか重複している`);
  ok(Number.isInteger(q.a) && q.a >= 0 && q.a < q.c.length, `${at}: 正解の番号が範囲外`);
  ok(q.q.trim() && q.e.trim(), `${at}: 問題文か解説が空`);
  ok(!seen.has(q.q), `${at}: 同じ問題文がある`);
  seen.add(q.q);
});
const ox = Q.filter(q => q.ox), okOx = ox.filter(q => q.a === 0).length;
ok(okOx > ox.length * 0.35 && okOx < ox.length * 0.65, `○×の正解が「適切」に偏っている（${okOx}/${ox.length}）`);

section("計算の部品");
ok(frac(6, 36) === "1/6" && frac(12, 4) === "3", "分数の約分が違う");
ok(cm(1234567) === "1,234,567" && cm(-1500) === "−1,500" && cm(1234.5, 1) === "1,234.5", "カンマ区切りが違う");
ok(man(5400) === "5,400万円" && man(11500) === "1億1,500万円" && man(10000) === "1億円", "万円の表示が違う");
ok(fmt(-0.0001, 2) === "0.00" && fmt(-1.5, 1) === "−1.5", "数値の表示が違う");
// 6つの係数（年利2%・10年の教科書の値）
const c = COEF.map(([, f]) => Math.round(f(0.02, 10) * 1000) / 1000);
ok(JSON.stringify(c) === JSON.stringify([1.219, 0.820, 10.950, 0.091, 0.111, 8.983]), `係数の値が違う ${c}`);
// 所得税の速算表（万円）：境目で税額が連続していること
ok(incomeTax(195) === 9.75 && Math.abs(incomeTax(330) - 23.25) < 1e-9 && Math.abs(incomeTax(695) - 96.25) < 1e-9, "所得税の速算表が違う");
for (const v of [195, 330, 695, 900, 1800, 4000]) ok(Math.abs(incomeTax(v) - incomeTax(v + 1e-6)) < 1e-3, `所得税の速算表が ${v}万円 でつながらない`);
for (const T of [GT_S, GT_G]) for (const r of T.slice(0, -1)) ok(Math.abs(gtax(T, r[0]) - gtax(T, r[0] + 1e-6)) < 1e-3, `贈与税の速算表が ${r[0]}万円 でつながらない`);
ok(gtax(GT_S, 890) === 177 && gtax(GT_G, 275) === 31.25, "贈与税の計算が違う");

let patterns = 0, total = 0;
ok(new Set(GENS.map(g => g.k)).size === GENS.length, "計算パターンの名前が重複している");
for (const g of GENS) {
  patterns++;
  ok(TOPIC[g.t] !== undefined, `${g.k}: 項目 ${g.t} がない`);
  let bad = 0, example = "";
  for (let i = 0; i < RUNS; i++) {
    const q = g.fn(); total++;
    const text = q.q + q.c.join("|") + q.e;
    const good = q.a === 0 && q.c.length === 3 && new Set(q.c).size === 3 &&
      !/NaN|undefined|Infinity|null/.test(text) && q.gen === true;
    if (!good) { bad++; example ||= JSON.stringify(q.c) + " " + q.q.slice(0, 40); }
  }
  ok(bad === 0, `${g.k}: ${RUNS} 回中 ${bad} 回おかしい 例 ${example}`);
}
section(`計算ドリル ${patterns} パターン × ${RUNS} 回 = ${total} 問`);

section("オフライン用のファイル");
const sw = read("sw.js");
const files = [...sw.matchAll(/"\.\/([^"]*)"/g)].map(m => m[1]).filter(Boolean);
for (const p of files) ok(existsSync(join(root, p)), `sw.js の ${p} がない`);
for (const m of read("index.html").matchAll(/<script src="([^"]+)"/g)) ok(files.includes(m[1]), `sw.js に ${m[1]} が入っていない`);
const manifest = JSON.parse(read("manifest.webmanifest"));
for (const ic of manifest.icons) ok(existsSync(join(root, ic.src)), `manifest の ${ic.src} がない`);
for (const m of read("index.html").matchAll(/(?:href|src)="([^"]+)"/g)) ok(existsSync(join(root, m[1])), `index.html の ${m[1]} がない`);

// 新しい版に切り替わるとき、自分の古い保存分だけを消し、ほかのアプリの保存分には触らない
{
  const on = {}, now = sw.match(/const CACHE = "([^"]+)"/)[1], old = now.replace(/v\d+$/, "v0"), store = new Set([now, old, "other-app-v1"]);
  new Function("self", "caches", sw)({ addEventListener: (k, f) => { on[k] = f; }, clients: { claim() {} } }, { keys: async () => [...store], delete: async k => store.delete(k) });
  let done; on.activate({ waitUntil: p => { done = p; } }); await done;
  ok(store.has(now) && store.has("other-app-v1") && !store.has(old), "sw.js：ほかのアプリの保存分を消しているか、自分の古い保存分が残っている");
}

console.log(failed ? `\n失敗 ${failed} 件` : "\nすべて OK");
process.exit(failed ? 1 : 0);
