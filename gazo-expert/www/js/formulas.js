// 式ラボ：式ごとに「計算ドリル（暗算）」「原理の説明」「動く図解」をまとめる。
// pack: 'common'（どの試験でも使う）/ 'cgarts-ip-expert'（画像処理）/ 'jss-pre1'（統計）
'use strict';
const FORMULAS = (() => {
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const H = () => VIZ.H; // 図解の部品（viz.js）
  const E = Math.exp;
  // 図：関数のグラフ（複数系列）。fns: [{f, color, label}]
  function plot(fns, x0, x1, y0, y1, opt = {}) {
    const W = 300, Hh = opt.h || 170, P = 26, X = (x) => P + ((x - x0) / (x1 - x0)) * (W - P - 8), Y = (y) => Hh - 18 - ((y - y0) / (y1 - y0)) * (Hh - 28);
    let g = `<svg viewBox="0 0 ${W} ${Hh}" width="${W}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${Hh}" fill="#fff"/>`;
    const zy = Math.min(Math.max(0, y0), y1); g += `<line x1="${P}" y1="${Y(zy)}" x2="${W - 4}" y2="${Y(zy)}" stroke="#999"/>`; if (x0 <= 0 && x1 >= 0) g += `<line x1="${X(0)}" y1="6" x2="${X(0)}" y2="${Hh - 18}" stroke="#ccc"/>`;
    (opt.fills || []).forEach((fl) => { let pts = `${X(fl.a)},${Y(zy)} `; for (let x = fl.a; x <= fl.b + 1e-9; x += (fl.b - fl.a) / 80) pts += `${X(x).toFixed(1)},${Y(Math.max(y0, Math.min(y1, fl.f(x)))).toFixed(1)} `; pts += `${X(fl.b)},${Y(zy)}`; g += `<polygon points="${pts}" fill="${fl.color}" opacity=".35"/>`; });
    fns.forEach((s) => { let pts = ''; for (let i = 0; i <= 200; i++) { const x = x0 + ((x1 - x0) * i) / 200, y = s.f(x); if (!isFinite(y)) continue; pts += `${X(x).toFixed(1)},${Y(Math.max(y0 - (y1 - y0), Math.min(y1 + (y1 - y0), y))).toFixed(1)} `; } g += `<polyline points="${pts}" fill="none" stroke="${s.color || '#3563e9'}" stroke-width="${s.w || 2.5}" ${s.dash ? 'stroke-dasharray="5 3"' : ''}/>`; });
    (opt.bars || []).forEach((b) => { g += `<rect x="${X(b.x) - b.w / 2}" y="${Y(b.y)}" width="${b.w}" height="${Y(zy) - Y(b.y)}" fill="${b.color || '#3563e9'}"/>`; });
    (opt.marks || []).forEach((m) => { g += `<line x1="${X(m.x)}" y1="6" x2="${X(m.x)}" y2="${Hh - 18}" stroke="${m.color || '#e33'}" stroke-dasharray="3 2"/><text x="${X(m.x) + 3}" y="15" font-size="10" fill="${m.color || '#e33'}">${m.label || ''}</text>`; });
    (opt.dots || []).forEach((d) => { g += `<circle cx="${X(d.x)}" cy="${Y(d.y)}" r="${d.r || 3.5}" fill="${d.color || '#e33'}"/>${d.label ? `<text x="${X(d.x) + 5}" y="${Y(d.y) - 5}" font-size="10" fill="${d.color || '#e33'}">${d.label}</text>` : ''}`; });
    g += `<text x="${W - 4}" y="${Hh - 4}" font-size="10" text-anchor="end" fill="#666">${opt.xl || 'x'}</text><text x="${P + 3}" y="14" font-size="10" fill="#666">${opt.yl || ''}</text>`;
    fns.forEach((s, i) => { if (s.label) g += `<text x="${W - 8}" y="${30 + i * 13}" font-size="10" text-anchor="end" fill="${s.color || '#3563e9'}">${s.label}</text>`; });
    return g + '</svg>';
  }
  const img = (a, size = 110, cmap) => { const c = H().toCanvas(a, { size, cmap }); const d = document.createElement('div'); d.className = 'fig'; d.appendChild(c); return d; };
  const row = (...nodes) => { const d = document.createElement('div'); d.className = 'figs'; nodes.forEach((n) => (typeof n === 'string' ? d.insertAdjacentHTML('beforeend', `<div class="fig">${n}</div>`) : d.appendChild(n))); return d; };
  const cap = (node, text) => { const c = document.createElement('div'); c.className = 'cap'; c.textContent = text; (node.classList && node.classList.contains('fig') ? node : node).appendChild(c); return node; };
  const r2 = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

  const F = [];
  // ======================================================================
  F.push({
    id: 'gauss', name: 'ガウス関数（正規分布の形）', pack: 'common', cat: 'filter', pattern: 'formula-sign', expr: 'g(x) = exp( −x² / (2σ²) )　（正規化すると 1/(√(2π)σ) · exp(…)）',
    parts: [['x', '中心からの距離', '−∞〜∞（画素、または値）'], ['σ', '広がり（標準偏差）', '正の数。大きいほど幅が広い'], ['exp', 'e（約2.718）の何乗か', 'exp(0)=1、指数がマイナスに大きいほど0に近づく']],
    plain: [
      '<b>この式が言っていること</b>：「中心から離れるほど、値がなめらかに小さくなる」。中心（x=0）で一番大きく、左右対称に釣り鐘の形で0に近づく。',
      '<b>どこを見ればいいか</b>：exp の中身 −x²/(2σ²) だけ。x を σ で割った <b>u = x/σ</b>（中心から「σ何個分」離れているか）を考えると、中身は −u²/2 になる。<b>σ は横方向の目盛りを決めるだけ</b>で、形そのものはいつも同じ。',
      '<b>覚えておく値</b>：u=1（1σ離れる）で exp(−0.5) ≈ <b>0.61</b>、u=2 で exp(−2) ≈ <b>0.14</b>、u=3 で exp(−4.5) ≈ <b>0.01</b>。3σ離れるとほぼ0。山の高さが半分になる幅（半値全幅）は約 <b>2.35σ</b>。',
      '<b>面積を1にした形（正規分布）</b>：頭に 1/(√(2π)σ) が付く。σを2倍にすると、幅が2倍になる代わりに<b>高さが半分</b>になる（面積は1のまま）。',
      '<b>画像処理では</b>：ガウシアンフィルタの重み。σが大きいほど遠くの画素まで混ぜるので強くぼける。<b>統計では</b>：正規分布そのもの。',
    ],
    params: [{ k: 's', label: 'σ（広がり）', min: 0.5, max: 4, step: 0.1, v: 1.5 }],
    draw(el, p) {
      const s = p.s, g = (x) => E(-(x * x) / (2 * s * s)), n = (x) => g(x) / (Math.sqrt(2 * Math.PI) * s) * Math.sqrt(2 * Math.PI);
      el.appendChild(row(plot([{ f: g, label: '頂点1のガウス' }, { f: (x) => g(x) / s, color: '#e33', dash: 1, label: '面積を一定にした形（×√2π）' }], -8, 8, 0, 2.1, { marks: [{ x: s, label: '1σ' }, { x: 2 * s, label: '2σ', color: '#999' }], dots: [{ x: s, y: E(-0.5), label: '0.61' }, { x: 2 * s, y: E(-2), label: '0.14' }] })));
      const k = H().gaussK(s), n2 = k.length, im = H().img(n2, n2); let mx = 0; k.flat().forEach((v) => (mx = Math.max(mx, v))); k.flat().forEach((v, i) => (im.d[i] = (v / mx) * 255));
      el.appendChild(row(cap(img(im, 90, H().jet), `カーネル ${n2}×${n2}`), cap(img(H().conv(H().scene(64), k), 120), `σ=${s} でぼかした画像`)));
    },
    drills: [
      { name: 'σは固定、xを動かす（σの何倍離れたか）', make() { const s = pick([1, 2, 3, 4, 5]), k = pick([0, 1, 2, 3]); const v = [1, 0.61, 0.14, 0.01][k]; return { q: `σ=${s} のとき g(${k * s}) = exp(−x²/(2σ²)) は？（小数第2位まで）`, a: v, tol: 0.015, hint: `x/σ = ${k} → exp(−${k}²/2) = exp(−${(k * k) / 2}) ≈ ${v}` }; } },
      { name: 'xもσも変える（u = x/σ にまとめる）', make() { const s = pick([0.5, 1, 2, 4]), k = pick([1, 2]); return { q: `x=${k * s}, σ=${s} のとき u = x/σ は？`, a: k, tol: 0, hint: `u = ${k * s} ÷ ${s} = ${k}。値は u だけで決まる（σは目盛り）` }; } },
      { name: '半値全幅（≈2.35σ）', make() { const s = pick([1, 2, 3, 4, 10]); return { q: `σ=${s} のガウスの半値全幅は？（≈2.35σ、小数第1位まで）`, a: r2(2.35 * s, 1), tol: 0.06 * s, hint: `2.35 × ${s} = ${r2(2.35 * s, 2)}` }; } },
      { name: 'σを変えたときの頂点の高さ（正規化）', make() { const s = pick([0.5, 1, 2, 4]); const v = r2(0.4 / s, 2); return { q: `正規分布 1/(√(2π)σ)·exp(…) の頂点の高さ（σ=${s}）は？　1/√(2π) ≈ 0.40 として`, a: v, tol: 0.011, hint: `0.40 ÷ ${s} = ${v}。σが2倍→高さ半分` }; } },
      { name: '比を取る：g(2σ)/g(σ) など', make() { const [a, b] = pick([[2, 1], [1, 0], [3, 1]]); const v = r2(E(-(a * a - b * b) / 2), 2); return { q: `g(${a}σ) ÷ g(${b}σ) は？（exp の中身の差を使う、小数第2位）`, a: v, tol: 0.015, hint: `exp(−${a}²/2) / exp(−${b}²/2) = exp(−(${a * a}−${b * b})/2) = exp(−${(a * a - b * b) / 2}) ≈ ${v}` }; } },
    ],
  });
  // ======================================================================
  F.push({
    id: 'log-gauss', name: 'LoG（ガウスの2階微分）の断面', pack: 'cgarts-ip-expert', cat: 'filter', pattern: 'formula-sign', expr: 'LoG(x) ∝ (x² − 2σ²) · exp( −x² / (2σ²) )',
    parts: [['x', '中心からの距離', '画素'], ['σ', 'ぼかしの幅', '正の数'], ['(x²−2σ²)', '符号を決める部分', 'x² < 2σ² なら負、外側で正']],
    plain: [
      '<b>この式が言っていること</b>：「中心はへこみ、少し離れると盛り上がり、遠くでは0」という形。ぼかしてから2回微分（ラプラシアン）したフィルタの重み。',
      '<b>読み方の手順</b>：①前に付く正の数（1/(2πσ⁶) など）は形を変えないので無視 ②u = x/σ と置くと (u² − 2)·exp(−u²/2) になる ③<b>u=0 を入れる</b>と (0−2)·1 = <b>−2（負）</b> ④<b>u=√2（≈1.41）で 0</b>（ここで符号が変わる） ⑤u=2 では (4−2)·exp(−2) ≈ 2×0.14 = <b>0.27（小さな正）</b> ⑥遠くでは exp が勝って0へ。',
      '<b>左右対称</b>：x は x² の形でしか出てこないので偶関数（左右対称）。',
      '<b>符号に注意</b>：教科書によっては −LoG（中心が正の山、外側が少し負：メキシカンハット）を使う。式の頭にマイナスが付いているかを必ず確認する。DoG（細いガウス − 太いガウス）はメキシカンハットと同じ形になる。',
    ],
    params: [{ k: 's', label: 'σ', min: 0.6, max: 3, step: 0.1, v: 1.2 }, { k: 'sign', label: '符号（1: LoG、−1: −LoG）', min: -1, max: 1, step: 2, v: 1 }],
    draw(el, p) {
      const s = p.s, sg = p.sign >= 0 ? 1 : -1, f = (x) => sg * (x * x / (s * s) - 2) * E(-(x * x) / (2 * s * s));
      el.appendChild(row(plot([{ f, label: sg > 0 ? 'LoG' : '−LoG（メキシカンハット）' }], -8, 8, -2.2, 2.2, { marks: [{ x: Math.SQRT2 * s, label: '零点 √2σ' }], dots: [{ x: 0, y: f(0), label: f(0).toFixed(1) }, { x: 2 * s, y: f(2 * s), label: f(2 * s).toFixed(2) }] })));
      const n = 41, im = H().img(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - 20, y - 20) / 3; im.d[y * n + x] = 128 + 55 * f(r); }
      el.appendChild(row(cap(img(im, 110), '2次元の重み（明=正、暗=負）')));
    },
    drills: [
      { name: '中心の値（u=0）', make() { const sg = pick([1, -1]); return { q: `${sg > 0 ? '' : '−'}(u² − 2)·exp(−u²/2) の u=0 での値は？`, a: -2 * sg, tol: 0, hint: `(0 − 2)×exp(0) = −2${sg < 0 ? '、頭のマイナスで +2' : ''}` }; } },
      { name: '零点の位置（σ定数）', make() { const s = pick([1, 2, 3, 5]); return { q: `σ=${s} の LoG が 0 になる x（正の側）は？（√2≈1.41、小数第1位）`, a: r2(1.41 * s, 1), tol: 0.06 * s, hint: `x² = 2σ² → x = √2·σ = 1.41×${s}` }; } },
      { name: 'u=2 の値（小さな正の山）', make() { return { q: '(u² − 2)·exp(−u²/2) の u=2 での値は？（exp(−2)≈0.14、小数第2位）', a: 0.28, tol: 0.02, hint: '(4−2)×0.14 = 0.28' }; } },
      { name: '符号の判定（1:正、−1:負、0:ゼロ）', make() { const u = pick([0, 1, 1.5, 2, 3]); const v = u * u - 2; return { q: `(u² − 2)·exp(−u²/2) の u=${u} での符号は？（正なら1、負なら−1、0なら0）`, a: Math.sign(r2(v, 6)), tol: 0, hint: `u²−2 = ${r2(v, 2)} → ${v > 0 ? '正' : v < 0 ? '負' : '0'}（exp は常に正）` }; } },
    ],
  });
  // ======================================================================
  F.push({
    id: 'inverse-square', name: '逆2乗則と入射角（点光源の照度）', pack: 'common', cat: 'd3', pattern: 'point-light', expr: 'E = I · cosθ / r²',
    parts: [['I', '光源の強さ', '正の定数'], ['r', '光源からの距離', '正'], ['θ', '面の法線と光の向きの角度', '0°で真正面、90°で真横（0になる）']],
    plain: [
      '<b>この式が言っていること</b>：「光は距離の2乗で弱まり、斜めから当たるとさらに弱まる」。',
      '<b>なぜ2乗か</b>：光は球面状に広がる。距離が2倍になると、同じ光が4倍（2×2）の面積に広がるので、1か所あたりは1/4。',
      '<b>なぜ cosθ か</b>：斜めから当たると、同じ光の束が広い面積に引き伸ばされて当たる。真正面（θ=0）で cos=1、60°で cos=0.5（半分）、90°で0。',
      '<b>真上の高さ h、水平に d 離れた点</b>：r = √(h²+d²)、cosθ = h/r なので E ∝ h/r³。真下の点と比べると (h/r)³ 倍になる（距離の2乗と角度の両方で弱まる）。',
      '<b>典型ミス</b>：2乗を忘れる（距離2倍→1/2と答える）、cosθ を忘れる。',
    ],
    params: [{ k: 'h', label: '光源の高さ h', min: 0.5, max: 4, step: 0.1, v: 2 }, { k: 'ox', label: '光源の水平位置', min: -3, max: 3, step: 0.1, v: 0 }],
    draw(el, p) {
      const h = p.h, n = 80, im = H().img(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (x - 40) / 10 - p.ox, dy = (y - 40) / 10; const r = Math.hypot(h, dx, dy); im.d[y * n + x] = Math.min(255, 255 * (h / r ** 3) * h * h); }
      el.appendChild(row(cap(img(im, 140), '床の明るさ（真上から見た図）')));
      el.appendChild(row(plot([{ f: (d) => (h / Math.hypot(h, d) ** 3) * h * h, label: '真下との比 (h/r)³' }, { f: (d) => (h * h) / (h * h + d * d), color: '#e33', dash: 1, label: 'cosθを忘れた場合' }], -5, 5, 0, 1.05, { xl: '水平距離 d', marks: [{ x: h, label: 'd=h' }] })));
    },
    drills: [
      { name: '距離だけ変える（角度は同じ）', make() { const k = pick([2, 3, 4, 0.5]); const v = 1 / (k * k); return { q: `光源からの距離を ${k} 倍にすると照度は何倍？（分数可）`, a: v, tol: 0.002, hint: `1/${k}² = ${k === 0.5 ? '4' : '1/' + k * k}` }; } },
      { name: '角度だけ変える（距離は同じ）', make() { const [t, c] = pick([[60, 0.5], [0, 1], [90, 0], [45, 0.71]]); return { q: `真正面（θ=0°）に比べて θ=${t}° で当たると照度は何倍？（小数第2位）`, a: c, tol: 0.011, hint: `cos${t}° = ${c}` }; } },
      { name: '真上 h・水平 d（距離と角度の両方）', make() { const [h, d, r] = pick([[3, 4, 5], [6, 8, 10], [5, 12, 13]]); const v = r2((h / r) ** 3, 3); return { q: `高さ ${h} の真上に点光源。真下の点に対して、水平 ${d} 離れた点の照度は何倍？（小数第3位）`, a: v, tol: 0.004, hint: `r=${r}、cosθ=${h}/${r}。(${h}/${r})³ = ${v}` }; } },
      { name: '照度から距離を逆算', make() { const k = pick([2, 3, 4]); return { q: `照度が 1/${k * k} になった。距離は何倍？`, a: k, tol: 0, hint: `1/r² = 1/${k * k} → r = ${k} 倍` }; } },
    ],
  });
  // ======================================================================
  F.push({
    id: 'perspective', name: '透視投影（相似な三角形）', pack: 'cgarts-ip-expert', cat: 'cam', pattern: 'pinhole', expr: 'x = f · X / Z',
    parts: [['f', '焦点距離（ピンホールから像面まで）', '正、mm または画素'], ['X', '物体の大きさ（光軸からの位置）', '実寸'], ['Z', '物体までの距離', '正、Xと同じ単位'], ['x', '像の大きさ', 'fと同じ単位']],
    plain: [
      '<b>この式が言っていること</b>：「像の大きさ ÷ 焦点距離 = 物体の大きさ ÷ 距離」。ピンホールを頂点にした2つの三角形が<b>相似</b>なので、比が等しい。',
      '<b>動かすと</b>：距離 Z が2倍 → 像は半分（反比例）。焦点距離 f が2倍 → 像は2倍（比例、望遠）。物体が2倍 → 像も2倍。',
      '<b>単位の注意</b>：X と Z は同じ単位にそろえる（m と mm が混ざる問題が多い）。x は f と同じ単位で出る。',
      '<b>逆算</b>：Z = f·X/x（像の大きさから距離を求める）。',
    ],
    params: [{ k: 'f', label: '焦点距離 f', min: 1, max: 4, step: 0.1, v: 2 }, { k: 'Z', label: '物体までの距離 Z', min: 3, max: 12, step: 0.5, v: 6 }],
    draw(el, p) {
      const sc = 22, X = 2, x = (p.f * X) / p.Z; const ox = 40, oy = 90;
      el.appendChild(row(`<svg viewBox="0 0 300 180" width="300" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="180" fill="#fff"/><line x1="10" y1="${oy}" x2="295" y2="${oy}" stroke="#ccc"/><line x1="${ox - p.f * sc}" y1="20" x2="${ox - p.f * sc}" y2="160" stroke="#333" stroke-width="2"/><text x="${ox - p.f * sc - 4}" y="16" font-size="10" text-anchor="middle">像面</text><circle cx="${ox}" cy="${oy}" r="3"/><text x="${ox + 4}" y="${oy + 14}" font-size="10">ピンホール</text><line x1="${ox + p.Z * sc}" y1="${oy}" x2="${ox + p.Z * sc}" y2="${oy - X * sc}" stroke="#2a9d8f" stroke-width="4"/><line x1="${ox + p.Z * sc}" y1="${oy - X * sc}" x2="${ox - p.f * sc}" y2="${oy + x * sc}" stroke="#e33"/><line x1="${ox - p.f * sc}" y1="${oy}" x2="${ox - p.f * sc}" y2="${oy + x * sc}" stroke="#e33" stroke-width="4"/><text x="${ox + p.Z * sc - 4}" y="${oy - X * sc - 4}" font-size="10" text-anchor="end">X=${X}</text><text x="${ox - p.f * sc + 6}" y="${oy + x * sc + 4}" font-size="10" fill="#e33">x=${x.toFixed(2)}</text><text x="${ox + (p.Z * sc) / 2}" y="${oy + 14}" font-size="10">Z=${p.Z}</text><text x="${ox - (p.f * sc) / 2}" y="${oy - 6}" font-size="10" text-anchor="middle">f=${p.f}</text></svg>`));
    },
    drills: [
      { name: 'f・Xは固定、Zを動かす', make() { const k = pick([2, 3, 4]); return { q: `物体までの距離を ${k} 倍にすると、像の大きさは何倍？（分数可）`, a: 1 / k, tol: 0.002, hint: `x = fX/Z、Z が ${k} 倍 → x は 1/${k}` }; } },
      { name: 'Zは固定、fを動かす', make() { const [a, b] = pick([[35, 70], [50, 100], [24, 72], [100, 50]]); return { q: `焦点距離を ${a}mm から ${b}mm にすると、像の大きさは何倍？`, a: b / a, tol: 0.01, hint: `${b}/${a} = ${r2(b / a)}` }; } },
      { name: '像の大きさを計算（単位をそろえる）', make() { const f = pick([10, 20, 25, 50]), X = pick([1, 2, 4]), Z = pick([5, 10, 20]); return { q: `f=${f}mm、高さ ${X}m の物体が ${Z}m 先にある。像の高さは何mm？`, a: (f * X) / Z, tol: 0.01, hint: `${f} × ${X} ÷ ${Z} = ${r2((f * X) / Z, 3)}（m と m は約分できる）` }; } },
      { name: '像から距離を逆算', make() { const f = pick([25, 50]), X = pick([1, 2]), x = pick([2.5, 5, 10]); return { q: `f=${f}mm、実寸 ${X}m の物体の像が ${x}mm だった。距離は何m？`, a: (f * X) / x, tol: 0.01, hint: `Z = fX/x = ${f}×${X}÷${x} = ${r2((f * X) / x)} m` }; } },
    ],
  });
  // ======================================================================
  F.push({
    id: 'fnumber', name: 'F値と明るさ（開口面積）', pack: 'cgarts-ip-expert', cat: 'cam', pattern: 'aperture', expr: '明るさ ∝ 1 / F² 　（F = 焦点距離 ÷ 有効口径）',
    parts: [['F', 'F値（絞り値）', '1.4, 2, 2.8, 4, 5.6, 8, 11, 16 …（√2倍ずつ）'], ['口径', 'レンズの開いている穴の直径', '面積は直径の2乗に比例']],
    plain: [
      '<b>この式が言っていること</b>：「F値は穴の小ささ。穴の面積は F² に反比例するので、明るさも 1/F²」。',
      '<b>なぜ√2倍ずつか</b>：F値を√2倍（≈1.4倍）にすると、直径が1/√2、面積が1/2 → 明るさが半分（<b>1段</b>）。F2→F2.8→F4→F5.6 と並ぶのはこのため。',
      '<b>段の数え方</b>：F値が2倍になると2段（明るさ1/4）。F2→F8 は4倍なので4段（1/16）。',
      '<b>同じ露出にするには</b>：明るさが1/2になった分、露光時間を2倍にする（1/250秒→1/125秒）か、ゲインを2倍にする。',
      '<b>被写界深度</b>：F値を大きく（穴を小さく）するほど深くなる。極端な場合：F値→∞はピンホールで全部にピントが合う。',
    ],
    params: [{ k: 'F', label: 'F値', min: 1.4, max: 16, step: 0.1, v: 2.8 }],
    draw(el, p) {
      const rad = 60 / p.F, br = Math.min(1, (1.4 / p.F) ** 2);
      el.appendChild(row(`<svg viewBox="0 0 300 140" width="300" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="140" fill="#fff"/><circle cx="70" cy="70" r="55" fill="#333"/><circle cx="70" cy="70" r="${rad * 2}" fill="#fff8d0" stroke="#e9a23b"/><text x="70" y="136" font-size="11" text-anchor="middle">F${p.F.toFixed(1)}：口径（直径）∝1/F</text><rect x="160" y="30" width="120" height="40" fill="rgb(${Math.round(255 * br)},${Math.round(255 * br)},${Math.round(230 * br)})" stroke="#999"/><text x="220" y="90" font-size="11" text-anchor="middle">明るさ ${(br * 100).toFixed(1)}%（F1.4比）</text><text x="220" y="108" font-size="11" text-anchor="middle">F1.4 から ${r2(Math.log2((p.F / 1.4) ** 2), 1)} 段</text></svg>`));
      el.appendChild(row(plot([{ f: (F) => (1.4 / F) ** 2, label: '明るさ (1.4/F)²' }], 1.4, 16, 0, 1.05, { xl: 'F値', marks: [{ x: p.F, label: 'F' + p.F.toFixed(1) }] })));
    },
    drills: [
      { name: 'F値を変えたときの明るさの比', make() { const seq = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16]; const i = R(0, 5), k = R(1, 2); const up = Math.random() < 0.7; const a = seq[up ? i : i + k], b = seq[up ? i + k : i]; const v = (up ? 1 : 1) * 2 ** (up ? -k : k); return { q: `F${a} から F${b} にすると、明るさは何倍？（分数可）`, a: v, tol: 0.01, hint: `${k}段${up ? '暗く' : '明るく'} → ${up ? '1/' + 2 ** k : 2 ** k} 倍（(F${a}/F${b})² ≈ ${r2((a / b) ** 2, 3)}）` }; } },
      { name: '何段違うか', make() { const seq = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16]; const i = R(0, 3), k = R(1, 4); return { q: `F${seq[i]} と F${seq[i + k]} は何段違う？`, a: k, tol: 0, hint: `√2倍ごとに1段：${seq.slice(i, i + k + 1).join('→')}` }; } },
      { name: '同じ露出にするシャッター速度（分母を答える）', make() { const [F1, F2, k] = pick([[4, 5.6, 1], [2.8, 5.6, 2], [5.6, 4, -1], [8, 4, -2]]); const t = pick([125, 250, 500]); const nt = t / 2 ** k; return { q: `F${F1}・1/${t}秒 で適正露出。F${F2} で同じ明るさにするには 1/何秒？`, a: nt, tol: 0.5, hint: `${Math.abs(k)}段${k > 0 ? '暗く' : '明るく'}なるので露光時間は ${k > 0 ? 2 ** k + '倍' : '1/' + 2 ** -k} → 1/${nt}` }; } },
    ],
  });
  // ======================================================================
  F.push({
    id: 'nyquist', name: '標本化定理（ナイキスト）', pack: 'common', cat: 'cam', pattern: 'nyquist', expr: '標本間隔 Δ ≤ 周期 P / 2 　⇔ 　f_N = 1 / (2Δ)',
    parts: [['Δ', '標本間隔（画素ピッチ）', '正'], ['P', '模様の周期（縞1本分の長さ）', '正'], ['f_N', 'ナイキスト周波数（正しく写せる最も細かい縞）', '1/(2Δ)']],
    plain: [
      '<b>この式が言っていること</b>：「縞1周期の中に、最低2点は標本がないと、その縞は正しく記録できない」。',
      '<b>2点の意味</b>：縞の明るいところと暗いところを1点ずつ拾えれば、縞があることが分かる。1周期に1点しかないと、毎回同じ明るさを拾って縞が消えたり、もっと粗い縞（偽の縞＝モアレ）に化けたりする（エイリアシング）。',
      '<b>計算</b>：画素ピッチ 5μm なら標本化周波数は 1/5μm = 200本/mm、正しく写せるのはその半分の <b>100本/mm</b> まで。',
      '<b>縦と横で周期が違う模様</b>：<b>細かい方（周期が短い方）</b>に合わせる。典型ミス：半分を忘れる、長い方の周期で計算する。',
    ],
    params: [{ k: 'f', label: '縞の周波数（周期/画面）', min: 1, max: 14, step: 0.5, v: 3 }, { k: 'n', label: '標本の数', min: 4, max: 24, step: 1, v: 10 }],
    draw(el, p) {
      const f = p.f, N = p.n, sig = (x) => Math.sin(2 * Math.PI * f * x); const dots = []; for (let i = 0; i < N; i++) dots.push({ x: i / N, y: sig(i / N), color: '#e33' });
      const alias = Math.abs(f - Math.round(f / N) * N); const fa = f > N / 2 ? alias : null;
      const fns = [{ f: sig, color: '#bbb', label: '本当の縞' }]; if (fa !== null) fns.push({ f: (x) => Math.sin(2 * Math.PI * fa * x) * (Math.round(f / N) * N > f ? -1 : 1), color: '#e33', dash: 1, label: `化けて見える縞（${r2(fa, 1)}周期）` });
      el.appendChild(row(plot(fns, 0, 1, -1.3, 1.3, { dots, xl: `標本 ${N} 点 ・ ナイキスト = ${N / 2} 周期`, h: 160 })));
      el.appendChild(row(`<div class="vz-note" style="max-width:300px">${f <= N / 2 ? `✔ ${f} ≤ ${N / 2}（標本数の半分）なので正しく写せる` : `✘ ${f} > ${N / 2} なので<b>エイリアシング</b>：${r2(fa, 1)} 周期の偽の縞に見える`}</div>`));
    },
    drills: [
      { name: '画素ピッチ → ナイキスト周波数（本/mm）', make() { const d = pick([2, 2.5, 4, 5, 10]); return { q: `画素ピッチ ${d}μm のセンサのナイキスト周波数は何本/mm？`, a: 500 / d, tol: 0.5, hint: `1mm = 1000μm。標本化周波数 1000/${d} = ${1000 / d}、その半分 = ${500 / d}` }; } },
      { name: '縞の周期 → 最大の標本間隔', make() { const P = pick([0.4, 0.6, 1, 1.5, 2]); return { q: `周期 ${P}mm の縞を写すための最大の標本間隔は何mm？`, a: P / 2, tol: 0.001, hint: `${P} ÷ 2 = ${P / 2}` }; } },
      { name: '縦横で周期が違う（細かい方に合わせる）', make() { const [a, b] = pick([[0.8, 1.2], [0.6, 2], [1, 0.4]]); return { q: `横の周期 ${a}mm、縦の周期 ${b}mm の模様。標本間隔の最大は何mm？`, a: Math.min(a, b) / 2, tol: 0.001, hint: `細かい方 ${Math.min(a, b)} の半分 = ${Math.min(a, b) / 2}` }; } },
      { name: '標本数 → 写せる最大の周期数', make() { const N = pick([8, 12, 16, 20, 64]); return { q: `画面全体を ${N} 点で標本化。正しく写せる縞は最大何周期まで？`, a: N / 2, tol: 0, hint: `${N} ÷ 2` }; } },
    ],
  });
  // ======================================================================
  F.push({
    id: 'log', name: '対数・デシベル・エントロピー', pack: 'common', cat: 'code', pattern: 'entropy', expr: 'log₂ 2ⁿ = n 　/ 　10·log₁₀(比) [dB] 　/ 　H = −Σ p log₂ p',
    parts: [['log₂ x', '2を何乗すると x になるか', 'x>0'], ['10 log₁₀', '比をデシベルにする', '10倍で+10dB、2倍で約+3dB'], ['p', '各記号の出る確率', '合計1']],
    plain: [
      '<b>対数とは</b>：「何乗か」を答える道具。log₂ 8 = 3（2³=8）、log₁₀ 1000 = 3。掛け算を足し算に変える：log(ab) = log a + log b。',
      '<b>デシベル</b>：10·log₁₀(比)。比が10倍 → +10dB、100倍 → +20dB、2倍 → +3dB、4倍 → +6dB。PSNR = 10·log₁₀(255²/MSE) なので、<b>誤差(MSE)が1/10 → PSNRは+10dB</b>、1/4 → +6dB。',
      '<b>エントロピー</b>：1記号あたり平均で最低何ビット必要か。−log₂ p は「その記号が出たときの驚き（ビット数）」：確率1/2 → 1ビット、1/8 → 3ビット。それを確率で平均したもの。',
      '<b>等確率のとき最大</b>：N種類が等確率なら H = log₂ N（8種類なら3ビット）。偏りがあるほど小さくなる（圧縮できる）。',
    ],
    params: [{ k: 'p', label: '2値の情報源：1が出る確率 p', min: 0.01, max: 0.99, step: 0.01, v: 0.5 }],
    draw(el, p) {
      const Hb = (q) => (q <= 0 || q >= 1 ? 0 : -q * Math.log2(q) - (1 - q) * Math.log2(1 - q));
      el.appendChild(row(plot([{ f: Hb, label: 'H(p) [ビット]' }], 0, 1, 0, 1.1, { xl: 'p', dots: [{ x: p.p, y: Hb(p.p), label: Hb(p.p).toFixed(3) }] })));
      el.appendChild(row(plot([{ f: (x) => Math.log2(x), label: 'log₂x' }, { f: (x) => 10 * Math.log10(x) / 10, color: '#e33', label: 'log₁₀x（=dB/10）' }], 0.1, 16, -3, 4.2, { xl: 'x', dots: [{ x: 8, y: 3, label: 'log₂8=3' }, { x: 10, y: 1, label: '10倍=10dB', color: '#e33' }] })));
    },
    drills: [
      { name: 'log₂（2の何乗か）', make() { const n = R(-4, 10); const x = 2 ** n; return { q: `log₂ ${n >= 0 ? x : '1/' + 2 ** -n} は？`, a: n, tol: 0, hint: `2^${n} = ${n >= 0 ? x : '1/' + 2 ** -n}` }; } },
      { name: '比 → デシベル', make() { const [r, d] = pick([[10, 10], [100, 20], [1000, 30], [2, 3], [4, 6], [0.1, -10], [0.5, -3]]); return { q: `比が ${r} 倍のとき 10·log₁₀(比) は約何dB？`, a: d, tol: 0.15, hint: `10倍=10dB、2倍≈3dB を組み合わせる` }; } },
      { name: 'MSEを変えたときのPSNRの変化', make() { const [k, d] = pick([[10, 10], [100, 20], [4, 6], [2, 3]]); return { q: `MSE を 1/${k} にすると PSNR は何dB上がる？`, a: d, tol: 0.15, hint: `PSNR = 10log₁₀(255²/MSE)：分母が1/${k}→比が${k}倍→+${d}dB` }; } },
      { name: '等確率のエントロピー', make() { const N = pick([2, 4, 8, 16, 32, 256]); return { q: `${N} 種類の記号が等確率で出るときのエントロピーは何ビット？`, a: Math.log2(N), tol: 0, hint: `log₂${N}` }; } },
      { name: '偏った確率のエントロピー', make() { const [ps, h] = pick([[[0.5, 0.25, 0.25], 1.5], [[0.5, 0.5], 1], [[0.25, 0.25, 0.25, 0.25], 2], [[0.5, 0.25, 0.125, 0.125], 1.75]]); return { q: `確率 ${ps.join(', ')} の情報源のエントロピーは何ビット？`, a: h, tol: 0.01, hint: ps.map((x) => `${x}×${-Math.log2(x)}`).join(' + ') + ` = ${h}` }; } },
    ],
  });
  // ======================================================================
  F.push({
    id: 'gamma', name: 'ガンマ変換（べき乗）', pack: 'cgarts-ip-expert', cat: 'tone', pattern: 'tone-curve', expr: 'y = 255 · ( x / 255 )^γ',
    parts: [['x', '入力の画素値', '0〜255'], ['γ', 'ガンマ値', '正。1より小さいと明るく、大きいと暗く'], ['x/255', '0〜1に直した値', '0〜1']],
    plain: [
      '<b>この式が言っていること</b>：「0〜1に直した明るさを γ 乗してから戻す」。0と1（黒と白）は動かない（0ᵞ=0、1ᵞ=1）。',
      '<b>γ<1 のとき</b>：0〜1の数を1より小さい数乗すると大きくなる（0.25の0.5乗＝√0.25＝0.5）。→ <b>暗い部分が持ち上がって明るくなる</b>。',
      '<b>γ>1 のとき</b>：0.5の2乗＝0.25のように小さくなる → <b>暗く沈む</b>。',
      '<b>計算のコツ</b>：x=64 は約1/4、x=128 は約1/2 と見る。(1/4)^0.5 = 1/2、(1/2)^2 = 1/4。',
    ],
    params: [{ k: 'g', label: 'γ', min: 0.2, max: 3, step: 0.05, v: 0.5 }],
    draw(el, p) {
      const f = (x) => 255 * Math.pow(Math.max(0, x) / 255, p.g);
      el.appendChild(row(plot([{ f: (x) => x, color: '#ccc', dash: 1, w: 1 }, { f, label: `γ=${p.g}` }], 0, 255, 0, 255, { xl: '入力 x', yl: '出力 y', dots: [{ x: 64, y: f(64), label: Math.round(f(64)) }, { x: 128, y: f(128), label: Math.round(f(128)) }] })));
      const s = H().scene(72); el.appendChild(row(cap(img(s, 100), '入力'), cap(img(IP.map(s, (v) => f(v)), 100), `γ=${p.g}`)));
    },
    drills: [
      { name: 'xは固定、γを動かす', make() { const [x, fr] = pick([[64, 0.25], [128, 0.5], [255, 1], [0, 0]]); const g = pick([0.5, 2]); const v = r2(255 * fr ** g, 1); return { q: `x=${x}（≈${fr}×255）、γ=${g} のとき y は？（${x === 64 || x === 128 ? `x/255 を ${fr} とみなす、` : ''}整数に丸める）`, a: Math.round(v), tol: 1.01, hint: `${fr}^${g} = ${r2(fr ** g, 4)} → ×255 = ${v}` }; } },
      { name: 'γ は固定、x を動かす（0〜1で）', make() { const g = pick([2, 0.5, 3]); const x = pick([0.5, 0.25, 0.81, 0.64]); const v = r2(x ** g, 3); return { q: `0〜1 に直した入力 ${x} を γ=${g} で変換した値は？（小数第3位）`, a: v, tol: 0.006, hint: `${x}^${g} = ${v}` }; } },
      { name: '明るくなる・暗くなるの判定（明=1、暗=−1）', make() { const g = pick([0.4, 0.5, 0.8, 1.5, 2, 2.2]); return { q: `γ=${g} の変換で中間調は明るくなる？（明るくなる=1、暗くなる=−1）`, a: g < 1 ? 1 : -1, tol: 0, hint: `γ<1 で持ち上がる（0.5の0.5乗=0.71）、γ>1 で沈む` }; } },
    ],
  });
  // ======================================================================
  F.push({
    id: 'lerp', name: '線形補間・双線形補間', pack: 'common', cat: 'geo', pattern: 'bilinear', expr: 'v = (1 − t)·a + t·b 　（双線形：横に2回 → 縦に1回）',
    parts: [['a, b', '両端の値', '画素値など'], ['t', 'a からの距離の割合', '0〜1（0でa、1でb）']],
    plain: [
      '<b>この式が言っていること</b>：「a と b の間を、距離の割合で比例配分する」。t=0 で a、t=1 で b、t=0.5 でちょうど真ん中（平均）。',
      '<b>重みの付き方</b>：a の重みは <b>(1−t)</b>（近いほど大きい）。逆に t を a に掛ける間違いが多い。確かめ方：t を 0 にしたら a になるか。',
      '<b>a + t(b − a) と同じ</b>：「a から、差の t 倍だけ進む」と考えると暗算が速い。',
      '<b>双線形補間</b>：周りの4画素を使う。上の2画素を横に補間 → 下の2画素を横に補間 → その2つを縦に補間。4画素の平均（全部同じ重み）ではない。',
    ],
    params: [{ k: 't', label: 't', min: 0, max: 1, step: 0.05, v: 0.3 }, { k: 'a', label: 'a', min: 0, max: 200, step: 10, v: 50 }, { k: 'b', label: 'b', min: 0, max: 200, step: 10, v: 150 }],
    draw(el, p) {
      const v = (1 - p.t) * p.a + p.t * p.b;
      el.appendChild(row(plot([{ f: (x) => (1 - x) * p.a + x * p.b, label: '(1−t)a + tb' }], 0, 1, 0, 210, { xl: 't', dots: [{ x: 0, y: p.a, label: 'a', color: '#3563e9' }, { x: 1, y: p.b, label: 'b', color: '#3563e9' }, { x: p.t, y: v, label: v.toFixed(1) }] })));
      el.appendChild(row(`<div class="vz-note" style="max-width:300px">${p.a} + ${p.t}×(${p.b}−${p.a}) = ${p.a} + ${r2(p.t * (p.b - p.a), 2)} = <b>${r2(v, 2)}</b>　（a の重み ${r2(1 - p.t)}、b の重み ${p.t}）</div>`));
    },
    drills: [
      { name: '1次元の線形補間（a+t(b−a)）', make() { const a = R(1, 20) * 10, b = R(1, 20) * 10, t = pick([0.1, 0.2, 0.25, 0.4, 0.5, 0.75]); const v = r2(a + t * (b - a), 2); return { q: `a=${a}, b=${b}, t=${t}（a からの割合）のときの補間値は？`, a: v, tol: 0.01, hint: `${a} + ${t}×(${b}−${a}) = ${v}` }; } },
      { name: '双線形：横→縦', make() { const v = [R(1, 10) * 10, R(1, 10) * 10, R(1, 10) * 10, R(1, 10) * 10], tx = pick([0.25, 0.5]), ty = pick([0.5, 0.25]); const top = v[0] + tx * (v[1] - v[0]), bot = v[2] + tx * (v[3] - v[2]), r = top + ty * (bot - top); return { q: `左上${v[0]} 右上${v[1]} 左下${v[2]} 右下${v[3]}、x=${tx}, y=${ty} の双線形補間値は？`, a: r2(r, 2), tol: 0.01, hint: `上：${r2(top)}、下：${r2(bot)}、縦に ${ty} → ${r2(r)}` }; } },
      { name: 'a の重みはいくつ？', make() { const t = pick([0.2, 0.3, 0.25, 0.6, 0.9]); return { q: `t=${t}（a からの距離の割合）のとき、a に掛かる重みは？`, a: r2(1 - t, 2), tol: 0.001, hint: `1 − ${t}（近い方が重い）` }; } },
    ],
  });
  // ======================================================================
  F.push({
    id: 'matrix', name: '行列の積と回転（合成変換）', pack: 'common', cat: 'geo', pattern: 'geo-order', expr: "(x', y')ᵀ = M (x, y)ᵀ 　、 回転 R(θ) = [[cosθ, −sinθ], [sinθ, cosθ]]",
    parts: [['M', '2×2（同次座標なら3×3）の変換行列', '各列＝x軸・y軸の単位ベクトルの行き先'], ['θ', '回転角', '反時計回りが正']],
    plain: [
      '<b>行列を読むコツ</b>：1列目は「(1,0) がどこへ行くか」、2列目は「(0,1) がどこへ行くか」。たとえば [[0,−1],[1,0]] は (1,0)→(0,1)、(0,1)→(−1,0) なので反時計回り90°回転。',
      '<b>点の変換</b>：x\' = 1行目と (x,y) の内積、y\' = 2行目と (x,y) の内積。',
      '<b>合成の順番</b>：先に A、次に B を行うと、点には B·A·p と作用する（<b>右から順に</b>）。行列の積は一般に順番を入れ替えると結果が変わる。',
      '<b>よく使う値</b>：cos90°=0、sin90°=1、cos60°=0.5、sin30°=0.5、cos45°=sin45°≈0.71。',
    ],
    params: [{ k: 'th', label: '回転角 θ', min: -180, max: 180, step: 15, v: 90 }, { k: 'sx', label: 'x方向の倍率', min: 0.5, max: 2, step: 0.1, v: 1 }],
    draw(el, p) {
      const t = (p.th * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); const M = [[c * p.sx, -s], [s * p.sx, c]];
      const out = IP.warp(IP.glyphF(48), [[M[0][0], M[0][1], 0], [M[1][0], M[1][1], 0]]);
      const f = (v) => (Math.abs(v) < 1e-9 ? 0 : r2(v, 2));
      el.appendChild(row(cap(img(IP.glyphF(48), 90), '入力'), cap(img(out, 110), '出力'), `<span class="mtxwrap"><span class="br l"></span><table class="mtx"><tr><td>${f(M[0][0])}</td><td>${f(M[0][1])}</td></tr><tr><td>${f(M[1][0])}</td><td>${f(M[1][1])}</td></tr></table><span class="br r"></span></span>`));
      el.appendChild(row(`<div class="vz-note" style="max-width:300px">R(θ)·S（まず x方向に${p.sx}倍、次に${p.th}°回転）。1列目 (${f(M[0][0])}, ${f(M[1][0])}) が x軸の行き先。</div>`));
    },
    drills: [
      { name: '点を回転させる（x\',y\' の片方を答える）', make() { const [th, c, s] = pick([[90, 0, 1], [180, -1, 0], [-90, 0, -1]]); const x = R(-4, 5), y = R(-4, 5); const which = pick(['x', 'y']); const xp = c * x - s * y, yp = s * x + c * y; return { q: `点 (${x}, ${y}) を原点まわりに反時計回り ${th}° 回転。${which}' は？`, a: which === 'x' ? xp : yp, tol: 0, hint: `x' = ${c}·${x} − ${s}·${y} = ${xp}、y' = ${s}·${x} + ${c}·${y} = ${yp}` }; } },
      { name: '2×2行列の積の1成分', make() { const A = [[R(-2, 3), R(-2, 3)], [R(-2, 3), R(-2, 3)]], B = [[R(-2, 3), R(-2, 3)], [R(-2, 3), R(-2, 3)]]; const i = R(0, 1), j = R(0, 1); const v = A[i][0] * B[0][j] + A[i][1] * B[1][j]; return { q: `A=[[${A[0]}],[${A[1]}]]、B=[[${B[0]}],[${B[1]}]]。AB の (${i + 1},${j + 1}) 成分は？`, a: v, tol: 0, hint: `Aの${i + 1}行目 × Bの${j + 1}列目 = ${A[i][0]}×${B[0][j]} + ${A[i][1]}×${B[1][j]} = ${v}` }; } },
      { name: '行列で点を変換', make() { const M = [[R(-2, 2), R(-2, 2)], [R(-2, 2), R(-2, 2)]], x = R(-3, 3), y = R(-3, 3); const k = pick([0, 1]); const v = M[k][0] * x + M[k][1] * y; return { q: `M=[[${M[0]}],[${M[1]}]] で点 (${x}, ${y}) を変換した ${k ? "y'" : "x'"} は？`, a: v, tol: 0, hint: `${M[k][0]}×${x} + ${M[k][1]}×${y} = ${v}` }; } },
    ],
  });
  // ======================================================================
  F.push({
    id: 'conv', name: '畳み込み和（3×3フィルタ）', pack: 'cgarts-ip-expert', cat: 'filter', pattern: 'edge-prewitt', expr: 'g(x,y) = Σᵢ Σⱼ h(i,j) · f(x+i, y+j)',
    parts: [['f', '入力画像の画素値', '0〜255'], ['h', 'カーネル（重み）', '3×3 など'], ['Σ', '全部足す', '重なった9か所の積の合計']],
    plain: [
      '<b>この式が言っていること</b>：「注目画素の周りの値に、それぞれ重みを掛けて全部足したものを新しい値にする」。',
      '<b>Σの読み方</b>：i と j を −1〜1 まで動かした9通りの「重み×画素値」を足し合わせる、という意味。',
      '<b>重みの合計で性質が分かる</b>：合計1（平均化 1/9…）→ 明るさを保ってぼかす。合計0（ソーベル、ラプラシアン）→ 平らな所は0、変化がある所だけ値が出る（エッジ）。',
      '<b>暗算のコツ</b>：重みが0の所は飛ばす。ソーベル横方向なら「右の列 − 左の列（真ん中は2倍）」。ラプラシアン4近傍なら「上下左右の和 − 4×中心」。',
    ],
    params: [{ k: 'kind', label: '0:平均 1:ソーベル横 2:ラプラシアン 3:鮮鋭化', min: 0, max: 3, step: 1, v: 1 }],
    draw(el, p) {
      const K = [[[1, 1, 1], [1, 1, 1], [1, 1, 1]].map((r) => r.map((v) => v / 9)), [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], [[0, 1, 0], [1, -4, 1], [0, 1, 0]], [[0, -1, 0], [-1, 5, -1], [0, -1, 0]]][p.kind];
      const s = H().scene(64); const o = H().conv(s, K, 1); const vis = IP.map(o, (v) => (p.kind === 0 || p.kind === 3 ? Math.max(0, Math.min(255, v)) : Math.min(255, Math.abs(v))));
      el.appendChild(row(`<span class="mtxwrap"><span class="br l"></span><table class="mtx">${K.map((r) => '<tr>' + r.map((v) => `<td>${r2(v, 2)}</td>`).join('') + '</tr>').join('')}</table><span class="br r"></span></span><div class="cap">重みの合計 ${r2(K.flat().reduce((a, b) => a + b, 0), 2)}</div>`, cap(img(s, 90), '入力'), cap(img(vis, 90), '出力')));
    },
    drills: [
      { name: 'ソーベル横方向（右列−左列、中段2倍）', make() { const P = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => R(1, 9))); const v = P[0][2] + 2 * P[1][2] + P[2][2] - P[0][0] - 2 * P[1][0] - P[2][0]; return { q: `画素\n${P.map((r) => r.join('  ')).join('\n')}\nにソーベル横方向 [−1 0 1; −2 0 2; −1 0 1] を掛けた値は？`, a: v, tol: 0, hint: `右列(${P[0][2]}+2×${P[1][2]}+${P[2][2]}) − 左列(${P[0][0]}+2×${P[1][0]}+${P[2][0]}) = ${v}` }; } },
      { name: 'ラプラシアン4近傍（上下左右の和−4×中心）', make() { const P = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => R(1, 9))); const v = P[0][1] + P[2][1] + P[1][0] + P[1][2] - 4 * P[1][1]; return { q: `画素\n${P.map((r) => r.join('  ')).join('\n')}\nにラプラシアン [0 1 0; 1 −4 1; 0 1 0] を掛けた値は？`, a: v, tol: 0, hint: `${P[0][1]}+${P[2][1]}+${P[1][0]}+${P[1][2]} − 4×${P[1][1]} = ${v}` }; } },
      { name: '平均化（9個の平均）', make() { const P = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => R(1, 9))); const sum = P.flat().reduce((a, b) => a + b, 0); const v = r2(sum / 9, 1); return { q: `画素\n${P.map((r) => r.join('  ')).join('\n')}\nの3×3平均化フィルタの出力は？（小数第1位）`, a: v, tol: 0.06, hint: `合計 ${sum} ÷ 9 = ${v}` }; } },
    ],
  });
  // ======================================================================
  F.push({
    id: 'dot', name: '内積・コサイン類似度（相関）', pack: 'common', cat: 'detect', pattern: 'match', expr: 'cos θ = (a · b) / (|a| |b|) 　、 a · b = Σ aᵢbᵢ',
    parts: [['a·b', '内積：対応する成分の積の合計', ''], ['|a|', 'ベクトルの長さ √(Σaᵢ²)', '正'], ['cosθ', '向きの近さ', '−1〜1。1で同じ向き']],
    plain: [
      '<b>この式が言っていること</b>：「2つの並び（ベクトル）が同じ向きかどうかを、長さの影響を除いて −1〜1 で表す」。',
      '<b>長さで割る意味</b>：全体を2倍に明るくしても向きは変わらない → cos は変わらない。ZNCC（正規化相互相関）がコントラストの変化に強いのはこのため。さらに平均を引くと、一様な明るさの足し算にも強くなる。',
      '<b>統計では</b>：平均を引いたデータの cos が<b>相関係数</b>そのもの。',
      '<b>よく出る数</b>：(3,4) の長さは5。(3,4) と (4,3) の内積は24 → cos = 24/25 = 0.96。直交（内積0）なら cos=0。',
    ],
    params: [{ k: 'th', label: 'b の角度', min: 0, max: 180, step: 5, v: 40 }, { k: 'L', label: 'b の長さ', min: 0.3, max: 2, step: 0.1, v: 1 }],
    draw(el, p) {
      const t = (p.th * Math.PI) / 180, bx = Math.cos(t) * p.L, by = Math.sin(t) * p.L, cos = bx / p.L;
      el.appendChild(row(`<svg viewBox="0 0 300 170" width="300" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="170" fill="#fff"/><line x1="150" y1="140" x2="${150 + 80}" y2="140" stroke="#3563e9" stroke-width="3"/><line x1="150" y1="140" x2="${150 + bx * 80}" y2="${140 - by * 80}" stroke="#e33" stroke-width="3"/><text x="232" y="152" font-size="11" fill="#3563e9">a</text><text x="${150 + bx * 80 + 4}" y="${140 - by * 80}" font-size="11" fill="#e33">b</text><text x="10" y="20" font-size="12">cosθ = ${cos.toFixed(2)}（長さを変えても同じ）</text><text x="10" y="36" font-size="12">内積 a·b = ${(bx * 1).toFixed(2)}（長さで変わる）</text></svg>`));
    },
    drills: [
      { name: '内積（成分の積の和）', make() { const a = [R(-3, 4), R(-3, 4), R(-3, 4)], b = [R(-3, 4), R(-3, 4), R(-3, 4)]; const v = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return { q: `a=(${a}), b=(${b}) の内積は？`, a: v, tol: 0, hint: a.map((x, i) => `${x}×${b[i]}`).join(' + ') + ` = ${v}` }; } },
      { name: 'ベクトルの長さ（ピタゴラス数）', make() { const [x, y, l] = pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 6, 10]]); return { q: `(${x}, ${y}) の長さは？`, a: l, tol: 0, hint: `√(${x * x}+${y * y}) = ${l}` }; } },
      { name: 'コサイン類似度', make() { const [a, b, v] = pick([[[3, 4], [4, 3], 0.96], [[1, 0], [0, 1], 0], [[3, 4], [6, 8], 1], [[3, 4], [-3, -4], -1], [[1, 1], [1, 0], 0.71]]); return { q: `a=(${a}), b=(${b}) のコサイン類似度は？（小数第2位）`, a: v, tol: 0.011, hint: `内積 ÷ (長さ×長さ)` }; } },
      { name: '全体を k 倍したときの相関', make() { const k = pick([2, 3, 0.5]); return { q: `片方のデータを全部 ${k} 倍しても、ZNCC（相関）は何倍になる？`, a: 1, tol: 0, hint: '長さで割るので変わらない（1倍）' }; } },
    ],
  });
  // ======================================================================
  F.push({
    id: 'stereo', name: '平行ステレオの奥行き', pack: 'cgarts-ip-expert', cat: 'd3', pattern: 'stereo', expr: 'Z = f · B / d',
    parts: [['f', '焦点距離（画素）', '正'], ['B', '基線長（2台のカメラの間隔）', '正'], ['d', '視差（左右の画像での位置のずれ）', '正、画素'], ['Z', '奥行き', 'Bと同じ単位']],
    plain: [
      '<b>この式が言っていること</b>：「近い物ほど左右の画像で大きくずれる」。ずれ（視差）が2倍なら距離は半分（反比例）。',
      '<b>なぜか</b>：透視投影の相似比をそのまま左右のカメラに当てはめると、ずれ d = fB/Z になる。',
      '<b>遠くほど苦手</b>：視差が1画素違うときの距離の差は約 Z²/(fB)。距離が2倍になると誤差は4倍。基線長や焦点距離を大きくすると改善する。',
    ],
    params: [{ k: 'f', label: 'f（画素）', min: 200, max: 2000, step: 100, v: 1000 }, { k: 'B', label: 'B（m）', min: 0.05, max: 0.5, step: 0.05, v: 0.1 }],
    draw(el, p) { el.appendChild(row(plot([{ f: (d) => (p.f * p.B) / d, label: 'Z = fB/d' }], 1, 60, 0, (p.f * p.B) / 2, { xl: '視差 d（画素）', yl: '奥行き Z (m)', dots: [{ x: 10, y: (p.f * p.B) / 10, label: `${r2((p.f * p.B) / 10)}m` }, { x: 20, y: (p.f * p.B) / 20, label: `${r2((p.f * p.B) / 20)}m` }] }))); },
    drills: [
      { name: 'Z を計算', make() { const f = pick([500, 800, 1000, 1200]), B = pick([0.1, 0.2, 0.3]), d = pick([10, 20, 40, 50]); return { q: `f=${f}画素、B=${B}m、視差 d=${d}画素 の点の奥行きは何m？`, a: r2((f * B) / d, 3), tol: 0.005, hint: `${f}×${B}÷${d}` }; } },
      { name: '視差を変える（f・B 固定）', make() { const k = pick([2, 3, 4, 0.5]); return { q: `視差が ${k} 倍になったら奥行きは何倍？（分数可）`, a: 1 / k, tol: 0.002, hint: '反比例' }; } },
      { name: '距離を変えたときの誤差', make() { const k = pick([2, 3]); return { q: `距離が ${k} 倍になると、視差1画素あたりの奥行き誤差は何倍？`, a: k * k, tol: 0, hint: `ΔZ ≈ Z²/(fB) → ${k}² 倍` }; } },
    ],
  });
  // ======================================================================
  // ===================== 統計（統計検定でも使う） =====================
  const phi = (z) => E(-z * z / 2) / Math.sqrt(2 * Math.PI);
  F.push({
    id: 'normal', name: '正規分布と標準化（68-95-99.7）', pack: 'common', cat: 'stat', expr: 'z = (x − μ) / σ 　、 P(|Z|≤1)≈0.68、P(|Z|≤2)≈0.95、P(|Z|≤3)≈0.997',
    parts: [['μ', '平均（山の中心）', ''], ['σ', '標準偏差（ばらつき）', '正'], ['z', '平均から σ 何個分離れているか', '単位なし']],
    plain: [
      '<b>標準化の意味</b>：「平均から何σ離れているか」に直す。平均50・σ10のテストで70点なら z = (70−50)/10 = 2。どんな正規分布も、z で見れば同じ形（標準正規分布）になる。',
      '<b>覚える割合</b>：平均±1σに約68%、±2σに約95%、±3σに約99.7%。両側5%の境目は ±1.96σ、片側5%の境目は 1.645σ。',
      '<b>片側の割合</b>：z>1 は (1−0.68)/2 ≈ 16%、z>2 は約2.5%（正確には2.3%）。',
      '<b>画像処理とのつながり</b>：ガウシアンフィルタの重みと同じ形。3σより外の重みはほぼ0なので、カーネルの半径は約3σあれば十分。',
    ],
    params: [{ k: 'k', label: '範囲 ±kσ', min: 0.5, max: 3, step: 0.1, v: 1 }, { k: 'mu', label: '平均 μ', min: -2, max: 2, step: 0.5, v: 0 }, { k: 's', label: 'σ', min: 0.5, max: 2, step: 0.1, v: 1 }],
    draw(el, p) {
      const f = (x) => phi((x - p.mu) / p.s) / p.s; let area = 0; for (let z = -p.k; z < p.k; z += 0.001) area += phi(z) * 0.001;
      el.appendChild(row(plot([{ f, label: `N(${p.mu}, ${p.s}²)` }], -6, 6, 0, 0.85, { fills: [{ a: p.mu - p.k * p.s, b: p.mu + p.k * p.s, f, color: '#3563e9' }], marks: [{ x: p.mu - p.k * p.s, label: '' }, { x: p.mu + p.k * p.s, label: `±${p.k}σ` }] })));
      el.appendChild(row(`<div class="vz-note" style="max-width:300px">μ±${p.k}σ に入る割合 ≈ <b>${(area * 100).toFixed(1)}%</b>（μ やσを変えても割合は同じ）</div>`));
    },
    drills: [
      { name: '標準化 z を計算', make() { const mu = pick([50, 60, 100, 170]), s = pick([5, 10, 15, 20]), k = pick([-2, -1, 1, 1.5, 2, 3]); return { q: `平均 ${mu}、標準偏差 ${s} のとき、x=${mu + k * s} の z は？`, a: k, tol: 0, hint: `(${mu + k * s}−${mu})÷${s} = ${k}` }; } },
      { name: '±kσ に入る割合（%）', make() { const [k, v] = pick([[1, 68], [2, 95], [3, 99.7]]); return { q: `正規分布で 平均±${k}σ に入る割合は約何%？`, a: v, tol: 0.6, hint: '68 - 95 - 99.7' }; } },
      { name: '片側の割合（%）', make() { const [k, v] = pick([[1, 16], [2, 2.5], [1.96, 2.5], [1.645, 5]]); return { q: `標準正規分布で Z > ${k} となる確率は約何%？`, a: v, tol: 0.6, hint: k === 1 ? '(100−68)÷2 = 16' : k === 2 ? '(100−95)÷2 ≈ 2.5' : k === 1.96 ? '両側5%の片方' : '片側5%の境目' }; } },
      { name: '平均・σを変えた逆算（x を答える）', make() { const mu = pick([50, 100]), s = pick([10, 15]), z = pick([1, 2, -1]); return { q: `平均 ${mu}、σ ${s}。z=${z} に当たる値 x は？`, a: mu + z * s, tol: 0, hint: `x = μ + zσ = ${mu} + ${z}×${s}` }; } },
    ],
  });
  F.push({
    id: 'binomial', name: '二項分布の平均と分散', pack: 'jss-pre1', cat: 'stat', expr: '平均 np 、 分散 np(1 − p) 、 標準偏差 √(np(1−p))',
    parts: [['n', '試行回数', '正の整数'], ['p', '1回あたりの成功確率', '0〜1']],
    plain: [
      '<b>平均 np</b>：100回コインを投げたら表は平均50回。成功確率 × 回数。',
      '<b>分散 np(1−p)</b>：1回分のばらつき p(1−p) が n 回分たまる。p=0.5 のとき最大（どちらになるか一番分からない）。p が0や1に近いとばらつきは小さい。',
      '<b>n を大きくすると</b>：分散は n 倍、標準偏差は √n 倍。割合（成功数/n）のばらつきは逆に √n 分の1 に小さくなる。',
      '<b>正規近似</b>：n が大きいと、平均 np・分散 np(1−p) の正規分布で近似できる。',
    ],
    params: [{ k: 'n', label: 'n', min: 5, max: 60, step: 1, v: 20 }, { k: 'p', label: 'p', min: 0.05, max: 0.95, step: 0.05, v: 0.3 }],
    draw(el, p) {
      const n = p.n, q = p.p, bars = []; let c = 1; for (let k = 0; k <= n; k++) { if (k > 0) c = (c * (n - k + 1)) / k; bars.push({ x: k, y: c * q ** k * (1 - q) ** (n - k), w: Math.max(2, 260 / (n + 1) - 1) }); }
      const mx = Math.max(...bars.map((b) => b.y)); el.appendChild(row(plot([{ f: (x) => phi((x - n * q) / Math.sqrt(n * q * (1 - q))) / Math.sqrt(n * q * (1 - q)), color: '#e33', dash: 1, label: '正規近似' }], -0.5, n + 0.5, 0, mx * 1.15, { bars, marks: [{ x: n * q, label: `np=${r2(n * q, 1)}` }], xl: '成功回数' })));
      el.appendChild(row(`<div class="vz-note" style="max-width:300px">平均 np = ${r2(n * q, 2)}、分散 np(1−p) = ${r2(n * q * (1 - q), 2)}、標準偏差 = ${r2(Math.sqrt(n * q * (1 - q)), 2)}</div>`));
    },
    drills: [
      { name: '平均 np', make() { const n = pick([10, 20, 50, 100, 200]), p = pick([0.1, 0.2, 0.3, 0.5]); return { q: `n=${n}, p=${p} の二項分布の平均は？`, a: r2(n * p, 3), tol: 0.001, hint: `${n}×${p}` }; } },
      { name: '分散 np(1−p)', make() { const n = pick([10, 20, 50, 100]), p = pick([0.1, 0.2, 0.5, 0.4]); return { q: `n=${n}, p=${p} の二項分布の分散は？`, a: r2(n * p * (1 - p), 3), tol: 0.001, hint: `${n}×${p}×${r2(1 - p)}` }; } },
      { name: 'n を変えたときの標準偏差', make() { const k = pick([4, 9, 16, 100]); return { q: `p は固定で n を ${k} 倍にすると、成功回数の標準偏差は何倍？`, a: Math.sqrt(k), tol: 0, hint: `分散が${k}倍 → 標準偏差は √${k}` }; } },
    ],
  });
  F.push({
    id: 'poisson', name: 'ポアソン分布', pack: 'jss-pre1', cat: 'stat', expr: 'P(X = k) = e^{−λ} λᵏ / k! 　、 平均 = 分散 = λ',
    parts: [['λ', '単位時間あたりの平均回数', '正'], ['k', '起きた回数', '0, 1, 2, …']],
    plain: [
      '<b>何を表すか</b>：めったに起きないことが、一定時間に何回起きるか（1時間に来る客の数、1枚の画像の欠陥の数、光子の数）。',
      '<b>平均と分散が同じ λ</b>：だから標準偏差は √λ。画像センサの光子ショットノイズで、光が4倍になると信号は4倍・ノイズは2倍 → SN比は2倍になるのはこのため。',
      '<b>0回の確率</b>：P(0) = e^{−λ}。λ=1 で約0.37、λ=2 で約0.14。',
      '<b>λ が大きいと</b>：平均 λ・分散 λ の正規分布に近づく。',
    ],
    params: [{ k: 'l', label: 'λ', min: 0.5, max: 15, step: 0.5, v: 3 }],
    draw(el, p) { const bars = []; let pk = E(-p.l); for (let k = 0; k <= 25; k++) { if (k > 0) pk = (pk * p.l) / k; bars.push({ x: k, y: pk, w: 8 }); } el.appendChild(row(plot([], -0.5, 25.5, 0, Math.max(...bars.map((b) => b.y)) * 1.15, { bars, marks: [{ x: p.l, label: `平均=分散=${p.l}` }], xl: '回数 k' }))); },
    drills: [
      { name: '0回の確率 e^{−λ}', make() { const [l, v] = pick([[1, 0.37], [2, 0.14], [3, 0.05], [0.5, 0.61]]); return { q: `λ=${l} のポアソン分布で、1回も起きない確率は？（小数第2位）`, a: v, tol: 0.011, hint: `e^(−${l}) ≈ ${v}` }; } },
      { name: '標準偏差 √λ', make() { const l = pick([4, 9, 16, 25, 100]); return { q: `λ=${l} のポアソン分布の標準偏差は？`, a: Math.sqrt(l), tol: 0, hint: `分散 ${l} → √${l}` }; } },
      { name: '光量を変えたときのSN比', make() { const k = pick([4, 9, 16]); return { q: `光子の数（平均）を ${k} 倍にすると、SN比（平均/標準偏差）は何倍？`, a: Math.sqrt(k), tol: 0, hint: `λ/√λ = √λ → √${k}` }; } },
    ],
  });
  F.push({
    id: 'variance', name: '期待値と分散の性質', pack: 'jss-pre1', cat: 'stat', expr: 'E[aX+b] = aE[X]+b 、 V[aX+b] = a²V[X] 、 独立なら V[X±Y] = V[X]+V[Y]',
    parts: [['E', '期待値（平均）', ''], ['V', '分散（ばらつきの2乗の平均）', '0以上'], ['a, b', '定数', '']],
    plain: [
      '<b>足し算 b はばらつきを変えない</b>：全員に10点足しても平均は10上がるが、ばらつきは同じ。だから V[X+b] = V[X]。',
      '<b>a 倍は分散を a² 倍</b>：分散は「差の2乗」なので、差が a 倍になると2乗で a² 倍。標準偏差は |a| 倍。',
      '<b>引き算でも分散は足す</b>：独立な X と Y では V[X−Y] = V[X] + V[Y]。差を取ってもばらつきは打ち消し合わず、増える（よくある間違い）。',
      '<b>平均の分散</b>：独立な n 個の平均は V/n（標準誤差は σ/√n）。',
    ],
    params: [{ k: 'a', label: 'a（倍率）', min: -3, max: 3, step: 0.5, v: 2 }, { k: 'b', label: 'b（足す数）', min: -3, max: 3, step: 0.5, v: 1 }],
    draw(el, p) { const f0 = (x) => phi(x), a = p.a || 0.01, f1 = (x) => phi((x - p.b) / Math.abs(a)) / Math.abs(a); el.appendChild(row(plot([{ f: f0, label: 'X（平均0, 分散1）' }, { f: f1, color: '#e33', label: `${p.a}X+${p.b}（平均${p.b}, 分散${r2(p.a * p.a, 2)}）` }], -8, 8, 0, 0.45))); },
    drills: [
      { name: 'V[aX+b]', make() { const a = pick([2, 3, -2, 0.5, 10]), b = pick([1, 5, -3, 100]), v = pick([1, 2, 4, 9]); return { q: `V[X]=${v} のとき V[${a}X ${b >= 0 ? '+' : '−'} ${Math.abs(b)}] は？`, a: a * a * v, tol: 0.001, hint: `${a}² × ${v}（b は関係ない）` }; } },
      { name: 'E[aX+b]', make() { const a = pick([2, 3, -2]), b = pick([1, 5, -3]), m = pick([0, 2, 10]); return { q: `E[X]=${m} のとき E[${a}X ${b >= 0 ? '+' : '−'} ${Math.abs(b)}] は？`, a: a * m + b, tol: 0, hint: `${a}×${m} + (${b})` }; } },
      { name: '独立な X−Y の分散', make() { const vx = pick([1, 2, 4, 9]), vy = pick([1, 3, 4, 16]); return { q: `独立で V[X]=${vx}、V[Y]=${vy} のとき V[X − Y] は？`, a: vx + vy, tol: 0, hint: `引き算でも足す：${vx}+${vy}` }; } },
      { name: '標準偏差の倍率', make() { const a = pick([-3, -2, 2, 5]); return { q: `X を ${a}X にすると、標準偏差は何倍？`, a: Math.abs(a), tol: 0, hint: `|${a}|` }; } },
    ],
  });
  F.push({
    id: 'stderr', name: '標本平均の標準誤差 σ/√n', pack: 'common', cat: 'stat', expr: 'SE = σ / √n',
    parts: [['σ', '1個のデータの標準偏差', '正'], ['n', 'データの個数', '正の整数']],
    plain: [
      '<b>この式が言っていること</b>：「たくさん集めて平均すると、平均値のばらつきは √n 分の1 に小さくなる」。',
      '<b>精度を2倍にするには4倍のデータ</b>：√n なので、誤差を半分にするには n を4倍、1/10 にするには100倍。',
      '<b>画像処理では</b>：同じ場面を n 枚撮って平均すると、ノイズの標準偏差は 1/√n になる（加算平均によるノイズ低減）。',
    ],
    params: [{ k: 'n', label: 'n（平均する個数）', min: 1, max: 64, step: 1, v: 4 }],
    draw(el, p) {
      const f1 = (x) => phi(x), fn = (x) => phi(x * Math.sqrt(p.n)) * Math.sqrt(p.n); el.appendChild(row(plot([{ f: f1, label: '1個のデータ' }, { f: fn, color: '#e33', label: `${p.n}個の平均` }], -4, 4, 0, Math.min(3.3, 0.4 * Math.sqrt(p.n)) * 1.1)));
      const base = H().scene(64); let acc = IP.img(64, 64); for (let i = 0; i < p.n; i++) { const nz = IP.addGauss(base, 40); acc = IP.map(acc, (v, j) => v + nz.d[j] / p.n); }
      el.appendChild(row(cap(img(IP.addGauss(base, 40), 90), 'ノイズ1枚'), cap(img(acc, 90), `${p.n}枚の平均（ノイズ 1/√${p.n}）`)));
    },
    drills: [
      { name: 'SE を計算', make() { const s = pick([10, 20, 30, 6]), n = pick([4, 9, 16, 25, 100]); return { q: `σ=${s}、n=${n} の標本平均の標準誤差は？`, a: r2(s / Math.sqrt(n), 3), tol: 0.002, hint: `${s} ÷ √${n} = ${s} ÷ ${Math.sqrt(n)}` }; } },
      { name: '誤差を 1/k にするのに必要な n の倍率', make() { const k = pick([2, 3, 10]); return { q: `標準誤差を 1/${k} にするには n を何倍にする？`, a: k * k, tol: 0, hint: `√n が ${k} 倍 → n は ${k}² 倍` }; } },
      { name: 'n 枚平均したときのノイズ', make() { const n = pick([4, 16, 64, 100]); return { q: `同じ画像を ${n} 枚撮って平均すると、ノイズの標準偏差は何倍？（分数可）`, a: 1 / Math.sqrt(n), tol: 0.002, hint: `1/√${n}` }; } },
    ],
  });
  F.push({
    id: 'exponential', name: '指数分布（待ち時間）', pack: 'jss-pre1', cat: 'stat', expr: 'f(t) = λ e^{−λt} 、 平均 1/λ 、 P(T > t) = e^{−λt}',
    parts: [['λ', '単位時間あたりの発生率', '正'], ['t', '待ち時間', '0以上']],
    plain: [
      '<b>何を表すか</b>：次の出来事が起きるまでの待ち時間（ポアソン分布で数える出来事の間隔）。',
      '<b>平均は 1/λ</b>：1時間に平均2回なら、平均の間隔は0.5時間。分散は 1/λ²。',
      '<b>t より長く待つ確率 e^{−λt}</b>：平均の時間（t=1/λ）を待っても来ない確率は e^{−1} ≈ 0.37。',
      '<b>記憶がない</b>：すでに10分待ったかどうかに関係なく、ここからさらに待つ時間の分布は同じ。',
    ],
    params: [{ k: 'l', label: 'λ', min: 0.2, max: 3, step: 0.1, v: 1 }, { k: 't', label: 't', min: 0, max: 5, step: 0.1, v: 1 }],
    draw(el, p) { const f = (t) => (t < 0 ? 0 : p.l * E(-p.l * t)); el.appendChild(row(plot([{ f, label: `λ=${p.l}` }], 0, 6, 0, p.l * 1.1, { fills: [{ a: p.t, b: 6, f, color: '#e33' }], marks: [{ x: 1 / p.l, label: '平均1/λ', color: '#3563e9' }, { x: p.t, label: `P(T>t)=${E(-p.l * p.t).toFixed(2)}` }], xl: 't' }))); },
    drills: [
      { name: '平均の待ち時間 1/λ', make() { const l = pick([2, 4, 5, 0.5, 0.25]); return { q: `λ=${l}（1分あたり）の指数分布の平均は何分？`, a: 1 / l, tol: 0.001, hint: `1/${l}` }; } },
      { name: 'P(T>t) = e^{−λt}', make() { const [l, t, v] = pick([[1, 1, 0.37], [2, 1, 0.14], [0.5, 2, 0.37], [1, 2, 0.14], [1, 0, 1]]); return { q: `λ=${l} のとき、t=${t} より長く待つ確率は？（小数第2位）`, a: v, tol: 0.011, hint: `e^(−${l}×${t}) = e^(−${l * t}) ≈ ${v}` }; } },
      { name: '分散 1/λ²', make() { const l = pick([2, 0.5, 4]); return { q: `λ=${l} の指数分布の分散は？`, a: 1 / (l * l), tol: 0.001, hint: `1/${l}²` }; } },
    ],
  });

  // 分野ラベル
  const SECT = { common: '共通（画像処理・統計の両方で使う）', 'cgarts-ip-expert': '画像処理エンジニア検定', 'jss-pre1': '統計検定 準1級' };
  return { list: F, map: Object.fromEntries(F.map((f) => [f.id, f])), SECT };
})();
