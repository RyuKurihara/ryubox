// content/<examId>/ の試験パックを検証・統合して www/js/data.js と www/js/vis.js を生成する
//   content/<examId>/exam.json         試験の設定（名称・時間・大問構成・配点・合格基準・分野）
//   content/<examId>/terms/*.json      用語
//   content/<examId>/questions/*.json  問題
//   content/<examId>/visual/*.json     処理イメージ
//   content/<examId>/patterns.json     出題パターン（生成器・手続きステッパー・キュー）
//   content/<examId>/past/*.tags.json  過去問のタグ（本文なし）。本文は past/private/（git 管理外）か端末内のみ
import fs from 'fs'; import path from 'path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DEFAULT_PACK = 'cgarts-ip-expert';
const TRAPS = new Set(['order-reversed', 'sign-flipped', 'orientation-swapped', 'dual-ignored', 'half-forgotten', 'name-confused', 'definition-overcount', 'effect-reversed']);
const FORMULA_TYPES = new Set(['gauss', 'gauss-poly', 'inverse-square', 'similar-ratio', 'power', 'log-sum', 'linear-interp', 'matrix-product', 'convolution-sum', 'inner-product', 'complex-exp', 'sinc',
  'dist-normal', 'dist-binomial', 'dist-poisson', 'dist-exponential', 'dist-gamma', 'dist-beta', 'likelihood', 'expectation-variance', 'change-of-variables']);
const GEN_KEYS = new Set((fs.readFileSync(path.join(root, 'www/js/gen.js'), 'utf8').match(/G\.(\w+) = \{/g) || []).map((m) => m.slice(2, -4)));
const readJSON = (f, def) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (fs.existsSync(f)) console.error('JSON ERROR', f, e.message); return def; } };
const readDir = (dir) => fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().flatMap((f) => { const a = readJSON(path.join(dir, f), []); return Array.isArray(a) ? a : []; }) : [];
const norm = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[\s・･\-‐–ー—（）()「」『』、,.。:：/]/g, '');
const ALIAS = {
  'tone-false-contour': ['擬似輪郭'], 'filter-canny': ['Canny法', 'キャニーのエッジ検出'], 'cam-distortion': ['樽型歪み', '樽型歪曲', '糸巻き型歪曲', 'たる型歪曲', '糸巻き型歪み'],
  'detect-scale-space': ['スケールスペース'], 'recog-pca': ['KL変換', 'カルーネン・レーベ変換'], 'color-hsv': ['HSV色空間', 'HSV表色系'], 'color-lab': ['L*a*b*表色系', 'CIELAB'],
  'color-display-gamma': ['ガンマ特性'], 'detect-cascade': ['カスケード識別器'], 'recog-kmeans': ['k平均法'], 'geo-scaling': ['画像の縮小', '画像の拡大'],
  'cam-fisheye': ['全方位カメラ'], 'tone-pseudo-color': ['フォールスカラー'], 'cam-mtf': ['周波数特性'], 'ip-typeface': ['アウトラインフォント'],
};
const STYLE_CLS = { calc: 'B', figure: 'D', text: 'A', fill: 'A', combo: 'A', term2def: 'A', def2term: 'A' };

const PACKS = {}, VIS = {}; let totalErr = 0;
for (const packId of fs.readdirSync(path.join(root, 'content')).filter((d) => fs.existsSync(path.join(root, 'content', d, 'exam.json')))) {
  const dir = path.join(root, 'content', packId); const errs = [];
  const exam = readJSON(path.join(dir, 'exam.json'), {});
  const cats = (exam.categories || []).map(([id, name, icon, w]) => ({ id, name, icon, w }));
  let terms = readDir(path.join(dir, 'terms')), qs = readDir(path.join(dir, 'questions'));
  const patterns = readJSON(path.join(dir, 'patterns.json'), []);
  const past = fs.existsSync(path.join(dir, 'past')) ? fs.readdirSync(path.join(dir, 'past')).filter((f) => f.endsWith('.tags.json')).map((f) => readJSON(path.join(dir, 'past', f), null)).filter(Boolean) : [];
  // 用語
  const tid = new Set(); terms = terms.filter((t) => { if (!t.id || !t.term || !t.short) { errs.push('term missing field ' + (t.id || t.term)); return false; } if (tid.has(t.id)) { errs.push('dup term ' + t.id); return false; } tid.add(t.id); return true; });
  terms.forEach((t) => { if (ALIAS[t.id]) t.aliases = [...(t.aliases || []), ...ALIAS[t.id]]; });
  // FR-9: layers の必須項目チェック（range が空ならエラー）
  terms.forEach((t) => { const L = t.layers; if (!L) return; if (!L.word) errs.push('layers.word empty ' + t.id); if (L.formula) { (L.formula.vars || []).forEach((v) => { if (!v.range) errs.push(`layers.formula.vars.range empty ${t.id} ${v.sym}`); }); if (L.formula.type && !FORMULA_TYPES.has(L.formula.type)) errs.push('unknown formula type ' + t.id + ' ' + L.formula.type); } });
  // 処理イメージ
  let vOK = 0; readDir(path.join(dir, 'visual')).forEach((v) => { if (!tid.has(v.id)) { errs.push('visual unknown id ' + v.id); return; } VIS[v.id] = { steps: v.steps, figures: v.figures, example: v.example, code: v.code }; vOK++; });
  // 名前解決
  const names = new Map(); terms.forEach((t) => { names.set(norm(t.term), t.id); names.set(norm(t.term.replace(/[（(][^）)]*[）)]/g, '')), t.id); (t.term.match(/[（(]([^）)]*)[）)]/g) || []).forEach((m) => names.set(norm(m.slice(1, -1)), t.id)); if (t.en) names.set(norm(t.en), t.id); (t.aliases || []).forEach((a) => names.set(norm(a), t.id)); });
  const termName = Object.fromEntries(terms.map((t) => [t.id, t.term]));
  // 問題
  const qid = new Set(); qs = qs.filter((q) => {
    if (!q.id || !q.stem || !Array.isArray(q.choices) || q.choices.length < 2) { errs.push('q bad ' + q.id); return false; }
    if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.length)) { errs.push('q answer ' + q.id); return false; }
    if (qid.has(q.id)) { errs.push('dup q ' + q.id); return false; } qid.add(q.id); return true;
  });
  const pmap = Object.fromEntries(patterns.map((p) => [p.id, p]));
  patterns.forEach((p) => (p.gens || []).forEach((g) => { if (!GEN_KEYS.has(g)) errs.push(`pattern ${p.id}: unknown generator ${g}`); }));
  let withVariant = 0;
  for (const q of qs) {
    // NF-3: 罠タグ・式の型・変化問題の検証
    q.choices.forEach((c, i) => { if (c && typeof c === 'object' && c.trap && !TRAPS.has(c.trap)) errs.push(`unknown trap ${q.id}[${i}] ${c.trap}`); if (c && typeof c === 'object' && c.trap && i === q.answer) errs.push(`trap on correct choice ${q.id}`); });
    if (q.formulaType && !FORMULA_TYPES.has(q.formulaType)) errs.push('unknown formulaType ' + q.id + ' ' + q.formulaType);
    if (q.variantOf && !qid.has(q.variantOf) && !GEN_KEYS.has(q.variantOf)) errs.push('variantOf not found ' + q.id + ' ' + q.variantOf);
    // パターンの推定（明示がなければキーワードで）
    if (!q.pattern && patterns.length) {
      const text = norm(q.stem + ' ' + (q.lead || '') + ' ' + (q.terms || []).map((r) => termName[r] || r).join(' '));
      let best = null, bs = 0;
      for (const p of patterns) { let sc = 0; for (const k of p.kw || []) if (text.includes(norm(k))) sc += 2; if (sc && p.cat === q.cat) sc += 1; if (sc && (p.gens || []).length) sc += 0.5; if (sc > bs) { bs = sc; best = p; } }
      if (best && bs >= 2.5) q.pattern = best.id;
    }
    if (q.pattern && !pmap[q.pattern]) errs.push('unknown pattern ' + q.id + ' ' + q.pattern);
    const P = pmap[q.pattern];
    if (!q.variantOf && P && (P.gens || []).length) q.variantGen = P.gens;
    if (q.variantOf || q.variantGen) withVariant++;
    q.cls = q.cls || q.class || (P && ['calc', 'figure'].includes(q.style) ? P.cls : null) || STYLE_CLS[q.style] || 'A';
  }
  // 参照の解決チェック
  const res = (r) => tid.has(r) || names.has(norm(r)) || [...names.keys()].some((n) => n.length >= 3 && (n.includes(norm(r)) || norm(r).includes(n)));
  const unres = new Map(); const bump = (r) => unres.set(r, (unres.get(r) || 0) + 1);
  terms.forEach((t) => (t.related || []).forEach((r) => !res(r) && bump(r))); qs.forEach((q) => (q.terms || []).forEach((r) => !res(r) && bump(r)));
  past.forEach((p) => (p.questions || []).forEach((q) => { if (q.pattern && !pmap[q.pattern]) errs.push(`past ${p.id} ${q.no}: unknown pattern ${q.pattern}`); if (q.formulaType && !FORMULA_TYPES.has(q.formulaType)) errs.push(`past ${p.id} ${q.no}: unknown formulaType ${q.formulaType}`); }));
  PACKS[packId] = { id: packId, exam, cats: cats.map(({ id, name, icon }) => ({ id, name, icon })), weights: Object.fromEntries(cats.map((c) => [c.id, c.w])), terms, questions: qs, patterns, past, version: new Date().toISOString().slice(0, 10) };
  const by = (arr) => Object.fromEntries(cats.map((c) => [c.id, arr.filter((x) => x.cat === c.id).length]));
  console.log(`[${packId}] terms ${terms.length} questions ${qs.length} visual ${vOK} patterns ${patterns.length} past ${past.length}`);
  if (qs.length) console.log('  by cat', JSON.stringify(by(qs)));
  if (qs.length) console.log(`  variant coverage ${withVariant}/${qs.length} (${Math.round((withVariant / qs.length) * 100)}%)  classes ${JSON.stringify(qs.reduce((a, q) => ((a[q.cls] = (a[q.cls] || 0) + 1), a), {}))}`);
  console.log('  errors', errs.length, errs.slice(0, 30));
  if (unres.size) console.log('  unresolved refs', unres.size, [...unres.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => k + '×' + v).join(', '));
  totalErr += errs.length;
}
fs.writeFileSync(path.join(root, 'www/js/data.js'), 'window.PACKS=' + JSON.stringify(PACKS) + ';window.DEFAULT_PACK=' + JSON.stringify(DEFAULT_PACK) + ';\n');
fs.writeFileSync(path.join(root, 'www/js/vis.js'), 'window.VIS=' + JSON.stringify(VIS) + ';window.dispatchEvent(new Event("vis-loaded"));\n');
console.log('errors', totalErr);
if (process.argv.includes('--strict') && totalErr) process.exit(1);
