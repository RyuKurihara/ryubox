'use strict';
(() => {
  // ================= 試験パック =================
  const PACKS = window.PACKS || {}; const DEF = window.DEFAULT_PACK || Object.keys(PACKS)[0];
  let PACKID = localStorage.getItem('gx-pack') || DEF; if (!PACKS[PACKID]) PACKID = DEF;
  const D = PACKS[PACKID]; const EXAM = D.exam || {};
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const now = () => Date.now();
  const LBL = ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ', 'キ', 'ク'];
  const MIN = 60e3, HOUR = 3600e3, DAY = 86400e3;
  const INTERVALS = [0, 10 * MIN, 6 * HOUR, DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY, 60 * DAY]; // FR-11
  const MASTER_BOX = 3;
  const TRAP = {
    'order-reversed': { label: '適用順を逆にした', steppers: ['compose', 'centerRot', 'morph'], gens: ['compose', 'centerRot', 'morph'] },
    'sign-flipped': { label: '符号・向きを逆にした', steppers: ['chainDiff', 'centerRot'], gens: ['chainDiff', 'logShape'] },
    'orientation-swapped': { label: '縦と横・平行と直交を取り違えた', steppers: ['bilinear'], gens: ['freqBand', 'fourier', 'stripeSampling'] },
    'dual-ignored': { label: '4連結と8連結の組み合わせ規則を守っていない', steppers: ['labeling', 'holes'], gens: ['labelCount'] },
    'half-forgotten': { label: '「半分」「2乗」を忘れた', steppers: [], gens: ['sampling', 'stripeSampling', 'pointLight'] },
    'name-confused': { label: '似た名前のものと取り違えた', steppers: [], gens: ['entropy', 'interp'] },
    'definition-overcount': { label: '定義を広げすぎて数えた', steppers: ['thinning', 'bilinear'], gens: ['endpoints'] },
    'effect-reversed': { label: '効果の向きを逆に覚えている', steppers: [], gens: ['abRelation', 'fnumber'] },
  };
  const METHOD = { know: '知っていた', infer: '推論した', guess: '勘', new: '初見' };
  const CAUSE = { unknown: '知らない', guess: '勘', procedure: '手順の誤り', sign: '向き・符号の逆', time: '時間不足・焦り', misread: '読み違い' };

  // ================= データ索引 =================
  const CATS = D.cats || []; const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));
  const TERMS = D.terms || []; const TERM = Object.fromEntries(TERMS.map((t) => [t.id, t]));
  const QS = D.questions || []; const QMAP = Object.fromEntries(QS.map((q) => [q.id, q]));
  const PATS = D.patterns || []; const PAT = Object.fromEntries(PATS.map((p) => [p.id, p]));
  const GENS = typeof GEN !== 'undefined' ? GEN.list.filter((g) => !CATS.length || CAT[g.cat]) : [];
  const STEPS = typeof STEPPER !== 'undefined' && PATS.length ? STEPPER.list.filter((s) => PAT[s.pattern]) : [];
  const norm = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[\s・･\-‐–ー—（）()「」『』、,.。:：/]/g, '');
  const NAME = new Map();
  const addName = (n, id, force) => { const k = norm(n); if (k.length >= 2 && (force || !NAME.has(k))) NAME.set(k, id); };
  for (const t of TERMS) { addName(t.term, t.id, true); addName(t.term.replace(/[（(][^）)]*[）)]/g, ''), t.id); (t.term.match(/[（(]([^）)]*)[）)]/g) || []).forEach((m) => m.slice(1, -1).split(/[、,／/]/).forEach((x) => addName(x, t.id))); if (t.en) addName(t.en, t.id); (t.aliases || []).forEach((a) => addName(a, t.id)); }
  const resCache = new Map();
  function resolve(ref) {
    if (!ref) return null; if (TERM[ref]) return ref; if (resCache.has(ref)) return resCache.get(ref);
    const k = norm(ref); let id = NAME.get(k) || null;
    if (!id && k.length >= 3) { let best = null, bl = 1e9; for (const [n, tid] of NAME) { if ((n.includes(k) || k.includes(n)) && n.length >= 3) { const d = Math.abs(n.length - k.length); if (d < bl) { bl = d; best = tid; } } } if (best && bl <= Math.max(3, k.length)) id = best; }
    resCache.set(ref, id); return id;
  }
  const termIdsOf = (q) => [...new Set((q.terms || []).map((r) => resolve(r)).filter(Boolean))];
  const LINKNAMES = [...new Set(TERMS.flatMap((t) => [t.term, t.term.replace(/[（(][^）)]*[）)]/g, '')]).filter((n) => n.length >= 2))].sort((a, b) => b.length - a.length);
  const LINKRE = LINKNAMES.length ? new RegExp(LINKNAMES.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g') : null;
  const LINKID = new Map(); TERMS.forEach((t) => { LINKID.set(t.term, t.id); const b = t.term.replace(/[（(][^）)]*[）)]/g, ''); if (!LINKID.has(b)) LINKID.set(b, t.id); });
  function md(s, link = false, self = null) {
    let h = esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/&lt;b&gt;(.+?)&lt;\/b&gt;/g, '<b>$1</b>').replace(/\n/g, '<br>');
    if (link && LINKRE) { const used = new Set(); if (self) used.add(self); h = h.split(/(<[^>]+>)/).map((part) => (part.startsWith('<') ? part : part.replace(LINKRE, (m) => { const id = LINKID.get(m); if (!id || used.has(id)) return m; used.add(id); return `<span class="tl" data-term="${id}">${m}</span>`; }))).join(''); }
    return h;
  }

  // ================= 永続化（NF-2：学習記録の引き継ぎ） =================
  const KEY = PACKID === 'cgarts-ip-expert' ? 'gx-expert-v1' : 'gx-' + PACKID; // 旧版の記録はそのまま使う
  const PASTKEY = 'gx-past-' + PACKID; // 過去問の本文（端末内のみ・リポジトリに入らない）
  const blank = () => ({ v: 2, q: {}, t: {}, g: {}, log: {}, bm: {}, set: { size: 10, examDate: EXAM.examDate || '', layer: 'auto' }, hist: [], ans: [], trap: {}, learn: {}, step: {}, stepRuns: {}, pat: {}, qv: {}, skip: {}, exams: [], calc: {} });
  function migrate(s) {
    if (s.v === 1) { try { localStorage.setItem(KEY + '-backup-v1', JSON.stringify(s)); } catch (e) {} s.v = 2; }
    const b = blank(); for (const k of Object.keys(b)) if (s[k] === undefined) s[k] = b[k];
    s.set = Object.assign(b.set, s.set || {}); return s;
  }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && (s.v === 1 || s.v === 2)) return migrate(s); } catch (e) {} return blank(); }
  let S = load();
  let saveT = 0; function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('保存に失敗しました（容量不足の可能性）'); } }, 50); }
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const loadPasts = () => { try { return JSON.parse(localStorage.getItem(PASTKEY)) || []; } catch (e) { return []; } };
  const savePasts = (a) => localStorage.setItem(PASTKEY, JSON.stringify(a));
  const daysLeft = () => { if (!S.set.examDate) return null; const d = Math.ceil((new Date(S.set.examDate) - new Date(today())) / DAY); return isNaN(d) ? null : d; };

  // ================= 復習間隔（FR-11） =================
  function intervalFor(box) { let iv = INTERVALS[Math.min(box, INTERVALS.length - 1)]; const dl = daysLeft(); if (dl !== null && dl > 0) iv = Math.min(iv, Math.max(DAY, (dl * DAY) / 3)); return iv; }
  function rec(store, id) { return store[id] || (store[id] = { n: 0, ok: 0, ng: 0, box: 0, due: 0, last: 0, lastOk: null, mx: 0, lapse: 0 }); }
  // method: know / infer / guess / new（旧：sure / unsure）
  function grade(r, correct, method) {
    r.n++; r.last = now(); r.lastOk = correct;
    if (correct) { r.ok++; if (method === 'know' || method === 'infer' || method === 'sure') r.box = Math.min(INTERVALS.length - 1, r.box + 1); else r.box = Math.max(1, Math.min(r.box, 1)); }
    else { r.ng++; if (r.mx >= MASTER_BOX) r.lapse++; r.box = 0; }
    r.mx = Math.max(r.mx, r.box); r.due = now() + intervalFor(r.box);
  }
  function hasVariant(q) { return !!(q && (q.variantOf || q.variantGen || q.pattern)); }
  function status(r, qid) {
    if (!r || !r.n) return 'new';
    if (r.box >= MASTER_BOX) { if (qid && hasVariant(QMAP[qid]) && !(S.qv[qid] && S.qv[qid].passed)) return 'vpend'; return r.due < now() ? 'due' : 'mastered'; }
    if (r.lapse > 0 && r.mx >= MASTER_BOX) return 'forgot';
    if (r.lastOk === false || r.ng > r.ok) return 'weak';
    return 'learning';
  }
  const STLABEL = { new: '未学習', weak: '苦手', learning: '学習中', vpend: '変化問題待ち', mastered: '習得', forgot: '忘れかけ', due: '要復習' };
  const STPILL = { new: 'gray', weak: 'ng', learning: 'warn', vpend: 'warn', mastered: 'ok', forgot: 'ng', due: '' };
  const tStatus = (id) => status(S.t[id]);
  const qStatus = (id) => status(S.q[id], id);

  // ================= 出題パターン・優先度（FR-3, FR-11） =================
  function pastPatternCounts() {
    const exams = [...(D.past || []), ...loadPasts()]; const cnt = {}, inExams = {};
    exams.forEach((p) => { const seen = new Set(); (p.questions || []).forEach((q) => { if (!q.pattern) return; cnt[q.pattern] = (cnt[q.pattern] || 0) + 1; seen.add(q.pattern); }); seen.forEach((k) => (inExams[k] = (inExams[k] || 0) + 1)); });
    return { cnt, inExams, nExams: exams.length };
  }
  let PPC = pastPatternCounts();
  function patStats(pid) { // 変化問題（生成・変化）での正答率
    const a = S.ans.filter((x) => x.pattern === pid && (x.gen || x.variant)).slice(-30); const ok = a.filter((x) => x.ok && x.method !== 'guess').length;
    return { n: a.length, ok, acc: (ok + 1) / (a.length + 2) };
  }
  function priorityOf(q) {
    const w = D.weights[q.cat] || 5; const f = q.pattern ? 1 + (PPC.inExams[q.pattern] || 0) : 1; const va = q.pattern ? patStats(q.pattern).acc : 0.5;
    const sk = S.skip[q.cat] && S.skip[q.cat].score >= 0.8 ? 0.3 : 1;
    return w * f * (1 - va) * sk;
  }
  function weightedPick(items, wfn, n) { const pool = items.slice(), out = []; while (out.length < n && pool.length) { const ws = pool.map(wfn), tot = ws.reduce((a, b) => a + b, 0); let r = Math.random() * tot, k = 0; for (; k < pool.length - 1; k++) { r -= ws[k]; if (r <= 0) break; } out.push(pool.splice(k, 1)[0]); } return out; }
  function trapAlerts() { return Object.entries(S.trap).filter(([k, v]) => TRAP[k] && v.since >= 3).sort((a, b) => b[1].since - a[1].since); }

  // ================= 出題アイテム =================
  // ref: {k:'q',id} | {k:'g',key} | {k:'t2d'|'d2t',id} | {k:'p',past,no}   付加: vbase（変化問題の元）, sec
  function materialize(ref) {
    let q = null;
    if (ref.k === 'q') { const b = QMAP[ref.id]; q = b ? { ...b } : null; }
    else if (ref.k === 'g') { try { q = GEN.make(ref.key); } catch (e) { console.error(e); return null; } }
    else if (ref.k === 'p') { const p = loadPasts().find((x) => x.id === ref.past); const b = p && p.questions.find((x) => x.no === ref.no); if (!b) return null; const sec = (EXAM.sections || []).find((s) => s.no === b.sec); q = { ...b, id: `past:${p.id}:${b.no}`, cat: b.cat || (sec ? sec.cats[0] : 'ip'), style: b.style || 'text', explain: b.explain || '（過去問：解説は自分の言葉で追記できます）', terms: b.terms || [] }; }
    else {
      const t = TERM[ref.id]; if (!t) return null;
      let pool = TERMS.filter((x) => x.cat === t.cat && x.id !== t.id); const rel = (t.related || []).map((r) => TERM[resolve(r)]).filter((x) => x && x.id !== t.id);
      pool = shuffle([...new Set([...shuffle(rel).slice(0, 2), ...shuffle(pool)])]).slice(0, 3);
      if (pool.length < 3) pool = pool.concat(shuffle(TERMS.filter((x) => x.id !== t.id && !pool.includes(x))).slice(0, 3 - pool.length));
      const all = shuffle([t, ...pool]);
      if (ref.k === 't2d') q = { id: 'card:' + t.id, cat: t.cat, cls: 'A', style: 'term2def', stem: `「**${t.term}**」の説明として最も適切なものを選べ。`, choices: all.map((x) => (x === t ? x.short : { text: x.short, trap: 'name-confused' })), answer: all.indexOf(t), explain: t.short + '\n' + (t.points || []).map((p) => '・' + p).join('\n'), terms: [t.id, ...pool.map((x) => x.id)], termCard: t.id };
      else { const mask = (s, x) => { let r = s; [x.term, x.term.replace(/[（(][^）)]*[）)]/g, ''), ...(x.term.match(/[（(]([^）)]*)[）)]/g) || []).map((m) => m.slice(1, -1))].filter((n) => n.length >= 2).forEach((n) => { r = r.split(n).join('＿＿'); }); return r; }; q = { id: 'card:' + t.id, cat: t.cat, cls: 'A', style: 'def2term', stem: `次の説明に当てはまる用語を選べ。\n「${mask(t.short, t)}」`, choices: all.map((x) => (x === t ? x.term : { text: x.term, trap: 'name-confused' })), answer: all.indexOf(t), explain: t.short, terms: [t.id, ...pool.map((x) => x.id)], termCard: t.id }; }
    }
    if (!q) return null; q.ref = ref; if (ref.vbase) { q._variant = true; q._base = ref.vbase; if (!q.pattern && QMAP[ref.vbase]) q.pattern = QMAP[ref.vbase].pattern; }
    return q;
  }
  const refKey = (ref) => (ref.k === 'q' ? 'q:' + ref.id : ref.k === 'g' ? 'g:' + ref.key : ref.k === 'p' ? 'p:' + ref.past + ref.no : 't:' + ref.id);
  // FR-5：変化問題（同じ論点で数値や図を変えた問題）
  function variantRef(q) {
    if (!q) return null; const base = q.id;
    if (q.variantOf) return QMAP[q.variantOf] ? { k: 'q', id: q.variantOf, vbase: base } : { k: 'g', key: q.variantOf, vbase: base };
    if (q.variantGen && q.variantGen.length) return { k: 'g', key: q.variantGen[Math.floor(Math.random() * q.variantGen.length)], vbase: base };
    const sib = q.pattern ? QS.filter((x) => x.pattern === q.pattern && x.id !== q.id) : [];
    if (sib.length) return { k: 'q', id: sib[Math.floor(Math.random() * sib.length)].id, vbase: base };
    const tid = termIdsOf(q)[0]; const sib2 = tid ? QS.filter((x) => x.id !== q.id && termIdsOf(x)[0] === tid) : [];
    if (sib2.length) return { k: 'q', id: sib2[Math.floor(Math.random() * sib2.length)].id, vbase: base };
    return tid ? { k: Math.random() < 0.5 ? 't2d' : 'd2t', id: tid, vbase: base } : null;
  }

  // ================= セッション構築 =================
  const pickN = (arr, n) => shuffle(arr).slice(0, n);
  const W = D.weights || {};
  function buildSmart(size, cats) {
    const inCat = (c) => !cats || cats.includes(c); const t = now(), out = [];
    // 罠が3回たまったら、対応するドリルを優先（FR-1）
    trapAlerts().slice(0, 2).forEach(([k]) => { const gs = TRAP[k].gens.filter((g) => GENS.some((x) => x.key === g && inCat(x.cat))); if (gs.length) out.push({ k: 'g', key: gs[Math.floor(Math.random() * gs.length)] }); });
    // 変化問題待ち（元の問題に正解済み）
    const vp = Object.entries(S.qv).filter(([id, v]) => v.pending && QMAP[id] && inCat(QMAP[id].cat)).map(([id]) => id);
    pickN(vp, Math.ceil(size * 0.2)).forEach((id) => { const r = variantRef(QMAP[id]); if (r) out.push(r); });
    const qDue = QS.filter((q) => inCat(q.cat) && S.q[q.id] && S.q[q.id].due <= t).sort((a, b) => S.q[a.id].box - S.q[b.id].box || S.q[a.id].due - S.q[b.id].due);
    const tDue = TERMS.filter((x) => inCat(x.cat) && S.t[x.id] && S.t[x.id].n && S.t[x.id].due <= t).sort((a, b) => S.t[a.id].box - S.t[b.id].box);
    const learn = Object.keys(S.learn).filter((id) => TERM[id] && inCat(TERM[id].cat) && tStatus(id) !== 'mastered');
    out.push(...qDue.slice(0, Math.ceil(size * 0.35)).map((q) => ({ k: 'q', id: q.id })));
    out.push(...pickN(learn, 2).map((id) => ({ k: 'd2t', id })));
    out.push(...tDue.slice(0, Math.ceil(size * 0.15)).map((x) => ({ k: Math.random() < 0.5 ? 't2d' : 'd2t', id: x.id })));
    const gens = GENS.filter((g) => inCat(g.cat)); const nGen = gens.length ? Math.max(1, Math.round(size * 0.2)) : 0;
    // 新規：配点 × 過去問での出題頻度 × (1 − 変化問題での正答率)
    const qNew = QS.filter((q) => inCat(q.cat) && !S.q[q.id]);
    const need = Math.max(0, size - out.length - nGen - 1);
    out.push(...weightedPick(qNew, priorityOf, need).map((q) => ({ k: 'q', id: q.id })));
    const tNew = TERMS.filter((x) => inCat(x.cat) && !(S.t[x.id] && S.t[x.id].n));
    out.push(...pickN(tNew, Math.max(0, size - out.length - nGen)).map((x) => ({ k: Math.random() < 0.6 ? 't2d' : 'd2t', id: x.id })));
    out.push(...weightedPick(gens, (g) => (W[g.cat] || 5) * (1 + (PPC.inExams[g.pattern] || 0)) * (1 - patStats(g.pattern).acc + 0.1), nGen).map((g) => ({ k: 'g', key: g.key })));
    if (out.length < size) { const rest = QS.filter((q) => inCat(q.cat) && !out.some((o) => o.id === q.id)); out.push(...pickN(rest, size - out.length).map((q) => ({ k: 'q', id: q.id }))); }
    const seen = new Set(); return shuffle(out.filter((r) => { const k = refKey(r); if (seen.has(k)) return false; seen.add(k); return true; })).slice(0, size);
  }
  function buildWeak(size) {
    const items = [];
    for (const q of QS) { const st = qStatus(q.id); if (st === 'weak' || st === 'forgot' || st === 'due') items.push({ k: 'q', id: q.id, p: st === 'forgot' ? 0 : st === 'weak' ? 1 : 2 }); }
    for (const x of TERMS) { const st = tStatus(x.id); if (st === 'weak' || st === 'forgot' || st === 'due') items.push({ k: Math.random() < 0.5 ? 't2d' : 'd2t', id: x.id, p: st === 'forgot' ? 0 : st === 'weak' ? 1 : 2 }); }
    for (const [pid, v] of Object.entries(S.pat)) if (v.memo && PAT[pid]) (PAT[pid].gens || []).slice(0, 2).forEach((g) => items.push({ k: 'g', key: g, p: 0 }));
    for (const [k, g] of Object.entries(S.g)) if (g.n >= 2 && g.ok / g.n < 0.7) items.push({ k: 'g', key: k, p: 1 });
    return shuffle(items).sort((a, b) => a.p - b.p).slice(0, size);
  }
  function buildExam() {
    const out = []; const secs = EXAM.sections && EXAM.sections.length ? EXAM.sections : CATS.map((c, i) => ({ no: i + 1, n: 4, points: 2.5, cats: [c.id] }));
    secs.forEach((sec) => {
      const qs = QS.filter((q) => sec.cats.includes(q.cat)); const gens = GENS.filter((g) => sec.cats.includes(g.cat));
      const nG = sec.no === 1 ? 0 : Math.min(gens.length, Math.max(1, Math.round(sec.n * 0.4)));
      const unseen = shuffle(qs).sort((a, b) => (S.q[a.id] ? 1 : 0) - (S.q[b.id] ? 1 : 0));
      [...unseen.slice(0, sec.n - nG).map((q) => ({ k: 'q', id: q.id })), ...pickN(gens, nG).map((g) => ({ k: 'g', key: g.key }))].forEach((it) => { it.sec = sec.no; it.pts = sec.points; out.push(it); });
    });
    return out;
  }
  function buildPast(id) { const p = loadPasts().find((x) => x.id === id); if (!p) return []; const secPts = Object.fromEntries((EXAM.sections || []).map((s) => [s.no, s.points])); return p.questions.map((q) => ({ k: 'p', past: id, no: q.no, sec: q.sec, pts: q.points || secPts[q.sec] || 2.5 })); }
  function buildCheck(cat) { // FR-12：確認テスト10問（変化問題を中心に）
    const gens = GENS.filter((g) => g.cat === cat); const qs = QS.filter((q) => q.cat === cat);
    const nG = Math.min(6, gens.length ? 6 : 0); const items = [];
    for (let i = 0; i < nG; i++) items.push({ k: 'g', key: gens[i % gens.length].key, check: 1 });
    pickN(qs.filter((q) => hasVariant(q)), 10 - items.length).forEach((q) => { const r = variantRef(q); if (r) items.push({ ...r, check: 1 }); });
    if (items.length < 10) pickN(qs, 10 - items.length).forEach((q) => items.push({ k: 'q', id: q.id, check: 1 }));
    return shuffle(items).slice(0, 10);
  }
  function currentLayer() { // FR-13：周回の現在の層（学習計画 §6）
    if (S.set.layer && S.set.layer !== 'auto') return S.set.layer;
    const m = new Date().getMonth() + 1; return m === 12 ? 'strategy' : m === 1 ? 'procedure' : m <= 3 ? 'formula' : m <= 5 ? 'maintain' : m <= 7 ? 'knowledge' : 'procedure';
  }
  const LAYER = { strategy: '本番戦略・初見の洗い出し', procedure: '手続き（答えが1つに決まる形）', formula: '式の読み方', maintain: '維持（期限の来た復習だけ）', knowledge: '知識の穴埋め' };
  function topPattern(filter) {
    const al = trapAlerts(); if (al.length) { const g = TRAP[al[0][0]].gens.map((k) => GENS.find((x) => x.key === k)).find((x) => x && x.pattern); if (g && PAT[g.pattern] && (!filter || filter(PAT[g.pattern]))) return PAT[g.pattern]; }
    const cand = PATS.filter((p) => (p.gens || []).length && (!filter || filter(p)));
    return cand.sort((a, b) => (1 + (PPC.inExams[b.id] || 0)) * (1 - patStats(b.id).acc) * (D.weights[b.cat] || 5) - (1 + (PPC.inExams[a.id] || 0)) * (1 - patStats(a.id).acc) * (D.weights[a.cat] || 5))[0];
  }
  function buildQuick() {
    const layer = currentLayer(); let p = null, queue = [];
    if (layer === 'maintain') { const due = QS.filter((q) => S.q[q.id] && S.q[q.id].due <= now()); queue = pickN(due, 3).map((q) => ({ k: 'q', id: q.id })); }
    else if (layer === 'knowledge') { p = topPattern((x) => x.cls === 'A') || topPattern(); const qs = p ? QS.filter((q) => q.pattern === p.id) : []; queue = pickN(qs, 3).map((q) => ({ k: 'q', id: q.id })); }
    else if (layer === 'formula') { p = topPattern((x) => x.cls === 'B') || topPattern(); if (p) queue = Array.from({ length: 3 }, () => ({ k: 'g', key: p.gens[Math.floor(Math.random() * p.gens.length)] })); }
    else if (layer === 'strategy') { p = topPattern(); const unseen = QS.filter((q) => !S.q[q.id] && q.pattern); queue = weightedPick(unseen, priorityOf, 3).map((q) => ({ k: 'q', id: q.id })); }
    else { p = topPattern((x) => (x.steppers || []).length) || topPattern(); if (p) queue = Array.from({ length: 3 }, () => ({ k: 'g', key: p.gens[Math.floor(Math.random() * p.gens.length)] })); }
    if (queue.length < 3) queue.push(...pickN(QS, 3 - queue.length).map((q) => ({ k: 'q', id: q.id })));
    const cue = layer === 'strategy' ? '1問90秒。迷ったら印を付けて飛ばす' : p ? p.cue : '期限の来た問題から';
    return { queue, layer, pattern: p, cue };
  }

  // ================= 状態 =================
  let SES = null; const sheetStack = [];

  // ================= 図の描画 =================
  let pendingCanvas = [];
  function figHTML(f, cls = '') {
    if (!f) return '';
    const cap = f.caption ? `<div class="cap">${esc(f.caption)}</div>` : ''; const id = 'f' + Math.random().toString(36).slice(2);
    if (f.type === 'img') { pendingCanvas.push([id, f]); return `<div class="fig ${cls}"><canvas class="pix" id="${id}"></canvas>${cap}</div>`; }
    if (f.type === 'hist') { pendingCanvas.push([id, f]); return `<div class="fig ${cls}"><canvas id="${id}" width="256" height="120" style="width:150px;height:72px;border:1px solid var(--line);border-radius:4px;background:#fff"></canvas>${cap}</div>`; }
    if (f.type === 'curve') { let pts = ''; for (let v = 0; v <= 255; v += 3) pts += `${10 + v / 255 * 100},${110 - f.f(v) / 255 * 100} `; return `<div class="fig ${cls}"><svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="10" width="100" height="100" fill="#fff" stroke="#999"/><line x1="10" y1="110" x2="110" y2="10" stroke="#ccc" stroke-dasharray="3 3"/><polyline points="${pts}" fill="none" stroke="#3563e9" stroke-width="2.5"/><text x="60" y="119" font-size="8" text-anchor="middle" fill="#666">入力</text><text x="5" y="60" font-size="8" fill="#666" transform="rotate(-90 5 60)" text-anchor="middle">出力</text></svg>${cap}</div>`; }
    if (f.type === 'grid') { const mx = f.max || 255, bin = mx === 1; const rows = (f.data || []).map((r, y) => '<tr>' + r.map((v, x) => { let g = bin ? (v ? 30 : 255) : Math.round((Number(v) / mx) * 255); if (!isFinite(g)) g = 255; const hl = (f.highlight || []).some(([hy, hx]) => hy === y && hx === x); return `<td style="background:rgb(${g},${g},${g});color:${g < 128 ? '#fff' : '#000'};${hl ? 'outline:3px solid #e33;outline-offset:-3px' : ''}">${f.values === false || (bin && !f.values) ? '' : esc(v)}</td>`; }).join('') + '</tr>').join(''); return `<div class="fig ${cls}"><table class="gt ${bin ? 'bin' : ''}">${rows}</table>${cap}</div>`; }
    if (f.type === 'matrix') { const rows = (f.data || []).map((r) => '<tr>' + r.map((v) => `<td>${esc(v)}</td>`).join('') + '</tr>').join(''); return `<div class="fig ${cls}"><span class="mtxwrap">${f.label ? `<span>${esc(f.label)}</span>` : ''}<span class="br l"></span><table class="mtx">${rows}</table><span class="br r"></span></span>${cap}</div>`; }
    if (f.type === 'table') { const head = f.head ? '<tr>' + f.head.map((h) => `<th>${esc(h)}</th>`).join('') + '</tr>' : ''; const rows = (f.rows || []).map((r) => '<tr>' + r.map((v) => `<td>${esc(v)}</td>`).join('') + '</tr>').join(''); return `<div class="fig ${cls}"><div class="tblwrap"><table class="tb">${head}${rows}</table></div>${cap}</div>`; }
    if (f.type === 'svg') { const svg = String(f.svg || '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, ''); return `<div class="fig ${cls}">${svg}${cap}</div>`; }
    return '';
  }
  function flushCanvas() {
    for (const [id, f] of pendingCanvas) {
      const c = document.getElementById(id); if (!c) continue;
      if (f.type === 'img') { const { w, h, d } = f.img; c.width = w; c.height = h; const ctx = c.getContext('2d'); const im = ctx.createImageData(w, h); for (let i = 0; i < w * h; i++) { const v = Math.max(0, Math.min(255, d[i])); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } ctx.putImageData(im, 0, 0); }
      else if (f.type === 'hist') { const ctx = c.getContext('2d'), h = f.h, mx = Math.max(...h) || 1, bw = 256 / h.length; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 256, 120); ctx.fillStyle = '#334'; h.forEach((v, i) => { const hh = (v / mx) * 112; ctx.fillRect(i * bw, 120 - hh, Math.max(1, bw - 0.5), hh); }); }
    }
    pendingCanvas = [];
  }
  const figsHTML = (q) => { const fs = [...(q.figure ? [q.figure] : []), ...(q.figures || [])]; return fs.length ? `<div class="figs">${fs.map((f) => figHTML(f)).join('')}</div>` : ''; };
  const choiceText = (c) => (typeof c === 'string' ? c : (c && c.text) || '');

  // ================= 画面共通 =================
  const app = $('#app');
  function shell(title, body, opts = {}) {
    app.innerHTML = `<header class="top">${opts.back ? `<button class="icon" data-act="back">←</button>` : ''}<h1>${title}</h1>${opts.right || ''}</header><main>${body}</main>`;
    flushCanvas(); document.querySelectorAll('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.t === opts.tab)); if (!opts.keepScroll) window.scrollTo(0, 0);
  }
  function toast(m, ms = 1800) { document.querySelectorAll('.toast').forEach((x) => x.remove()); const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), ms); }
  function buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }

  // ================= ホーム =================
  function counts() { const c = { new: 0, weak: 0, learning: 0, vpend: 0, mastered: 0, forgot: 0, due: 0 }; TERMS.forEach((t) => c[tStatus(t.id)]++); const qc = { new: 0, weak: 0, learning: 0, vpend: 0, mastered: 0, forgot: 0, due: 0 }; QS.forEach((q) => qc[qStatus(q.id)]++); return { c, qc }; }
  function dueCount() { const t = now(); return QS.filter((q) => S.q[q.id] && S.q[q.id].due <= t).length + TERMS.filter((x) => S.t[x.id] && S.t[x.id].n && S.t[x.id].due <= t).length; }
  function estScore() {
    let tot = 0, ws = 0; const per = {};
    for (const c of CATS) { const h = S.hist.filter((x) => x[1] === c.id).slice(-20); const ok = h.reduce((s, x) => s + x[2], 0); const acc = (ok + 0.4 * 3) / (h.length + 3); per[c.id] = { acc, n: h.length }; tot += acc * (W[c.id] || 5); ws += W[c.id] || 5; }
    return { score: ws ? Math.round((tot / ws) * 100) : 0, per };
  }
  function viewHome() {
    if (!QS.length && !TERMS.length) {
      return shell(esc(EXAM.short || EXAM.name || '試験パック'), `<div class="card"><b>${esc(EXAM.name || PACKID)}</b><p class="sub">この試験パックにはまだ教材がありません（content/${esc(PACKID)}/ に追加すると使えるようになります）。</p><button class="btn" data-href="#/calc" style="margin-bottom:8px">計算ドリル（式ラボ）：統計の式もここで練習できます</button><button class="btn ghost" data-href="#/settings">試験パックを切り替える</button></div>`, { tab: 'home' });
    }
    const { c, qc } = counts(); const due = dueCount(); const es = estScore(); const L = S.log[today()] || { n: 0, ok: 0 }; const dl = daysLeft();
    const weakN = c.weak + c.forgot + qc.weak + qc.forgot; const target = EXAM.targetScore || 80; const pass = EXAM.passScore;
    const alerts = trapAlerts(); const learnN = Object.keys(S.learn).filter((id) => TERM[id] && tStatus(id) !== 'mastered').length;
    const memo = Object.entries(S.pat).filter(([k, v]) => v.memo && PAT[k]);
    shell(esc(EXAM.short || '特訓'), `
      <div class="card"><div class="row"><div style="flex:1"><div class="sub">推定スコア（直近の正答率×配点）</div><div class="big">${es.score}<span style="font-size:15px"> / 100</span></div></div>
      <div style="text-align:right"><div class="sub">今日</div><div class="big" style="font-size:22px">${L.ok}/${L.n}</div>${dl !== null ? `<div class="sub">試験まで <b style="font-size:18px;color:var(--acc)">${dl}</b> 日</div>` : '<div class="sub"><a href="#/settings">試験日を設定</a></div>'}</div></div>
      <div class="bar" style="margin-top:10px"><i style="width:${es.score}%;background:${es.score >= target ? 'var(--ok)' : 'var(--warn)'}"></i></div>
      <div class="sub" style="margin-top:4px">目標 ${target}${pass ? `／合格基準 ${pass}` : '／合格基準：公式要項で未確認'}</div></div>
      ${alerts.map(([k, v]) => `<div class="card alert"><b>⚠ 罠「${esc(TRAP[k].label)}」で ${v.since} 回ミス</b><div class="sub">対応する手順ドリルを優先して出します。</div><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">${TRAP[k].steppers.filter((s) => STEPS.some((x) => x.id === s)).map((s) => `<button class="btn sm" data-href="#/step/${s}">${esc(STEPPER.P[s].title)}</button>`).join('')}${TRAP[k].gens.length ? `<button class="btn sm ghost" data-go="trap:${k}">罠ドリル</button>` : ''}</div></div>`).join('')}
      <button class="mode hl" data-go="quick"><span class="ic">⏲️</span><span><div class="t">今日の1パターン（3分）</div><div class="d">いまの層：${esc(LAYER[currentLayer()])}</div></span></button>
      <button class="mode" data-href="#/calc"><span class="ic">🧮</span><span><div class="t">計算ドリル（式ラボ）</div><div class="d">暗算でどんどん回す／式の意味／動く図解。統計の式も</div></span></button>
      <button class="mode" data-go="smart"><span class="ic">⚡</span><span><div class="t">おまかせ ${S.set.size}問</div><div class="d">期限・罠・変化問題・初見・未習を、配点×出題頻度×弱さで配合</div></span><span class="n">${due ? due + '件期限' : ''}</span></button>
      <button class="mode" data-go="exam"><span class="ic">⏱️</span><span><div class="t">模擬試験（本番戦略つき・${EXAM.durationMin || 80}分）</div><div class="d">冊子ナビ→第1問5分→1周目45分→2周目20分→見直し10分</div></span></button>
      <div class="grid2">
        <button class="mode" data-href="#/steppers" style="margin:0"><span class="ic">🪜</span><span><div class="t">手続きステッパー</div></span></button>
        <button class="mode" data-href="#/past" style="margin:0"><span class="ic">📚</span><span><div class="t">過去問・パターン</div></span></button>
        <button class="mode" data-go="weak" style="margin:0"><span class="ic">🎯</span><span><div class="t">弱点・暗記</div><div class="d">${weakN + memo.length || ''}</div></span></button>
        <button class="mode" data-href="#/check" style="margin:0"><span class="ic">✅</span><span><div class="t">分野スキップ判定</div></span></button>
        <button class="mode" data-href="#/study" style="margin:0"><span class="ic">✏️</span><span><div class="t">分野別</div></span></button>
        <button class="mode" data-href="#/drill" style="margin:0"><span class="ic">🖼️</span><span><div class="t">画像ドリル</div></span></button>
        <button class="mode" data-href="#/cards" style="margin:0"><span class="ic">🃏</span><span><div class="t">用語カード</div></span></button>
        <button class="mode" data-href="#/lab" style="margin:0"><span class="ic">🔬</span><span><div class="t">図解ラボ</div></span></button>
      </div>
      ${learnN ? `<button class="mode" data-go="learn" style="margin-top:10px"><span class="ic">🆕</span><span><div class="t">初見だった概念 ${learnN}</div><div class="d">「初見」と申告した問題の用語を学習リストから出題</div></span></button>` : ''}
      ${memo.length ? `<div class="card"><b>🧠 暗記判定（元の問題は正解、変化問題で誤答）</b><div class="chips">${memo.map(([k]) => `<button class="chip" data-href="#/pattern/${k}">${esc(PAT[k].name)}</button>`).join('')}</div></div>` : ''}
      <div class="card" style="margin-top:12px"><div class="sub" style="margin-bottom:6px">用語 ${TERMS.length}語の理解度</div>${stackBar(c)}${legend(c)}
      <div class="sub" style="margin:10px 0 6px">問題 ${QS.length}問 ＋ 自動生成 ${GENS.length}種（変化問題）</div>${stackBar(qc)}${legend(qc, true)}</div>
      ${SES && !SES.done ? `<button class="btn ghost" data-act="resume">中断中のセッションを再開（${SES.i + 1}/${SES.queue.length}）</button>` : ''}
      <p class="sub" style="text-align:center;margin-top:16px"><a href="#/settings">設定・試験パック・バックアップ</a>　<a href="#/timeline">歴史年表</a></p>`, { tab: 'home' });
  }
  const COLORS = { mastered: 'var(--ok)', due: '#2aa7c9', vpend: '#8ec07c', learning: 'var(--warn)', forgot: '#a24bd6', weak: 'var(--ng)', new: 'var(--line)' };
  const ORDER = ['mastered', 'due', 'vpend', 'learning', 'forgot', 'weak', 'new'];
  function stackBar(c) { const tot = Object.values(c).reduce((a, b) => a + b, 0) || 1; return `<div class="bar" style="height:12px">${ORDER.map((k) => `<i style="width:${((c[k] || 0) / tot) * 100}%;background:${COLORS[k]}"></i>`).join('')}</div>`; }
  function legend(c, q) { return `<div style="margin-top:6px">${ORDER.filter((k) => c[k]).map((k) => `<span class="pill ${STPILL[k]}" ${q ? '' : `data-href="#/dict?st=${k}"`}>${STLABEL[k]} ${c[k]}</span>`).join('')}</div>`; }

  // ================= 演習メニュー =================
  function viewStudy() {
    const rows = CATS.map((c) => { const qs = QS.filter((q) => q.cat === c.id), seen = qs.filter((q) => S.q[q.id]).length, ms = qs.filter((q) => ['mastered', 'due'].includes(qStatus(q.id))).length; const sk = S.skip[c.id]; return `<button class="mode" data-go="cat:${c.id}"><span class="ic">${c.icon || '📘'}</span><span style="flex:1;min-width:0"><div class="t">${esc(c.name)}${sk && sk.score >= 0.8 ? ' <span class="pill ok">スキップ判定済</span>' : ''}</div><div class="d">問題 ${qs.length}・用語 ${TERMS.filter((t) => t.cat === c.id).length}・生成 ${GENS.filter((g) => g.cat === c.id).length}種</div><div class="bar" style="margin-top:6px"><i style="width:${qs.length ? (ms / qs.length) * 100 : 0}%;background:var(--ok)"></i><i style="width:${qs.length ? ((seen - ms) / qs.length) * 100 : 0}%;background:var(--warn)"></i></div></span></button>`; }).join('');
    shell('分野別演習', `<p class="sub">分野を選ぶと、その分野の問題・用語カード・画像生成問題を ${S.set.size} 問ずつ出題します。</p>${rows}`, { tab: 'study' });
  }
  function viewDrill() {
    const rows = GENS.map((g) => { const r = S.g[g.key]; return `<button class="mode" data-go="gen:${g.key}"><span class="ic">${CAT[g.cat]?.icon || '🖼️'}</span><span><div class="t">${esc(g.title)}</div><div class="d">${esc(CAT[g.cat]?.name || '')}・${g.cls}</div></span><span class="n">${r ? `${r.ok}/${r.n}` : ''}</span></button>`; }).join('');
    shell('画像処理ドリル', `<p class="sub">毎回数値・画像が変わる自動生成問題（変化問題）。誤答には典型ミス（罠）を計算して入れています。</p><button class="mode" data-go="genall"><span class="ic">🎲</span><span><div class="t">全種ミックス</div></span></button>${rows}`, { back: true, tab: 'study' });
  }
  function viewCards() {
    const rows = CATS.map((c) => `<button class="mode" data-go="cards:${c.id}"><span class="ic">${c.icon || '📘'}</span><span><div class="t">${esc(c.name)}</div><div class="d">${TERMS.filter((t) => t.cat === c.id).length}語</div></span></button>`).join('');
    shell('用語カード', `<p class="sub">「用語→説明」「説明→用語」の両方向4択。</p><button class="mode" data-go="cards:all"><span class="ic">🎲</span><span><div class="t">全分野（未習・期限切れ優先）</div></span></button>${rows}`, { back: true, tab: 'study' });
  }

  // ================= セッション開始 =================
  function start(kind) {
    const n = S.set.size; let queue = [], title = '', exam = false, extra = {};
    if (kind === 'smart') { queue = buildSmart(n); title = 'おまかせ'; }
    else if (kind === 'weak') { queue = buildWeak(Math.max(n, 15)); title = '弱点・暗記'; if (!queue.length) return toast('苦手な項目はまだありません'); }
    else if (kind === 'exam') { queue = buildExam(); title = '模擬試験'; exam = true; }
    else if (kind.startsWith('past:')) { queue = buildPast(kind.slice(5)); title = '過去問 ' + kind.slice(5); exam = true; extra.past = kind.slice(5); }
    else if (kind === 'quick') { const qk = buildQuick(); queue = qk.queue; title = '今日の1パターン'; extra.quick = qk; }
    else if (kind === 'learn') { queue = Object.keys(S.learn).filter((id) => TERM[id] && tStatus(id) !== 'mastered').slice(0, n).flatMap((id) => [{ k: 't2d', id }]); title = '初見の概念'; }
    else if (kind.startsWith('trap:')) { const k = kind.slice(5); queue = Array.from({ length: n }, () => ({ k: 'g', key: TRAP[k].gens[Math.floor(Math.random() * TRAP[k].gens.length)] })).filter((r) => GENS.some((g) => g.key === r.key)); title = '罠ドリル'; extra.trapDrill = k; }
    else if (kind.startsWith('pat:')) { const p = PAT[kind.slice(4)]; queue = [...(p.gens || []).flatMap((g) => [{ k: 'g', key: g }, { k: 'g', key: g }]), ...pickN(QS.filter((q) => q.pattern === p.id), 4).map((q) => ({ k: 'q', id: q.id }))].slice(0, n); title = p.name; }
    else if (kind.startsWith('check:')) { const c = kind.slice(6); queue = buildCheck(c); title = '確認テスト：' + (CAT[c]?.name || c); extra.checkCat = c; }
    else if (kind.startsWith('cat:')) { const c = kind.slice(4); queue = buildSmart(n, [c]); title = CAT[c].name; }
    else if (kind.startsWith('gen:')) { const k = kind.slice(4); queue = Array.from({ length: n }, () => ({ k: 'g', key: k })); title = '画像ドリル'; }
    else if (kind === 'genall') { queue = Array.from({ length: n }, () => ({ k: 'g', key: GENS[Math.floor(Math.random() * GENS.length)].key })); title = '画像ドリル'; }
    else if (kind.startsWith('cards:')) { const c = kind.slice(6); const ts = TERMS.filter((t) => c === 'all' || t.cat === c); const t0 = now(); const pr = (t) => { const r = S.t[t.id]; if (!r || !r.n) return 1; if (r.due <= t0) return 0; return 2 + r.box; }; queue = shuffle(ts).sort((a, b) => pr(a) - pr(b)).slice(0, n).map((t) => ({ k: Math.random() < 0.5 ? 't2d' : 'd2t', id: t.id })); title = '用語カード'; }
    else if (kind.startsWith('term:')) { const id = kind.slice(5); const qs = QS.filter((q) => termIdsOf(q).includes(id)); queue = [{ k: 't2d', id }, { k: 'd2t', id }, ...shuffle(qs).slice(0, 8).map((q) => ({ k: 'q', id: q.id }))]; title = TERM[id].term; }
    else if (kind.startsWith('one:')) { queue = [{ k: 'q', id: kind.slice(4) }]; title = '1問'; }
    if (!queue.length) return toast('出題できる問題がありません');
    SES = { kind, title, queue, i: 0, results: [], exam, cur: null, answered: null, requeued: {}, method: null, ...extra, qStart: now() };
    if (exam) SES.st = { phase: 'booklet', startAt: 0, flags: {}, qTime: {}, changes: [], seg: null, segLog: [], notified: {}, bookletMiss: 0, firstPassDone: false };
    if (extra.quick) SES.intro = true;
    location.hash = '#/quiz'; if (location.hash === '#/quiz') route();
  }

  // ================= 本番戦略（FR-2） =================
  const SEGS = [{ id: 's1', name: '第1問', min: 5 }, { id: 'p1', name: '1周目', min: 45 }, { id: 'p2', name: '2周目', min: 20 }, { id: 'rv', name: '見直し', min: 10 }];
  const segLimit = (id) => { const tot = EXAM.durationMin || 80; const scale = tot / 80; return SEGS.find((s) => s.id === id).min * scale * MIN; };
  const elapsed = () => (SES && SES.st && SES.st.startAt ? now() - SES.st.startAt : 0);
  function setSeg(id) { const st = SES.st; if (st.seg === id) return; const t = elapsed(); if (st.seg) { const last = st.segLog[st.segLog.length - 1]; if (last) last.end = t; } st.seg = id; st.segLog.push({ id, start: t, end: null }); const s = SEGS.find((x) => x.id === id); toast(`▶ ${s.name}（目安 ${Math.round(segLimit(id) / MIN)}分）${id === 'rv' ? '：「AならB」型と符号の問題に極端な場合を1つ当てはめる' : id === 'p2' ? '：印を付けた問題を解く' : id === 'p1' ? '：1問90秒まで。迷ったら印を付けて飛ばす' : ''}`, 3500); buzz([80, 60, 80]); }
  function segUsed(id) { return SES.st.segLog.filter((x) => x.id === id).reduce((s, x) => s + ((x.end ?? elapsed()) - x.start), 0); }
  const AB_PATTERNS = new Set(['aperture', 'nyquist', 'point-light', 'formula-sign', 'chain-diff', 'pinhole', 'stereo', 'tone-curve']);
  function isABQuestion(q) { return q && (q.gen === 'abRelation' || AB_PATTERNS.has(q.pattern)); }

  // ================= 出題画面 =================
  let timerT = 0;
  function viewQuiz() {
    if (!SES) return (location.hash = '#/home');
    if (SES.exam && SES.st.phase === 'booklet') return viewBooklet();
    if (SES.intro) return viewIntro();
    if (SES.i >= SES.queue.length) return viewResult();
    if (!SES.cur) { if (SES.exam) { SES.qcache = SES.qcache || {}; SES.cur = SES.qcache[SES.i] || (SES.qcache[SES.i] = materialize(SES.queue[SES.i])); } else SES.cur = materialize(SES.queue[SES.i]); SES.answered = null; SES.sel = SES.exam && SES.results[SES.i] ? SES.results[SES.i].a : null; SES.method = null; SES.qStart = now(); if (!SES.cur) { SES.i++; return viewQuiz(); } }
    const q = SES.cur, a = SES.answered, ex = SES.exam; const ref = SES.queue[SES.i];
    if (ex) { if (ref.sec && ref.sec !== 1 && SES.st.seg === 's1') setSeg('p1'); if (!SES.st.qEnter) SES.st.qEnter = {}; SES.st.qEnter[SES.i] = now(); }
    const isFigChoice = q.choices.some((c) => c && typeof c === 'object' && c.figure);
    const choices = q.choices.map((c, i) => { const text = choiceText(c); const fig = typeof c === 'object' && c && c.figure ? figHTML(c.figure) : ''; let cls = ''; if (a !== null && !ex) { if (i === q.answer) cls = 'right'; else if (i === a) cls = 'wrong'; } else if (ex && SES.sel === i) cls = 'sel'; return `<button class="choice ${cls}" data-ch="${i}" ${a !== null && !ex ? 'disabled' : ''}><span class="lb">${LBL[i]}</span>${fig}${text ? `<span>${md(text)}</span>` : ''}</button>`; }).join('');
    let fb = '';
    if (a !== null && !ex) {
      const ok = a === q.answer; const tids = termIdsOf(q); const unres = (q.terms || []).filter((r) => !resolve(r));
      const trap = !ok && a >= 0 && q.choices[a] && q.choices[a].trap ? TRAP[q.choices[a].trap] : null;
      const P = PAT[q.pattern];
      fb = `<div class="verdict ${ok ? 'ok' : 'ng'}">${ok ? '◯ 正解' : a === -1 ? '？ わからない' : '× 不正解'}　<span class="sub">正答：${LBL[q.answer]}</span></div>
        ${trap ? `<div class="trapbox">罠：<b>${esc(trap.label)}</b></div>` : ''}
        ${P && !ok ? `<div class="cuebox">キュー：<b>${esc(P.cue)}</b>${(P.steppers || []).length ? ` <a href="#/step/${P.steppers[0]}">手順で確認 →</a>` : ''}</div>` : ''}
        <div class="explain">${md(q.explain || '', true)}</div>
        ${tids.length || unres.length ? `<div class="chips"><div class="sub" style="margin-bottom:4px">関連用語（タップで辞書）</div>${tids.map((id) => `<button class="chip" data-term="${id}"><span class="dot ${tStatus(id)}" style="display:inline-block;margin-right:5px;vertical-align:middle"></span>${esc(TERM[id].term)}</button>`).join('')}${unres.map((n) => `<button class="chip" data-search="${esc(n)}">🔍${esc(n)}</button>`).join('')}</div>` : ''}`;
    }
    const prog = `${SES.i + 1} / ${SES.queue.length}`;
    const right = ex ? `<span class="timer sub" id="timer"></span>` : `<button class="icon" data-act="quit" title="終了">✕</button>`;
    const starKey = q.ref.k === 'q' ? q.id : null; const flagged = ex && SES.st.flags[SES.i];
    shell(esc(SES.title) + ' <span class="sub">' + prog + '</span>', `
      ${ex ? `<div class="segbar" id="segbar"></div>` : ''}
      <div class="qhead"><span>${ref.sec ? `第${ref.sec}問　` : ''}<span class="pill">${esc(CAT[q.cat]?.name || q.cat)}</span>${q.gen ? '<span class="pill warn">自動生成</span>' : ''}${q._variant ? '<span class="pill">変化問題</span>' : ''}${q.termCard ? '<span class="pill">用語</span>' : ''}${q.cls ? `<span class="pill gray">${q.cls}</span>` : ''}${ex && SES.st.seg === 'rv' && isABQuestion(q) ? '<span class="pill ng">向き確認</span>' : ''}</span>${ex ? `<button class="star" data-act="flag">${flagged ? '⚑' : '⚐'}</button>` : starKey ? `<button class="star" data-bm="${starKey}">${S.bm[starKey] ? '★' : '☆'}</button>` : ''}</div>
      ${q.lead ? `<div class="lead">${md(q.lead)}</div>` : ''}
      <p class="stem">${md(q.stem)}</p>${figsHTML(q)}
      <div class="choices ${isFigChoice ? 'figgrid' : ''}">${choices}</div>
      ${ex && SES.sel !== null && SES.sel !== undefined ? `<div class="exdecl"><span class="sub">答え方：</span>${['know', 'infer', 'guess', 'new'].map((k) => `<button class="chip ${SES.results[SES.i] && SES.results[SES.i].method === k ? 'on' : ''}" data-act="exmethod:${k}">${METHOD[k]}</button>`).join('')}</div>` : ''}
      ${fb}<div class="spacer"></div><div class="spacer"></div>`, { right });
    let bar = '';
    if (ex) bar = `<button class="btn ghost sm2" data-act="nav">一覧</button><button class="btn ghost sm2" data-act="prev" ${SES.i === 0 ? 'disabled' : ''}>←</button><button class="btn ${ex && flagged ? 'warn' : ''}" data-act="exnext" id="exnext">${SES.i === SES.queue.length - 1 ? '一覧・採点へ' : '次 →'}</button>`;
    else if (a === null) bar = `<button class="btn ghost" data-act="dunno">わからない（解説を見る）</button>`;
    else if (SES.method === null) bar = `<div class="decl"><div class="sub">どうやって答えた？</div><div class="declrow">${Object.entries(METHOD).map(([k, v]) => `<button class="btn ${k === 'know' || k === 'infer' ? (a === q.answer ? 'ok' : 'ghost') : 'ghost'} sm2" data-act="method:${k}">${v}</button>`).join('')}</div></div>`;
    else bar = `<div class="decl"><div class="sub">間違えた原因は？</div><div class="declrow wrap">${Object.entries(CAUSE).map(([k, v]) => `<button class="btn ghost sm2" data-act="cause:${k}">${v}</button>`).join('')}</div></div>`;
    if (bar) { const d = document.createElement('div'); d.className = 'actionbar'; d.innerHTML = `<div class="in">${bar}</div>`; $('main').appendChild(d); }
    if (ex) tickTimer();
  }
  function viewIntro() {
    const qk = SES.quick; const p = qk.pattern;
    shell('今日の1パターン', `<div class="card"><div class="sub">いまの層：${esc(LAYER[qk.layer])}</div>
      ${qk.layer === 'strategy' ? `<h3 style="margin:8px 0">本番の解き方</h3><ol class="steps"><li>開始直後：目次で自分の検定の開始ページを確認</li><li>第1問は5分。終わったらすぐ自分の検定へ</li><li>1周目：<b>1問90秒まで</b>。迷ったら印を付けて飛ばす</li><li>見直し：「AならB」型に極端な場合を1つ当てはめる</li></ol>` : ''}
      ${p ? `<h3 style="margin:8px 0">${esc(p.name)}</h3><div class="cuebox big2">キュー：<b>${esc(p.cue)}</b></div><p>${esc(p.def || '')}</p>${(p.steppers || []).length ? `<button class="btn ghost" data-href="#/step/${p.steppers[0]}">手順ステッパーで確認</button>` : ''}` : ''}
      </div><div class="actionbar"><div class="in"><button class="btn" data-act="introok">3問解く →</button></div></div><div class="spacer"></div>`, {});
  }
  function viewBooklet() {
    const bk = EXAM.booklet || { self: EXAM.name, others: [] }; if (!SES.st.toc) { let pg = 1; SES.st.toc = shuffle([bk.self, ...(bk.others || [])]).map((name) => { const s = pg; pg += 6 + Math.floor(Math.random() * 10); return { name, page: s }; }); }
    shell('冊子ナビ', `<div class="card"><b>問題冊子の目次</b><p class="sub">本番の冊子には複数の検定が入っています。<b>第1問（共通の知的財産権）のあと、自分の検定の開始ページ</b>をタップしてください。（2026年後期は、ここで別の検定のページを約20分解いてしまった）</p>
      ${SES.st.toc.map((t, i) => `<button class="tocrow" data-toc="${i}"><span>${esc(t.name)}</span><span class="sub">p.${t.page}〜</span></button>`).join('')}</div>
      <p class="sub" style="text-align:center">開始ページを選ぶと${EXAM.durationMin || 80}分のタイマーが始まります。</p>`, {});
  }
  function tickTimer() {
    clearTimeout(timerT); const el = $('#timer'); if (!el || !SES || !SES.exam || SES.st.phase !== 'q') return;
    const tot = (EXAM.durationMin || 80) * MIN, el2 = elapsed(), left = Math.max(0, tot - el2); const m = Math.floor(left / MIN), s = Math.floor((left % MIN) / 1000);
    el.textContent = `残り ${m}:${String(s).padStart(2, '0')}`; if (left <= 0) { finishExam(); return; }
    // 区間の自動切り替えと超過警告
    const st = SES.st; const b1 = segLimit('s1'), b2 = b1 + segLimit('p1'), b3 = b2 + segLimit('p2');
    if (st.seg === 's1' && el2 > b1 && !st.notified.s1) { st.notified.s1 = 1; toast('⚠ 第1問の目安5分を超えました。すぐに自分の検定のページへ', 3500); buzz([200, 100, 200]); }
    if (el2 > b2 && (st.seg === 's1' || st.seg === 'p1')) { if (!st.notified.p1) { st.notified.p1 = 1; toast('⚠ 1周目の時間を超えました → 2周目（印の問題）へ', 3500); } setSeg('p2'); }
    if (el2 > b3 && st.seg !== 'rv') setSeg('rv');
    const qt = st.qEnter && st.qEnter[SES.i] ? now() - st.qEnter[SES.i] : 0; const nx = $('#exnext');
    if (nx && st.seg === 'p1' && qt > 90e3 && SES.sel === null && !st.flags[SES.i]) { nx.classList.add('pulse'); nx.textContent = '90秒超：印を付けて次へ'; nx.dataset.flagnext = '1'; }
    const sb = $('#segbar'); if (sb) { const s0 = SEGS.find((x) => x.id === st.seg); sb.innerHTML = `${SEGS.map((x) => `<span class="${x.id === st.seg ? 'on' : ''}">${x.name}</span>`).join('')}<span class="qt">${s0 ? '' : ''}この問題 ${Math.floor(qt / 1000)}秒</span>`; }
    timerT = setTimeout(tickTimer, 1000);
  }
  function choose(i) {
    if (!SES || !SES.cur) return;
    if (SES.exam) {
      const prev = SES.results[SES.i]; if (prev && prev.a !== null && prev.a !== i) SES.st.changes.push({ i: SES.i, from: prev.a, to: i, seg: SES.st.seg, t: elapsed() });
      SES.sel = i; SES.results[SES.i] = { method: prev && prev.method, ref: SES.queue[SES.i], q: SES.cur, a: i, ok: i === SES.cur.answer, secs: (prev && prev.secs) || (now() - ((SES.st.qEnter || {})[SES.i] || now())) / 1000 };
      viewQuiz(); return;
    }
    if (SES.answered !== null) return;
    SES.answered = i; SES.secs = (now() - SES.qStart) / 1000; viewQuiz();
    const ab = $('.verdict'); if (ab) ab.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function declare(kind, val) {
    const q = SES.cur, ok = SES.answered === q.answer;
    if (kind === 'method') { SES.method = val; if (ok) return next(); if (SES.answered === -1 && val === 'new') return next('unknown'); viewQuiz(); return; }
    next(val);
  }
  function next(cause) {
    const q = SES.cur, ok = SES.answered === q.answer, method = SES.method || (ok ? 'infer' : 'new');
    const trap = !ok && SES.answered >= 0 && q.choices[SES.answered] ? q.choices[SES.answered].trap || null : null;
    applyResult(q, ok, method, cause || null, trap, SES.secs, SES.kind);
    SES.results.push({ ref: SES.queue[SES.i], q, a: SES.answered, ok, method, cause, trap });
    // 間違えた静的問題・用語は少し後で再出題（1回だけ）
    if (!ok && q.ref.k !== 'g' && q.ref.k !== 'p') { const k = refKey(q.ref); if (!SES.requeued[k]) { SES.requeued[k] = 1; SES.queue.splice(Math.min(SES.queue.length, SES.i + 4), 0, { ...q.ref, k: q.ref.k === 't2d' ? 'd2t' : q.ref.k === 'd2t' ? 't2d' : q.ref.k }); } }
    // 正解した静的問題は、変化問題で解ける力を確かめる（FR-5）
    if (ok && q.ref.k === 'q' && !q._variant && !SES.quick && !SES.checkCat) { const vr = variantRef(QMAP[q.id] || q); if (vr && !SES.requeued['v' + q.id]) { SES.requeued['v' + q.id] = 1; SES.queue.splice(Math.min(SES.queue.length, SES.i + 3), 0, vr); } }
    SES.i++; SES.cur = null; save(); viewQuiz();
  }
  // 学習記録への反映（FR-1・FR-5）
  function applyResult(q, ok, method, cause, trap, secs, mode, logMethod) {
    if (logMethod === undefined) logMethod = method;
    const ids = termIdsOf(q);
    if (q.ref.k === 'q') { grade(rec(S.q, q.id), ok, method); if (ok) { const v = S.qv[q.id] || (S.qv[q.id] = {}); if (!v.passed) v.pending = true; } recTerms(ids, ok, method); }
    else if (q.ref.k === 'g') { const g = S.g[q.gen] || (S.g[q.gen] = { n: 0, ok: 0 }); g.n++; if (ok) g.ok++; recTerms(ids.slice(0, 2), ok, method); }
    else if (q.ref.k === 'p') { /* 過去問は記録のみ */ }
    else { grade(rec(S.t, q.termCard), ok, method); }
    // 変化問題の判定
    if (q._variant && q._base) {
      const v = S.qv[q._base] || (S.qv[q._base] = {}); const pid = q.pattern || (QMAP[q._base] && QMAP[q._base].pattern);
      if (ok && (method === 'know' || method === 'infer')) { v.passed = true; v.pending = false; }
      else if (!ok) { v.pending = false; v.passed = false; const baseRec = S.q[q._base]; if (baseRec && baseRec.lastOk) { if (pid) { const p = S.pat[pid] || (S.pat[pid] = {}); p.memo = true; p.memoAt = now(); } } }
    }
    if (q.pattern && (q.gen || q._variant) && ok && (method === 'know' || method === 'infer')) { const p = S.pat[q.pattern]; if (p && p.memo && patStats(q.pattern).ok >= 2) p.memo = false; }
    // 罠と初見
    if (trap) { const t = S.trap[trap] || (S.trap[trap] = { n: 0, since: 0 }); t.n++; t.since++; t.last = now(); }
    if (method === 'new') ids.slice(0, 2).forEach((id) => { if (!S.learn[id]) S.learn[id] = now(); });
    S.ans.push({ t: now(), id: q.id, k: q.ref.k, gen: q.gen || null, variant: !!q._variant, cat: q.cat, cls: q.cls || null, pattern: q.pattern || null, ok, method: logMethod, cause, trap, secs: secs ? Math.round(secs) : null, mode: (mode || '').split(':')[0] });
    if (S.ans.length > 6000) S.ans.splice(0, S.ans.length - 6000);
    const d = today(); const L = S.log[d] || (S.log[d] = { n: 0, ok: 0 }); L.n++; if (ok) L.ok++;
    S.hist.push([now(), q.cat, ok ? 1 : 0]); if (S.hist.length > 4000) S.hist.splice(0, S.hist.length - 4000);
  }
  function recTerms(ids, ok, method) { for (const id of ids) { const r = rec(S.t, id); if (ok) { r.ok++; r.n++; r.last = now(); r.lastOk = true; if ((method === 'know' || method === 'infer') && r.box < MASTER_BOX - 1) { r.box++; r.mx = Math.max(r.mx, r.box); r.due = now() + intervalFor(r.box); } } else grade(r, false); } }
  function finishExam() {
    clearTimeout(timerT); const st = SES.st; if (st.segLog.length) st.segLog[st.segLog.length - 1].end = elapsed();
    SES.queue.forEach((ref, i) => { if (!SES.results[i]) SES.results[i] = { ref, q: null, a: null, ok: false }; });
    SES.results.forEach((r) => { if (r.q) applyResult(r.q, r.ok, r.method || (r.ok ? 'infer' : null), null, !r.ok && r.a !== null && r.q.choices[r.a] ? r.q.choices[r.a].trap || null : null, r.secs, 'exam', r.method || null); });
    // 見直しで直した問題数（見直し区間で、不正解→正解に変えた数）
    const fixes = st.changes.filter((c) => c.seg === 'rv' && SES.results[c.i] && SES.results[c.i].q && c.to === SES.results[c.i].q.answer && c.from !== SES.results[c.i].q.answer).length;
    const score = SES.results.reduce((s, r) => s + (r.ok ? r.ref.pts || 0 : 0), 0); const full = SES.queue.reduce((s, r) => s + (r.ref ? 0 : 0) + (r.pts || 0), 0);
    S.exams.push({ t: now(), kind: SES.past ? 'past:' + SES.past : 'mock', score: Math.round(score * 10) / 10, full, segs: Object.fromEntries(SEGS.map((s) => [s.id, Math.round(segUsed(s.id) / 1000)])), fixes, changes: st.changes.length, left: Math.max(0, Math.round(((EXAM.durationMin || 80) * MIN - elapsed()) / 1000)), bookletMiss: st.bookletMiss });
    SES.examScore = score; SES.examFull = full; SES.fixes = fixes;
    SES.i = SES.queue.length; SES.done = true; save(); viewQuiz();
  }
  function viewResult() {
    clearTimeout(timerT);
    const rs = SES.results.filter(Boolean); const ok = rs.filter((r) => r.ok).length; SES.done = true;
    const sc = SES.exam ? Math.round((SES.examScore / (SES.examFull || 1)) * 1000) / 10 : rs.length ? Math.round((ok / rs.length) * 100) : 0;
    let extra = '';
    if (SES.exam) {
      const bySec = {}; rs.forEach((r) => { const s = r.ref.sec; bySec[s] = bySec[s] || [0, 0, 0, 0]; bySec[s][1]++; bySec[s][3] += r.ref.pts || 0; if (r.ok) { bySec[s][0]++; bySec[s][2] += r.ref.pts || 0; } });
      const ex = S.exams[S.exams.length - 1] || {};
      extra = `<div class="card"><b>区間ごとの使用時間</b>${SEGS.map((s) => { const used = (ex.segs || {})[s.id] || 0, lim = segLimit(s.id) / 1000; return `<div class="catrow"><div class="nm"><span>${s.name}</span><span class="${used > lim ? 'ngtxt' : ''}">${Math.floor(used / 60)}分${used % 60}秒 / 目安${Math.round(lim / 60)}分${used > lim ? ' ⚠超過' : ''}</span></div><div class="bar"><i style="width:${Math.min(100, (used / lim) * 100)}%;background:${used > lim ? 'var(--ng)' : 'var(--ok)'}"></i></div></div>`; }).join('')}
        <div class="sub" style="margin-top:8px">残り時間 ${Math.floor((ex.left || 0) / 60)}分（目標：10分以上残す）・見直しで直した問題 <b>${ex.fixes || 0}</b>（回答の変更 ${ex.changes || 0}回）${ex.bookletMiss ? `・冊子ナビで ${ex.bookletMiss} 回別の検定を選んだ` : ''}</div></div>
        <div class="card"><b>大問別</b>${Object.entries(bySec).map(([s, [o, n, p, pf]]) => { const sec = (EXAM.sections || []).find((x) => x.no === +s); return `<div class="catrow"><div class="nm"><span>第${s}問 ${esc(sec ? sec.title : '')}</span><b>${o}/${n}（${p}/${pf}点）</b></div><div class="bar"><i style="width:${(o / n) * 100}%;background:${o / n >= 0.7 ? 'var(--ok)' : 'var(--ng)'}"></i></div></div>`; }).join('')}</div>`;
    }
    if (SES.checkCat) { const v = rs.filter((r) => r.q && (r.q.gen || r.q._variant)); const base = v.length >= 3 ? v : rs; const s2 = base.filter((r) => r.ok).length / (base.length || 1); S.skip[SES.checkCat] = { score: s2, n: base.length, date: today() }; save(); extra += `<div class="card"><b>確認テスト</b><p>変化問題の正答率 <b>${Math.round(s2 * 100)}%</b>（${base.length}問）。${s2 >= 0.8 ? 'この分野は出題の重みを下げます（スキップ判定）。' : '8割未満なので通常どおり出題します。'}</p></div>`; }
    if (SES.trapDrill && rs.length && rs.filter((r) => r.ok).length / rs.length >= 0.7 && S.trap[SES.trapDrill]) { S.trap[SES.trapDrill].since = 0; save(); }
    const cue = SES.quick ? `<div class="cuebox big2">今日のキュー：<b>${esc(SES.quick.cue)}</b></div>` : '';
    const list = rs.map((r, i) => (r.q ? `<div class="termrow" data-review="${i}"><span class="dot ${r.ok ? 'mastered' : 'weak'}"></span><div class="grow"><div class="sh" style="color:var(--fg)">${esc((r.q.stem || '').replace(/\*\*|<\/?b>/g, '').slice(0, 60))}</div><div class="sh">${esc(CAT[r.q.cat]?.name || '')}${r.method ? '・' + METHOD[r.method] : ''}${r.trap ? '・罠:' + esc(TRAP[r.trap]?.label || '') : ''}${r.q._variant ? '・変化問題' : ''}</div></div><span>${r.ok ? '◯' : '×'}</span></div>` : '')).join('');
    const target = EXAM.targetScore || 80;
    shell(SES.exam ? (SES.past ? '過去問 結果' : '模擬試験 結果') : '結果', `${cue}
      <div class="card" style="text-align:center"><div class="sub">${esc(SES.title)}</div><div class="big" style="font-size:44px;color:${sc >= target ? 'var(--ok)' : 'var(--ng)'}">${sc}<span style="font-size:18px">${SES.exam ? '点' : '%'}</span></div><div class="sub">${ok} / ${rs.length} 正解${SES.exam ? `（本番の配点で採点）・目標 ${target}` : ''}</div></div>
      ${extra}
      <div class="grid2" style="margin-bottom:12px"><button class="btn ghost" data-href="#/home">ホーム</button><button class="btn" data-go="${SES.kind}">もう一度</button></div>
      <div class="card"><div class="sub">タップで解説を確認</div>${list}</div>`, {});
  }
  function viewReview(i) {
    const r = SES && SES.results[i]; if (!r || !r.q) return (location.hash = '#/home'); const q = r.q;
    const choices = q.choices.map((c, j) => { const fig = typeof c === 'object' && c && c.figure ? figHTML(c.figure) : ''; const t = choiceText(c); return `<button class="choice ${j === q.answer ? 'right' : j === r.a ? 'wrong' : ''}" disabled><span class="lb">${LBL[j]}</span>${fig}${t ? `<span>${md(t)}</span>` : ''}${c && c.trap ? `<span class="pill gray">罠:${esc(TRAP[c.trap]?.label || c.trap)}</span>` : ''}</button>`; }).join('');
    shell('解説', `${q.lead ? `<div class="lead">${md(q.lead)}</div>` : ''}<p class="stem">${md(q.stem)}</p>${figsHTML(q)}<div class="choices ${q.choices.some((c) => c && c.figure) ? 'figgrid' : ''}">${choices}</div>
      <div class="verdict ${r.ok ? 'ok' : 'ng'}">${r.ok ? '◯ 正解' : r.a === null ? '未回答' : '× 不正解'}</div><div class="explain">${md(q.explain || '', true)}</div>
      <div class="chips">${termIdsOf(q).map((id) => `<button class="chip" data-term="${id}">${esc(TERM[id].term)}</button>`).join('')}</div>`, { back: true });
  }
  function viewNav() {
    const st = SES.st; const items = SES.queue.map((ref, i) => { const r = SES.results[i]; const q = r && r.q; const cls = st.flags[i] ? 'flag' : r && r.a !== null && r.a !== undefined ? 'done' : ''; return `<button class="navcell ${cls} ${st.seg === 'rv' && q && isABQuestion(q) ? 'ab' : ''}" data-jump="${i}">${ref.sec ? ref.sec + '-' : ''}${i + 1}</button>`; }).join('');
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal" style="max-height:85vh;overflow:auto"><b>問題一覧</b><div class="sub">⚑=印あり、色付き=回答済み${st.seg === 'rv' ? '、赤枠=「AならB」・符号の向き確認' : ''}</div><div class="navgrid">${items}</div>
      <div class="grid2" style="margin-top:12px"><button class="btn ghost" data-navact="p2">2周目へ（印の問題）</button><button class="btn ghost" data-navact="rv">見直しへ</button></div>
      <button class="btn ng" style="margin-top:8px" data-navact="finish">採点する</button><button class="btn ghost" style="margin-top:8px" data-navact="close">閉じる</button></div>`;
    bg.addEventListener('click', (e) => {
      const j = e.target.closest('[data-jump]'), a = e.target.closest('[data-navact]');
      if (j) { bg.remove(); SES.i = +j.dataset.jump; SES.cur = null; viewQuiz(); }
      else if (a) { const v = a.dataset.navact; bg.remove(); if (v === 'finish') confirmBox('採点しますか？', '採点する', finishExam, '戻る'); else if (v === 'p2') { setSeg('p2'); const f = Object.keys(st.flags).filter((k) => st.flags[k]).map(Number); if (f.length) { SES.i = f[0]; SES.cur = null; } viewQuiz(); } else if (v === 'rv') { setSeg('rv'); viewQuiz(); viewNav(); } }
      else if (e.target === bg) bg.remove();
    });
    document.body.appendChild(bg);
  }

  // ================= 手続きステッパー（FR-4） =================
  function viewSteppers() {
    const rows = STEPS.map((s) => { const r = S.stepRuns[s.id]; const errs = Object.entries(S.step).filter(([k]) => k.startsWith(s.id + ':')).map(([k, v]) => [k.split(':')[1], v]).filter(([, v]) => v.ng).sort((a, b) => b[1].ng / b[1].n - a[1].ng / a[1].n); return `<button class="mode" data-href="#/step/${s.id}"><span class="ic">🪜</span><span style="flex:1;min-width:0"><div class="t">${esc(s.title)}</div><div class="d">${esc(s.def)}</div>${errs.length ? `<div class="d ngtxt">よく間違えるステップ：${esc(errs[0][0])}（${errs[0][1].ng}/${errs[0][1].n}）</div>` : ''}</span><span class="n">${r ? `${r.ok}/${r.all}` : ''}</span></button>`; }).join('');
    shell('手続きステッパー', `<p class="sub">定義1つ＋番号付きの手順。グリッドや図の上で1手ずつ実行し、各ステップで正誤を判定します。間違えたステップではその定義だけを表示します。毎回別の問題が出ます。</p>${rows}`, { back: true });
  }
  function viewStep(id) {
    const s = STEPS.find((x) => x.id === id); if (!s) return (location.hash = '#/steppers');
    shell(esc(s.title), `<div class="card"><b>定義</b><p style="margin:4px 0 6px">${esc(s.def)}</p><ol class="steps">${s.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div><div id="stepper"></div>`, { back: true });
    STEPPER.run(id, $('#stepper'), {
      onStep: (pid, key, ok, trap) => { const r = S.step[pid + ':' + key] || (S.step[pid + ':' + key] = { n: 0, ng: 0 }); r.n++; if (!ok) r.ng++; if (trap) { const t = S.trap[trap] || (S.trap[trap] = { n: 0, since: 0 }); t.n++; } save(); },
      onDone: (pid, nOk, all) => { const r = S.stepRuns[pid] || (S.stepRuns[pid] = { n: 0, ok: 0, all: 0 }); r.n++; r.ok = nOk; r.all = all; if (nOk === all) Object.entries(TRAP).forEach(([k, v]) => { if (v.steppers.includes(pid) && S.trap[k]) S.trap[k].since = Math.max(0, S.trap[k].since - 2); }); save(); },
    });
  }

  // ================= 過去問・出題パターン（FR-3） =================
  const PAST_TEMPLATE = { id: '2026B', title: '2026年後期', questions: [{ no: '2a', sec: 2, type: 'B', pattern: 'pinhole', formulaType: 'similar-ratio', stem: '（問題文を自分で転記）', choices: ['…', '…', '…', '…'], answer: 0, explain: '（任意）' }] };
  function viewPast() {
    const ps = loadPasts(); PPC = pastPatternCounts();
    shell('過去問・出題パターン', `
      <div class="card"><b>過去問モード</b><p class="sub">過去問の本文は著作物なので、アプリには入っていません。手元の冊子から転記したJSONを取り込むと、<b>この端末の中だけ</b>に保存され、本番の配点（第4問は各2点、ほかは各2.5点）で採点します。</p>
      ${ps.map((p) => `<div class="row" style="margin:6px 0"><button class="btn" data-go="past:${esc(p.id)}" style="flex:1">${esc(p.title || p.id)}（${p.questions.length}問）</button><button class="btn sm ghost" data-delpast="${esc(p.id)}">削除</button></div>`).join('') || '<p class="sub">まだ取り込まれていません。</p>'}
      <details><summary>取り込む</summary><textarea id="pastjson" placeholder="JSONを貼り付け"></textarea><input type="file" id="pastfile" accept=".json,application/json"><div class="grid2" style="margin-top:8px"><button class="btn ghost" data-act="pasttpl">ひな形を表示</button><button class="btn" data-act="pastimport">取り込む</button></div><p class="sub">各問題に type（A〜D）、pattern（下の一覧のID）、formulaType を付けると分析に使われます。</p></details></div>
      <div class="card"><b>出題パターン分析</b><p class="sub">タグのみの記録 ${(D.past || []).length} 回分＋取り込んだ過去問 ${ps.length} 回分（計 ${PPC.nExams} 回）を集計。出題回数が多い順。</p>
      ${PATS.slice().sort((a, b) => (PPC.inExams[b.id] || 0) - (PPC.inExams[a.id] || 0) || (PPC.cnt[b.id] || 0) - (PPC.cnt[a.id] || 0)).map((p) => { const st = patStats(p.id); const ie = PPC.inExams[p.id] || 0; return `<div class="catrow" data-href="#/pattern/${p.id}"><div class="nm"><span>${ie && ie === PPC.nExams && PPC.nExams >= 2 ? '🔁 ' : ''}${esc(p.name)} <span class="pill gray">${p.cls}</span></span><span class="sub">${ie}回/${PPC.nExams}・変化問題 ${st.n ? Math.round((st.ok / st.n) * 100) + '%' : '—'}</span></div><div class="bar"><i style="width:${PPC.nExams ? (ie / PPC.nExams) * 100 : 0}%;background:var(--acc)"></i></div></div>`; }).join('')}</div>`, { back: true });
    const f = $('#pastfile'); if (f) f.addEventListener('change', () => { const file = f.files[0]; if (!file) return; const rd = new FileReader(); rd.onload = () => { $('#pastjson').value = rd.result; }; rd.readAsText(file); });
  }
  function importPast(txt) {
    let p; try { p = JSON.parse(txt); } catch (e) { return toast('JSONとして読めません'); }
    const arr = Array.isArray(p) ? p : [p]; const ps = loadPasts(); let n = 0;
    for (const x of arr) { if (!x.id || !Array.isArray(x.questions)) { toast('id と questions が必要です'); continue; } const bad = x.questions.find((q) => !q.no || !q.stem || !Array.isArray(q.choices) || !(q.answer >= 0 && q.answer < q.choices.length)); if (bad) { toast('問題 ' + (bad.no || '?') + ' の形式が不正です'); continue; } const i = ps.findIndex((y) => y.id === x.id); if (i >= 0) ps[i] = x; else ps.push(x); n++; }
    savePasts(ps); PPC = pastPatternCounts(); toast(n + ' 回分を取り込みました'); viewPast();
  }
  function viewPattern(id) {
    const p = PAT[id]; if (!p) return (location.hash = '#/past'); const st = patStats(id); const qs = QS.filter((q) => q.pattern === id);
    const traps = {}; S.ans.filter((a) => a.pattern === id && a.trap).forEach((a) => (traps[a.trap] = (traps[a.trap] || 0) + 1));
    shell(esc(p.name), `<div class="card"><div class="cuebox big2">キュー：<b>${esc(p.cue)}</b></div><p>${esc(p.def || '')}</p>
      <div class="sub">種類 ${p.cls}・過去 ${PPC.inExams[id] || 0}/${PPC.nExams} 回出題・変化問題の正答 ${st.ok}/${st.n}${S.pat[id] && S.pat[id].memo ? '・<b class="ngtxt">暗記判定</b>' : ''}</div>
      ${Object.keys(traps).length ? `<div class="sub">この論点で踏んだ罠：${Object.entries(traps).map(([k, v]) => `${esc(TRAP[k]?.label || k)}×${v}`).join('、')}</div>` : ''}</div>
      ${(p.steppers || []).filter((s) => STEPS.some((x) => x.id === s)).map((s) => `<button class="mode" data-href="#/step/${s}"><span class="ic">🪜</span><span><div class="t">手順ステッパー：${esc(STEPPER.P[s].title)}</div></span></button>`).join('')}
      ${(p.gens || []).length || qs.length ? `<button class="mode" data-go="pat:${id}"><span class="ic">🎲</span><span><div class="t">このパターンを解く</div><div class="d">生成 ${(p.gens || []).length}種・問題 ${qs.length}問</div></span></button>` : ''}`, { back: true });
  }
  function viewCheck() {
    const rows = CATS.map((c) => { const sk = S.skip[c.id]; return `<button class="mode" data-go="check:${c.id}"><span class="ic">${c.icon || '📘'}</span><span><div class="t">${esc(c.name)}</div><div class="d">${sk ? `前回 ${Math.round(sk.score * 100)}%（${sk.date}）${sk.score >= 0.8 ? '・スキップ判定' : ''}` : '未実施'}</div></span></button>`; }).join('');
    shell('分野スキップ判定', `<p class="sub">分野ごとの確認テスト10問（変化問題が中心）。<b>8割以上取れた分野は出題の重みを下げ</b>、初見の論点に時間を回します。</p>${rows}`, { back: true });
  }

  // ================= 式ラボ：計算ドリル・原理・図解 =================
  const FL = typeof FORMULAS !== 'undefined' ? FORMULAS.list : [];
  const fStat = (fid, di) => { const ks = Object.entries(S.calc).filter(([k]) => k.startsWith(fid + '#') && (di === undefined || k === fid + '#' + di)); const n = ks.reduce((a, [, v]) => a + v.n, 0), ok = ks.reduce((a, [, v]) => a + v.ok, 0), ms = ks.reduce((a, [, v]) => a + v.ms, 0); return { n, ok, avg: n ? ms / n / 1000 : null }; };
  function viewCalc() {
    const order = ['common', PACKID, ...Object.keys(FORMULAS.SECT).filter((k) => k !== 'common' && k !== PACKID)];
    const sec = (k) => { const fs = FL.filter((f) => f.pack === k); if (!fs.length) return ''; return `<div class="sec"><h3>${esc(FORMULAS.SECT[k] || k)}</h3>${fs.map((f) => { const st = fStat(f.id); return `<button class="mode" data-href="#/formula/${f.id}"><span class="ic">∑</span><span style="flex:1;min-width:0"><div class="t">${esc(f.name)}</div><div class="d formula-mini">${esc(f.expr)}</div></span><span class="n">${st.n ? Math.round((st.ok / st.n) * 100) + '%' : ''}</span></button>`; }).join('')}</div>`; };
    shell('計算ドリル（式ラボ）', `<p class="sub">式ごとに「計算ドリル（暗算でどんどん）」「原理（式の意味）」「図解（動かすと見た目が変わる）」の3つ。</p>
      <div class="grid2"><button class="btn" data-calc="all" data-cmode="time">全部ミックス 60秒</button><button class="btn ghost" data-calc="weak" data-cmode="count">苦手な型から 20問</button></div>
      ${order.map(sec).join('')}`, { back: true });
  }
  let ftab = 'drill';
  function viewFormula(id, tab) {
    const f = FORMULAS.map[id]; if (!f) return (location.hash = '#/calc'); if (tab) ftab = tab;
    const tabs = `<div class="ftabs">${[['drill', '🧮 計算ドリル'], ['plain', '📖 原理'], ['viz', '📈 図解']].map(([k, v]) => `<button class="${ftab === k ? 'on' : ''}" data-ftab="${k}">${v}</button>`).join('')}</div>`;
    let body = '';
    if (ftab === 'drill') body = `<button class="btn" data-calc="${f.id}" data-cmode="count" style="margin-bottom:8px">この式を全部の型で 20問</button><button class="btn ghost" data-calc="${f.id}" data-cmode="time" style="margin-bottom:12px">60秒タイムアタック</button>` + f.drills.map((d, i) => { const st = fStat(f.id, i); return `<button class="mode" data-calc="${f.id}" data-cdi="${i}" data-cmode="count"><span class="ic">${i + 1}</span><span style="flex:1"><div class="t">${esc(d.name)}</div><div class="d">${st.n ? `正答 ${st.ok}/${st.n}・平均 ${st.avg.toFixed(1)}秒` : '未挑戦'}</div></span></button>`; }).join('');
    else if (ftab === 'plain') body = `<div class="card"><div class="formula">${esc(f.expr)}</div><table class="tb" style="width:100%;margin-top:10px"><tr><th>記号</th><th>意味</th><th>とりうる値</th></tr>${f.parts.map(([a, b, c]) => `<tr><td><b>${esc(a)}</b></td><td style="text-align:left">${esc(b)}</td><td style="text-align:left">${esc(c)}</td></tr>`).join('')}</table></div><div class="card plain">${f.plain.map((x) => `<p>${x}</p>`).join('')}</div>${f.pattern && PAT[f.pattern] ? `<button class="btn ghost" data-href="#/pattern/${f.pattern}">関連する出題パターン：${esc(PAT[f.pattern].name)}</button>` : ''}`;
    else body = `<div class="card"><div class="formula">${esc(f.expr)}</div><div id="fparams"></div><div id="fviz"></div></div>`;
    shell(esc(f.name), tabs + body, { back: true });
    if (ftab === 'viz') {
      const pr = Object.fromEntries(f.params.map((x) => [x.k, x.v])); const box = $('#fparams'), out = $('#fviz');
      const redraw = () => { out.innerHTML = ''; try { f.draw(out, pr); } catch (e) { out.textContent = '図の描画に失敗しました'; console.error(e); } };
      f.params.forEach((x) => box.appendChild(VIZ.H.control(x.label, x.min, x.max, x.step, x.v, (v) => (Number.isInteger(x.step) ? v : (+v).toFixed(2)), (v) => { pr[x.k] = +v; redraw(); })));
      redraw();
    }
  }
  // ---- 暗算ドリルの実行 ----
  let CALC = null;
  function startCalc(target, mode, di) {
    let pool = [];
    if (target === 'all') pool = FL.filter((f) => f.pack === 'common' || f.pack === PACKID).flatMap((f) => f.drills.map((_, i) => [f.id, i]));
    else if (target === 'weak') { const all = FL.flatMap((f) => f.drills.map((_, i) => [f.id, i])); pool = all.map((x) => { const st = fStat(x[0], x[1]); return [x, st.n ? st.ok / st.n - 0.05 * Math.min(st.n, 5) / 5 : 0.4]; }).sort((a, b) => a[1] - b[1]).slice(0, 8).map((x) => x[0]); }
    else pool = di !== undefined ? [[target, +di]] : FORMULAS.map[target].drills.map((_, i) => [target, i]);
    if (!pool.length) return toast('出題できるドリルがありません');
    CALC = { target, mode, pool, n: mode === 'time' ? 9999 : 20, i: 0, ok: 0, streak: 0, best: 0, log: [], input: '', state: 'ask', deadline: mode === 'time' ? now() + 60e3 : 0, back: location.hash };
    nextCalc(); location.hash = '#/calcrun'; if (location.hash === '#/calcrun') route();
  }
  function nextCalc() { const [fid, di] = CALC.pool[Math.floor(Math.random() * CALC.pool.length)]; const d = FORMULAS.map[fid].drills[di]; CALC.cur = { fid, di, ...d.make(), name: d.name }; CALC.input = ''; CALC.state = 'ask'; CALC.t0 = now(); }
  function parseNum(s) { s = String(s).trim().replace('−', '-'); if (!s) return NaN; if (s.includes('/')) { const [a, b] = s.split('/'); return parseFloat(a) / parseFloat(b); } return parseFloat(s); }
  function viewCalcRun() {
    if (!CALC) return (location.hash = '#/calc');
    if (CALC.state === 'done') return viewCalcResult();
    const c = CALC.cur, f = FORMULAS.map[c.fid]; const left = CALC.mode === 'time' ? Math.max(0, Math.ceil((CALC.deadline - now()) / 1000)) : null;
    const keys = ['7', '8', '9', '⌫', '4', '5', '6', '/', '1', '2', '3', '−', '0', '.', 'C', 'OK'];
    shell(`計算ドリル <span class="sub">${CALC.mode === 'time' ? `残り <b id="ctime">${left}</b>秒` : `${CALC.i + 1} / ${CALC.n}`}</span>`, `
      <div class="calc-top"><span class="pill">${esc(f.name)}</span><span class="pill gray">${esc(c.name)}</span><span class="streak">🔥${CALC.streak}</span></div>
      <div class="calc-q">${md(c.q)}</div>
      <div class="calc-in ${CALC.state === 'wrong' ? 'ng' : CALC.state === 'right' ? 'ok' : ''}">${esc(CALC.input) || '<span class="sub">答えを入力（分数は 1/4 のように）</span>'}</div>
      ${CALC.state === 'wrong' ? `<div class="calc-fb"><div class="verdict ng">× 正解は ${fmtNum(c.a)}</div><div class="explain">${md(c.hint)}</div><button class="btn" data-ckey="next">次へ →</button></div>` : ''}
      <div class="keypad">${keys.map((k) => `<button class="key ${k === 'OK' ? 'ok' : ''}" data-ckey="${k}">${k}</button>`).join('')}</div>
      <div class="sub" style="text-align:center;margin-top:6px"><a href="#/formula/${c.fid}" data-ftabplain="1">この式の原理を見る</a>　正解 ${CALC.ok}/${CALC.i}</div>`, { back: true, keepScroll: true });
    if (CALC.mode === 'time') { clearTimeout(timerT); const tick = () => { if (!CALC || CALC.state === 'done' || location.hash !== '#/calcrun') return; const l = Math.max(0, Math.ceil((CALC.deadline - now()) / 1000)); const el = $('#ctime'); if (el) el.textContent = l; if (l <= 0) { CALC.state = 'done'; return viewCalcRun(); } timerT = setTimeout(tick, 250); }; tick(); }
  }
  const fmtNum = (v) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000));
  function calcKey(k) {
    if (!CALC || CALC.state === 'done') return;
    if (CALC.state === 'wrong') { if (k === 'next' || k === 'OK') advanceCalc(); return; }
    if (k === '⌫') CALC.input = CALC.input.slice(0, -1); else if (k === 'C') CALC.input = ''; else if (k === 'OK') return submitCalc(); else if (k === '−') CALC.input = CALC.input.startsWith('-') ? CALC.input.slice(1) : '-' + CALC.input; else if (CALC.input.length < 12) CALC.input += k;
    const el = $('.calc-in'); if (el) el.innerHTML = esc(CALC.input) || '<span class="sub">答えを入力（分数は 1/4 のように）</span>';
  }
  function submitCalc() {
    const c = CALC.cur, v = parseNum(CALC.input); if (!isFinite(v)) return toast('数を入力してください');
    const ok = Math.abs(v - c.a) <= Math.max(c.tol || 0, 1e-6) + 1e-9; const ms = now() - CALC.t0; const f = FORMULAS.map[c.fid];
    const r = S.calc[c.fid + '#' + c.di] || (S.calc[c.fid + '#' + c.di] = { n: 0, ok: 0, ms: 0 }); r.n++; if (ok) r.ok++; r.ms += ms;
    S.ans.push({ t: now(), id: 'calc:' + c.fid + '#' + c.di, k: 'c', gen: 'calc:' + c.fid, variant: true, cat: f.cat, cls: 'B', pattern: f.pattern || null, ok, method: ok ? 'infer' : null, cause: null, trap: null, secs: Math.round(ms / 1000), mode: 'calc' });
    const d = today(); const L = S.log[d] || (S.log[d] = { n: 0, ok: 0 }); L.n++; if (ok) L.ok++; save();
    CALC.log.push({ ...c, input: CALC.input, ok, ms }); CALC.i++;
    if (ok) { CALC.ok++; CALC.streak++; CALC.best = Math.max(CALC.best, CALC.streak); CALC.state = 'right'; buzz(15); const el = $('.calc-in'); if (el) el.classList.add('ok'); setTimeout(advanceCalc, 220); }
    else { CALC.streak = 0; CALC.state = 'wrong'; buzz([60, 40, 60]); viewCalcRun(); }
  }
  function advanceCalc() { if (!CALC) return; if (CALC.i >= CALC.n || (CALC.mode === 'time' && now() >= CALC.deadline)) { CALC.state = 'done'; return viewCalcRun(); } nextCalc(); viewCalcRun(); }
  function viewCalcResult() {
    clearTimeout(timerT); const L = CALC.log; const avg = L.length ? L.reduce((a, x) => a + x.ms, 0) / L.length / 1000 : 0;
    const by = {}; L.forEach((x) => { const k = x.fid + '#' + x.di; by[k] = by[k] || { name: FORMULAS.map[x.fid].name + '：' + x.name, n: 0, ok: 0 }; by[k].n++; if (x.ok) by[k].ok++; });
    shell('計算ドリル 結果', `<div class="card" style="text-align:center"><div class="big" style="font-size:44px">${CALC.ok}<span style="font-size:18px"> / ${L.length}</span></div><div class="sub">平均 ${avg.toFixed(1)}秒/問・最高連続 🔥${CALC.best}</div></div>
      <div class="card"><b>型ごと</b>${Object.values(by).map((b) => `<div class="catrow"><div class="nm"><span>${esc(b.name)}</span><b>${b.ok}/${b.n}</b></div></div>`).join('')}</div>
      ${L.filter((x) => !x.ok).length ? `<div class="card"><b>間違えた問題</b>${L.filter((x) => !x.ok).map((x) => `<div class="calc-miss"><div>${md(x.q)}</div><div class="sub">あなた：${esc(x.input)}　正解：<b>${fmtNum(x.a)}</b></div><div class="sub">${md(x.hint)}</div></div>`).join('')}</div>` : ''}
      <div class="grid2"><button class="btn ghost" data-href="#/calc">一覧へ</button><button class="btn" data-calcagain="1">もう一回</button></div>`, { back: true });
  }

  // ================= 辞書 =================
  let dictState = { q: '', cat: '', st: '' };
  function viewDict(params) {
    if (params.st !== undefined) dictState.st = params.st; if (params.cat !== undefined) dictState.cat = params.cat; if (params.q !== undefined) dictState.q = params.q;
    shell('用語辞書', `<input class="search" id="dq" placeholder="用語・読み・英語・説明で検索" value="${esc(dictState.q)}" autocomplete="off">
      <div class="row" style="margin:10px 0;gap:8px"><select id="dcat"><option value="">全分野</option>${CATS.map((c) => `<option value="${c.id}" ${dictState.cat === c.id ? 'selected' : ''}>${esc(c.name.split('（')[0])}</option>`).join('')}</select>
      <select id="dst"><option value="">全状態</option>${Object.entries(STLABEL).filter(([k]) => k !== 'vpend').map(([k, v]) => `<option value="${k}" ${dictState.st === k ? 'selected' : ''}>${v}</option>`).join('')}<option value="learn" ${dictState.st === 'learn' ? 'selected' : ''}>🆕初見リスト</option><option value="bm" ${dictState.st === 'bm' ? 'selected' : ''}>★ブックマーク</option></select><span class="sub" id="dn"></span></div><div id="dlist"></div>`, { tab: 'dict' });
    const render = () => {
      const k = norm(dictState.q);
      let ts = TERMS.filter((t) => (!dictState.cat || t.cat === dictState.cat) && (!dictState.st || (dictState.st === 'bm' ? S.bm['t:' + t.id] : dictState.st === 'learn' ? S.learn[t.id] : tStatus(t.id) === dictState.st)));
      if (k) ts = ts.map((t) => { const a = norm(t.term), b = norm(t.reading), c = norm(t.en); const s = a.startsWith(k) || b.startsWith(k) ? 0 : a.includes(k) || b.includes(k) || c.includes(k) ? 1 : norm(t.short + t.def).includes(k) ? 2 : 9; return [s, t]; }).filter(([s]) => s < 9).sort((x, y) => x[0] - y[0]).map(([, t]) => t);
      else ts = ts.slice().sort((a, b) => (a.reading || a.term).localeCompare(b.reading || b.term, 'ja'));
      $('#dn').textContent = ts.length + '語';
      $('#dlist').innerHTML = ts.slice(0, 400).map((t) => `<div class="termrow" data-term="${t.id}"><span class="dot ${tStatus(t.id)}"></span><div class="grow"><div class="nm">${esc(t.term)}${S.learn[t.id] ? ' 🆕' : ''}</div><div class="sh">${esc(t.short)}</div></div><span class="pill gray">${esc((CAT[t.cat]?.name || '').split('（')[0].slice(0, 6))}</span></div>`).join('');
    };
    render();
    $('#dq').addEventListener('input', (e) => { dictState.q = e.target.value; render(); }); $('#dcat').addEventListener('change', (e) => { dictState.cat = e.target.value; render(); }); $('#dst').addEventListener('change', (e) => { dictState.st = e.target.value; render(); });
  }
  function visualHTML(t) {
    const v = (window.VIS || {})[t.id] || {}; const hasLab = typeof VIZ !== 'undefined' && VIZ.has(t.id);
    if (!hasLab && !v.steps && !v.figures && !v.code) return '';
    let o = '<div class="vis-box">'; if (hasLab) o += `<div class="vz-mount" data-viz="${t.id}"></div>`;
    if (v.steps && v.steps.length) o += `<div class="sec"><h3>🖼 処理イメージ</h3><ol class="steps">${v.steps.map((x) => `<li>${md(String(x).replace(/^[①-⑩0-9]+[.．、)]?\s*/, ''), true, t.id)}</li>`).join('')}</ol></div>`;
    if (v.figures && v.figures.length) o += `<div class="figs">${v.figures.map((f) => figHTML(f)).join('')}</div>`;
    if (v.example) o += `<div class="sec"><h3>🔢 数値例</h3><div class="explain">${md(v.example, true, t.id)}</div></div>`;
    if (v.code) o += `<details class="vz-code"><summary>🧑‍💻 実装（Python）</summary><pre>${esc(v.code)}</pre></details>`;
    return o + '</div>';
  }
  function mountViz(root) { if (typeof VIZ === 'undefined') return; root.querySelectorAll('.vz-mount').forEach((el) => { if (!el.dataset.done) { el.dataset.done = 1; VIZ.render(el.dataset.viz, el); } }); flushCanvas(); }
  function termBody(t) {
    const r = S.t[t.id]; const st = tStatus(t.id); const rel = (t.related || []).map((x) => resolve(x)).filter((x) => x && x !== t.id);
    const back = TERMS.filter((x) => x.id !== t.id && (x.related || []).some((y) => resolve(y) === t.id) && !rel.includes(x.id)).slice(0, 12);
    const qn = QS.filter((q) => termIdsOf(q).includes(t.id)).length; const pats = PATS.filter((p) => (p.kw || []).some((k) => norm(t.term).includes(norm(k)) || norm(k).includes(norm(t.term.replace(/[（(][^）)]*[）)]/g, '')))));
    return `<div style="margin-bottom:6px"><span class="pill">${esc(CAT[t.cat]?.name || '')}</span><span class="pill ${STPILL[st]}">${STLABEL[st]}</span>${S.learn[t.id] ? '<span class="pill warn">🆕初見</span>' : ''}${r && r.n ? `<span class="sub">正解 ${r.ok}/${r.n}${r.lapse ? `・忘却 ${r.lapse}回` : ''}</span>` : ''}</div>
      <div class="sub">${esc(t.reading || '')}${t.en ? '　/　' + esc(t.en) : ''}</div><p style="font-weight:700;margin:8px 0">${md(t.short)}</p>
      ${pats.length ? `<div class="chips">${pats.map((p) => `<button class="chip" data-href="#/pattern/${p.id}">🧭 ${esc(p.name)}</button>`).join('')}</div>` : ''}
      ${visualHTML(t)}
      <div class="tdef sec">${String(t.def || '').split(/\n+/).map((p) => `<p>${md(p, true, t.id)}</p>`).join('')}</div>
      ${t.formula ? `<div class="sec"><h3>式</h3><div class="formula">${esc(t.formula)}</div></div>` : ''}
      ${t.points && t.points.length ? `<div class="sec"><h3>試験のポイント</h3><ul style="margin:0;padding-left:20px">${t.points.map((p) => `<li>${md(p, true, t.id)}</li>`).join('')}</ul></div>` : ''}
      ${t.confuse ? `<div class="sec"><h3>紛らわしい概念との違い</h3><p style="margin:0">${md(t.confuse, true, t.id)}</p></div>` : ''}
      ${t.history ? `<div class="sec"><h3>歴史・いきさつ${t.year ? `（${t.year}）` : ''}</h3><p style="margin:0">${md(t.history, true, t.id)}</p></div>` : ''}
      ${rel.length || back.length ? `<div class="sec"><h3>つながり</h3>${rel.map((id) => `<button class="chip" data-term="${id}"><span class="dot ${tStatus(id)}" style="display:inline-block;margin-right:5px;vertical-align:middle"></span>${esc(TERM[id].term)}</button>`).join('')}${back.map((x) => `<button class="chip" data-term="${x.id}" style="border-style:dashed">${esc(x.term)}</button>`).join('')}</div>` : ''}
      <div class="sec"><h3>自己評価（今この用語を説明できる？）</h3><div class="selfgrade"><button class="btn ng" data-sg="0:${t.id}">説明できない</button><button class="btn warn" data-sg="1:${t.id}">あやふや</button><button class="btn ok" data-sg="2:${t.id}">説明できる</button></div></div>
      <div class="grid2" style="margin-top:10px"><button class="btn ghost" data-go="term:${t.id}">この用語の問題を解く${qn ? `（${qn}）` : ''}</button><button class="btn ghost" data-bm="t:${t.id}">${S.bm['t:' + t.id] ? '★ 登録済み' : '☆ ブックマーク'}</button></div>`;
  }
  function viewTerm(id) { const t = TERM[id]; if (!t) return (location.hash = '#/dict'); shell(esc(t.term), termBody(t), { back: true, tab: 'dict' }); mountViz(app); }
  function openSheet(id, push = true) {
    const t = TERM[id]; if (!t) return; if (push) sheetStack.push(id);
    let bg = $('.sheet-bg'); if (!bg) { bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.addEventListener('click', (e) => { if (e.target === bg) closeSheet(true); }); document.body.appendChild(bg); history.pushState({ sheet: 1 }, ''); }
    bg.innerHTML = `<div class="sheet"><div class="grab"></div><div class="sh-top">${sheetStack.length > 1 ? '<button class="icon" data-act="sheetback" style="background:none;border:0;font-size:20px">←</button>' : ''}<h2>${esc(t.term)}</h2><button class="icon" data-act="sheetclose" style="background:none;border:0;font-size:20px">✕</button></div>${termBody(t)}</div>`;
    mountViz(bg); bg.querySelector('.sheet').scrollTop = 0;
  }
  function closeSheet(viaUser) { const bg = $('.sheet-bg'); if (bg) { bg.remove(); sheetStack.length = 0; if (viaUser && history.state && history.state.sheet) history.back(); } }

  // ================= 進捗（FR-1, FR-4, §7） =================
  function viewProgress() {
    const es = estScore(); const A = S.ans;
    const rows = CATS.map((c) => { const cnt = { new: 0, weak: 0, learning: 0, vpend: 0, mastered: 0, forgot: 0, due: 0 }; TERMS.filter((t) => t.cat === c.id).forEach((t) => cnt[tStatus(t.id)]++); const p = es.per[c.id]; return `<div class="catrow" data-href="#/dict?cat=${c.id}&st="><div class="nm"><span>${c.icon || ''} ${esc(c.name.split('（')[0])}</span><span class="sub">正答率 ${p.n ? Math.round(p.acc * 100) + '%' : '—'}（${p.n}回）</span></div>${stackBar(cnt)}</div>`; }).join('');
    const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(now() - i * DAY); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; days.push([k, S.log[k] || { n: 0, ok: 0 }]); }
    const mx = Math.max(1, ...days.map(([, l]) => l.n));
    // §7 の指標
    const varC = A.filter((a) => (a.gen || a.variant) && a.cls === 'C').slice(-30), varB = A.filter((a) => (a.gen || a.variant) && a.cls === 'B').slice(-30);
    const pct = (arr, f = (a) => a.ok) => (arr.length ? Math.round((arr.filter(f).length / arr.length) * 100) : null);
    const avgSec = varB.filter((a) => a.secs).length ? Math.round(varB.filter((a) => a.secs).reduce((s, a) => s + a.secs, 0) / varB.filter((a) => a.secs).length) : null;
    const infer = A.filter((a) => a.method === 'infer').slice(-50); const lastMocks = S.exams.slice(-2);
    const mockAns = A.filter((a) => (a.mode === 'exam' || a.mode === 'past') && a.method).slice(-100);
    const metric = (label, val, goal, okf) => `<div class="catrow"><div class="nm"><span>${label}</span><b class="${val === null ? '' : okf(val) ? 'oktxt' : 'ngtxt'}">${val === null ? '—' : val}</b></div><div class="sub">目標：${goal}</div></div>`;
    const methodRows = Object.entries(METHOD).map(([k, v]) => { const arr = A.filter((a) => a.method === k); return `<tr><td>${v}</td><td>${arr.length}</td><td>${arr.length ? Math.round((arr.filter((a) => a.ok).length / arr.length) * 100) + '%' : '—'}</td></tr>`; }).join('');
    const trapRows = Object.entries(S.trap).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `<tr><td>${esc(TRAP[k]?.label || k)}</td><td><b>${v.n}</b></td><td>${v.since >= 3 ? '<span class="pill ng">ドリル優先</span>' : v.since}</td></tr>`).join('');
    const causeRows = Object.entries(CAUSE).map(([k, v]) => [v, A.filter((a) => a.cause === k).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([v, n]) => `<span class="pill ng">${v} ${n}</span>`).join('');
    const stepRows = STEPS.map((s) => { const ks = Object.entries(S.step).filter(([k]) => k.startsWith(s.id + ':')); if (!ks.length) return ''; return `<div class="catrow"><div class="nm"><span>${esc(s.title)}</span></div>${ks.map(([k, v]) => `<div class="sub">${esc(k.split(':')[1])}：${v.n - v.ng}/${v.n}${v.ng ? ` <span class="ngtxt">（誤り ${v.ng}）</span>` : ''}</div>`).join('')}</div>`; }).join('');
    const learn = Object.keys(S.learn).filter((id) => TERM[id]);
    const memo = Object.entries(S.pat).filter(([k, v]) => v.memo && PAT[k]);
    shell('進捗', `
      <div class="card"><div class="row"><div style="flex:1"><div class="sub">推定スコア</div><div class="big">${es.score}</div></div><div class="sub" style="text-align:right">総回答 ${A.length || S.hist.length}</div></div>
      <div class="hm" style="margin-top:10px">${days.map(([k, l]) => `<i title="${k} ${l.ok}/${l.n}" style="background:${l.n ? `rgba(53,99,233,${0.2 + (l.n / mx) * 0.8})` : ''}"></i>`).join('')}</div><div class="sub">直近14日の回答数</div></div>
      <div class="card"><b>到達度（受け入れ基準 §7）</b>
        ${metric('模擬試験（直近2回）', lastMocks.length ? lastMocks.map((e) => e.score).join(' → ') : null, '2回続けて80点以上', () => lastMocks.length >= 2 && lastMocks.every((e) => e.score >= 80))}
        ${metric('見直しの時間（直近の模試の残り）', lastMocks.length ? Math.floor(lastMocks[lastMocks.length - 1].left / 60) + '分' : null, '10分以上残す', () => lastMocks.length && lastMocks[lastMocks.length - 1].left >= 600)}
        ${metric('C種類・変化問題の正答率（直近30）', pct(varC) === null ? null : pct(varC) + '%', '85%以上', () => pct(varC) >= 85)}
        ${metric('B種類・変化問題の正答率（直近30）', pct(varB) === null ? null : pct(varB) + `%・平均${avgSec ?? '—'}秒`, '80%以上・平均90秒以内', () => pct(varB) >= 80 && (avgSec ?? 999) <= 90)}
        ${metric('「推論した」の正答率', pct(infer) === null ? null : pct(infer) + '%', '75%以上', () => pct(infer) >= 75)}
        ${metric('模擬試験での勘の割合', mockAns.length ? pct(mockAns, (a) => a.method === 'guess') + '%' : null, '10%以下', () => pct(mockAns, (a) => a.method === 'guess') <= 10)}
        ${metric('初見の概念（未習得）', learn.filter((id) => tStatus(id) !== 'mastered').length, '0', (v) => v === 0)}</div>
      <div class="card"><b>罠タグ別のミス</b>${trapRows ? `<table class="tb" style="width:100%"><tr><th>罠</th><th>件数</th><th>未対策</th></tr>${trapRows}</table>` : '<p class="sub">まだありません</p>'}${causeRows ? `<div style="margin-top:8px"><div class="sub">申告された原因</div>${causeRows}</div>` : ''}</div>
      <div class="card"><b>答え方の申告と正答率</b><table class="tb" style="width:100%"><tr><th>申告</th><th>件数</th><th>正答率</th></tr>${methodRows}</table></div>
      ${memo.length ? `<div class="card"><b>🧠 暗記判定のパターン</b><div class="chips">${memo.map(([k]) => `<button class="chip" data-href="#/pattern/${k}">${esc(PAT[k].name)}</button>`).join('')}</div></div>` : ''}
      ${learn.length ? `<div class="card"><b>🆕 初見だった概念 ${learn.length}</b><div class="chips">${learn.map((id) => `<button class="chip" data-term="${id}"><span class="dot ${tStatus(id)}" style="display:inline-block;margin-right:5px;vertical-align:middle"></span>${esc(TERM[id].term)}</button>`).join('')}</div></div>` : ''}
      ${stepRows ? `<div class="card"><b>手続きステッパー：ステップ別</b>${stepRows}</div>` : ''}
      ${S.exams.length ? `<div class="card"><b>模擬試験・過去問の履歴</b><table class="tb" style="width:100%"><tr><th>日付</th><th>得点</th><th>残り</th><th>直した</th></tr>${S.exams.slice(-10).reverse().map((e) => `<tr><td>${new Date(e.t).toLocaleDateString()}</td><td>${e.score}</td><td>${Math.floor(e.left / 60)}分</td><td>${e.fixes}</td></tr>`).join('')}</table></div>` : ''}
      <div class="card"><b>分野別（用語の理解度）</b>${rows}</div>`, { tab: 'progress' });
  }
  function viewLab() {
    const seen = new Map(); VIZ.list().forEach((id) => { const t = TERM[id]; if (!t) return; const title = VIZ.V[id].title; if (!seen.has(title)) seen.set(title, []); seen.get(title).push(t); });
    const byCat = {}; for (const [title, ts] of seen) { const c = ts[0].cat; (byCat[c] = byCat[c] || []).push([title, ts]); }
    shell('図解ラボ', `<p class="sub">ブラウザ内で実際に画素を計算して動く図解 ${seen.size}種。用語 ${Object.keys(window.VIS || {}).length} 語に「処理イメージ・数値例・実装」。</p>` + CATS.filter((c) => byCat[c.id]).map((c) => `<div class="sec"><h3>${c.icon} ${esc(c.name)}</h3>${byCat[c.id].map(([title, ts]) => `<button class="mode" data-term="${ts[0].id}"><span class="ic">🔬</span><span><div class="t">${esc(title)}</div><div class="d">${ts.map((t) => esc(t.term)).join('・')}</div></span></button>`).join('')}</div>`).join(''), { back: true });
  }
  function viewTimeline() { const ts = TERMS.filter((t) => t.year).sort((a, b) => a.year - b.year); shell('歴史年表', `<p class="sub">年代のある用語を時系列に。</p>${ts.map((t) => `<div class="tlitem" data-term="${t.id}"><span class="yr">${t.year}</span><div><b>${esc(t.term)}</b><div class="sub">${esc((t.history || t.short).slice(0, 80))}</div></div></div>`).join('')}`, { back: true }); }
  function viewSettings() {
    shell('設定', `
      <div class="card"><b>試験パック</b><p class="sub">試験ごとに教材・模擬試験・学習記録が切り替わります。</p>${Object.values(PACKS).map((p) => `<button class="mode" data-pack="${p.id}" ${p.id === PACKID ? 'disabled' : ''}><span class="ic">${p.id === PACKID ? '✅' : '📦'}</span><span><div class="t">${esc(p.exam.name || p.id)}</div><div class="d">用語 ${p.terms.length}・問題 ${p.questions.length}${p.questions.length ? '' : '（教材未作成）'}</div></span></button>`).join('')}</div>
      <div class="card"><b>1セッションの問題数</b><div class="row" style="margin-top:8px">${[5, 10, 15, 20, 30].map((n) => `<button class="btn sm ${S.set.size === n ? '' : 'ghost'}" data-size="${n}">${n}</button>`).join('')}</div></div>
      <div class="card"><b>試験日</b><p class="sub">残り日数に応じて、復習間隔の上限を自動で縮めます。</p><input type="date" id="exd" value="${esc(S.set.examDate || '')}" class="dateinput"></div>
      <div class="card"><b>3分セッションの層</b><p class="sub">「自動」は学習計画の月ごとの周回に合わせます。</p><select id="layer"><option value="auto" ${S.set.layer === 'auto' ? 'selected' : ''}>自動（いまは${esc(LAYER[currentLayer()])}）</option>${Object.entries(LAYER).map(([k, v]) => `<option value="${k}" ${S.set.layer === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="card"><b>バックアップ</b><p class="sub">学習記録（この試験パック）を文字列で書き出し／読み込み。</p><textarea id="bk"></textarea><div class="grid2" style="margin-top:8px"><button class="btn ghost" data-act="export">書き出す</button><button class="btn ghost" data-act="import">読み込む</button></div></div>
      <div class="card"><b>データ</b><p class="sub">${esc(EXAM.name || '')}：用語 ${TERMS.length}・問題 ${QS.length}・生成 ${GENS.length}種・手続き ${STEPS.length}種・版 ${esc(D.version || '')}</p><button class="btn ng" data-act="reset">学習記録をリセット</button></div>
      <p class="sub">出題範囲をもとにした独自問題です（過去問の転載ではありません）。過去問モードの本文は端末内にのみ保存されます。</p>`, { back: true });
    $('#exd').addEventListener('change', (e) => { S.set.examDate = e.target.value; save(); toast('保存しました'); });
    $('#layer').addEventListener('change', (e) => { S.set.layer = e.target.value; save(); toast('保存しました'); });
  }

  // ================= ルーティング =================
  function route() {
    const h = location.hash || '#/home'; const [path, qs] = h.slice(1).split('?'); const params = Object.fromEntries(new URLSearchParams(qs || '')); const seg = path.split('/').filter(Boolean);
    closeSheet(false); if (seg[0] !== 'quiz') clearTimeout(timerT);
    switch (seg[0]) {
      case 'study': return viewStudy(); case 'drill': return viewDrill(); case 'cards': return viewCards();
      case 'dict': return viewDict(params); case 'term': return viewTerm(decodeURIComponent(seg[1] || ''));
      case 'progress': return viewProgress(); case 'timeline': return viewTimeline(); case 'lab': return viewLab(); case 'settings': return viewSettings();
      case 'quiz': return viewQuiz(); case 'review': return viewReview(+seg[1]);
      case 'steppers': return viewSteppers(); case 'step': return viewStep(seg[1]);
      case 'past': return viewPast(); case 'pattern': return viewPattern(seg[1]); case 'check': return viewCheck();
      case 'calc': return viewCalc(); case 'formula': return viewFormula(seg[1], params.tab); case 'calcrun': return viewCalcRun();
      case 'q': return start('one:' + decodeURIComponent(seg[1] || ''));
      default: return viewHome();
    }
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', () => { if ($('.sheet-bg')) { $('.sheet-bg').remove(); sheetStack.length = 0; } });

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-ch],[data-act],[data-go],[data-href],[data-term],[data-search],[data-sg],[data-bm],[data-size],[data-review],[data-toc],[data-pack],[data-delpast],[data-calc],[data-ckey],[data-ftab],[data-calcagain],[data-ftabplain]');
    if (!el || el.closest('#stepper') && !el.dataset.term) return;
    const inSheet = !!el.closest('.sheet');
    if (el.dataset.ch !== undefined) return choose(+el.dataset.ch);
    if (el.dataset.calc) return startCalc(el.dataset.calc, el.dataset.cmode || 'count', el.dataset.cdi);
    if (el.dataset.ckey) return calcKey(el.dataset.ckey);
    if (el.dataset.ftab) { ftab = el.dataset.ftab; return viewFormula(location.hash.split('/')[2]); }
    if (el.dataset.ftabplain) { ftab = 'plain'; return; }
    if (el.dataset.calcagain) return startCalc(CALC.target, CALC.mode, CALC.pool.length === 1 && CALC.target !== 'weak' && CALC.target !== 'all' ? CALC.pool[0][1] : undefined);
    if (el.dataset.term) { e.preventDefault(); if (inSheet || location.hash.startsWith('#/quiz') || location.hash.startsWith('#/review')) return openSheet(el.dataset.term); location.hash = '#/term/' + el.dataset.term; return; }
    if (el.dataset.search) { closeSheet(true); dictState = { q: el.dataset.search, cat: '', st: '' }; location.hash = '#/dict'; return; }
    if (el.dataset.go) { closeSheet(true); return start(el.dataset.go); }
    if (el.dataset.href) { closeSheet(true); location.hash = el.dataset.href; if (el.dataset.href.startsWith('#/dict')) route(); return; }
    if (el.dataset.review !== undefined) { location.hash = '#/review/' + el.dataset.review; return; }
    if (el.dataset.size) { S.set.size = +el.dataset.size; save(); return viewSettings(); }
    if (el.dataset.pack) { localStorage.setItem('gx-pack', el.dataset.pack); location.hash = '#/home'; location.reload(); return; }
    if (el.dataset.delpast) { const id = el.dataset.delpast; return confirmBox(`過去問「${esc(id)}」を端末から削除しますか？`, '削除', () => { savePasts(loadPasts().filter((p) => p.id !== id)); viewPast(); }); }
    if (el.dataset.toc !== undefined) { const t = SES.st.toc[+el.dataset.toc]; const bk = EXAM.booklet || {}; if (t.name !== (bk.self || EXAM.name)) { SES.st.bookletMiss++; buzz(300); return toast(`✘ それは「${t.name}」です。自分の検定（${bk.self || EXAM.name}）を探して`, 3000); } SES.st.phase = 'q'; SES.st.startAt = now(); setSeg('s1'); SES.cur = null; return viewQuiz(); }
    if (el.dataset.bm) { const k = el.dataset.bm; S.bm[k] = !S.bm[k]; save(); el.textContent = k.startsWith('t:') ? (S.bm[k] ? '★ 登録済み' : '☆ ブックマーク') : S.bm[k] ? '★' : '☆'; return; }
    if (el.dataset.sg) { const [g, id] = el.dataset.sg.split(':'); const r = rec(S.t, id); if (g === '0') grade(r, false); else if (g === '1') grade(r, true, 'guess'); else grade(r, true, 'know'); save(); toast(['苦手に登録', 'あやふや：近いうちに再出題', '習得度アップ'][+g]); if (inSheet) openSheet(id, false); else viewTerm(id); return; }
    const act = el.dataset.act;
    if (act === 'back') handleBack();
    else if (act === 'sheetclose') closeSheet(true);
    else if (act === 'sheetback') { sheetStack.pop(); openSheet(sheetStack[sheetStack.length - 1], false); }
    else if (act === 'resume') location.hash = '#/quiz';
    else if (act === 'introok') { SES.intro = false; viewQuiz(); }
    else if (act === 'quit') { if (SES && SES.results.length) { SES.queue = SES.queue.slice(0, SES.i); SES.cur = null; viewQuiz(); } else { SES = null; location.hash = '#/home'; } }
    else if (act && act.startsWith('method:')) declare('method', act.slice(7));
    else if (act && act.startsWith('cause:')) declare('cause', act.slice(6));
    else if (act === 'dunno') choose(-1);
    else if (act && act.startsWith('exmethod:')) { if (SES.results[SES.i]) { SES.results[SES.i].method = act.slice(9); viewQuiz(); } }
    else if (act === 'flag') { SES.st.flags[SES.i] = !SES.st.flags[SES.i]; viewQuiz(); }
    else if (act === 'nav') viewNav();
    else if (act === 'prev') { if (SES.i > 0) { SES.i--; SES.cur = null; viewQuiz(); } }
    else if (act === 'exnext') { if (el.dataset.flagnext) SES.st.flags[SES.i] = true; if (!SES.results[SES.i]) SES.results[SES.i] = { ref: SES.queue[SES.i], q: SES.cur, a: null, ok: false }; if (SES.i >= SES.queue.length - 1) { if (!SES.st.firstPassDone) { SES.st.firstPassDone = true; if (SES.st.seg === 'p1' || SES.st.seg === 's1') setSeg('p2'); } return viewNav(); } SES.i++; SES.cur = null; viewQuiz(); }
    else if (act === 'export') { $('#bk').value = JSON.stringify(S); $('#bk').select(); try { navigator.clipboard.writeText($('#bk').value); toast('コピーしました'); } catch (e2) {} }
    else if (act === 'import') { try { const s = JSON.parse($('#bk').value); if (s.v !== 1 && s.v !== 2) throw 0; S = migrate(s); save(); toast('読み込みました'); } catch (e2) { toast('形式が正しくありません'); } }
    else if (act === 'reset') confirmBox('この試験パックの学習記録をすべて消去します。よろしいですか？', '消去する', () => { localStorage.removeItem(KEY); S = load(); toast('リセットしました'); viewHome(); });
    else if (act === 'pasttpl') { $('#pastjson').value = JSON.stringify(PAST_TEMPLATE, null, 2); }
    else if (act === 'pastimport') importPast($('#pastjson').value);
  });

  // ================= 戻る操作（Androidの戻るジェスチャー） =================
  const NAV = []; let prevHash = location.hash || '#/home', navBack = false;
  window.addEventListener('hashchange', () => { const cur = location.hash || '#/home'; if (navBack) navBack = false; else if (prevHash !== cur) { NAV.push(prevHash); if (NAV.length > 60) NAV.shift(); } prevHash = cur; });
  const replaceTo = (hsh) => { navBack = true; const before = location.hash; location.replace(hsh); if (before === hsh) { navBack = false; route(); } };
  function confirmBox(msg, okLabel, onOk, noLabel = '続ける') {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal"><p>${msg}</p><div class="grid2"><button class="btn ghost" data-m="no">${noLabel}</button><button class="btn ng" data-m="ok">${okLabel}</button></div></div>`;
    bg.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (e.target === bg || (b && b.dataset.m === 'no')) bg.remove(); else if (b && b.dataset.m === 'ok') { bg.remove(); onOk(); } });
    document.body.appendChild(bg);
  }
  function handleBack() {
    const modal = $('.modal-bg'); if (modal) { modal.remove(); return; }
    if ($('.sheet-bg')) { if (sheetStack.length > 1) { sheetStack.pop(); openSheet(sheetStack[sheetStack.length - 1], false); } else closeSheet(true); return; }
    const cur = location.hash || '#/home';
    if (cur.startsWith('#/quiz') && SES && !SES.done && SES.i < SES.queue.length) {
      confirmBox(SES.exam ? '模擬試験を中断しますか？<br><span class="sub">回答は保存され、ホームの「再開」から続けられます（時間は進みます）。</span>' : '演習を中断しますか？<br><span class="sub">ここまでの結果は記録済み。ホームの「再開」から続けられます。</span>', '中断してホームへ', () => { clearTimeout(timerT); NAV.length = 0; replaceTo('#/home'); });
      return;
    }
    if (cur.startsWith('#/review')) { replaceTo('#/quiz'); return; }
    while (NAV.length && (NAV[NAV.length - 1] === cur || (NAV[NAV.length - 1].startsWith('#/quiz') && !(SES && SES.i >= SES.queue.length)))) NAV.pop();
    if (NAV.length) { replaceTo(NAV.pop()); return; }
    if (!cur.startsWith('#/home') && cur !== '#' && cur !== '') { replaceTo('#/home'); return; }
    toast('ホーム画面です（アプリは終了しません）');
  }
  window.__handleBack = handleBack;
  window.__app = { get S() { return S; }, get SES() { return SES; }, get CALC() { return CALC; }, start, D };
  (function hookBack() { const cap = window.Capacitor; if (cap && cap.Plugins && cap.Plugins.App && cap.Plugins.App.addListener) { cap.Plugins.App.addListener('backButton', handleBack); return; } if (cap) document.addEventListener('backbutton', handleBack, false); })();
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') return handleBack(); if (location.hash === '#/calcrun' && CALC) { if (/^[0-9./]$/.test(e.key)) calcKey(e.key); else if (e.key === '-') calcKey('−'); else if (e.key === 'Backspace') calcKey('⌫'); else if (e.key === 'Enter') calcKey('OK'); } });

  route();
  window.addEventListener('vis-loaded', () => { if (/^#\/(term|lab)/.test(location.hash)) route(); });
  setTimeout(() => { const sc = document.createElement('script'); sc.src = 'js/vis.js'; document.body.appendChild(sc); }, 300);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
