// Priebeh hry: skóre po každom zápise a graf k nemu.
import { MEEPLE } from './icons.js';

/** [{ hráč: body }] od začiatku hry po posledný zápis, prvý prvok sú nuly. */
export function timeline(game) {
  const steps = [Object.fromEntries(game.players.map((p) => [p.id, 0]))];
  for (const e of game.entries) {
    const next = { ...steps.at(-1) };
    for (const id of Object.keys(next)) next[id] += e.pts[id] ?? 0;
    steps.push(next);
  }
  return steps;
}

export const PLOT = { w: 340, h: 170, left: 30, right: 22, top: 10, bottom: 10 };
export const plotX = (i, n) => PLOT.left + (i / n) * (PLOT.w - PLOT.left - PLOT.right);

export function chart(game) {
  const steps = timeline(game);
  const n = steps.length - 1;
  const all = steps.flatMap((s) => Object.values(s));
  const min = Math.min(0, ...all);
  const max = Math.max(1, ...all);
  const gap = [5, 10, 20, 25, 50, 100, 200, 500].find((g) => (max - min) / g <= 4) ?? 1000;
  const low = Math.floor(min / gap) * gap;
  const high = Math.ceil(max / gap) * gap;
  const y = (v) => PLOT.top + ((high - v) / (high - low)) * (PLOT.h - PLOT.top - PLOT.bottom);
  const x = (i) => plotX(i, n);

  const ticks = [];
  for (let v = low; v <= high; v += gap) ticks.push(v);
  const finalAt = game.entries.findIndex((e) => e.final);
  const path = (id) => steps.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(s[id]).toFixed(1)}`).join('');

  // Figúrky na konci čiar nech sa neprekrývajú, ani keď je výsledok tesný.
  const ends = game.players.map((p) => ({ p, y: y(steps[n][p.id]) })).sort((a, b) => a.y - b.y);
  ends.forEach((e, i) => { if (i) e.y = Math.max(e.y, ends[i - 1].y + 13); });
  const over = ends.at(-1).y - (PLOT.h - 7);
  if (over > 0) for (let i = ends.length - 1, limit = PLOT.h - 7; i >= 0; i--, limit -= 13) ends[i].y = Math.min(ends[i].y, limit);

  return `
    <svg class="chart" viewBox="0 0 ${PLOT.w} ${PLOT.h}" aria-hidden="true" data-n="${n}">
      ${ticks.map((v) => `<path class="grid" d="M${PLOT.left} ${y(v)}H${PLOT.w - PLOT.right}"/><text x="${PLOT.left - 6}" y="${y(v) + 4}">${String(v).replace('-', '−')}</text>`).join('')}
      ${finalAt > 0 ? `<path class="final" d="M${x(finalAt)} ${PLOT.top}V${PLOT.h - PLOT.bottom}"/>` : ''}
      ${game.players.map((p) => `<path class="case" d="${path(p.id)}"/><path class="line-p" d="${path(p.id)}" stroke="var(--${p.color})"/>`).join('')}
      <path class="cursor" d="M0 ${PLOT.top}V${PLOT.h - PLOT.bottom}" style="transform:translateX(${x(n)}px)"/>
      ${ends.map(({ p, y: at }) => `<path transform="translate(${PLOT.w - PLOT.right + 4} ${at - 7}) scale(.14)" d="${MEEPLE}" fill="var(--${p.color})" stroke="#1f2b1d" stroke-width="7"/>`).join('')}
    </svg>`;
}
