import { EXPANSIONS, RULES, KINDS, kindById, evaluate, makeContext, totalsOf, winnersOf, breakdown, missingFinal, finalSteps, nextStep, END, bodov, plural } from './scoring.js';
import { guide } from './guide.js';
import { computeStats, nameKey } from './stats.js';
import { COLORS, uid, load, save, onExternalChange, exportData, parseImport, mergeGames } from './store.js';
import { tile, meeple, MEEPLE } from './icons.js';
import { timeline, chart, plotX, PLOT } from './progress.js';
import { loadPhotos, photosOf, photoById, photoUrl, addPhoto, removePhotos, exportPhotos, importPhotos } from './photos.js';

const COLOR_NAMES = { blue: 'modrá', red: 'červená', yellow: 'žltá', green: 'zelená', black: 'čierna', pink: 'ružová' };
const $app = document.getElementById('app');
const $sheet = document.getElementById('sheet');
const $toast = document.getElementById('toast');

let state = load();
let draft = null; // rozpracované nastavenie novej hry
let sheet = null; // { type: 'score', kind, v } alebo { type: 'confirm', ... }
let shown = {}; // posledné vykreslené skóre, kvôli pohybu figúrok

const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const current = () => state.games.find((g) => !g.endedAt);
const signed = (n) => (n > 0 ? `+${n}` : `${n}`).replace('-', '−');
const num = (n) => String(n).replace('-', '−');
const dec = (n) => n.toLocaleString('sk', { maximumFractionDigits: 1 }).replace('-', '−');
const date = (t) => new Date(t).toLocaleDateString('sk', { day: 'numeric', month: 'long', year: 'numeric' });

function persist() {
  if (!save(state)) toast('Hru sa nepodarilo uložiť. V prehliadači došlo miesto alebo je zakázané ukladanie.');
}

/* ---------- Nová hra ---------- */

function newDraft() {
  const last = state.last;
  return {
    players: last?.players?.map((p) => ({ ...p })) ?? [{ name: '', color: 'blue' }, { name: '', color: 'red' }],
    expansions: new Set(last?.expansions ?? [11, 12]), // rieka a opát sú v krabici so základnou hrou
    error: null,
  };
}

const BOXES = EXPANSIONS.filter((e) => e.no);
const expToggle = (e) => `
  <button type="button" class="exp" data-act="exp" data-id="${e.id}" aria-pressed="${draft.expansions.has(e.id)}">
    ${tile(e.icon)}
    <span><b>${e.no ? `${e.no}. ` : ''}${e.name}</b><small>${e.adds}</small></span>
  </button>`;

function chosenText() {
  const n = BOXES.filter((e) => draft.expansions.has(e.id)).length;
  const extra = EXPANSIONS.filter((e) => !e.no && draft.expansions.has(e.id)).map((e) => e.name.toLocaleLowerCase('sk'));
  const parts = ['Základ', ...extra, ...(n ? [plural(n, 'rozšírenie', 'rozšírenia', 'rozšírení')] : [])];
  return parts.length === 1 ? 'Len základná hra' : `${parts.slice(0, -1).join(', ')} a ${parts.at(-1)}`;
}

function viewSetup() {
  draft ??= newDraft();
  const names = [...new Map(state.games.flatMap((g) => g.players).map((p) => [nameKey(p.name), p.name])).values()];
  return `
    <form class="setup" data-form="setup" novalidate>
      <h1>Nová hra</h1>
      <section>
        <h2>Hráči</h2>
        <datalist id="names">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
        <div class="players">
          ${draft.players.map((p, i) => `
            <div class="player-row">
              <button type="button" class="swatch" data-act="color" data-i="${i}" aria-label="Farba figúrky: ${COLOR_NAMES[p.color]}, zmeniť">${meeple(p.color)}</button>
              <input data-name="${i}" list="names" value="${esc(p.name)}" maxlength="30" placeholder="Meno ${i + 1}. hráča" aria-label="Meno ${i + 1}. hráča" autocomplete="off">
              ${draft.players.length > 2 ? `<button type="button" class="quiet" data-act="drop-player" data-i="${i}" aria-label="Odobrať ${i + 1}. hráča">Odobrať</button>` : ''}
            </div>`).join('')}
        </div>
        <p class="hint">Farbu zmeníš ťuknutím na figúrku.</p>
        ${draft.players.length < 6 ? '<button type="button" class="quiet" data-act="add-player">Pridať hráča</button>' : ''}
      </section>
      <section>
        <h2>Základ</h2>
        <div class="expansions">
          <div class="exp fixed">${tile('city')}<span><b>Carcassonne</b><small>Základná hra, je vždy zapnutá</small></span></div>
          ${EXPANSIONS.filter((e) => !e.no).map(expToggle).join('')}
        </div>
      </section>
      <section>
        <div class="row">
          <h2>Rozšírenia</h2>
          <button type="button" class="quiet" data-act="all-exp">${BOXES.every((e) => draft.expansions.has(e.id)) ? 'Zrušiť výber' : 'Vybrať všetky'}</button>
        </div>
        <div class="expansions">${BOXES.map(expToggle).join('')}</div>
      </section>
      <div class="start">
        ${draft.error ? `<p class="error" role="alert">${esc(draft.error)}</p>` : ''}
        <button class="primary">Začať hru</button>
        <span>${chosenText()}</span>
      </div>
    </form>`;
}

function startGame() {
  const players = draft.players.map((p) => ({ name: p.name.trim().replace(/\s+/g, ' '), color: p.color }));
  const missing = players.findIndex((p) => !p.name);
  if (missing >= 0) {
    draft.error = `Doplň meno ${missing + 1}. hráča.`;
    render();
    return $app.querySelector(`[data-name="${missing}"]`)?.focus();
  }
  if (new Set(players.map((p) => nameKey(p.name))).size < players.length) {
    draft.error = 'Dvaja hráči majú rovnaké meno. Štatistika by ich nevedela rozlíšiť.';
    return render();
  }
  const expansions = [...draft.expansions].sort((a, b) => a - b);
  state.last = { players, expansions };
  state.games.push({
    id: uid(), startedAt: Date.now(), endedAt: null, phase: 'play', expansions, entries: [],
    players: players.map((p, i) => ({ id: `p${i + 1}`, ...p })),
  });
  draft = null;
  shown = {};
  persist();
  navigator.storage?.persist?.().catch(() => {});
  render();
  scrollTo(0, 0);
}

/* ---------- Bodovacia dráha ---------- */

// 50 políčok po obvode mriežky 17 × 10, začína vľavo hore a ide v smere hodín.
const TRACK = Array.from({ length: 50 }, (_, i) =>
  i < 17 ? [i, 0] : i < 26 ? [16, i - 16] : i < 42 ? [41 - i, 9] : [0, 50 - i]);
const cell = (score) => TRACK[((score % 50) + 50) % 50];

function meeplePos(score, i, count) {
  const [x, y] = cell(score);
  const spread = count > 1 ? (i - (count - 1) / 2) * Math.min(4, 9 / count) : 0;
  return `translate(${x * 10 + 5 + spread - 5.5}px, ${y * 10 - 2.5}px)`;
}

const gapText = (totals, id) => {
  const gap = Math.max(...Object.values(totals)) - totals[id];
  return gap ? `${gap >= 2 && gap <= 4 ? 'chýbajú' : 'chýba'} ${bodov(gap)}` : '';
};

function board(game) {
  const totals = totalsOf(game);
  const many = game.players.length > 2;
  return `
    <div class="board">
      <svg viewBox="-2 -4 174 108" aria-hidden="true">
        <rect x="-1.500" y="-1.500" width="173" height="103" rx="2" fill="#2c4a2e"/>
        ${TRACK.map(([x, y], i) => `<rect x="${x * 10 + .4}" y="${y * 10 + .4}" width="9.200" height="9.200" rx="1" fill="${i % 5 ? '#e9e5d3' : '#d9a75f'}"/>${i % 5 ? '' : `<text x="${x * 10 + 5}" y="${y * 10 + 7}">${i}</text>`}`).join('')}
        <rect x="10" y="10" width="150" height="80" fill="#9cbf5e"/>
        ${game.players.map((p, i) => `<g data-meeple="${p.id}" style="transform:${meeplePos(totals[p.id], i, game.players.length)}"><path transform="scale(.11)" d="${MEEPLE}" fill="var(--${p.color})" stroke="#1f2b1d" stroke-width="7" stroke-linejoin="round"/></g>`).join('')}
      </svg>
      <ul class="scores ${many ? 'many' : ''}">
        ${game.players.map((p) => `
          <li>
            <span class="who">${meeple(p.color)}<span>${esc(p.name)}</span></span>
            <strong data-score="${p.id}">${num(totals[p.id])}</strong>
            ${many ? '' : `<span class="gap" data-gap="${p.id}">${gapText(totals, p.id)}</span>`}
          </li>`).join('')}
      </ul>
    </div>`;
}

function animateBoard(game) {
  const totals = totalsOf(game);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  game.players.forEach((p, i) => {
    const from = shown[p.id];
    const to = totals[p.id];
    shown[p.id] = to;
    if (from === undefined || from === to || calm) return;
    const steps = Math.min(Math.abs(to - from), 50);
    const dir = Math.sign(to - from);
    const frames = Array.from({ length: steps + 1 }, (_, k) => ({ transform: meeplePos(to - dir * (steps - k), i, game.players.length) }));
    $app.querySelector(`[data-meeple="${p.id}"]`)?.animate(frames, { duration: Math.min(1400, 200 + steps * 70), easing: 'ease-in-out' });
  });
}

/* ---------- Prebiehajúca hra ---------- */

function entryRow(game, e, removable) {
  const who = game.players.filter((p) => e.pts[p.id]);
  return `
    <li>
      <span class="what">${esc(e.text)}</span>
      <span class="pts">${who.map((p) => `<span>${meeple(p.color)}<span class="sr">${esc(p.name)}</span> ${signed(e.pts[p.id])}</span>`).join('')}</span>
      ${removable ? `<button class="quiet" data-act="edit-entry" data-id="${esc(e.id)}" aria-label="Upraviť zápis: ${esc(e.text)}">Upraviť</button>` : ''}
    </li>`;
}

function entryLog(game, removable) {
  if (!game.entries.length) {
    const first = game.players.find((p) => p.id === game.starter);
    return `
      <p class="hint">Zatiaľ bez bodov. Keď niekto dokončí stavbu, ťukni na jej kartičku.</p>
      ${removable ? '<button class="secondary" data-act="guide" data-tab="priprava">Čo pripraviť</button>' : ''}
      <p class="starter">${first ? `${meeple(first.color)} Začína <b>${esc(first.name)}</b>. ` : ''}<button class="quiet" data-act="starter">${first ? 'Losovať znova' : 'Vylosovať, kto začne'}</button></p>`;
  }
  return `<ol class="log">${[...game.entries].reverse().map((e) => entryRow(game, e, removable)).join('')}</ol>`;
}

/** Karta s aktuálnym krokom záverečného bodovania. */
function stepCard(game, steps) {
  const at = steps.findIndex((s) => s.kind.id === game.step);
  const back = at === 0 ? '' : '<button class="quiet" data-act="prev-step">Späť</button>';
  if (at < 0) {
    return `
      <section class="step" aria-live="polite">
        <h2>Hotovo</h2>
        <p>Všetko je prejdené. Skontroluj si zápis a uzavri hru.</p>
        <div class="buttons"><button class="primary" data-act="finish">Uzavrieť hru</button>${back}</div>
      </section>`;
  }
  const { kind, text, entries } = steps[at];
  const next = nextStep(game, kind.id);
  const nextName = next === END ? 'súčet' : kindById(next).name.toLocaleLowerCase('sk');
  return `
    <section class="step" aria-live="polite">
      <header>${tile(kind.icon)}<div><h2>${kind.name}</h2><span>Krok ${at + 1} z ${steps.length}</span></div>${back}</header>
      <p>${text}</p>
      ${entries.length ? `<ol class="log">${entries.map((e) => entryRow(game, e, true)).join('')}</ol>` : ''}
      <div class="buttons">
        ${entries.length
          ? `<button class="primary" data-act="next-step">Ďalej: ${nextName}</button><button class="secondary" data-act="score" data-kind="${kind.id}">Pridať ďalší zápis</button>`
          : `<button class="primary" data-act="score" data-kind="${kind.id}">Zapísať body</button><button class="secondary" data-act="next-step">Nikto nemá, ďalej</button>`}
      </div>
    </section>`;
}

function kindTile(k, step, isCurrent) {
  const n = step?.entries.length;
  const mark = n ? `<i aria-label="${plural(n, 'zápis', 'zápisy', 'zápisov')}">${n}</i>` : step?.passed ? '<i aria-label="prejdené">✓</i>' : '';
  return `<button class="kind" data-act="score" data-kind="${k.id}" ${isCurrent ? 'aria-current="step"' : ''}>${tile(k.icon)}<span>${k.name}</span>${mark}</button>`;
}

function viewGame(game) {
  const ctx = makeContext(game);
  const steps = ctx.final ? finalSteps(game) : [];
  if (ctx.final) game.step ??= steps[0].kind.id;
  const kinds = ctx.final ? [...steps.map((s) => s.kind), kindById('rucne')] : KINDS.filter((k) => k.when(ctx));
  return `
    <div class="game">
      <div class="col">
        ${board(game)}
      </div>
      <div class="col actions">
        <div class="row">
          <h1>${ctx.final ? 'Záverečné bodovanie' : 'Čo sa boduje?'}</h1>
          ${ctx.final ? '' : '<button class="quiet" data-act="guide" data-tab="tah">Ťahák</button>'}
        </div>
        ${ctx.final ? stepCard(game, steps) : ''}
        <div class="kinds">
          ${kinds.map((k) => kindTile(k, steps.find((s) => s.kind === k), ctx.final && k.id === game.step)).join('')}
        </div>
        <div class="phase">
          ${ctx.final
            ? `${game.step === END ? '' : '<button class="secondary" data-act="finish">Uzavrieť hru</button>'}<button class="quiet" data-act="back-to-play">Späť do hry</button>`
            : '<button class="secondary" data-act="to-final">Prejsť na záverečné bodovanie</button>'}
        </div>
      </div>
      <section class="col history">
        <h2>Zápis</h2>
        ${entryLog(game, true)}
        ${photoSection(game)}
        <button class="quiet danger" data-act="discard">Zahodiť hru</button>
      </section>
    </div>`;
}

/* ---------- Ťahák ---------- */

const GUIDE_TABS = [['priprava', 'Príprava'], ['tah', 'Priebeh ťahu']];

function guideSheet(game, tab) {
  const { parts, missing } = guide(game.expansions, tab);
  const icon = (id) => EXPANSIONS.find((e) => e.id === id)?.icon ?? 'city';
  return `
    <div class="sheet guide">
      <header><h2 id="sheet-title">Ťahák</h2><button class="quiet" data-act="close">Zavrieť</button></header>
      <div class="chips">${GUIDE_TABS.map(([id, name]) => `<button class="chip" data-act="guide" data-tab="${id}" aria-pressed="${id === tab}">${name}</button>`).join('')}</div>
      <div class="fields" tabindex="0">
        ${parts.map((p) => `
          <section>
            <h3>${p.title}</h3>
            <ul>${p.rows.map((r) => `<li>${tile(icon(r.exp))}<span>${r.lead ? `<b>${r.lead}</b> ` : ''}${r.text}</span></li>`).join('')}</ul>
          </section>`).join('')}
        ${missing.length ? `<p class="hint">V ťaháku zatiaľ nie je: ${missing.join(', ')}. Pozrite si to v knižke.</p>` : ''}
      </div>
    </div>`;
}

/* ---------- Fotky ---------- */

function photoSection(game) {
  const list = photosOf(game.id);
  return `
    <section class="photos">
      <h2>Fotky</h2>
      ${list.length ? `<ul>${list.map((p, i) => `<li><button data-act="photo" data-id="${esc(p.id)}" aria-label="Otvoriť ${i + 1}. fotku"><img src="${photoUrl(p)}" alt=""></button></li>`).join('')}</ul>` : '<p class="hint">Odfoť si krajinu, zostane pri hre v histórii.</p>'}
      <label class="secondary file">Pridať fotku<input type="file" accept="image/*" multiple data-photo-for="${esc(game.id)}"></label>
    </section>`;
}

/* ---------- Okno na zápis bodov ---------- */

const chips = (f, game, on) => `<div class="chips">${game.players.map((p) => `
  <button type="button" class="chip" data-act="pick" data-t="${f.t}" data-k="${f.k}" data-val="${p.id}" aria-pressed="${on(p.id)}">${meeple(p.color)}${esc(p.name)}</button>`).join('')}</div>`;

const stepper = (value, attrs, label, min, max) => `
  <div class="stepper">
    <button type="button" data-act="step" data-d="-1" ${attrs} ${value <= min ? 'disabled' : ''} aria-label="${label}: ubrať">−</button>
    <output>${num(value)}</output>
    <button type="button" data-act="step" data-d="1" ${attrs} ${value >= max ? 'disabled' : ''} aria-label="${label}: pridať">+</button>
  </div>`;

function field(f, v, game) {
  const val = v[f.k];
  switch (f.t) {
    case 'tiles': {
      const max = f.max ?? 60;
      const cells = Math.min(max, Math.max(max < 12 ? max : 12, Math.ceil((val + 1) / 6) * 6));
      return `<fieldset><legend>${f.label}</legend><div class="strip">${Array.from({ length: cells }, (_, i) =>
        `<button type="button" data-act="set" data-k="${f.k}" data-val="${i + 1}" class="${i < val ? 'on' : ''}" ${i + 1 === val ? 'aria-current="true"' : ''}>${i + 1}</button>`).join('')}</div></fieldset>`;
    }
    case 'count':
      return `<div class="line"><span>${f.label}</span>${stepper(val, `data-k="${f.k}" data-min="${f.min ?? 0}" data-max="${f.max ?? 999}"`, f.label, f.min ?? 0, f.max ?? 999)}</div>`;
    case 'perPlayer':
      return `<fieldset><legend>${f.label}</legend>${game.players.map((p) => `
        <div class="line"><span class="who">${meeple(p.color)}${esc(p.name)}</span>${stepper(val[p.id] ?? 0, `data-k="${f.k}" data-p="${p.id}" data-min="0" data-max="20"`, `${f.label}, ${esc(p.name)}`, 0, 20)}</div>`).join('')}</fieldset>`;
    case 'toggle':
      return `<button type="button" class="line switch" role="switch" data-act="toggle" data-k="${f.k}" aria-checked="${!!val}"><span>${f.label}</span><i></i></button>`;
    case 'choice':
      return `<fieldset><legend>${f.label}</legend><div class="chips">${f.options.map(([id, label]) =>
        `<button type="button" class="chip" data-act="set" data-k="${f.k}" data-val="${id}" aria-pressed="${id === val}">${label}</button>`).join('')}</div></fieldset>`;
    case 'who':
    case 'many':
      return `<fieldset><legend>${f.label}</legend>${chips(f, game, (id) => val.includes(id))}</fieldset>`;
    case 'one':
      return `<fieldset><legend>${f.label}</legend>${chips(f, game, (id) => val === id)}</fieldset>`;
    case 'text':
      return `<label class="line"><span>${f.label}</span><input data-text="${f.k}" value="${esc(val)}" maxlength="60"></label>`;
  }
}

function result(game, r) {
  const rows = game.players.filter((p) => r.pts[p.id]);
  if (r.problem) return `<p class="error">${r.problem}</p>`;
  if (rows.length) return `<p class="sum">${rows.map((p) => `<span>${meeple(p.color)}<span class="sr">${esc(p.name)}</span><b>${signed(r.pts[p.id])}</b></span>`).join('')}</p>`;
  return `<p class="hint">${r.each ? `${bodov(r.each)}. Vyber, kto ${r.each === 1 ? 'ho' : 'ich'} dostane, pri zhode aj viacerých.` : 'Vyplň údaje a vyber hráča.'}</p>`;
}

function renderSheet() {
  if (!sheet) return $sheet.open && $sheet.close();
  const scroll = $sheet.querySelector('.fields')?.scrollTop ?? 0;
  const active = $sheet.contains(document.activeElement) ? focusKey(document.activeElement) : null;

  if (sheet.type === 'confirm') {
    $sheet.innerHTML = `
      <div class="sheet confirm">
        <h2 id="sheet-title">${esc(sheet.title)}</h2>
        <p>${esc(sheet.body)}</p>
        <div class="buttons"><button class="secondary" data-act="close">Nechať</button><button class="primary ${sheet.danger ? 'danger' : ''}" data-act="confirm">${esc(sheet.action)}</button></div>
      </div>`;
  } else if (sheet.type === 'photo') {
    const p = photoById(sheet.id);
    $sheet.innerHTML = `
      <div class="sheet photo">
        <header><h2 id="sheet-title">${date(p.at)}</h2><button class="quiet" data-act="close">Zavrieť</button></header>
        <img src="${photoUrl(p)}" alt="Fotka hry">
        <footer><button class="quiet danger" data-act="del-photo" data-id="${esc(p.id)}">Zmazať fotku</button></footer>
      </div>`;
  } else if (sheet.type === 'guide') {
    $sheet.innerHTML = guideSheet(current(), sheet.tab);
  } else {
    const game = current();
    const { kind, v, edited } = sheet;
    const ctx = makeContext(game, edited);
    const r = evaluate(kind, v, ctx);
    const fields = kind.fields(ctx).filter((f) => !f.show || f.show(v));
    $sheet.innerHTML = `
      <div class="sheet">
        <header>${tile(kind.icon)}<h2 id="sheet-title">${kind.name}</h2><button class="quiet" data-act="close">Zavrieť</button></header>
        <div class="fields">
          ${kind.hint?.(ctx, v) ? `<p class="hint">${kind.hint(ctx, v)}</p>` : ''}
          ${fields.map((f) => field(f, v, game)).join('')}
          ${edited ? `<div><button class="quiet danger" data-act="del-entry" data-id="${esc(edited.id)}">Zmazať zápis</button></div>` : ''}
        </div>
        <footer>
          <div aria-live="polite">${result(game, r)}</div>
          <button class="primary" data-act="save" ${r.ok ? '' : 'disabled'}>${edited ? 'Uložiť zmenu' : 'Zapísať body'}</button>
        </footer>
      </div>`;
  }
  if (!$sheet.open) $sheet.showModal();
  const body = $sheet.querySelector('.fields');
  if (body) body.scrollTop = scroll;
  if (active) [...$sheet.querySelectorAll('button, input')].find((b) => focusKey(b) === active)?.focus({ preventScroll: true });
}
const focusKey = (el) => JSON.stringify({ ...el.dataset });

function ask(title, body, action, run, danger = false) {
  sheet = { type: 'confirm', title, body, action, run, danger };
  renderSheet();
}

/* ---------- História ---------- */

const expNames = (g) => EXPANSIONS.filter((e) => g.expansions.includes(e.id)).map((e) => e.name).join(', ') || 'Len základná hra';

function headline(g) {
  const w = winnersOf(g);
  return w.length === 1 ? `${w[0].name} vyhráva` : `Remíza: ${w.map((p) => p.name).join(' a ')}`;
}

function viewHistory() {
  const games = state.games.filter((g) => g.endedAt).sort((a, b) => b.endedAt - a.endedAt);
  return `
    <h1>História</h1>
    ${games.length ? `<ul class="games">${games.map((g) => {
      const t = totalsOf(g);
      const [photo] = photosOf(g.id);
      return `<li><a href="#/hra/${encodeURIComponent(g.id)}">
        ${photo ? `<img src="${photoUrl(photo)}" alt="">` : ''}
        <span class="when">${date(g.endedAt)}</span>
        <span class="final">${[...g.players].sort((a, b) => t[b.id] - t[a.id]).map((p) => `<span>${meeple(p.color)}${esc(p.name)} <b>${num(t[p.id])}</b></span>`).join('')}</span>
        <small>${expNames(g)}</small></a></li>`;
    }).join('')}</ul>` : '<p class="empty">Tu sa objavia dohrané hry. <a href="#/">Začni prvú</a>.</p>'}
    ${backup(games.length)}`;
}

const backup = (has) => `
  <section class="backup">
    <h2>Záloha</h2>
    <p>Hry a fotky sú uložené len v tomto prehliadači. Súborom so zálohou ich prenesieš do iného zariadenia, rovnaké hry sa nezdvoja.</p>
    <div class="buttons">
      <button class="secondary" data-act="export" ${has ? '' : 'disabled'}>Uložiť zálohu</button>
      <label class="secondary file">Načítať zálohu<input type="file" accept="application/json,.json" data-import></label>
    </div>
  </section>`;

function viewDetail(g) {
  const totals = totalsOf(g);
  const mins = Math.round((g.endedAt - g.startedAt) / 60000);
  return `
    <article class="detail">
      <h1>${esc(headline(g))}</h1>
      <p>${date(g.endedAt)}${mins > 0 && mins < 1440 ? `, hralo sa ${mins < 60 ? plural(mins, 'minútu', 'minúty', 'minút') : `${Math.floor(mins / 60)} h ${mins % 60} min`}` : ''}. ${expNames(g)}.</p>
      <div class="replay">
        ${board(g)}
        ${g.entries.length > 1 ? `
          <figure>
            <figcaption>Priebeh hry <button class="quiet" data-act="replay">Prehrať</button></figcaption>
            ${chart(g)}
            <input type="range" min="0" max="${g.entries.length}" value="${g.entries.length}" data-scrub="${esc(g.id)}" aria-label="Posun v priebehu hry" aria-valuetext="Koniec hry">
            <p class="hint" data-step>Potiahni a pozri si, ako sa hra vyvíjala.</p>
          </figure>` : ''}
      </div>
      <div class="sums">
      ${pointsTable(g.players.map((p) => ({ key: p.id, name: p.name, color: p.color })), breakdown(g).map((r) => ({ name: r.name, values: r.pts })), { name: 'Spolu', values: totals }, num)}
      <div class="buttons">
        ${current() ? '' : `<button class="primary" data-act="rematch" data-id="${esc(g.id)}">Odveta</button><button class="secondary" data-act="reopen" data-id="${esc(g.id)}">Opraviť zápis</button>`}
        <button class="quiet danger" data-act="del-game" data-id="${esc(g.id)}">Zmazať hru</button>
      </div>
      </div>
      ${photoSection(g)}
      <h2>Zápis</h2>
      ${g.entries.length ? entryLog(g, false) : '<p class="hint">V tejto hre nie je žiadny zápis.</p>'}
    </article>`;
}

function pointsTable(players, rows, total, fmt) {
  const tr = (r, cls = '') => `<tr class="${cls}"><th scope="row">${esc(r.name)}</th>${players.map((p) => `<td>${r.values[p.key] ? fmt(r.values[p.key]) : cls ? '0' : '–'}</td>`).join('')}</tr>`;
  return `<div class="scroll"><table>
    <thead><tr><td></td>${players.map((p) => `<th scope="col">${meeple(p.color)}${esc(p.name)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => tr(r)).join('')}</tbody>
    ${total ? `<tfoot>${tr(total, 'total')}</tfoot>` : ''}
  </table></div>`;
}

/** Ukáže stav hry po `i` zápisoch na dráhe aj v grafe. */
function scrubTo(input, i) {
  const g = state.games.find((x) => x.id === input.dataset.scrub);
  const steps = timeline(g);
  const n = steps.length - 1;
  const at = Math.max(0, Math.min(n, i));
  const totals = steps[at];
  const text = at === n ? 'Koniec hry' : at ? `${at}. zápis: ${g.entries[at - 1].text}` : 'Začiatok hry';
  input.value = at;
  input.setAttribute('aria-valuetext', text);
  $app.querySelector('[data-step]').textContent = text;
  $app.querySelector('.chart .cursor').style.transform = `translateX(${plotX(at, n)}px)`;
  g.players.forEach((p, k) => {
    $app.querySelector(`[data-meeple="${p.id}"]`).style.transform = meeplePos(totals[p.id], k, g.players.length);
    $app.querySelector(`[data-score="${p.id}"]`).textContent = num(totals[p.id]);
    const gap = $app.querySelector(`[data-gap="${p.id}"]`);
    if (gap) gap.textContent = gapText(totals, p.id);
  });
}

let replayOnOpen = null; // hra, ktorá sa po uzavretí raz sama prehrá
let replayTimer;
function stopReplay() { clearInterval(replayTimer); }
function playReplay() {
  stopReplay();
  const input = $app.querySelector('[data-scrub]');
  if (!input) return;
  const n = +input.max;
  const ticks = Math.min(n, 40); // celé prehratie trvá najviac asi 5 sekúnd
  let k = 0;
  scrubTo(input, 0);
  replayTimer = setInterval(() => {
    if (!input.isConnected || k >= ticks) return stopReplay();
    k++;
    scrubTo(input, Math.round((k / ticks) * n));
  }, 125 + 250 / ticks);
}

function scrubFromChart(e) {
  const svg = e.target.closest?.('.chart');
  if (!svg || (e.pointerType !== 'mouse' && !e.buttons)) return;
  stopReplay();
  const box = svg.getBoundingClientRect();
  const x = ((e.clientX - box.left) / box.width) * PLOT.w;
  scrubTo($app.querySelector('[data-scrub]'), Math.round(((x - PLOT.left) / (PLOT.w - PLOT.left - PLOT.right)) * svg.dataset.n));
}
document.addEventListener('pointermove', scrubFromChart);
document.addEventListener('pointerdown', scrubFromChart);

/* ---------- Štatistiky ---------- */

function recordList(r) {
  const row = (label, x, value) => x && `<li><a href="#/hra/${encodeURIComponent(x.gameId)}"><span>${label}</span><b>${value}</b><span class="who">${meeple(x.player.color)}${esc(x.player.name)}</span></a></li>`;
  return [
    row('Najvyššie skóre', r.score, num(r.score?.value)),
    row(r.entry ? `Najviac naraz: ${esc(r.entry.text)}` : '', r.entry, signed(r.entry?.value)),
    row('Najtesnejšia výhra', r.close, `o ${r.close?.lead}`),
    r.clear?.gameId !== r.close?.gameId && row('Najjasnejšia výhra', r.clear, `o ${r.clear?.lead}`),
  ].filter(Boolean).join('');
}

function viewStats() {
  const s = computeStats(state.games);
  if (!s.count) return '<h1>Štatistiky</h1><p class="empty">Štatistika sa začne počítať po prvej dohranej hre. <a href="#/">Začni hrať</a>.</p>';
  return `
    <h1>Štatistiky</h1>
    <p>${plural(s.count, 'dohraná hra', 'dohrané hry', 'dohraných hier')}${s.baseOnly ? `, z toho ${s.baseOnly} bez rozšírení` : ''}.${s.streak?.count > 1 ? ` ${esc(s.streak.name)} má sériu ${plural(s.streak.count, 'výhra', 'výhry', 'výhier')} po sebe.` : ''}</p>
    <ul class="tally">${s.players.map((p) => `
      <li>${meeple(p.color)}<div><h2>${esc(p.name)}</h2>
        <p class="wins"><b>${p.wins}</b> ${p.wins === 1 ? 'výhra' : p.wins >= 2 && p.wins <= 4 ? 'výhry' : 'výhier'} z ${plural(p.games, 'hry', 'hier', 'hier')}${p.ties ? `, ${plural(p.ties, 'remíza', 'remízy', 'remíz')}` : ''}</p>
        <p>Priemer ${dec(p.average)}, rekord ${num(p.best)}</p></div></li>`).join('')}</ul>
    <section>
      <h2>Rekordy</h2>
      <ul class="records">${recordList(s.records)}</ul>
    </section>
    <section>
      <h2>Odkiaľ sú body</h2>
      <p>Priemerný počet bodov na jednu hru.</p>
      ${pointsTable(s.players, s.kinds.map((k) => ({ name: k.name, values: k.average })), null, dec)}
    </section>
    ${s.expansions.length ? `<section>
      <h2>Rozšírenia</h2>
      <ul class="exp-stats">${s.expansions.map((e) => `
        <li>${tile(e.icon)}<div><b>${e.name}</b>
          <span>${plural(e.games, 'hra', 'hry', 'hier')}, priemerne ${bodovAvg(e.average)} na hráča</span>
          <span>${e.wins.size ? `Výhry: ${s.players.filter((p) => e.wins.has(p.key)).map((p) => `${esc(p.name)} ${e.wins.get(p.key)}`).join(', ')}` : 'Zatiaľ len remízy'}</span></div></li>`).join('')}</ul>
    </section>` : ''}`;
}
const bodovAvg = (n) => (Number.isInteger(n) ? bodov(n) : `${dec(n)} bodu`);

/* ---------- Vykreslenie a navigácia ---------- */

function render() {
  const [, page = '', id] = location.hash.split('/');
  const game = current();
  const detail = page === 'hra' && state.games.find((g) => g.endedAt && g.id === decodeURIComponent(id ?? ''));
  let html;
  if (detail) html = viewDetail(detail);
  else if (page === 'historia' || page === 'hra') html = viewHistory();
  else if (page === 'statistiky') html = viewStats();
  else html = game ? viewGame(game) : viewSetup();
  const active = $app.contains(document.activeElement) ? focusKey(document.activeElement) : null;
  $app.innerHTML = html;
  if (active && active !== '{}') [...$app.querySelectorAll('button, input')].find((b) => focusKey(b) === active)?.focus({ preventScroll: true });

  if (detail && replayOnOpen === detail.id && !matchMedia('(prefers-reduced-motion: reduce)').matches) playReplay();
  replayOnOpen = null;

  const onGame = !['historia', 'statistiky', 'hra'].includes(page);
  if (onGame && game) animateBoard(game);
  const tab = page === 'hra' ? 'historia' : onGame ? '' : page;
  for (const a of document.querySelectorAll('nav a')) {
    a.getAttribute('href') === `#/${tab}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  }
  keepAwake(onGame && !!game);
}

// Počas hry nech displej nezhasne.
let lock = null;
let wantLock = false;
async function keepAwake(want) {
  wantLock = want;
  if (!want) { lock?.release().catch(() => {}); lock = null; return; }
  if (lock || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
  try {
    const l = await navigator.wakeLock.request('screen');
    if (!wantLock || lock) return void l.release();
    lock = l;
    l.addEventListener('release', () => { if (lock === l) lock = null; });
  } catch { /* šetrenie batérie, nevadí */ }
}
document.addEventListener('visibilitychange', () => keepAwake(wantLock));

let toastTimer;
let toastUndo = null;
function toast(text, undo = null) {
  toastUndo = undo;
  $toast.innerHTML = `<span>${esc(text)}</span>${undo ? '<button data-act="undo">Vrátiť</button>' : ''}`;
  $toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 6000);
}
function hideToast() { $toast.classList.remove('on'); $toast.innerHTML = ''; toastUndo = null; }

/* ---------- Akcie ---------- */

const actions = {
  color(d) {
    const p = draft.players[d.i];
    const next = COLORS[(COLORS.indexOf(p.color) + 1) % COLORS.length];
    const other = draft.players.find((x) => x !== p && x.color === next);
    if (other) other.color = p.color; // farby si vymenia
    p.color = next;
    render();
    $app.querySelector(`[data-act="color"][data-i="${d.i}"]`)?.focus();
  },
  'add-player'() {
    draft.players.push({ name: '', color: COLORS.find((c) => !draft.players.some((p) => p.color === c)) });
    render();
    $app.querySelector(`[data-name="${draft.players.length - 1}"]`)?.focus();
  },
  'drop-player'(d) { draft.players.splice(d.i, 1); render(); },
  exp(d) {
    const id = +d.id;
    draft.expansions.has(id) ? draft.expansions.delete(id) : draft.expansions.add(id);
    render();
    $app.querySelector(`[data-act="exp"][data-id="${id}"]`)?.focus({ preventScroll: true });
  },
  'all-exp'() {
    const all = BOXES.every((e) => draft.expansions.has(e.id));
    for (const e of BOXES) all ? draft.expansions.delete(e.id) : draft.expansions.add(e.id);
    render();
  },

  guide(d) {
    if (sheet?.tab && sheet.tab !== d.tab) $sheet.querySelector('.fields').scrollTop = 0;
    sheet = { type: 'guide', tab: d.tab };
    renderSheet();
  },
  'next-step'() {
    const game = current();
    game.passed = [...new Set([...(game.passed ?? []), game.step])];
    goToStep(nextStep(game, game.step));
  },
  'prev-step'() {
    const steps = finalSteps(current());
    const at = steps.findIndex((s) => s.kind.id === current().step);
    goToStep((steps[at - 1] ?? steps.at(-1)).kind.id);
  },
  score(d) {
    const kind = kindById(d.kind);
    if (current().phase === 'final' && kind.id !== 'rucne') goToStep(kind.id);
    sheet = { type: 'score', kind, v: kind.init(makeContext(current())) };
    renderSheet();
  },
  set(d) { sheet.v[d.k] = typeof sheet.v[d.k] === 'number' ? +d.val : d.val; renderSheet(); },
  step(d) {
    const box = d.p ? (sheet.v[d.k] = { ...sheet.v[d.k] }) : sheet.v;
    const key = d.p ?? d.k;
    box[key] = Math.min(+d.max, Math.max(+d.min, (box[key] ?? 0) + +d.d));
    renderSheet();
  },
  toggle(d) { sheet.v[d.k] = !sheet.v[d.k]; renderSheet(); },
  pick(d) {
    const v = sheet.v;
    if (d.t === 'one') v[d.k] = v[d.k] === d.val ? null : d.val;
    else v[d.k] = v[d.k].includes(d.val) ? v[d.k].filter((x) => x !== d.val) : [...v[d.k], d.val];
    renderSheet();
  },
  save() {
    const game = current();
    const { edited } = sheet;
    const ctx = makeContext(game, edited);
    const r = evaluate(sheet.kind, sheet.v, ctx);
    if (!r.ok) return;
    if (edited) {
      const before = { text: edited.text, v: edited.v, pts: edited.pts };
      const apply = (data) => {
        const e = current()?.entries.find((x) => x.id === edited.id);
        if (!e) return;
        Object.assign(e, data);
        persist();
        render();
      };
      const after = { text: r.text, v: sheet.v, pts: r.pts };
      closeSheet();
      apply(after);
      return toast(`Zmenené: ${r.text}`, () => apply(before));
    }
    const entry = { id: uid(), at: Date.now(), kind: sheet.kind.id, text: r.text, final: ctx.final, r: RULES, v: sheet.v, pts: r.pts };
    game.entries.push(entry);
    closeSheet();
    persist();
    render();
    toast(`Zapísané: ${r.text}`, () => removeEntry(entry.id));
  },
  close() { closeSheet(); },
  confirm() { const { run } = sheet; closeSheet(); run(); },

  'edit-entry'(d) {
    const edited = current().entries.find((e) => e.id === d.id);
    const kind = kindById(edited.kind);
    try {
      if (!kind || edited.r !== RULES) throw new Error('staršie pravidlá');
      sheet = { type: 'score', kind, v: { ...kind.init(makeContext(current(), edited)), ...structuredClone(edited.v) }, edited };
      renderSheet();
    } catch { // zápis podľa starších pravidiel alebo z pokazenej zálohy
      closeSheet();
      ask('Tento zápis sa nedá upraviť', 'Vznikol podľa starších pravidiel. Môžeš ho zmazať a zapísať znova.', 'Zmazať zápis', () => actions['del-entry'](d), true);
    }
  },
  'del-entry'(d) {
    closeSheet();
    const game = current();
    const at = game.entries.findIndex((e) => e.id === d.id);
    const entry = game.entries[at];
    removeEntry(d.id);
    toast(`Zmazané: ${entry.text}`, () => {
      const g = current();
      if (g?.id !== game.id) return;
      g.entries.splice(at, 0, entry);
      persist();
      render();
    });
  },
  starter() {
    const { players } = current();
    current().starter = players[Math.floor(Math.random() * players.length)].id;
    persist();
    render();
  },
  'to-final'() { current().phase = 'final'; persist(); render(); $app.querySelector('.actions').scrollIntoView({ block: 'nearest' }); },
  'back-to-play'() { current().phase = 'play'; persist(); render(); },
  finish() {
    const game = current();
    const t = totalsOf(game);
    const missing = missingFinal(game).map((k) => k.name.toLocaleLowerCase('sk'));
    const score = `${game.players.map((p) => `${p.name} ${num(t[p.id])}`).join(', ')}.`;
    const note = missing.length ? ` V závere nemáš zapísané: ${missing.join(', ')}. Ak za ne nikto nemá body, je to v poriadku.` : '';
    ask('Uzavrieť hru?', score + note, 'Uzavrieť hru', () => {
      replayOnOpen = game.id;
      game.endedAt = game.closedAt ?? Date.now();
      delete game.closedAt;
      hideToast();
      persist();
      location.hash = `#/hra/${game.id}`;
      scrollTo(0, 0);
    });
  },
  discard() {
    const game = current();
    ask('Zahodiť hru?', 'Zápis aj fotky sa zmažú a do štatistiky sa nič nezapočíta.', 'Zahodiť hru', () => {
      state.games = state.games.filter((g) => g.id !== game.id);
      hideToast();
      persist();
      dropPhotos(photosOf(game.id));
      render();
      scrollTo(0, 0);
    }, true);
  },
  'del-game'(d) {
    ask('Zmazať hru?', 'Zmizne z histórie aj zo štatistiky, spolu s fotkami. Vrátiť sa to nedá.', 'Zmazať hru', () => {
      state.games = state.games.filter((g) => g.id !== d.id);
      persist();
      dropPhotos(photosOf(d.id));
      location.hash = '#/historia';
    }, true);
  },
  rematch(d) {
    const g = state.games.find((x) => x.id === d.id);
    draft = { players: g.players.map(({ name, color }) => ({ name, color })), expansions: new Set(g.expansions), error: null };
    location.hash = '#/';
    scrollTo(0, 0);
  },
  reopen(d) {
    const g = state.games.find((x) => x.id === d.id);
    g.closedAt = g.endedAt; // pôvodný dátum ostane zachovaný
    g.endedAt = null;
    g.phase = 'final';
    g.step = END;
    shown = {};
    persist();
    location.hash = '#/';
    scrollTo(0, 0);
  },
  replay() { playReplay(); },
  photo(d) { sheet = { type: 'photo', id: d.id }; renderSheet(); },
  'del-photo'(d) {
    ask('Zmazať fotku?', 'Vrátiť sa to nedá.', 'Zmazať fotku', async () => {
      await dropPhotos([photoById(d.id)]);
      render();
    }, true);
  },
  async export() {
    const photos = await exportPhotos(new Set(state.games.filter((g) => g.endedAt).map((g) => g.id)));
    const url = URL.createObjectURL(new Blob([exportData(state, photos)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `treti-hrac-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  undo() { const fn = toastUndo; hideToast(); fn?.(); },
};

function goToStep(id) {
  current().step = id;
  persist();
  render();
}
function removeEntry(id) {
  const game = current();
  if (!game) return;
  game.entries = game.entries.filter((e) => e.id !== id);
  persist();
  render();
}
const dropPhotos = (list) => removePhotos(list).catch(() => toast('Fotku sa nepodarilo zmazať. Skús to znova.'));
function closeSheet() { sheet = null; if ($sheet.open) $sheet.close(); }

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b) return actions[b.dataset.act](b.dataset);
  if (e.target === $sheet) closeSheet(); // ťuknutie mimo okna
});
// Udalosť príde oneskorene, medzitým už mohlo byť otvorené ďalšie okno.
$sheet.addEventListener('close', () => { if (!$sheet.open) sheet = null; });

document.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.dataset.form === 'setup') startGame(); });

document.addEventListener('input', (e) => {
  const d = e.target.dataset;
  if (d.name !== undefined) {
    draft.players[d.name].name = e.target.value;
    draft.error = null;
    $app.querySelector('.start .error')?.remove();
  }
  if (d.scrub !== undefined) { stopReplay(); scrubTo(e.target, +e.target.value); }
  if (d.text) sheet.v[d.text] = e.target.value;
});

async function takePhotos(input) {
  const gameId = input.dataset.photoFor;
  const files = [...input.files];
  input.value = '';
  if (!files.length) return;
  let added = 0;
  try {
    for (const f of files) { await addPhoto(gameId, f); added++; }
    toast(added === 1 ? 'Fotka je uložená pri hre.' : `Uložené: ${plural(added, 'fotka', 'fotky', 'fotiek')}`);
  } catch (err) {
    toast(err.message);
  }
  if (added && $app.querySelector('.photos')) render();
}

document.addEventListener('change', async (e) => {
  if (e.target.dataset.photoFor !== undefined) return takePhotos(e.target);
  if (e.target.dataset.import === undefined) return;
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = parseImport(await file.text());
    const n = mergeGames(state, data.games);
    persist();
    const f = await importPhotos(data.photos, new Set(state.games.map((g) => g.id)))
      .catch(() => { throw new Error('Hry sú pridané, ale fotky sa nepodarilo uložiť.'); })
      .finally(render);
    const parts = [n && plural(n, 'hra', 'hry', 'hier'), f && plural(f, 'fotka', 'fotky', 'fotiek')].filter(Boolean);
    toast(parts.length ? `Pridané zo zálohy: ${parts.join(', ')}` : 'V zálohe nie je žiadna nová hra.');
  } catch (err) {
    toast(err instanceof SyntaxError ? 'Súbor sa nedá prečítať. Vyber zálohu s príponou .json.' : err.message);
  }
});

addEventListener('hashchange', () => { closeSheet(); render(); });
onExternalChange(() => { state = load(); closeSheet(); render(); });
render();

// Fotky sa načítajú až po prvom vykreslení, nastavenie novej hry nimi nerušíme.
loadPhotos().then((n) => { if (n && !$app.querySelector('.setup')) render(); }).catch(() => {});
navigator.serviceWorker?.register('sw.js').catch(() => {});
