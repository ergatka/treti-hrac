// Fotky k hrám. Sú v IndexedDB, lebo do localStorage by sa nezmestili.
import { uid } from './store.js';

const MAX_SIDE = 1600;
let photos = []; // [{ id, gameId, at, blob }]
const urls = new Map();
let dbPromise;

function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('treti-hrac', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('photos', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((err) => { dbPromise = null; throw err; });
  return dbPromise;
}

async function store(mode, work) {
  const tx = (await db()).transaction('photos', mode);
  const req = work(tx.objectStore('photos'));
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export async function loadPhotos() {
  photos = await store('readonly', (s) => s.getAll());
  return photos.length;
}

export const photosOf = (gameId) => photos.filter((p) => p.gameId === gameId).sort((a, b) => a.at - b.at);
export const photoById = (id) => photos.find((p) => p.id === id);

export function photoUrl(photo) {
  if (!urls.has(photo.id)) urls.set(photo.id, URL.createObjectURL(photo.blob));
  return urls.get(photo.id);
}

/** Zmenší fotku a prekóduje ju do JPEG. Tým zmizne aj poloha uložená v pôvodnom súbore. */
async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.82));
  if (!blob) throw new Error('jpeg');
  return blob;
}

async function put(list) {
  await store('readwrite', (s) => { for (const p of list) s.put(p); });
  photos.push(...list);
}

export async function addPhoto(gameId, file) {
  let blob;
  try { blob = await shrink(file); } catch { throw new Error('Fotku sa nepodarilo otvoriť. Skús ju uložiť ako JPEG alebo PNG.'); }
  try { await put([{ id: uid(), gameId, at: Date.now(), blob }]); } catch { throw new Error('Fotku sa nepodarilo uložiť. V prehliadači došlo miesto alebo je zakázané ukladanie.'); }
}

export async function removePhotos(list) {
  if (!list.length) return;
  await store('readwrite', (s) => { for (const p of list) s.delete(p.id); });
  const ids = new Set(list.map((p) => p.id));
  photos = photos.filter((p) => !ids.has(p.id));
  for (const id of ids) { if (urls.has(id)) URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
}

/* ---------- Záloha ---------- */

const toDataUrl = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

export async function exportPhotos(gameIds) {
  const out = [];
  for (const p of photos.filter((x) => gameIds.has(x.gameId))) out.push({ id: p.id, gameId: p.gameId, at: p.at, data: await toDataUrl(p.blob) });
  return out;
}

/** Pridá fotky zo zálohy, ktoré ešte nemáme a ktorých hra existuje. Vráti ich počet. */
export async function importPhotos(list, gameIds) {
  const have = new Set(photos.map((p) => p.id));
  const fresh = [];
  for (const p of list) {
    if (have.has(p.id) || !gameIds.has(p.gameId)) continue;
    have.add(p.id);
    const bytes = Uint8Array.from(atob(p.data.slice(p.data.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    fresh.push({ id: p.id, gameId: p.gameId, at: p.at, blob: new Blob([bytes], { type: 'image/jpeg' }) });
  }
  if (fresh.length) await put(fresh);
  return fresh.length;
}
