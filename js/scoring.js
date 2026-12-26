// Pravidlá bodovania. Čisté funkcie bez DOM, testy sú v test/scoring.test.js.
// Hodnoty platia pre vydanie 2025 (základná hra a rozšírenia 1 až 10).

/** Verzia pravidiel, ukladá sa ku každému zápisu. Staršie zápisy majú iné formuláre, preto sa nedajú upraviť. */
export const RULES = 2;

// `id` je uložené v hrách, nemeniť. `no` je číslo na krabici, bez neho patrí položka k základnej hre.
export const EXPANSIONS = [
  { id: 11, name: 'Rieka', icon: 'river', adds: 'Kartičky na začiatok hry, bez vlastných bodov' },
  { id: 12, name: 'Opát', icon: 'garden', adds: 'Záhrady a predčasné bodovanie' },
  { id: 1, no: 1, name: 'Hostince a katedrály', icon: 'cathedral', adds: 'Hostinec na ceste, katedrála v meste' },
  { id: 2, no: 2, name: 'Kupci a stavitelia', icon: 'goods', adds: 'Tovar a prasiatko' },
  { id: 3, no: 3, name: 'Víla a drak', icon: 'dragon', adds: 'Víla pri figúrke za 3 body' },
  { id: 4, no: 4, name: 'Veže a zlodeji', icon: 'tower', adds: 'Strážcovia na vežiach' },
  { id: 5, no: 5, name: 'Richtári a poslovia', icon: 'townhall', adds: 'Nové figúrky, bez vlastných bodov' },
  { id: 6, no: 6, name: 'Turnaje a štíty', icon: 'shield', adds: 'Štíty na sochách' },
  { id: 7, no: 7, name: 'Dobývanie a obrana', icon: 'catapult', adds: 'Obranné posty v pevnosti' },
  { id: 8, no: 8, name: 'Mosty a hrady', icon: 'bridge', adds: 'Mosty, panny na hradoch a stodoly' },
  { id: 9, no: 9, name: 'Ovce a pastieri', icon: 'sheep', adds: 'Stádo, husi a vinice' },
  { id: 10, no: 10, name: 'Cirkus a akrobati', icon: 'tent', adds: 'Vystúpenia, pyramídy a principálka' },
];

export const PERFORMERS = [
  { id: 'blcha', name: 'Blcha', value: 1 },
  { id: 'zongler', name: 'Žonglér', value: 3 },
  { id: 'noze', name: 'Vrhač nožov', value: 4 },
  { id: 'hrazda', name: 'Vzdušná akrobatka', value: 5 },
  { id: 'ohen', name: 'Požierač ohňa', value: 6 },
  { id: 'drak', name: 'Dračí tanečník', value: 7 },
];

const GOODS = [
  { k: 'sliepky', name: 'sliepky', most: 'sliepok' },
  { k: 'obilie', name: 'obilie', most: 'obilia' },
  { k: 'latka', name: 'látka', most: 'látok' },
];

export function plural(n, one, few, many) {
  const a = Math.abs(n);
  return `${n} ${a === 1 ? one : a >= 2 && a <= 4 ? few : many}`;
}
export const bodov = (n) => plural(n, 'bod', 'body', 'bodov');
const karticiek = (n) => plural(n, 'kartička', 'kartičky', 'kartičiek');
const miest = (n) => plural(n, 'mesto', 'mestá', 'miest');

/** Každý hráč z `who` dostane rovnaký počet bodov; víla pridá 3 svojmu hráčovi, aj keď inak neboduje. */
function share(v, each) {
  const pts = {};
  for (const id of v.who ?? []) pts[id] = each;
  if (v.fairy) pts[v.fairy] = (pts[v.fairy] ?? 0) + 3;
  return pts;
}

/** { hráč: počet } krát hodnota, bez hráčov s nulou. */
const timesEach = (counts, value) =>
  Object.fromEntries(Object.entries(counts).filter(([, n]) => n > 0).map(([id, n]) => [id, n * value]));

const WHO = { t: 'who', k: 'who', label: 'Kto boduje?' };
const fairyField = (c) => (c.has(3) ? [{ t: 'one', k: 'fairy', label: 'Víla pri figúrke, +3 body' }] : []);
const vineField = (c) => (c.has(9) && !c.final ? [{ t: 'count', k: 'vines', label: 'Vinice na 8 okolitých kartičkách', max: 8 }] : []);
const list = (...parts) => parts.filter(Boolean).join(', ');
const vines = (v) => v.vines > 0 && plural(v.vines, 'vinica', 'vinice', 'viníc');
const sum = (counts) => Object.values(counts).reduce((a, n) => a + n, 0);

/*
 * ctx: { has(expId), final }
 * when(ctx)    kedy sa udalosť ponúka
 * init(ctx)    východiskové hodnoty formulára
 * fields(ctx)  polia formulára
 * each(v,ctx)  body pre každého hráča z `who`, alebo
 * score(v,ctx) { hráč: body }
 * text(v,ctx)  popis do zápisu
 * check(v,ctx) dôvod, prečo sa zápis nedá uložiť (alebo nič)
 */
export const KINDS = [
  {
    id: 'cesta', name: 'Cesta', icon: 'road', when: () => true,
    init: () => ({ n: 3, bridges: 0, who: [] }),
    hint: (c) => (c.final && c.has(1) ? 'Nedokončená cesta s hostincom sa boduje ako obyčajná.' : ''),
    fields: (c) => [
      { t: 'tiles', k: 'n', label: 'Počet kartičiek' },
      ...(c.has(1) && !c.final ? [{ t: 'toggle', k: 'inn', label: 'Je na nej hostinec' }] : []),
      ...(c.has(8) ? [{ t: 'count', k: 'bridges', label: `Mosty na ceste, po ${c.final ? '1 bode' : '3 body'}`, max: 12 }] : []),
      ...fairyField(c), WHO,
    ],
    each: (v, c) => (c.final ? v.n + v.bridges : v.n * (v.inn ? 2 : 1) + 3 * v.bridges),
    text: (v) => list('Cesta', karticiek(v.n), v.inn && 'hostinec', v.bridges && plural(v.bridges, 'most', 'mosty', 'mostov'), v.fairy && 'víla'),
  },
  {
    id: 'mesto', name: 'Mesto', icon: 'city', when: () => true,
    init: () => ({ n: 4, shields: 0, who: [] }),
    hint: (c) => (c.final && c.has(1) ? 'Nedokončené mesto s katedrálou sa boduje ako obyčajné.' : ''),
    fields: (c) => [
      { t: 'tiles', k: 'n', label: 'Počet kartičiek' },
      { t: 'count', k: 'shields', label: 'Erby' },
      ...(c.has(1) && !c.final ? [{ t: 'toggle', k: 'cathedral', label: 'Je v ňom katedrála' }] : []),
      ...fairyField(c), WHO,
    ],
    each: (v, c) => (v.n + v.shields) * (c.final ? 1 : v.cathedral ? 3 : 2),
    text: (v) => list('Mesto', karticiek(v.n), v.shields && plural(v.shields, 'erb', 'erby', 'erbov'), v.cathedral && 'katedrála', v.fairy && 'víla'),
  },
  {
    id: 'klastor', name: 'Kláštor', icon: 'cloister', when: () => true,
    init: (c) => ({ n: c.final ? 6 : 9, vines: 0, who: [] }),
    hint: (c) => (c.has(5) ? 'Radnica sa medzi okolité kartičky neráta.' : ''),
    fields: (c) => [{ t: 'tiles', k: 'n', label: 'Kartičky vrátane kláštora', max: 9 }, ...vineField(c), ...fairyField(c), WHO],
    each: (v) => v.n + 3 * v.vines,
    text: (v) => list('Kláštor', karticiek(v.n), vines(v), v.fairy && 'víla'),
  },
  {
    id: 'opat', name: 'Opát', icon: 'garden', when: (c) => c.has(12),
    init: (c) => ({ n: c.final ? 6 : 9, vines: 0, who: [] }),
    hint: (c) => `Záhrada alebo kláštor s opátom.${c.final ? '' : ' Keď si ho vezmeš späť skôr, rátajú sa doterajšie kartičky.'}${c.has(5) ? ' Radnica sa neráta.' : ''}`,
    fields: (c) => [{ t: 'tiles', k: 'n', label: 'Kartičky vrátane tej s opátom', max: 9 }, ...vineField(c), ...fairyField(c), { ...WHO, label: 'Čí je opát?' }],
    each: (v) => v.n + 3 * v.vines,
    text: (v) => list('Opát', karticiek(v.n), vines(v), v.fairy && 'víla'),
  },
  {
    id: 'luka', name: 'Lúka', icon: 'field', when: (c) => c.final,
    init: () => ({ n: 2, who: [] }),
    hint: (c) => list('3 body za každé dokončené mesto pri lúke', c.has(7) && 'pevnosť sa ráta tiež', c.has(8) && 'mesto s hradom rovnako') + '.',
    fields: (c) => [{ t: 'count', k: 'n', label: 'Dokončené mestá pri lúke', min: 1 }, ...fairyField(c), WHO],
    each: (v) => 3 * v.n,
    text: (v) => list('Lúka', miest(v.n), v.fairy && 'víla'),
  },
  {
    id: 'prasiatko', name: 'Prasiatko', icon: 'pig', when: (c) => !c.final && c.has(2),
    init: () => ({ cities: {} }),
    hint: () => 'Po dokončení mesta s erbom bodujú všetky prasiatka: 3 body za každé dokončené mesto pri ich lúke. Na väčšine nezáleží.',
    fields: () => [{ t: 'perPlayer', k: 'cities', label: 'Dokončené mestá pri lúke s prasiatkom' }],
    score: (v) => timesEach(v.cities, 3),
    text: () => 'Prasiatka',
  },
  {
    id: 'tovar', name: 'Tovar', icon: 'goods', when: (c) => c.final && c.has(2),
    init: () => ({ sliepky: [], obilie: [], latka: [] }),
    hint: () => 'Najviac žetónov jedného druhu je za 10 bodov. Pri zhode ich dostane každý.',
    fields: () => GOODS.map((g) => ({ t: 'many', k: g.k, label: `Kto má najviac ${g.most}?` })),
    score: (v) => {
      const pts = {};
      for (const g of GOODS) for (const id of v[g.k]) pts[id] = (pts[id] ?? 0) + 10;
      return pts;
    },
    text: (v) => `Tovar: ${GOODS.filter((g) => v[g.k].length).map((g) => g.name).join(', ')}`,
  },
  {
    id: 'straz', name: 'Strážcovia', icon: 'tower', when: (c) => c.has(4),
    init: () => ({ mode: 'zlodeji', n: 3, stolen: 0, guards: {}, one: null }),
    hint: (c, v) => (c.final
      ? '5 bodov za každého strážcu na veži a k tomu číslo z ukradnutej kartičky, ak nejaká leží bokom.'
      : v.mode === 'zlodeji'
        ? 'Keď si potiahneš symbol zlodejov, každý strážca dostane toľko bodov, koľko ukazuje.'
        : '2 body, keď ti súper zloží strážcu z veže a postaví tam svojho.'),
    fields: (c) => [
      ...(c.final ? [] : [{ t: 'choice', k: 'mode', label: 'Čo sa stalo?', options: [['zlodeji', 'Zlodeji'], ['zlozeny', 'Zložený strážca']] }]),
      ...(c.final ? [] : [{ t: 'count', k: 'n', label: 'Číslo na symbole zlodejov', min: 1, max: 20, show: (v) => v.mode === 'zlodeji' }]),
      { t: 'count', k: 'stolen', label: 'Číslo na ukradnutej kartičke', max: 20, show: (v) => v.mode === 'zlodeji' },
      { t: 'perPlayer', k: 'guards', label: 'Počet strážcov na vežiach', show: (v) => v.mode === 'zlodeji' },
      { t: 'one', k: 'one', label: 'Čí strážca to bol?', show: (v) => v.mode === 'zlozeny' },
    ],
    score: (v, c) => (v.mode === 'zlozeny' ? (v.one ? { [v.one]: 2 } : {}) : timesEach(v.guards, (c.final ? 5 : v.n) + v.stolen)),
    text: (v) => (v.mode === 'zlozeny' ? 'Zložený strážca' : `Strážcovia, ${plural(sum(v.guards), 'figúrka', 'figúrky', 'figúrok')}`),
  },
  {
    id: 'sochy', name: 'Sochy', icon: 'shield', when: (c) => c.final && c.has(6),
    init: () => ({ n: 1, emblems: {} }),
    hint: () => 'Každý tvoj štít na soche je za 3 body za každý erb v tom meste, aj nedokončenom. Každé mesto zapíš zvlášť.',
    fields: () => [{ t: 'count', k: 'n', label: 'Erby v meste', min: 1 }, { t: 'perPlayer', k: 'emblems', label: 'Štíty na sochách v tomto meste' }],
    score: (v) => timesEach(v.emblems, 3 * v.n),
    text: (v) => `Sochy, ${plural(v.n, 'erb', 'erby', 'erbov')} v meste`,
  },
  {
    id: 'obrana', name: 'Obrana', icon: 'castle', when: (c) => c.has(7),
    init: () => ({ meeples: {} }),
    hint: (c) => (c.final
      ? '3 body za každú figúrku na obranných postoch. Na konci sa bodujú všetky tri posty.'
      : 'Pri útoku katapultu aj pri protiútoku: 3 body za každú figúrku na tom poste.'),
    fields: (c) => [{ t: 'perPlayer', k: 'meeples', label: c.final ? 'Figúrky na všetkých postoch' : 'Figúrky na obrannom poste' }],
    score: (v) => timesEach(v.meeples, 3),
    text: (v) => `Obrana, ${plural(sum(v.meeples), 'figúrka', 'figúrky', 'figúrok')}`,
  },
  {
    id: 'panna', name: 'Panna', icon: 'maiden', when: (c) => !c.final && c.has(8),
    init: () => ({ n: 1, one: null }),
    hint: () => 'Keď si vezmeš pannu z hradu: 1 bod za ňu a za každého rytiera a pannu v hre, akejkoľvek farby.',
    fields: () => [{ t: 'count', k: 'n', label: 'Rytieri a panny spolu s vrátenou', min: 1 }, { t: 'one', k: 'one', label: 'Čia panna to bola?' }],
    score: (v) => (v.one ? { [v.one]: v.n } : {}),
    text: () => 'Panna z hradu',
  },
  {
    id: 'stodola', name: 'Stodola', icon: 'barn', when: (c) => !c.final && c.has(8),
    init: () => ({ n: 1, one: null }),
    hint: () => 'Pri stavbe stodoly: 1 bod za každého sedliaka v hre, akejkoľvek farby, aj za tých na stodolách.',
    fields: () => [{ t: 'count', k: 'n', label: 'Všetci sedliaci v hre', min: 1 }, { t: 'one', k: 'one', label: 'Kto ju postavil?' }],
    score: (v) => (v.one ? { [v.one]: v.n } : {}),
    text: (v) => `Stodola, ${plural(v.n, 'sedliak', 'sedliaci', 'sedliakov')}`,
  },
  {
    id: 'ovce', name: 'Ovce', icon: 'sheep', when: (c) => !c.final && c.has(9),
    init: () => ({ n: 4, geese: 0, who: [], active: null }),
    hint: () => 'Keď pastier odvedie stádo. Ovce bodujú všetci pastieri na lúke, husi len ten, kto je na ťahu.',
    fields: () => [
      { t: 'tiles', k: 'n', label: 'Ovce na žetónoch spolu', max: 37 },
      { t: 'count', k: 'geese', label: 'Kartičky s husami pri pastierovi', max: 9 },
      { ...WHO, label: 'Kto tam má pastiera?' },
      { t: 'one', k: 'active', label: 'Kto je na ťahu?', show: (v) => v.geese > 0 && v.who.length > 1 },
    ],
    score: (v) => {
      const pts = share({ who: v.who }, v.n);
      const herder = v.who.length === 1 ? v.who[0] : v.active;
      if (v.geese && herder in pts) pts[herder] += v.geese;
      return pts;
    },
    text: (v) => list('Stádo', plural(v.n, 'ovca', 'ovce', 'oviec'), v.geese && 'husi'),
    check: (v) => v.geese > 0 && v.who.length > 1 && !v.who.includes(v.active) && 'Vyber, kto je na ťahu. Husi bodujú len jemu a musí tam mať pastiera.',
  },
  {
    id: 'cirkus', name: 'Cirkus', icon: 'tent', when: (c) => c.has(10),
    init: () => ({ show: 'zongler', meeples: {} }),
    hint: (c) => `Hodnota žetónu za každú figúrku na jeho kartičke a na 8 okolitých.${c.final ? ' Na konci sa odkryje posledný žetón pod stanom.' : ''}`,
    fields: () => [
      { t: 'choice', k: 'show', label: 'Odkryté vystúpenie', options: PERFORMERS.map((a) => [a.id, `${a.name} ${a.value}`]) },
      { t: 'perPlayer', k: 'meeples', label: 'Počet figúrok v okolí' },
    ],
    score: (v) => timesEach(v.meeples, PERFORMERS.find((a) => a.id === v.show).value),
    text: (v) => `Cirkus, ${PERFORMERS.find((a) => a.id === v.show).name.toLocaleLowerCase('sk')}`,
  },
  {
    id: 'akrobati', name: 'Akrobati', icon: 'acrobat', when: (c) => c.has(10),
    init: () => ({ meeples: {} }),
    hint: (c) => (c.final ? '5 bodov za každého akrobata, aj v nedokončenej pyramíde.' : '5 bodov za každého akrobata v hotovej pyramíde s troma figúrkami.'),
    fields: () => [{ t: 'perPlayer', k: 'meeples', label: 'Počet akrobatov' }],
    score: (v) => timesEach(v.meeples, 5),
    text: (v) => `Akrobati, ${plural(sum(v.meeples), 'figúrka', 'figúrky', 'figúrok')}`,
  },
  {
    id: 'principal', name: 'Principálka', icon: 'ringmaster', when: (c) => c.has(10),
    init: () => ({ n: 1, one: null }),
    hint: () => 'Navyše k stavbe: 2 body za každé miesto cirkusu a akrobatov na jej kartičke a na 8 okolitých.',
    fields: () => [{ t: 'count', k: 'n', label: 'Miesta cirkusu a akrobatov', min: 1, max: 9 }, { t: 'one', k: 'one', label: 'Čia je principálka?' }],
    score: (v) => (v.one ? { [v.one]: v.n * 2 } : {}),
    text: (v) => `Principálka, ${plural(v.n, 'miesto', 'miesta', 'miest')}`,
  },
  {
    id: 'rucne', name: 'Ručne', icon: 'manual', when: () => true,
    init: () => ({ n: 1, note: '', who: [] }),
    hint: () => 'Pre opravy a domáce pravidlá. Body sa dajú aj odčítať.',
    fields: () => [{ t: 'count', k: 'n', label: 'Body', min: -999 }, { t: 'text', k: 'note', label: 'Poznámka' }, WHO],
    each: (v) => v.n,
    text: (v) => v.note.trim() || 'Ručný zápis',
  },
];

// Druhy zo staršej verzie pravidiel. Už sa neponúkajú, ale ostávajú v histórii a štatistike.
const KIND_NAMES = new Map([
  ...KINDS.map((k) => [k.id, k.name]),
  ['vila', 'Víla'], ['vykupne', 'Výkupné'], ['kral', 'Kráľ'], ['zbojnik', 'Zbojník'],
  ['katapult', 'Katapult'], ['hrad', 'Hrad'], ['bazar', 'Bazár'],
]);
export const kindList = [...KIND_NAMES].map(([id, name]) => ({ id, name }));

// Poradie záverečného bodovania. Cirkus musí byť prvý, kým sú všetky figúrky na ploche.
const FINAL = [
  ['cirkus', () => 'Zdvihnite stan a odkryte posledný žetón. Boduje sa ako prvý, kým sú všetky figúrky na ploche.'],
  ['obrana', () => 'Posledný protiútok na všetkých troch postoch.'],
  ['cesta', () => 'Nedokončené cesty, na ktorých niekto stojí.'],
  ['mesto', () => 'Nedokončené mestá, v ktorých niekto stojí.'],
  ['sochy', () => 'Mestá, pri ktorých má niekto štít na soche.'],
  ['klastor', () => 'Kláštory s mníchom, okolo ktorých ešte nie je všetkých 8 kartičiek.'],
  ['opat', () => 'Opáti, ktorí ešte stoja v záhrade alebo v kláštore.'],
  ['luka', (c) => `Lúky so sedliakmi${c.has(8) ? ', aj s tými na stodolách' : ''}. Boduje ten, kto ich tam má najviac, pri zhode všetci.`],
  ['principal', () => 'Principálky, ktoré ešte stoja na ploche.'],
  ['akrobati', () => 'Akrobati, ktorí ostali na ploche, aj v nedokončených pyramídach.'],
  ['straz', () => 'Strážcovia, ktorí ostali na vežiach.'],
  ['tovar', () => 'Spočítajte si žetóny tovaru.'],
];
export const END = 'koniec';

/** Kroky záveru pre zvolené rozšírenia: [{ kind, text, passed, entries }]. */
export function finalSteps(game) {
  const ctx = makeContext({ ...game, phase: 'final' });
  return FINAL.map(([id, text]) => ({ kind: kindById(id), text: text(ctx) })).filter((s) => s.kind.when(ctx)).map((s) => ({
    ...s,
    passed: (game.passed ?? []).includes(s.kind.id),
    entries: game.entries.filter((e) => e.final && e.kind === s.kind.id),
  }));
}

/** Najbližší neprejdený krok za `from`, potom vynechané od začiatku, inak END. */
export function nextStep(game, from) {
  const steps = finalSteps(game);
  const at = steps.findIndex((s) => s.kind.id === from);
  return [...steps.slice(at + 1), ...steps.slice(0, Math.max(at, 0))].find((s) => !s.passed)?.kind.id ?? END;
}

/** Druhy záverečného bodovania, ktoré nemajú zápis a nikto ich ani neprešiel. */
export const missingFinal = (game) => finalSteps(game).filter((s) => !s.passed && !s.entries.length).map((s) => s.kind);

export const kindById = (id) => KINDS.find((k) => k.id === id);

/** `edited` je zápis, ktorý sa práve opravuje, jeho body sa do stavu nerátajú. */
export function makeContext(game, edited = null) {
  const final = edited ? edited.final : game.phase === 'final';
  const set = new Set(game.expansions);
  const totals = totalsOf(edited ? { ...game, entries: game.entries.filter((e) => e !== edited) } : game);
  return { has: (id) => set.has(id), final, total: (pid) => totals[pid] ?? 0 };
}

/** Vyhodnotí formulár: body, popis a prípadný dôvod, prečo sa nedá uložiť. */
export function evaluate(kind, v, ctx) {
  const pts = kind.score ? kind.score(v, ctx) : share(v, kind.each(v, ctx));
  const problem = kind.check?.(v, ctx) || null;
  const empty = !Object.values(pts).some((n) => n !== 0);
  return { pts, each: kind.each ? kind.each(v, ctx) : null, text: kind.text(v, ctx), problem, ok: !problem && !empty };
}

export function totalsOf(game) {
  const totals = Object.fromEntries(game.players.map((p) => [p.id, 0]));
  for (const e of game.entries) for (const [id, n] of Object.entries(e.pts)) if (id in totals) totals[id] += n;
  return totals;
}

export function winnersOf(game) {
  const totals = totalsOf(game);
  const best = Math.max(...Object.values(totals));
  return game.players.filter((p) => totals[p.id] === best);
}

/** Body podľa druhu: [{ kind, name, pts: { hráč: body } }], v poradí kindList. */
export function breakdown(game) {
  const map = new Map();
  for (const e of game.entries) {
    if (!map.has(e.kind)) map.set(e.kind, {});
    const row = map.get(e.kind);
    for (const [id, n] of Object.entries(e.pts)) row[id] = (row[id] ?? 0) + n;
  }
  return kindList.filter((k) => map.has(k.id)).map((k) => ({ kind: k.id, name: k.name, pts: map.get(k.id) }));
}
