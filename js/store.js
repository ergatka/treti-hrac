import { EXPANSIONS } from './scoring.js';

// Všetko sa ukladá v prehliadači (localStorage). Presun medzi zariadeniami ide cez súbor so zálohou.
const KEY = 'treti-hrac';
export const COLORS = ['blue', 'red', 'yellow', 'green', 'black', 'pink'];

const empty = () => ({ version: 1, games: [], last: null });
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const data = JSON.parse(raw);
    if (!Array.isArray(data.games)) throw new Error('games');
    return { ...empty(), ...data };
  } catch {
    // Poškodené dáta neprepíšeme, odložíme ich bokom.
    try { if (raw) localStorage.setItem(`${KEY}-poskodene-${Date.now()}`, raw); } catch { /* bez miesta */ }
    return empty();
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export const onExternalChange = (fn) => addEventListener('storage', (e) => { if (e.key === KEY) fn(); });

export const exportData = (state, photos = []) =>
  JSON.stringify({ app: KEY, version: 1, exportedAt: Date.now(), games: state.games.filter((g) => g.endedAt), photos });

/** Prečíta zálohu a vráti len hry a fotky v správnom tvare. Neznáme polia zahodí. */
export function parseImport(text) {
  const data = JSON.parse(text);
  if (data?.app !== KEY || !Array.isArray(data.games)) throw new Error('Súbor nie je záloha z aplikácie Tretí hráč.');
  return {
    games: data.games.map(cleanGame).filter(Boolean),
    photos: (Array.isArray(data.photos) ? data.photos : []).filter((p) =>
      typeof p?.id === 'string' && typeof p.gameId === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(p.data))
      .map((p) => ({ id: p.id, gameId: p.gameId, at: Number(p.at) || 0, data: p.data })),
  };
}

function cleanGame(g) {
  if (!g || typeof g.id !== 'string' || !Number.isFinite(g.endedAt)) return null;
  if (!Array.isArray(g.players) || g.players.length < 2 || !Array.isArray(g.entries)) return null;
  const players = g.players.map((p, i) => ({
    id: String(p?.id), name: String(p?.name ?? '').slice(0, 30) || `Hráč ${i + 1}`,
    color: COLORS.includes(p?.color) ? p.color : COLORS[i % COLORS.length],
  }));
  const ids = new Set(players.map((p) => p.id));
  const entries = g.entries.filter((e) => e && typeof e.pts === 'object' && e.pts).map((e) => ({
    id: String(e.id), at: Number(e.at) || g.endedAt, kind: String(e.kind), text: String(e.text ?? ''), final: !!e.final,
    v: e.v ?? null, ...(Number.isInteger(e.r) && { r: e.r }),
    pts: Object.fromEntries(Object.entries(e.pts).filter(([id, n]) => ids.has(id) && Number.isFinite(n))),
  }));
  return {
    id: g.id, startedAt: Number(g.startedAt) || g.endedAt, endedAt: g.endedAt, phase: 'final', players, entries,
    expansions: (Array.isArray(g.expansions) ? g.expansions : []).filter((id) => EXPANSIONS.some((e) => e.id === id)),
  };
}

/** Pridá hry, ktoré ešte nemáme. Vráti ich počet. */
export function mergeGames(state, games) {
  const have = new Set(state.games.map((g) => g.id));
  const fresh = games.filter((g) => !have.has(g.id) && have.add(g.id));
  state.games.push(...fresh);
  return fresh.length;
}
