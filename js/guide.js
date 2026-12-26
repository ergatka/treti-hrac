// Ťahák: čo pripraviť a čo sa robí v ťahu, len pre zvolené rozšírenia.
// Prepísané vlastnými slovami z pravidiel vydania 2025. Rozšírenia 5 až 8 tu zatiaľ chýbajú,
// lebo ich knižky sme nemali v ruke, viď MISSING.
import { EXPANSIONS } from './scoring.js';

const MISSING = [5, 6, 7, 8];
const RIVER = 11;
const WITH_RIVER_TILE = [1, 2, 4, 9, 10];

// Riadok je [rozšírenie (0 = základná hra), text, podmienka?]. Text pred dvojbodkou sa zvýrazní.
const SETUP = [
  { title: 'Kartičky', rows: [
    [0, 'Štartovaciu kartičku polož na stôl, ostatné zamiešaj.', (has) => !has(RIVER)],
    [RIVER, 'Štartovaciu kartičku vráť do krabice. Prameň polož na stôl, ostatné riečne kartičky zamiešaj a jazero daj naspodok.', (has) => !has(3)],
    [RIVER, 'Štartovaciu kartičku vráť do krabice. Začína sa dvojitým prameňom, dvojité jazero odlož bokom. Obyčajné jazero zamiešaj medzi riečne kartičky.', (has) => has(3)],
    [RIVER, 'Riečne kartičky z rozšírení primiešaj k rieke.', (has) => has(RIVER) && WITH_RIVER_TILE.some(has)],
    [0, 'Riečne kartičky z rozšírení nechaj v krabici.', (has) => !has(RIVER) && [3, ...WITH_RIVER_TILE].some(has)],
    [4, '5 vežových kartičiek zamiešaj zvlášť a polož ako samostatnú kôpku.'],
    [3, 'Keď je všetko zamiešané, 5 náhodných kartičiek vráť do krabice.'],
  ] },
  { title: 'Každý hráč dostane', rows: [
    [12, 'Opáta'],
    [1, 'Veľkú figúrku'],
    [2, 'Staviteľa a prasiatko'],
    [9, 'Pastiera'],
    [10, 'Principálku a 2 figúrky navyše'],
  ] },
  { title: 'Vedľa plochy', rows: [
    [2, 'Žetóny tovaru'],
    [3, 'Drak a víla'],
    [4, 'Poschodia veží'],
    [9, 'Vrecko so žetónmi stáda a 2 vlkmi'],
    [10, 'Žetóny vystúpení lícom nadol a stan'],
  ] },
];

const TURN = [
  { title: 'Pred potiahnutím', rows: [
    [3, 'Drak pred tebou: polož ho na ľubovoľný dračí poklad a natoč ho.'],
  ] },
  { title: 'Po potiahnutí, ešte pred položením', rows: [
    [4, 'Symbol zlodejov: každá veža bez strážcu dostane poschodie, najviac má 5. Potom všetci strážcovia bodujú a vrátia sa hráčom.'],
    [4, 'Zlodeji a nikde žiadny strážca: kartička ide bokom ako ukradnutá a namiesto nej ťaháš z vežovej kôpky.'],
    [3, 'Symbol draka: drak sa pohne dvakrát, vždy rovno, kým má pred sebou kartičku. Figúrky, cez ktoré prejde, sa vrátia hráčom.'],
    [3, 'Drak príde k víle: jej figúrka ostáva, drak končí a ide pred majiteľa tej figúrky.'],
  ] },
  { title: 'Kartička', rows: [
    [0, 'Polož ju tak, aby nadväzovala na okolie.'],
    [3, 'Dračí poklad: presuň naň draka a natoč ho. Figúrku sem nedáva nikto.'],
    [4, 'Základ veže: polož naň 1 poschodie.'],
    [2, 'Predĺžená cesta alebo mesto s tvojím staviteľom: odlož ho ku kôpke, po tomto ťahu máš ešte jeden.'],
    [9, 'Zväčšená lúka s tvojím pastierom: potiahni žetón z vrecka, alebo stádo odveď pri bodovaní. Z uzavretej lúky ho odviesť musíš.'],
    [9, 'Vlk: všetci pastieri na lúke sa vrátia hráčom a ich ovce idú do vrecka bez bodov.'],
  ] },
  { title: 'Figúrka, vyber jednu možnosť', rows: [
    [0, 'Figúrka na práve položenú kartičku, kde ešte nikto nie je.'],
    [12, 'Opát do záhrady alebo kláštora. Ak nič neukladáš, môžeš si ho vziať späť a hneď bodovať.'],
    [1, 'Veľká figúrka: pri väčšine sa ráta za dve.'],
    [2, 'K figúrke na ceste alebo v meste môžeš pridať staviteľa, k sedliakovi prasiatko.'],
    [3, 'Magický portál: figúrka môže ísť na ktorúkoľvek kartičku, kde je nedokončené a voľné miesto.'],
    [4, 'Strážca na vežu, ak je položená kartička v jej dosahu. Veža dosiahne na každú stranu toľko kartičiek, koľko má poschodí.'],
    [9, 'Pastier na lúku bez iného pastiera, hneď k nemu potiahni žetón. Na lúku s pastierom už nejde sedliak.'],
    [10, 'Akrobat na miesto akrobatov na tejto kartičke alebo na niektorej z 8 okolitých. Najviac traja na jednom mieste.'],
    [10, 'Principálka namiesto obyčajnej figúrky.'],
  ] },
  { title: 'Bodovanie', rows: [
    [10, 'Hotová pyramída: ak v tomto ťahu neukladáš figúrku ani neberieš opáta, môžeš ako prvú bodovať jednu, v ktorej máš akrobata.'],
    [0, 'Zapíš všetko, čo sa práve dokončilo.'],
    [2, 'Mesto s tovarom: žetóny si berie ten, kto ho dokončil, aj keď body dostane niekto iný.'],
    [2, 'Mesto s erbom: bodujú všetky prasiatka na ploche a vrátia sa hráčom.'],
    [3, 'Cesta alebo mesto bez bodov pre teba: ak ich dokončíš, môžeš dať vílu k svojej figúrke.'],
    [10, 'Nová kartička s cirkusom: po ostatnom bodovaní na ňu polož žetón a presuň naň stan. Odkrytý žetón sa hneď boduje.'],
  ] },
  { title: 'Koniec ťahu', rows: [
    [2, 'Staviteľ pri kôpke: vezmi si ho späť a hraj ešte raz. Tretí ťah už nie je.'],
  ] },
];

/** `tab` je 'priprava' alebo 'tah'. Vráti časti s riadkami { exp, lead, text } a názvy rozšírení, ktoré v ťaháku chýbajú. */
export function guide(expansions, tab) {
  const set = new Set(expansions);
  const has = (id) => set.has(id);
  const parts = (tab === 'priprava' ? SETUP : TURN).map(({ title, rows }) => ({
    title,
    rows: rows.filter(([id, , when]) => (id === 0 || has(id)) && (!when || when(has))).map(([exp, line]) => {
      const at = line.indexOf(': ');
      return { exp, lead: at < 0 ? '' : line.slice(0, at + 1), text: at < 0 ? line : line.slice(at + 2) };
    }),
  })).filter((p) => p.rows.length);
  return { parts, missing: EXPANSIONS.filter((e) => MISSING.includes(e.id) && has(e.id)).map((e) => e.name) };
}
