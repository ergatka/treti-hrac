import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { kindById, evaluate, makeContext, totalsOf, winnersOf, breakdown, missingFinal, finalSteps, nextStep, END, EXPANSIONS, KINDS, plural } from '../js/scoring.js';
import { computeStats } from '../js/stats.js';
import { timeline } from '../js/progress.js';
import { parseImport, exportData, mergeGames } from '../js/store.js';
import { guide } from '../js/guide.js';

const ALL = EXPANSIONS.map((e) => e.id);
const game = (over = {}) => ({
  id: 'g', startedAt: 1, endedAt: null, phase: 'play', expansions: ALL,
  players: [{ id: 'a', name: 'Anna', color: 'blue' }, { id: 'b', name: 'Boris', color: 'red' }], entries: [], ...over,
});
const play = makeContext(game());
const final = makeContext(game({ phase: 'final' }));
const run = (id, v, ctx = play) => {
  const kind = kindById(id);
  return evaluate(kind, { ...kind.init(ctx), ...v }, ctx);
};
const pts = (...a) => run(...a).pts;

test('cesta, hostinec a mosty', () => {
  assert.deepEqual(pts('cesta', { n: 5, who: ['a'] }), { a: 5 });
  assert.deepEqual(pts('cesta', { n: 3, inn: true, who: ['a'] }), { a: 6 }); // príklad z pravidiel
  assert.deepEqual(pts('cesta', { n: 3, bridges: 1, who: ['a'] }), { a: 6 }); // príklad z pravidiel
  assert.deepEqual(pts('cesta', { n: 7, bridges: 2, who: ['a', 'b'] }), { a: 13, b: 13 }); // príklad z pravidiel
  assert.deepEqual(pts('cesta', { n: 5, bridges: 2, who: ['a'] }, final), { a: 7 });
});

test('mesto, erby a katedrála', () => {
  assert.deepEqual(pts('mesto', { n: 4, shields: 1, who: ['a', 'b'] }), { a: 10, b: 10 });
  assert.deepEqual(pts('mesto', { n: 6, shields: 1, cathedral: true, who: ['a'] }), { a: 21 }); // príklad z pravidiel
  assert.deepEqual(pts('mesto', { n: 4, shields: 1, who: ['a'] }, final), { a: 5 });
});

test('nedokončený hostinec a katedrála sa bodujú ako obyčajné, prepínač sa v závere neponúka', () => {
  for (const id of ['cesta', 'mesto']) assert.ok(!kindById(id).fields(final).some((f) => ['inn', 'cathedral'].includes(f.k)));
});

test('kláštor, opát a vinice', () => {
  assert.deepEqual(pts('klastor', { vines: 2, who: ['a'] }), { a: 15 }); // príklad z pravidiel
  assert.deepEqual(pts('opat', { n: 6, who: ['a'] }), { a: 6 }); // príklad z pravidiel
  assert.deepEqual(pts('opat', { n: 6, vines: 1, who: ['a'] }), { a: 9 });
  assert.deepEqual(pts('klastor', { n: 4, who: ['a'] }, final), { a: 4 });
  assert.ok(!kindById('klastor').fields(final).some((f) => f.k === 'vines'));
});

test('lúka, prasiatko a tovar', () => {
  assert.deepEqual(pts('luka', { n: 3, who: ['a', 'b'] }, final), { a: 9, b: 9 }); // príklad z pravidiel
  assert.deepEqual(pts('prasiatko', { cities: { a: 1, b: 2 } }), { a: 3, b: 6 });
  assert.deepEqual(pts('tovar', { sliepky: ['a'], obilie: ['a', 'b'], latka: ['b'] }, final), { a: 20, b: 20 }); // príklad z pravidiel
});

test('víla pridá 3 body aj hráčovi, ktorý inak neboduje', () => {
  assert.deepEqual(pts('cesta', { n: 4, who: ['a'], fairy: 'b' }), { a: 4, b: 3 });
  assert.deepEqual(pts('luka', { n: 1, who: ['a'], fairy: 'a' }, final), { a: 6 });
});

test('strážcovia na vežiach', () => {
  assert.deepEqual(pts('straz', { n: 6, guards: { a: 2, b: 1 } }), { a: 12, b: 6 }); // príklad z pravidiel
  assert.deepEqual(pts('straz', { n: 6, stolen: 3, guards: { a: 1 } }), { a: 9 });
  assert.deepEqual(pts('straz', { mode: 'zlozeny', one: 'b', guards: { a: 2 } }), { b: 2 });
  assert.deepEqual(pts('straz', { stolen: 4, guards: { a: 2 } }, final), { a: 18 });
});

test('sochy, obrana, panna a stodola', () => {
  assert.deepEqual(pts('sochy', { n: 4, emblems: { a: 1, b: 2 } }, final), { a: 12, b: 24 }); // príklad z pravidiel
  assert.deepEqual(pts('obrana', { meeples: { a: 4, b: 2 } }), { a: 12, b: 6 }); // príklad z pravidiel
  assert.deepEqual(pts('panna', { n: 5, one: 'a' }), { a: 5 }); // príklad z pravidiel
  assert.deepEqual(pts('stodola', { n: 4, one: 'b' }), { b: 4 }); // príklad z pravidiel
});

test('stádo a husi', () => {
  assert.deepEqual(pts('ovce', { n: 4, who: ['a'] }), { a: 4 }); // príklad z pravidiel
  assert.deepEqual(pts('ovce', { n: 5, geese: 2, who: ['a', 'b'], active: 'a' }), { a: 7, b: 5 }); // príklad z pravidiel
  assert.deepEqual(pts('ovce', { n: 5, geese: 2, who: ['b'] }), { b: 7 });
  assert.equal(run('ovce', { n: 5, geese: 2, who: ['a', 'b'] }).ok, false);
});

test('cirkus, akrobati a principálka', () => {
  assert.deepEqual(pts('cirkus', { show: 'noze', meeples: { a: 2, b: 1 } }), { a: 8, b: 4 }); // príklad z pravidiel
  assert.deepEqual(pts('akrobati', { meeples: { a: 2, b: 1 } }), { a: 10, b: 5 }); // príklad z pravidiel
  assert.deepEqual(pts('principal', { n: 2, one: 'a' }), { a: 4 }); // príklad z pravidiel
  assert.deepEqual(pts('rucne', { n: -4, who: ['a'] }), { a: -4 });
});

test('ponúka sa len to, čo patrí k zvoleným rozšíreniam', () => {
  const ids = (expansions, phase) => { const c = makeContext(game({ expansions, phase })); return KINDS.filter((k) => k.when(c)).map((k) => k.id).join(); };
  assert.equal(ids([], 'play'), 'cesta,mesto,klastor,rucne');
  assert.equal(ids([], 'final'), 'cesta,mesto,klastor,luka,rucne');
  assert.equal(ids([11, 12, 5], 'play'), 'cesta,mesto,klastor,opat,rucne');
  assert.equal(ids([8], 'play'), 'cesta,mesto,klastor,panna,stodola,rucne');
  assert.equal(ids([6, 7], 'final'), 'cesta,mesto,klastor,luka,sochy,obrana,rucne');
});

test('zápisy podľa starších pravidiel ostávajú v súčtoch aj štatistike', () => {
  const g = game({ endedAt: 5, entries: [{ kind: 'katapult', pts: { a: 5 } }, { kind: 'cesta', pts: { b: 3 } }] });
  assert.deepEqual(breakdown(g).map((r) => r.name), ['Cesta', 'Katapult']);
  assert.ok(computeStats([g]).kinds.some((k) => k.name === 'Katapult'));
});

test('prázdny formulár sa nikdy nedá uložiť', () => {
  for (const ctx of [play, final]) for (const k of KINDS.filter((x) => x.when(ctx))) {
    assert.equal(evaluate(k, k.init(ctx), ctx).ok, false, k.id);
  }
});

test('súčty, víťaz a štatistika', () => {
  const g1 = game({ id: '1', endedAt: 10, expansions: [1], entries: [{ kind: 'cesta', pts: { a: 10, b: 4 } }] });
  const g2 = game({ id: '2', endedAt: 20, expansions: [11, 12], entries: [{ kind: 'mesto', pts: { a: 6, b: 6 } }],
    players: [{ id: 'a', name: ' anna', color: 'red' }, { id: 'b', name: 'Boris', color: 'blue' }] });
  assert.deepEqual(totalsOf(g1), { a: 10, b: 4 });
  assert.equal(winnersOf(g2).length, 2);
  const s = computeStats([g1, g2, game()]);
  assert.equal(s.count, 2);
  assert.equal(s.baseOnly, 1);
  assert.deepEqual([s.players[0].games, s.players[0].wins, s.players[0].ties, s.players[0].average], [2, 1, 1, 8]);
  assert.equal(s.expansions.find((e) => e.id === 1).average, 7);
});

test('pripomenutie nezapísaných bodov v závere', () => {
  const g = game({ expansions: [2, 6], phase: 'final', entries: [{ kind: 'luka', final: true, pts: { a: 3 } }, { kind: 'cesta', final: false, pts: { a: 3 } }] });
  assert.deepEqual(missingFinal(g).map((k) => k.id), ['cesta', 'mesto', 'sochy', 'klastor', 'tovar']);
});

test('rekordy, séria a priebeh', () => {
  const win = (id, at, a, b) => game({ id, endedAt: at, entries: [{ text: 'Cesta', kind: 'cesta', pts: { a } }, { text: 'Mesto', kind: 'mesto', pts: { b } }] });
  const s = computeStats([win('2', 2, 50, 20), win('1', 1, 10, 30), win('3', 3, 41, 40)]);
  assert.deepEqual([s.streak.name, s.streak.count], ['Anna', 2]);
  assert.deepEqual([s.records.score.value, s.records.score.gameId], [50, '2']);
  assert.deepEqual([s.records.close.lead, s.records.clear.lead], [1, 30]);
  assert.equal(s.records.entry.text, 'Cesta');
  assert.equal(computeStats([win('1', 1, 5, 5)]).streak, null);
  assert.deepEqual(timeline(win('1', 1, 5, 7)), [{ a: 0, b: 0 }, { a: 5, b: 0 }, { a: 5, b: 7 }]);
});

test('pri oprave sa pôvodný zápis neráta do stavu', () => {
  const e = { final: false, pts: { a: -3, b: 3 } };
  const g = game({ phase: 'final', entries: [{ final: false, pts: { a: 4 } }, e] });
  assert.equal(makeContext(g).total('a'), 1);
  assert.equal(makeContext(g, e).total('a'), 4);
  assert.equal(makeContext(g, e).final, false);
});

test('záloha tam a späť bez duplicít', () => {
  const g = game({ id: '1', endedAt: 10, entries: [{ id: 'e', at: 5, kind: 'cesta', text: 'Cesta', final: false, v: null, pts: { a: 3 } }] });
  const photo = { id: 'f', gameId: '1', at: 1, data: 'data:image/jpeg;base64,AAAA' };
  const { games: back, photos } = parseImport(exportData({ games: [g, game({ id: '2' })] }, [photo, { ...photo, data: 'data:text/html,x' }]));
  assert.deepEqual(photos, [photo]);
  assert.equal(back.length, 1);
  assert.deepEqual(totalsOf(back[0]), { a: 3, b: 0 });
  const state = { games: [] };
  assert.equal(mergeGames(state, back), 1);
  assert.equal(mergeGames(state, back), 0);
  assert.throws(() => parseImport('{"games":[]}'));
});

test('offline kópia obsahuje všetky súbory appky', () => {
  const root = new URL('../', import.meta.url);
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const dir of ['js', 'css', 'assets']) for (const f of readdirSync(new URL(dir, root))) {
    if (!f.startsWith('.')) assert.ok(sw.includes(`'${dir}/${f}'`), `${dir}/${f} chýba v sw.js`);
  }
  const fonts = sw.match(/FONTS = '([^']+)'/)[1];
  assert.ok(readFileSync(new URL('index.html', root), 'utf8').includes(`href="${fonts}"`));
});

test('skloňovanie', () => {
  assert.equal(plural(1, 'bod', 'body', 'bodov'), '1 bod');
  assert.equal(plural(3, 'bod', 'body', 'bodov'), '3 body');
  assert.equal(plural(0, 'bod', 'body', 'bodov'), '0 bodov');
});

test('kroky záveru: každý druh má svoj krok a cirkus je prvý', () => {
  const g = game({ expansions: ALL, phase: 'final' });
  const steps = finalSteps(g).map((s) => s.kind.id);
  const offered = KINDS.filter((k) => k.when(makeContext(g)) && k.id !== 'rucne').map((k) => k.id);
  assert.deepEqual([...steps].sort(), [...offered].sort());
  assert.equal(steps[0], 'cirkus');
  assert.deepEqual(finalSteps(game({ expansions: [], phase: 'final' })).map((s) => s.kind.id), ['cesta', 'mesto', 'klastor', 'luka']);
});

test('ďalší krok sa vráti aj k vynechaným', () => {
  const g = game({ expansions: [], phase: 'final' });
  assert.equal(nextStep(g, 'cesta'), 'mesto');
  g.passed = ['mesto', 'klastor', 'luka'];
  assert.equal(nextStep(g, 'mesto'), 'cesta');
  assert.deepEqual(missingFinal(g).map((k) => k.id), ['cesta']);
  g.passed.push('cesta');
  assert.equal(nextStep(g, 'cesta'), END);
  assert.deepEqual(missingFinal(g), []);
});

test('ťahák ukáže len zvolené rozšírenia a prizná, čo v ňom chýba', () => {
  const lines = (ex, tab) => guide(ex, tab).parts.flatMap((p) => p.rows);
  for (const tab of ['priprava', 'tah']) {
    assert.ok(lines([], tab).length && lines([], tab).every((r) => r.exp === 0));
    for (const ex of [[1], [3], [11], [3, 11], ALL]) assert.ok(lines(ex, tab).every((r) => r.exp === 0 || ex.includes(r.exp)));
  }
  assert.equal(lines([3, 11], 'priprava').filter((r) => /prameň/i.test(r.text)).length, 1);
  assert.deepEqual(guide([2, 6, 8], 'tah').missing, ['Turnaje a štíty', 'Mosty a hrady']);
});
