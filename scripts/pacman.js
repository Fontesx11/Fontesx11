// node pacman.js contrib.json <pasta>  -> pacman-light.svg e pacman-dark.svg
// Sem dependencias: simula o jogo sobre o grafico de contribuicoes e grava como SVG animado.
const fs = require('fs');
const [src, out] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(src)).data;
const cal = (data.user || data.viewer).contributionsCollection.contributionCalendar;
const LV = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const W = cal.weeks.length, H = 7, P = 15, X0 = 30, Y0 = 34, TICK = 0.13, REST = 14;
const cells = cal.weeks.flatMap((w, x) => w.contributionDays.map(d => ({ x, y: new Date(d.date + 'T00:00Z').getUTCDay(), l: LV[d.contributionLevel], date: d.date })));
const id = (x, y) => y * W + x, food = new Map(cells.filter(c => c.l).map(c => [id(c.x, c.y), c]));
const near = ([x, y]) => [[x + 1, y], [x, y + 1], [x, y - 1], [x - 1, y]].filter(([a, b]) => a >= 0 && b >= 0 && a < W && b < H);
const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

// Simulacao
let pac = [0, 3], power = 0;
const home = [W >> 1, 3], path = [pac], eaten = new Map(), scared = [];
const ghosts = [[W - 1, 0], [W - 1, 6], [W - 8, 0], [W - 8, 6]].map((p, i) => ({ p, lag: 3 + i * 4, tr: [p], dead: [] }));
const bfs = (from, block) => {
  const prev = new Map([[id(...from), null]]), q = [from];
  for (const c of q) {
    if (food.has(id(...c))) { let k = c; while (prev.get(id(...k)) && prev.get(id(...k)) !== from) k = prev.get(id(...k)); return k; }
    for (const n of near(c)) if (!prev.has(id(...n)) && !block(n)) { prev.set(id(...n), c); q.push(n); }
  }
  return null;
};
food.delete(id(...pac)) && eaten.set(id(...pac), 0);
for (let t = 1; food.size && t < 2000; t++) {
  const danger = n => !power && ghosts.some(g => dist(g.p, n) <= 1);
  const safe = near(pac).sort((a, b) => Math.min(...ghosts.map(g => dist(g.p, b))) - Math.min(...ghosts.map(g => dist(g.p, a))));
  // com poder, vai atras do fantasma mais perto (cada um so e comido uma vez por poder)
  const prey = power > 1 ? ghosts.filter(g => dist(g.p, pac) <= Math.min(7, power) && !g.dead.some(d => t - d < 22)).sort((a, b) => dist(a.p, pac) - dist(b.p, pac))[0] : null;
  pac = prey ? near(pac).sort((a, b) => dist(a, prey.p) - dist(b, prey.p))[0] : bfs(pac, danger) || safe[0];
  path.push(pac);
  const k = id(...pac), c = food.get(k);
  if (power) power--;
  if (c) { food.delete(k); eaten.set(k, t); if (c.l === 4) power = 22; }
  scared.push(power > 0);
  for (const g of ghosts) {
    if (power && dist(g.p, pac) === 0) { g.p = home; g.dead.push(t); }
    else if (power ? t % 2 : t % 4) { // mais lentos que o Pac-Man; com medo, mais ainda
      const goal = path[Math.max(0, t - g.lag)];
      const ops = near(g.p).filter(n => dist(n, pac) > (power ? 0 : 1) && !ghosts.some(o => o !== g && dist(o.p, n) === 0));
      ops.sort((a, b) => power ? dist(b, pac) - dist(a, pac) : dist(a, goal) - dist(b, goal));
      if (ops[0]) g.p = ops[0];
    }
    g.tr.push(g.p);
  }
}
const N = path.length - 1, T = N + REST, DUR = (T * TICK).toFixed(2) + 's', f = t => +(t / T).toFixed(4);
const px = x => X0 + x * P + P / 2, py = y => Y0 + y * P + P / 2;
const A = (attr, vals, times, extra = '') => `<animate attributeName="${attr}" dur="${DUR}" repeatCount="indefinite" values="${vals.join(';')}" keyTimes="${times.join(';')}"${extra}/>`;
const flips = arr => { const v = [arr[0] ? 1 : 0], k = [0]; arr.forEach((s, i) => { const n = s ? 1 : 0; if (n !== v[v.length - 1]) { v.push(n); k.push(f(i + 1)); } }); if (v[v.length - 1]) { v.push(0); k.push(f(N + 1)); } return [v, k]; };

const THEME = {
  light: { lv: ['#eff2f5', '#aceebb', '#4ac26b', '#2da44e', '#116329'], ink: '#59636e', pac: '#f5b800', edge: '#9a6700', fear: '#0969da' },
  dark: { lv: ['#151b23', '#033a16', '#196c2e', '#2ea043', '#56d364'], ink: '#9198a1', pac: '#ffd93b', edge: 'none', fear: '#388bfd' },
  arcade: { ink: '#ffb8ae', pac: '#ffe600', edge: 'none', fear: '#2121ff' },
};
const GC = ['#ff3b30', '#ff9ecf', '#22c7e6', '#ff9f2e'];
function svg(name) {
  const th = THEME[name], arc = name === 'arcade', VW = X0 * 2 + W * P, VH = Y0 + H * P + 24;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Pac-Man eats a year of GitHub contributions while four ghosts chase him">`;
  if (arc) s += `<rect width="${VW}" height="${VH}" rx="10" fill="#000"/><g fill="none" stroke="#2a3cff" stroke-width="2"><rect x="${X0 - 14}" y="${Y0 - 9}" width="${W * P + 28}" height="${H * P + 18}" rx="9"/><rect x="${X0 - 9}" y="${Y0 - 4}" width="${W * P + 18}" height="${H * P + 8}" rx="5"/></g>`;
  // meses
  let last = -9;
  cal.weeks.forEach((w, x) => { const d = new Date(w.contributionDays[0].date + 'T00:00Z'); if (d.getUTCDate() <= 7 && x - last > 2 && x < W - 1) { last = x; s += `<text x="${X0 + x * P}" y="18" fill="${th.ink}" font-size="12" font-family="${arc ? 'ui-monospace,Menlo,Consolas,monospace' : '-apple-system,Segoe UI,Helvetica,Arial,sans-serif'}">${d.toLocaleString('en', { month: 'short', timeZone: 'UTC' })}</text>`; } });
  for (const c of cells) {
    const t = eaten.get(id(c.x, c.y)), cx = px(c.x), cy = py(c.y);
    if (!arc) s += `<rect x="${cx - 5.5}" y="${cy - 5.5}" width="11" height="11" rx="2.5" fill="${th.lv[0]}"/>`;
    if (!c.l) continue;
    const gone = t ? A('opacity', [1, 0, 1], [0, f(t), f(T - 3)], ' calcMode="discrete"') : '';
    s += arc ? `<circle cx="${cx}" cy="${cy}" r="${[0, 1.6, 2.3, 3.1, 5.2][c.l]}" fill="#ffb8ae">${gone}</circle>`
             : `<rect x="${cx - 5.5}" y="${cy - 5.5}" width="11" height="11" rx="2.5" fill="${th.lv[c.l]}">${gone}</rect>`;
  }
  const [sv, sk] = flips(scared), inv = sv.map(v => 1 - v), D = ' calcMode="discrete"';
  ghosts.forEach((g, i) => {
    const pts = [...g.tr, g.p], ks = [...g.tr.map((_, t) => f(t)), 1];
    const body = 'M-7 7V-1A7 7 0 0 1 7 -1V7L4.7 4.8 2.3 7 0 4.8 -2.3 7 -4.7 4.8Z';
    s += `<g><animateTransform attributeName="transform" type="translate" dur="${DUR}" repeatCount="indefinite" values="${pts.map(p => px(p[0]) + ' ' + py(p[1])).join(';')}" keyTimes="${ks.join(';')}"/>` +
      `<g><path d="${body}" fill="${GC[i]}"/><g fill="#fff"><circle cx="-2.7" cy="-1.5" r="2.1"/><circle cx="2.7" cy="-1.5" r="2.1"/></g><g fill="#1b1f9c"><circle cx="-2.2" cy="-1.3" r="1.1"/><circle cx="3.2" cy="-1.3" r="1.1"/></g>${A('opacity', inv, sk, D)}</g>` +
      `<g opacity="0"><path d="${body}" fill="${th.fear}"/><g fill="#fff"><circle cx="-2.5" cy="-1.5" r="1.1"/><circle cx="2.5" cy="-1.5" r="1.1"/></g><path d="M-4 3l1.6-1.5L-.8 3 .8 1.5 2.4 3 4 1.5" fill="none" stroke="#fff"/>${A('opacity', sv, sk, D)}</g></g>`;
  });
  const m = a => { const r = a * Math.PI / 180, c = (8 * Math.cos(r)).toFixed(2), d = (8 * Math.sin(r)).toFixed(2); return `M0 0L${c} ${-d}A8 8 0 1 0 ${c} ${d}Z`; };
  s += `<g><animateMotion dur="${DUR}" repeatCount="indefinite" rotate="auto" calcMode="linear" keyPoints="0;1;1" keyTimes="0;${f(N)};1" path="M${path.map(p => px(p[0]) + ' ' + py(p[1])).join('L')}"/><path d="${m(38)}" fill="${th.pac}" stroke="${th.edge}" stroke-width="1"><animate attributeName="d" dur="0.28s" repeatCount="indefinite" values="${m(38)};${m(3)};${m(38)}"/></path></g>`;
  return s + '</svg>';
}
for (const n of ['light', 'dark']) fs.writeFileSync(`${out}/pacman-${n}.svg`, svg(n));
// Conferencia da simulacao
const bad = path.slice(1).filter((p, i) => dist(p, path[i]) !== 1).length;
const hits = path.filter((p, t) => t && !scared[t - 1] && ghosts.some(g => dist(g.tr[t], p) === 0)).length;
console.log({ passos: N, duracao: DUR, comidos: eaten.size, ativos: cells.filter(c => c.l).length, sobrou: food.size, saltos: bad, colisoesSemPoder: hits, fantasmasComidos: ghosts.map(g => g.dead.length), ticksPoder: scared.filter(Boolean).length });
