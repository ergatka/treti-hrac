import { totalsOf, winnersOf, breakdown, EXPANSIONS, kindList } from './scoring.js';

/** Hráč sa medzi hrami (a zariadeniami) spája podľa mena bez ohľadu na veľkosť písmen. */
export const nameKey = (name) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('sk');

export function computeStats(games) {
  const done = games.filter((g) => g.endedAt).sort((a, b) => a.endedAt - b.endedAt);
  const players = new Map();
  const expansions = new Map(EXPANSIONS.map((e) => [e.id, { ...e, games: 0, points: 0, seats: 0, wins: new Map() }]));
  let baseOnly = 0;
  let streak = null; // kto vyhral posledné hry po sebe

  for (const g of done) {
    const totals = totalsOf(g);
    const winners = winnersOf(g);
    const rows = breakdown(g);
    if (!g.expansions.some((id) => expansions.get(id)?.no)) baseOnly++;
    if (winners.length !== 1) streak = null;
    else {
      const key = nameKey(winners[0].name);
      streak = { key, name: winners[0].name, count: streak?.key === key ? streak.count + 1 : 1 };
    }

    for (const p of g.players) {
      const key = nameKey(p.name);
      const s = players.get(key) ?? { key, games: 0, wins: 0, ties: 0, points: 0, best: -Infinity, kinds: {} };
      s.name = p.name; // posledný použitý zápis a farba
      s.color = p.color;
      s.games++;
      s.points += totals[p.id];
      s.best = Math.max(s.best, totals[p.id]);
      if (winners.includes(p)) winners.length === 1 ? s.wins++ : s.ties++;
      for (const r of rows) s.kinds[r.kind] = (s.kinds[r.kind] ?? 0) + (r.pts[p.id] ?? 0);
      players.set(key, s);
    }
    for (const id of g.expansions) {
      const e = expansions.get(id);
      if (!e) continue;
      e.games++;
      for (const p of g.players) { e.points += totals[p.id]; e.seats++; }
      if (winners.length === 1) {
        const key = nameKey(winners[0].name);
        e.wins.set(key, (e.wins.get(key) ?? 0) + 1);
      }
    }
  }

  const list = [...players.values()]
    .map((s) => ({ ...s, average: s.points / s.games }))
    .sort((a, b) => b.wins - a.wins || b.average - a.average);

  return {
    count: done.length,
    streak,
    records: records(done),
    baseOnly,
    players: list,
    kinds: kindList.filter((k) => list.some((p) => p.kinds[k.id])).map((k) => ({
      id: k.id, name: k.name, average: Object.fromEntries(list.map((p) => [p.key, (p.kinds[k.id] ?? 0) / p.games])),
    })),
    expansions: [...expansions.values()].filter((e) => e.games).map((e) => ({ ...e, average: e.points / e.seats }))
      .sort((a, b) => b.games - a.games || (a.no ?? 0) - (b.no ?? 0)),
  };
}

/** Najvyššie skóre, najhodnotnejší zápis, najtesnejšia a najjasnejšia výhra. */
function records(games) {
  const best = {};
  const keep = (id, value, data) => { if (!best[id] || value > best[id].value) best[id] = { value, ...data }; };
  for (const g of games) {
    const totals = totalsOf(g);
    for (const p of g.players) keep('score', totals[p.id], { gameId: g.id, player: p });
    for (const e of g.entries) for (const p of g.players) if (e.pts[p.id] > 0) keep('entry', e.pts[p.id], { gameId: g.id, player: p, text: e.text });
    const [first, second] = [...g.players].sort((a, b) => totals[b.id] - totals[a.id]);
    const lead = totals[first.id] - totals[second.id];
    if (lead > 0) {
      keep('close', -lead, { gameId: g.id, player: first, lead });
      keep('clear', lead, { gameId: g.id, player: first, lead });
    }
  }
  return best;
}
