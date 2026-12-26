// Ilustrácie kartičiek, viewBox 64×64, kreslené na tráve.
const C = { ink: '#1f2b1d', road: '#fbf8ea', wall: '#c98a45', wallDk: '#8a5626', roof: '#b8402c', stone: '#e6e1cf', stoneDk: '#a9a38c', blue: '#2f64b0', gold: '#f0b92b', leaf: '#4f7d34' };
export const MEEPLE = 'M50 6c-10 0-16 7-16 16 0 4 1 7 3 10C24 36 6 43 6 53c0 6 5 8 11 8h16C30 72 16 84 16 91c0 3 2 4 5 4h21c3 0 4-2 5-5l3-9 3 9c1 3 2 5 5 5h21c3 0 5-1 5-4 0-7-14-19-17-30h16c6 0 11-2 11-8 0-10-18-17-31-21 2-3 3-6 3-10 0-9-6-16-16-16z';
const s = `stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
const trees = (...p) => p.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="${C.leaf}"/>`).join('');

const ART = {
  road: `${trees([12, 14], [20, 9], [52, 50])}<path d="M-2 44C20 44 22 20 40 22s8 24 26 20" fill="none" stroke="${C.ink}" stroke-width="13"/><path d="M-2 44C20 44 22 20 40 22s8 24 26 20" fill="none" stroke="${C.road}" stroke-width="9"/>`,
  city: `${trees([10, 56], [54, 57])}<path d="M-2-2h68v20C54 48 10 48-2 18z" fill="${C.wall}" ${s}/><g fill="${C.roof}" ${s}><path d="M14 18l7-8 7 8v10H14z"/><path d="M34 14l8-9 8 9v12H34z"/></g><path d="M29 41v-7h7v7z" fill="${C.ink}"/>`,
  cathedral: `<path d="M-2-2h68v68H-2z" fill="${C.wall}"/><path d="M12 54V26l7-14 7 14v6h12v-6l7-14 7 14v28z" fill="${C.stone}" ${s}/><circle cx="32" cy="38" r="4" fill="${C.blue}" ${s}/><path d="M27 54v-6a5 5 0 0110 0v6z" fill="${C.ink}"/>`,
  cloister: `${trees([9, 16], [55, 14], [10, 52], [55, 52])}<path d="M16 50V32h22v18z" fill="${C.stone}" ${s}/><path d="M12 33l15-12 15 12z" fill="${C.roof}" ${s}/><path d="M38 50V22h11v28z" fill="${C.stone}" ${s}/><path d="M36 23l7.500-13L51 23z" fill="${C.roof}" ${s}/><path d="M24 50v-8h6v8z" fill="${C.ink}"/>`,
  field: `<g stroke="${C.leaf}" stroke-width="3" stroke-linecap="round"><path d="M8 14v-5M14 15l3-5M50 12v-5M56 13l3-5M8 56v-5M54 56v-5M30 10v-4"/></g><g transform="translate(58 14) rotate(90) scale(.5)"><path d="${MEEPLE}" fill="${C.gold}" stroke="${C.ink}" stroke-width="5"/></g>`,
  barn: `<path d="M10 54V30l22-16 22 16v24z" fill="${C.roof}" ${s}/><path d="M24 54V36h16v18z" fill="${C.road}" ${s}/><path d="M24 36l16 18M40 36L24 54" ${s} fill="none"/><path d="M6 33l26-19 26 19" fill="none" ${s} stroke-width="4"/>`,
  goods: `<path d="M12 18c4-5 20-5 24 0 4 9 4 23 0 32-4 5-20 5-24 0-4-9-4-23 0-32z" fill="${C.wall}" ${s}/><path d="M10 26h28M10 43h28" ${s} fill="none"/><path d="M42 52V36c0-5 14-5 14 0v16z" fill="${C.gold}" ${s}/><path d="M43 34l-3-6h18l-3 6z" fill="${C.gold}" ${s}/>`,
  dragon: `<path d="M8 52c8-2 6-12 14-16 6-3 6-8 4-14l8 5 10-9 2 8 12 6-6 7H42c-2 9 8 8 6 15-6 6-26 4-40-2z" fill="${C.roof}" ${s}/><circle cx="46" cy="29" r="1.800" fill="${C.road}"/><path d="M58 40l-3 4 5 1-4 4" fill="none" stroke="${C.gold}" stroke-width="3" stroke-linecap="round"/>`,
  tower: `<path d="M20 56l3-34h18l3 34z" fill="${C.stone}" ${s}/><path d="M18 22V10h6v5h5v-5h6v5h5v-5h6v12z" fill="${C.stone}" ${s}/><path d="M29 38v-6a3 3 0 016 0v6z" fill="${C.ink}"/><path d="M22 46h20" ${s}/>`,
  catapult: `<path d="M8 46h44" ${s} stroke-width="6"/><path d="M14 45L46 16" stroke="${C.wallDk}" stroke-width="6" stroke-linecap="round"/><path d="M30 44V28" stroke="${C.wallDk}" stroke-width="6"/><circle cx="49" cy="13" r="7" fill="${C.stoneDk}" ${s}/><circle cx="17" cy="50" r="7" fill="${C.wall}" ${s}/><circle cx="44" cy="50" r="7" fill="${C.wall}" ${s}/>`,
  bridge: `<path d="M22-2h20v68H22z" fill="#8fb9d6"/><path d="M-2 26c20-12 48-12 68 0v16h-8c-4-14-48-14-52 0h-8z" fill="${C.wall}" ${s}/><path d="M-2 26c20-12 48-12 68 0" fill="none" ${s} stroke-width="4"/>`,
  castle: `<path d="M8 54V18h7v5h5v-5h7v14h10V18h7v5h5v-5h7v36z" fill="${C.stone}" ${s}/><path d="M26 54V44a6 6 0 0112 0v10z" fill="${C.ink}"/><path d="M32 32V8l12 5-12 5" fill="${C.roof}" ${s}/>`,
  sheep: `<path d="M22 44v11M40 44v11" ${s} stroke-width="4"/><path d="M14 38c-7-5-1-15 6-13 2-8 13-8 16-3 8-3 15 4 11 11 3 8-5 13-11 10-5 5-12 4-15 0-4 1-7-1-7-5z" fill="${C.road}" ${s}/><path d="M44 22c6-3 13 1 13 7 0 5-4 8-8 7-5-1-7-8-5-14z" fill="${C.ink}"/>`,
  tent: `<path d="M8 54l4-24 20-16 20 16 4 24z" fill="${C.road}" ${s}/><path d="M20 24l12-10v40H17zM44 24l8 6 4 24H45z" fill="${C.roof}"/><path d="M8 54l4-24 20-16 20 16 4 24z" fill="none" ${s}/><path d="M32 14V4l9 3-9 4" fill="${C.gold}" ${s}/>`,
  acrobat: [[4, 32, C.blue], [32, 32, C.roof], [18, 4, C.gold]].map(([x, y, f]) => `<g transform="translate(${x} ${y}) scale(.29)"><path d="${MEEPLE}" fill="${f}" stroke="${C.ink}" stroke-width="7"/></g>`).join(''),
  ringmaster: `<path d="M18 10h28l-3 30H21z" fill="${C.ink}"/><path d="M20 30h24l-1 8H21z" fill="${C.roof}"/><path d="M8 40c14 6 34 6 48 0 1 12-49 12-48 0z" fill="${C.ink}"/>`,
  river: `${trees([10, 14], [54, 50], [48, 56])}<path d="M44-2C44 20 14 22 16 40s16 14 14 28" fill="none" stroke="${C.ink}" stroke-width="19"/><path d="M44-2C44 20 14 22 16 40s16 14 14 28" fill="none" stroke="#7fb2d9" stroke-width="15"/><path d="M34 14l7-3M19 34l7-2M20 50l7 2" fill="none" stroke="${C.road}" stroke-width="2.500" stroke-linecap="round"/>`,
  garden: `<rect x="10" y="10" width="44" height="44" rx="3" fill="${C.leaf}" ${s}/><path d="M32 10v44M10 32h44" stroke="${C.road}" stroke-width="7"/><circle cx="32" cy="32" r="8" fill="#7fb2d9" ${s}/>${[[20, 20, C.roof], [44, 20, C.gold], [20, 44, C.gold], [44, 44, C.roof]].map(([x, y, f]) => `<circle cx="${x}" cy="${y}" r="5" fill="${f}" ${s}/>`).join('')}`,
  pig: `<path d="M20 44v11M42 44v11" ${s} stroke-width="5"/><path d="M8 24c-5-1-5 6-1 7" fill="none" ${s}/><ellipse cx="30" cy="34" rx="22" ry="15" fill="#eb9db4" ${s}/><path d="M42 20l3-9 8 8z" fill="#eb9db4" ${s}/><circle cx="48" cy="29" r="11" fill="#eb9db4" ${s}/><ellipse cx="55" cy="32" rx="5" ry="6" fill="#d97796" ${s}/><circle cx="46" cy="26" r="1.800" fill="${C.ink}"/>`,
  townhall: `<path d="M10 54V30h44v24z" fill="${C.stone}" ${s}/><path d="M6 31l26-14 26 14z" fill="${C.roof}" ${s}/><path d="M27 21V8h10v13" fill="${C.stone}" ${s}/><path d="M25 9l7-7 7 7z" fill="${C.roof}" ${s}/><path d="M27 54V42a5 5 0 0110 0v12z" fill="${C.ink}"/><path d="M15 37h6v8h-6zM43 37h6v8h-6z" fill="${C.gold}" ${s}/>`,
  shield: `<path d="M12 10h40v20c0 14-10 22-20 26-10-4-20-12-20-26z" fill="${C.blue}" ${s}/><path d="M32 10h20v20H32zM12 30h20v26c-10-4-20-12-20-26z" fill="${C.gold}"/><path d="M12 10h40v20c0 14-10 22-20 26-10-4-20-12-20-26zM32 10v46M12 30h40" fill="none" ${s}/>`,
  maiden: `<path d="M8 58V36h7v5h7v-5h20v5h7v-5h7v22z" fill="${C.stone}" ${s}/><path d="M27 58v-7a5 5 0 0110 0v7z" fill="${C.ink}"/><g transform="translate(16 5) scale(.32)"><path d="${MEEPLE}" fill="${C.roof}" stroke="${C.ink}" stroke-width="6"/></g>`,
  manual: `<path d="M12 52l4-14 26-26 10 10-26 26z" fill="${C.gold}" ${s}/><path d="M36 18l10 10" ${s}/><path d="M12 52l4-14 10 10z" fill="${C.road}" ${s}/>`,
};

export const tile = (name) =>
  `<svg class="tile-art" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="#9cbf5e"/>${ART[name] ?? ''}</svg>`;

export const meeple = (color, cls = '') =>
  `<svg class="meeple ${cls}" viewBox="0 0 100 100" aria-hidden="true"><path d="${MEEPLE}" fill="var(--${color})" stroke="#1f2b1d" stroke-width="5" stroke-linejoin="round"/></svg>`;
