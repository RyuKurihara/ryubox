// 手続きステッパー（FR-4）：定義文1つ＋番号付き手順。利用者が1手ずつ実行し、各ステップで正誤を即時判定する。
'use strict';
const STEPPER = (() => {
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fmt = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toString();
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 選択肢（正解 + 誤答。誤答は {text, trap} 可）
  function opts(correct, wrongs) {
    const seen = new Set([String(correct)]); const ws = [];
    for (const w of wrongs) { const t = typeof w === 'object' ? w.text : String(w); if (!seen.has(t)) { seen.add(t); ws.push(typeof w === 'object' ? w : { text: t }); } }
    const all = shuffle([{ text: String(correct), ok: true }, ...ws.slice(0, 5)]);
    return { choices: all, answer: all.findIndex((c) => c.ok) };
  }
  function numOpts(c, cands, d = 2) { const w = cands.filter((x) => isFinite(typeof x === 'object' ? x.v : x)).map((x) => (typeof x === 'object' ? { text: fmt(x.v, d), trap: x.trap } : fmt(x, d))); const step = d === 0 ? 1 : Math.max(1, Math.abs(c) * 0.15); [c + step, c - step, c + 2 * step].forEach((x) => w.push(fmt(x, d))); return opts(fmt(c, d), w.filter((x) => (typeof x === 'object' ? x.text : x) !== fmt(c, d)).slice(0, 5)); }
  // 2値グリッド（highlight: [[x,y,color]]、labels: 2次元配列）
  function gridHTML(G, o = {}) {
    const hl = o.hl || [];
    return `<table class="gt bin stepgrid">${G.map((r, y) => '<tr>' + r.map((v, x) => { const h = hl.find((p) => p[0] === x && p[1] === y); const bg = o.colors && o.colors[y][x] ? o.colors[y][x] : v ? '#222' : '#fff'; return `<td style="background:${bg};${h ? `outline:3px solid ${h[2] || '#e33'};outline-offset:-3px` : ''}"></td>`; }).join('') + '</tr>').join('')}</table>`;
  }
  const mtx = (M) => `<span class="mtxwrap"><span class="br l"></span><table class="mtx">${M.map((r) => '<tr>' + r.map((v) => `<td>${Math.abs(v) < 1e-9 ? 0 : +(+v).toFixed(2)}</td>`).join('') + '</tr>').join('')}</table><span class="br r"></span></span>`;
  const mul = (A, B) => A.map((r, i) => B[0].map((_, j) => r.reduce((s, _, k) => s + A[i][k] * B[k][j], 0)));
  const mstr = (M) => JSON.stringify(M.map((r) => r.map((v) => +(+v).toFixed(3))));
  const NB8 = [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1]];
  const DIR = [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1]]; // 0=右、反時計回り（画面上は y が下向きなので -1 が上）
  const COMPASS = `<table class="gt" style="margin:0 auto"><tr><td>3</td><td>2</td><td>1</td></tr><tr><td>4</td><td style="background:#3563e9;color:#fff">●</td><td>0</td></tr><tr><td>5</td><td>6</td><td>7</td></tr></table>`;
  function randBin(H, W, k) { const G = Array.from({ length: H }, () => Array(W).fill(0)); for (let i = 0; i < k; i++) { const x0 = R(0, W - 2), y0 = R(0, H - 2), w = R(1, 3), h = R(1, 3); for (let y = y0; y < Math.min(H, y0 + h); y++) for (let x = x0; x < Math.min(W, x0 + w); x++) G[y][x] = 1; } return G; }
  function holesWith(G, bgConn) { const H = G.length, W = G[0].length; const P = [Array(W + 2).fill(0), ...G.map((r) => [0, ...r, 0]), Array(W + 2).fill(0)]; return IP.label(P.map((r) => r.map((v) => 1 - v)), bgConn).n - 1; }

  const P = {};
  // 1. 連結成分のラベリング
  P.labeling = {
    title: '連結成分のラベリング', pattern: 'bin-dual',
    def: '4連結＝上下左右、8連結＝上下左右＋斜め。図形と背景は必ず逆の連結を使う。',
    steps: ['図形の連結性に対して、背景の連結性を決める', '斜めにだけ接する画素がつながるか判定する', '連結成分を数える'],
    make() {
      let G, n4, n8, pair; for (let t = 0; t < 200; t++) { G = randBin(7, 7, 4); n4 = IP.label(G, 4).n; n8 = IP.label(G, 8).n; pair = null; for (let y = 0; y < 6 && !pair; y++) for (let x = 0; x < 7 && !pair; x++) for (const dx of [-1, 1]) { const X = x + dx; if (X < 0 || X > 6) continue; if (G[y][x] && G[y + 1][X] && !G[y][X] && !G[y + 1][x]) { pair = [[x, y], [X, y + 1]]; break; } } if (n4 !== n8 && pair) break; }
      const fg = pick([4, 8]), bg = 12 - fg; const fig = gridHTML(G, { hl: [[...pair[0], '#e33'], [...pair[1], '#e33']] });
      return [
        { key: 'dual', prompt: `図形（黒）を <b>${fg}連結</b> で扱う。背景（白）は何連結で扱う？`, fig, ...opts(`${bg}連結`, [{ text: `${fg}連結`, trap: 'dual-ignored' }]) },
        { key: 'diag', prompt: `赤枠の2画素（斜めにだけ接している）は、図形を ${fg}連結 とみなすと同じ連結成分？`, fig, ...opts(fg === 8 ? 'つながっている（同じ成分）' : 'つながっていない（別の成分）', [{ text: fg === 8 ? 'つながっていない（別の成分）' : 'つながっている（同じ成分）', trap: 'dual-ignored' }]) },
        { key: 'count', prompt: `図形を ${fg}連結 でラベリングしたときの連結成分の数は？`, fig: gridHTML(G), ...numOpts(fg === 8 ? n8 : n4, [{ v: fg === 8 ? n4 : n8, trap: 'dual-ignored' }, (fg === 8 ? n8 : n4) + 1, Math.max(1, (fg === 8 ? n8 : n4) - 1)], 0), explain: `4連結では ${n4} 個、8連結では ${n8} 個。` },
      ];
    },
  };
  // 2. 穴の数
  P.holes = {
    title: '穴の数とオイラー数', pattern: 'bin-dual',
    def: '穴＝外の背景とつながっていない背景の成分。背景は図形と逆の連結で数える。',
    steps: ['背景の連結性を決める', '斜めの隙間で外とつながるか判定する', '穴を数える', 'オイラー数＝連結成分数−穴の数'],
    make() {
      let G, h4, h8, leak = null; // h4: 背景4連結での穴の数
      for (let t = 0; t < 400; t++) {
        G = Array.from({ length: 8 }, () => Array(8).fill(0)); const x0 = R(0, 2), y0 = R(0, 2), w = R(4, 5), hh = R(4, 5); for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + w; x++) if (y === y0 || y === y0 + hh - 1 || x === x0 || x === x0 + w - 1) G[y][x] = 1;
        // 角を1つ欠いて斜めの隙間を作る（ことがある）
        if (Math.random() < 0.7) { const cx = pick([x0, x0 + w - 1]), cy = pick([y0, y0 + hh - 1]); G[cy][cx] = 0; }
        if (Math.random() < 0.6) { const ix = R(x0 + 1, x0 + w - 2), iy = R(y0 + 1, y0 + hh - 2); G[iy][ix] = 1; }
        h4 = holesWith(G, 4); h8 = holesWith(G, 8); if (h4 !== h8) break;
      }
      const fg = pick([4, 8]), bg = 12 - fg; const holes = bg === 4 ? h4 : h8, comp = IP.label(G, fg).n;
      return [
        { key: 'bgconn', prompt: `図形（黒）を <b>${fg}連結</b> とする。穴（背景の成分）は何連結で数える？`, fig: gridHTML(G), ...opts(`${bg}連結`, [{ text: `${fg}連結`, trap: 'dual-ignored' }]) },
        { key: 'leak', prompt: `欠けた角のような<b>斜めの隙間</b>を通って、内側の白は外の白と「つながる」とみなす？（背景は ${bg}連結）`, fig: gridHTML(G), ...opts(bg === 8 ? 'つながる（穴にならない）' : 'つながらない（穴になる）', [{ text: bg === 8 ? 'つながらない（穴になる）' : 'つながる（穴にならない）', trap: 'dual-ignored' }]) },
        { key: 'count', prompt: `穴の数は？（図形 ${fg}連結・背景 ${bg}連結）`, fig: gridHTML(G), ...numOpts(holes, [{ v: bg === 4 ? h8 : h4, trap: 'dual-ignored' }, holes + 1], 0), explain: `背景4連結なら穴 ${h4} 個、背景8連結なら ${h8} 個。` },
        { key: 'euler', prompt: `オイラー数（連結成分数 − 穴の数）は？　連結成分数は ${comp}。`, fig: gridHTML(G), ...numOpts(comp - holes, [{ v: comp - (bg === 4 ? h8 : h4), trap: 'dual-ignored' }, { v: comp + holes, trap: 'sign-flipped' }], 0) },
      ];
    },
  };
  // 3. 細線化の端点・分岐点
  const SKEL = [[[1, 2], [2, 2], [3, 2], [4, 2], [5, 3], [5, 4], [5, 5], [5, 6], [5, 7], [5, 8]], [[5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [4, 6], [3, 7], [2, 8], [6, 6], [7, 7], [8, 8]], [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8], [3, 5], [2, 6], [1, 7], [7, 5], [8, 4], [9, 3]], [[1, 5], [2, 5], [3, 5], [4, 5], [5, 4], [6, 3], [7, 2], [5, 6], [6, 7], [7, 8], [8, 8], [9, 8], [8, 1]], [[5, 8], [5, 7], [5, 6], [5, 5], [4, 4], [3, 3], [2, 2], [2, 1], [6, 4], [7, 3], [8, 2], [9, 2]]];
  P.thinning = {
    title: '細線化の端点・分岐点', pattern: 'thin-endpoint',
    def: '8近傍の黒画素が1つなら端点、3つ以上なら分岐点（2つなら途中の点・曲がり角）。',
    steps: ['注目画素の8近傍の黒画素を数える', '端点・分岐点・どちらでもないを判定', '端点と分岐点を数える'],
    make() {
      const S = 10; const pts = pick(SKEL), rot = R(0, 3), fl = Math.random() < 0.5; const G = Array.from({ length: S }, () => Array(S).fill(0));
      pts.forEach(([x, y]) => { let X = x, Y = y; if (fl) X = S - 1 - X; for (let k = 0; k < rot; k++) [X, Y] = [S - 1 - Y, X]; G[Y][X] = 1; });
      const cnt = (x, y) => NB8.filter(([dx, dy]) => G[y + dy] && G[y + dy][x + dx]).length; const cls = { 1: [], 2: [], 3: [], c: [] };
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (G[y][x]) { const n = cnt(x, y); if (n === 1) cls[1].push([x, y]); else if (n >= 3) cls[3].push([x, y]); else { const ns = NB8.filter(([dx, dy]) => G[y + dy] && G[y + dy][x + dx]); if (!(ns[0][0] === -ns[1][0] && ns[0][1] === -ns[1][1])) cls.c.push([x, y]); else cls[2].push([x, y]); } }
      const ep = cls[1].length, br = cls[3].length, co = cls.c.length;
      const probes = shuffle([...(cls.c.length ? [pick(cls.c)] : []), ...(cls[3].length ? [pick(cls[3])] : []), pick(cls[1])]).slice(0, 3);
      const steps = [];
      probes.forEach((p, i) => {
        const n = cnt(...p); const fig = gridHTML(G, { hl: [[...p, '#e33']] });
        steps.push({ key: 'count-nb', prompt: `赤枠の画素の8近傍にある黒画素の数は？`, fig, ...numOpts(n, [n + 1, Math.max(0, n - 1), 4], 0) });
        steps.push({ key: 'classify', prompt: `赤枠の画素は？（8近傍の黒画素は ${n} 個）`, fig, ...opts(n === 1 ? '端点' : n >= 3 ? '分岐点' : 'どちらでもない（途中の点・曲がり角）', n === 2 ? [{ text: '分岐点', trap: 'definition-overcount' }, { text: '端点', trap: 'name-confused' }] : n === 1 ? [{ text: '分岐点', trap: 'name-confused' }, 'どちらでもない（途中の点・曲がり角）'] : [{ text: '端点', trap: 'name-confused' }, 'どちらでもない（途中の点・曲がり角）']) });
      });
      steps.push({ key: 'total-ep', prompt: '端点の総数は？', fig: gridHTML(G), ...numOpts(ep, [{ v: ep + co, trap: 'definition-overcount' }, { v: br, trap: 'name-confused' }, ep + 1], 0) });
      steps.push({ key: 'total-br', prompt: '分岐点の総数は？', fig: gridHTML(G), ...numOpts(br, [{ v: br + co, trap: 'definition-overcount' }, { v: ep, trap: 'name-confused' }, br + 1], 0), explain: `端点 ${ep}・分岐点 ${br}・曲がり角 ${co}（曲がり角は数えない）。` });
      return steps;
    },
  };
  // 4. チェイン符号
  function walk(n) { for (let t = 0; t < 200; t++) { let x = 1, y = 1, d = pick([0, 7, 6]); const seen = new Set(['1,1']), pts = [[1, 1]], codes = []; let ok = true; for (let i = 0; i < n; i++) { d = (d + pick([0, 0, 1, 7, 2, 6]) + 8) % 8; const X = x + DIR[d][0], Y = y + DIR[d][1]; if (X < 0 || Y < 0 || X > 6 || Y > 6 || seen.has(X + ',' + Y)) { ok = false; break; } x = X; y = Y; seen.add(X + ',' + Y); pts.push([x, y]); codes.push(d); } if (ok) return { pts, codes }; } return walk(n); }
  function walkSVG(pts, upto) { const s = 26, o = 13; let g = `<svg viewBox='0 0 ${7 * s} ${7 * s}' width='${7 * s}' xmlns='http://www.w3.org/2000/svg'><rect width='100%' height='100%' fill='#fff'/>`; for (let i = 0; i <= 7; i++) g += `<line x1='${i * s}' y1='0' x2='${i * s}' y2='${7 * s}' stroke='#eee'/><line x1='0' y1='${i * s}' x2='${7 * s}' y2='${i * s}' stroke='#eee'/>`; pts.forEach(([x, y], i) => { g += `<rect x='${x * s + 3}' y='${y * s + 3}' width='${s - 6}' height='${s - 6}' fill='${i === 0 ? '#2a9d8f' : '#333'}' rx='3'/>`; }); for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]]; g += `<line x1='${a[0] * s + o}' y1='${a[1] * s + o}' x2='${b[0] * s + o}' y2='${b[1] * s + o}' stroke='${i === upto ? '#e33' : '#9ab'}' stroke-width='${i === upto ? 4 : 2}'/>`; } return g + `<text x='4' y='12' font-size='10' fill='#2a9d8f'>始点</text></svg>`; }
  P.chain = {
    title: 'チェイン符号', pattern: 'chain-diff',
    def: '次の画素への方向を、方向番号（0=右、反時計回りに1,2,…7）で表す。',
    steps: ['始点から順に、次の画素への方向を番号で書く'],
    make() {
      const { pts, codes } = walk(5);
      return codes.map((c, i) => ({ key: 'dir', prompt: `赤い線（${i + 1}歩目）の方向番号は？`, fig: `<div class="figs">${walkSVG(pts, i)}${COMPASS}</div>`, ...opts(c, [{ text: (c + 4) % 8, trap: 'sign-flipped' }, { text: (8 - c) % 8, trap: 'orientation-swapped' }, (c + 1) % 8, (c + 7) % 8]) }));
    },
  };
  // 5. 差分チェイン符号
  P.chainDiff = {
    title: '差分チェイン符号', pattern: 'chain-diff',
    def: '差分＝次の方向−今の方向を 0〜7 に直したもの（1〜3＝左折、5〜7＝右折、0＝直進）。',
    steps: ['次−今 を計算し 0〜7 に直す', '図の上で左折・右折と照合する'],
    make() {
      const { pts, codes } = walk(5); const steps = [];
      for (let i = 0; i < codes.length - 1; i++) {
        const d = (codes[i + 1] - codes[i] + 8) % 8, fl = (codes[i] - codes[i + 1] + 8) % 8;
        steps.push({ key: 'diff', prompt: `チェイン符号 ${codes.join(' ')}。${i + 1}番目→${i + 2}番目の差分（${codes[i + 1]} − ${codes[i]} を 0〜7 に）は？`, fig: `<div class="figs">${walkSVG(pts, i + 1)}${COMPASS}</div>`, ...opts(d, [{ text: fl, trap: 'sign-flipped' }, { text: codes[i + 1], trap: 'definition-overcount' }, (d + 1) % 8]) });
        if (d && d !== 4 && !steps.some((s) => s.key === 'turn')) steps.push({ key: 'turn', prompt: `差分 ${d} は、図の上で（進行方向に対して）どちらに曲がる？`, fig: `<div class="figs">${walkSVG(pts, i + 1)}</div>`, ...opts(d <= 3 ? '左に曲がる（反時計回り）' : '右に曲がる（時計回り）', [{ text: d <= 3 ? '右に曲がる（時計回り）' : '左に曲がる（反時計回り）', trap: 'sign-flipped' }, '直進']) });
      }
      return steps;
    },
  };
  // 6. 合成変換
  const OPS = [['原点まわりに反時計回り90°回転', [[0, -1, 0], [1, 0, 0], [0, 0, 1]]], ['x軸に関する鏡映（上下反転）', [[1, 0, 0], [0, -1, 0], [0, 0, 1]]], ['2倍に拡大', [[2, 0, 0], [0, 2, 0], [0, 0, 1]]]];
  P.compose = {
    title: '合成変換の順序', pattern: 'geo-order',
    def: '列ベクトル p に対して、行列は右から順に作用する（先に行う変換ほど右に書く）。',
    steps: ['先に行う変換を右に置いて式を書く', '行列の積を計算する', '点を代入して確かめる'],
    make() {
      const [na, A] = pick(OPS), tx = R(1, 4), ty = R(-3, 3) || 2; const Tm = [[1, 0, tx], [0, 1, ty], [0, 0, 1]]; const tFirst = Math.random() < 0.5;
      const first = tFirst ? [`(${tx}, ${ty}) の平行移動`, Tm] : [na, A], second = tFirst ? [na, A] : [`(${tx}, ${ty}) の平行移動`, Tm];
      const M = mul(second[1], first[1]), Mr = mul(first[1], second[1]); const p = [1, 1, 1], q = M.map((r) => r[0] * p[0] + r[1] * p[1] + r[2]), qr = Mr.map((r) => r[0] * p[0] + r[1] * p[1] + r[2]);
      const lab = (L) => (L === Tm ? 'T' : 'A');
      return [
        { key: 'order', prompt: `まず「${first[0]}」、次に「${second[0]}」を行う。点 p に作用させる式は？（${lab(first[1])}: 1回目, ${lab(second[1])}: 2回目）`, fig: '', ...opts(`${lab(second[1])} · ${lab(first[1])} · p`, [{ text: `${lab(first[1])} · ${lab(second[1])} · p`, trap: 'order-reversed' }]) },
        { key: 'product', prompt: `合成行列（2回目 × 1回目）を選べ。`, fig: `<div class="figs"><div>1回目 ${mtx(first[1])}</div><div>2回目 ${mtx(second[1])}</div></div>`, ...(() => { const o = opts(mstr(M), [{ text: mstr(Mr), trap: 'order-reversed' }]); o.choices = o.choices.map((c) => ({ ...c, html: mtx(JSON.parse(c.text)) })); return o; })() },
        { key: 'apply', prompt: `点 (1, 1) は合成変換でどこへ移る？`, fig: `<div class="figs">${mtx(M)}</div>`, ...opts(`(${q[0]}, ${q[1]})`, [{ text: `(${qr[0]}, ${qr[1]})`, trap: 'order-reversed' }, `(${q[1]}, ${q[0]})`]) },
      ];
    },
  };
  // 7. 中心まわりの回転
  P.centerRot = {
    title: '中心まわりの回転', pattern: 'geo-order',
    def: '中心を原点に移す→回す→戻す。行列は右から T(−c)、R、T(+c) の順に作用し、T(+c)·R·T(−c) と並ぶ。',
    steps: ['手順の順番を決める', '行列の並びを決める（右から作用）', '平行移動成分を計算', '中心が動かないことを確認'],
    make() {
      const cx = R(1, 4), cy = R(1, 4); const [ang, Rm] = pick([[90, [[0, -1], [1, 0]]], [180, [[-1, 0], [0, -1]]], [-90, [[0, 1], [-1, 0]]]]);
      const Rh = [[Rm[0][0], Rm[0][1], 0], [Rm[1][0], Rm[1][1], 0], [0, 0, 1]]; const M = mul([[1, 0, cx], [0, 1, cy], [0, 0, 1]], mul(Rh, [[1, 0, -cx], [0, 1, -cy], [0, 0, 1]])); const Mr = mul([[1, 0, -cx], [0, 1, -cy], [0, 0, 1]], mul(Rh, [[1, 0, cx], [0, 1, cy], [0, 0, 1]]));
      return [
        { key: 'procedure', prompt: `点 c=(${cx}, ${cy}) を中心に ${ang}° 回転する。正しい手順は？`, fig: '', ...opts('c を原点へ移す → 回転 → c へ戻す', [{ text: '回転 → c を原点へ移す → c へ戻す', trap: 'order-reversed' }, { text: 'c へ移す → 回転 → 原点へ戻す', trap: 'sign-flipped' }]) },
        { key: 'arrange', prompt: '同次座標の行列としての並びは？（p は右端）', fig: '', ...opts('T(+c) · R · T(−c) · p', [{ text: 'T(−c) · R · T(+c) · p', trap: 'order-reversed' }, { text: 'R · T(−c) · T(+c) · p', trap: 'definition-overcount' }]) },
        { key: 'translation', prompt: '合成行列の平行移動成分（第3列の上2つ）は？', fig: `<div class="sub">R = ${mtx(Rh)}</div>`, ...opts(`(${M[0][2]}, ${M[1][2]})`, [{ text: `(${Mr[0][2]}, ${Mr[1][2]})`, trap: 'order-reversed' }, { text: `(${cx}, ${cy})`, trap: 'half-forgotten' }, `(${-cx}, ${-cy})`]) },
        { key: 'check', prompt: `中心 (${cx}, ${cy}) を合成行列に代入すると？（確認）`, fig: `<div class="figs">${mtx(M)}</div>`, ...opts(`(${cx}, ${cy})（動かない）`, [`(0, 0)`, `(${-cy}, ${cx})`]) },
      ];
    },
  };
  // 8. モルフォロジー
  P.morph = {
    title: 'オープニング・クロージングの手順', pattern: 'morph-order',
    def: 'オープニング＝収縮→膨張、クロージング＝膨張→収縮。',
    steps: ['最初に行う演算を決める', '1回目の結果を選ぶ', '2回目の結果を選ぶ'],
    make() {
      const se = [[1, 1, 1], [1, 1, 1], [1, 1, 1]]; let G, e, d, o, c; for (let t = 0; t < 60; t++) { G = randBin(8, 8, 3); G[R(0, 7)][R(0, 7)] = 1; e = IP.erode(G, se); d = IP.dilate(G, se); o = IP.dilate(e, se); c = IP.erode(d, se); const k = new Set([G, e, d, o, c].map((x) => JSON.stringify(x))); if (k.size === 5) break; }
      const op = pick(['open', 'close']); const firstOp = op === 'open' ? '収縮' : '膨張'; const mid = op === 'open' ? e : d, fin = op === 'open' ? o : c;
      const gopt = (corr, wr) => { const all = shuffle([{ g: corr, ok: true }, ...wr]); return { choices: all.map((x) => ({ text: JSON.stringify(x.g), html: gridHTML(x.g), trap: x.trap, ok: x.ok })), answer: all.findIndex((x) => x.ok) }; };
      return [
        { key: 'first', prompt: `${op === 'open' ? 'オープニング' : 'クロージング'}（構造要素 3×3）で最初に行う演算は？`, fig: gridHTML(G), ...opts(firstOp, [{ text: op === 'open' ? '膨張' : '収縮', trap: 'order-reversed' }]) },
        { key: 'mid', prompt: `1回目（${firstOp}）の結果を選べ。`, fig: gridHTML(G), ...gopt(mid, [{ g: op === 'open' ? d : e, trap: 'order-reversed' }, { g: G }, { g: fin }]) },
        { key: 'final', prompt: `${op === 'open' ? 'オープニング' : 'クロージング'}の最終結果を選べ。`, fig: `<div class="figs"><div>入力${gridHTML(G)}</div><div>1回目${gridHTML(mid)}</div></div>`, ...gopt(fin, [{ g: op === 'open' ? c : o, trap: 'order-reversed' }, { g: mid }, { g: G }]) },
      ];
    },
  };
  // 9. 双線形補間
  P.bilinear = {
    title: '双線形補間', pattern: 'bilinear',
    def: '横に2回補間してから、縦に1回補間する（周囲4画素の重み付き平均）。',
    steps: ['上の2画素を横に補間', '下の2画素を横に補間', '2つの結果を縦に補間'],
    make() {
      const v = [R(2, 20) * 10, R(2, 20) * 10, R(2, 20) * 10, R(2, 20) * 10], dx = pick([0.25, 0.5, 0.75, 0.2, 0.4]), dy = pick([0.25, 0.5, 0.75, 0.6]);
      const top = (1 - dx) * v[0] + dx * v[1], bot = (1 - dx) * v[2] + dx * v[3], fin = (1 - dy) * top + dy * bot;
      const fig = `<table class="gt" style="margin:0 auto"><tr><td>${v[0]}</td><td>${v[1]}</td></tr><tr><td>${v[2]}</td><td>${v[3]}</td></tr></table><div class="sub" style="text-align:center">左上 f(0,0)、右上 f(1,0)、左下 f(0,1)、右下 f(1,1)。点 (x, y)=(${dx}, ${dy})</div>`;
      return [
        { key: 'top', prompt: `上の行：f(0,0)=${v[0]} と f(1,0)=${v[1]} を x=${dx} で補間した値は？`, fig, ...numOpts(top, [{ v: dx * v[0] + (1 - dx) * v[1], trap: 'order-reversed' }, { v: (1 - dy) * v[0] + dy * v[1], trap: 'orientation-swapped' }, (v[0] + v[1]) / 2]) },
        { key: 'bottom', prompt: `下の行：f(0,1)=${v[2]} と f(1,1)=${v[3]} を x=${dx} で補間した値は？`, fig, ...numOpts(bot, [{ v: dx * v[2] + (1 - dx) * v[3], trap: 'order-reversed' }, { v: (1 - dy) * v[2] + dy * v[3], trap: 'orientation-swapped' }, (v[2] + v[3]) / 2]) },
        { key: 'vertical', prompt: `上の結果 ${fmt(top)} と下の結果 ${fmt(bot)} を y=${dy} で縦に補間した値は？`, fig, ...numOpts(fin, [{ v: dy * top + (1 - dy) * bot, trap: 'order-reversed' }, { v: (v[0] + v[1] + v[2] + v[3]) / 4, trap: 'definition-overcount' }, { v: (top + bot) / 2, trap: 'half-forgotten' }]) },
      ];
    },
  };
  // 10. ハフマン符号化
  const PSETS = [[0.4, 0.25, 0.15, 0.12, 0.08], [0.35, 0.3, 0.2, 0.1, 0.05], [0.45, 0.2, 0.15, 0.12, 0.08], [0.3, 0.27, 0.23, 0.13, 0.07]];
  P.huffman = {
    title: 'ハフマン符号化', pattern: 'entropy',
    def: '確率が小さい2つを順にまとめる。まとめた回数＝その記号の符号長。',
    steps: ['確率の小さい2つを選んでまとめる（繰り返す）', '各記号の符号長を求める', '平均符号長を計算'],
    make() {
      const p = pick(PSETS), sym = 'ABCDE'.split(''); let nodes = p.map((x, i) => ({ p: x, name: sym[i], leaves: [i] })); const len = p.map(() => 0); const steps = [];
      while (nodes.length > 1) {
        nodes.sort((a, b) => a.p - b.p); const [a, b] = nodes; const lbl = (n) => `${n.name}(${fmt(n.p)})`;
        const wrongs = []; if (nodes.length > 2) { wrongs.push({ text: `${lbl(nodes[nodes.length - 1])} と ${lbl(nodes[nodes.length - 2])}`, trap: 'effect-reversed' }); wrongs.push(`${lbl(a)} と ${lbl(nodes[2])}`); }
        steps.push({ key: 'merge', prompt: `今ある節点：${nodes.map(lbl).join('、')}。次にまとめる2つは？`, fig: '', ...opts(`${lbl(a)} と ${lbl(b)}`, wrongs.length ? wrongs : [`${lbl(b)} だけ`]) });
        nodes.splice(0, 2); [...a.leaves, ...b.leaves].forEach((i) => len[i]++); nodes.push({ p: a.p + b.p, name: '(' + a.name + b.name + ')', leaves: [...a.leaves, ...b.leaves] });
        if (steps.length >= 3) break;
      }
      // 残りを機械的に完了して符号長を確定
      while (nodes.length > 1) { nodes.sort((a, b) => a.p - b.p); const [a, b] = nodes.splice(0, 2); [...a.leaves, ...b.leaves].forEach((i) => len[i]++); nodes.push({ p: a.p + b.p, name: '(' + a.name + b.name + ')', leaves: [...a.leaves, ...b.leaves] }); }
      const k = len.indexOf(Math.max(...len)); const L = p.reduce((s, x, i) => s + x * len[i], 0); const H = -p.reduce((s, x) => s + x * Math.log2(x), 0);
      steps.push({ key: 'length', prompt: `記号 ${sym[k]}（確率 ${p[k]}）の符号長は？`, fig: `<div class="sub">確率：${sym.map((s, i) => `${s}=${p[i]}`).join('、')}</div>`, ...numOpts(len[k], [len[k] - 1, len[k] + 1, { v: Math.ceil(Math.log2(5)), trap: 'name-confused' }], 0) });
      steps.push({ key: 'average', prompt: `平均符号長（Σ 確率 × 符号長）は？`, fig: `<div class="sub">符号長：${sym.map((s, i) => `${s}=${len[i]}`).join('、')}</div>`, ...numOpts(L, [{ v: H, trap: 'name-confused' }, { v: 3, trap: 'name-confused' }, L + 0.2]), explain: `平均符号長 ${fmt(L)} ビット（エントロピー ${fmt(H, 3)} 以上 H+1 未満）。` });
      return steps;
    },
  };

  const list = Object.entries(P).map(([id, p]) => ({ id, title: p.title, def: p.def, pattern: p.pattern, steps: p.steps }));

  // 実行UI：onStep(id, key, ok, trap) / onDone(id, nOk, nAll)
  function run(id, el, { onStep, onDone } = {}) {
    const p = P[id]; let steps; try { steps = p.make(); } catch (e) { el.innerHTML = '<p class="sub">問題の生成に失敗しました。もう一度開いてください。</p>'; console.error(e); return; }
    let i = 0, nOk = 0, answered = null;
    function draw() {
      if (i >= steps.length) {
        el.innerHTML = `<div class="card" style="text-align:center"><div class="big">${nOk} / ${steps.length}</div><div class="sub">ステップ正解</div></div><div class="card"><b>定義</b><p style="margin:6px 0 0">${p.def}</p></div><div class="grid2"><button class="btn ghost" data-step-act="home">一覧へ</button><button class="btn" data-step-act="again">別の問題でもう一回</button></div>`;
        onDone && onDone(id, nOk, steps.length); return;
      }
      const s = steps[i];
      const ch = s.choices.map((c, j) => { let cls = ''; if (answered !== null) { if (j === s.answer) cls = 'right'; else if (j === answered) cls = 'wrong'; } return `<button class="choice ${cls}" data-step-ch="${j}" ${answered !== null ? 'disabled' : ''}><span class="lb">${'アイウエオカ'[j]}</span><span>${c.html || esc(c.text)}</span></button>`; }).join('');
      const ok = answered === s.answer;
      el.innerHTML = `<div class="qhead"><span><span class="pill">ステップ ${i + 1} / ${steps.length}</span></span></div>
        <p class="stem">${s.prompt}</p>${s.fig ? `<div class="figs">${s.fig}</div>` : ''}
        <div class="choices ${s.choices.some((c) => c.html && c.html.includes('table')) ? 'figgrid' : ''}">${ch}</div>
        ${answered !== null ? `<div class="verdict ${ok ? 'ok' : 'ng'}">${ok ? '◯ 正しい' : '× 違う'}</div>${ok ? (s.explain ? `<div class="explain">${s.explain}</div>` : '') : `<div class="explain"><b>定義：</b>${p.def}${s.explain ? '<br>' + s.explain : ''}</div>`}<div class="actionbar"><div class="in"><button class="btn" data-step-act="next">${i === steps.length - 1 ? '結果へ' : '次のステップ →'}</button></div></div>` : ''}<div class="spacer"></div>`;
    }
    el.onclick = (e) => {
      const b = e.target.closest('[data-step-ch],[data-step-act]'); if (!b) return;
      if (b.dataset.stepCh !== undefined && answered === null) { answered = +b.dataset.stepCh; const s = steps[i]; const ok = answered === s.answer; if (ok) nOk++; onStep && onStep(id, s.key, ok, ok ? null : (s.choices[answered] || {}).trap || null); draw(); const v = el.querySelector('.verdict'); if (v) v.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      else if (b.dataset.stepAct === 'next') { i++; answered = null; draw(); window.scrollTo(0, 0); }
      else if (b.dataset.stepAct === 'again') run(id, el, { onStep, onDone });
      else if (b.dataset.stepAct === 'home') location.hash = '#/steppers';
    };
    draw();
  }
  return { list, run, P };
})();
if (typeof module !== 'undefined') module.exports = STEPPER;
