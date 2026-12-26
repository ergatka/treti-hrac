# Tretí hráč

Počítadlo skóre a štatistika hier Carcassonne so všetkými 10 veľkými rozšíreniami.
Čisté HTML, CSS a JavaScript, bez inštalácie a bez build kroku.

## Spustenie

```sh
npm start            # len v tomto počítači, http://127.0.0.1:8347
npm run start:wifi   # aj pre telefón na tej istej wifi, adresu vypíše
npm test             # testy pravidiel, štatistiky a zálohy
```

Uložené hry patria k adrese, na ktorej sa hralo. Pri zmene adresy ich prenes zálohou.
Cez wifi bez `https` nefunguje offline režim a displej môže počas hry zhasnúť.

Súbor `index.html` sa nedá otvoriť dvojklikom, moduly potrebujú server.

## GitHub Pages

1. Nahraj obsah priečinka do repozitára na GitHube.
2. Settings → Pages → Deploy from a branch → `main`, priečinok `/ (root)`.

## Kde čo je

| Súbor | Obsah |
| --- | --- |
| `js/scoring.js` | pravidlá, rozšírenia a výpočet bodov (bez DOM) |
| `js/guide.js` | ťahák: príprava a priebeh ťahu |
| `js/stats.js` | štatistika z dohraných hier |
| `js/store.js` | ukladanie v prehliadači, záloha a jej načítanie |
| `js/progress.js` | priebeh hry a graf |
| `js/photos.js` | fotky k hrám v IndexedDB |
| `sw.js` | fungovanie bez internetu |
| `js/app.js` | obrazovky a ovládanie |
| `js/icons.js` | ilustrácie kartičiek |

Nový druh bodovania stačí pridať do poľa `KINDS` v `js/scoring.js`, formulár sa vykreslí sám.

## Pravidlá

Bodovanie platí pre vydanie 2025 (Mindok), teda základnú hru s riekou a opátom a rozšírenia 1 až 10.
Overené v pravidlách od Hans im Glück (`CC_ERW_*_2025_rules_EN.pdf`), pri 5 až 8 v ich prepise na rulespal.com.
Staršie vydania majú iné pravidlá aj obsah krabíc.

Ťahák zatiaľ neobsahuje rozšírenia 5 až 8. Poradie krokov záveru určuje pole `FINAL` v `js/scoring.js`.

Pri zmene bodovania zvýš `RULES` v `js/scoring.js`. Staršie zápisy si svoje body nechajú, len sa už nedajú upraviť.

## Dáta

Hry sú v `localStorage` a fotky v IndexedDB, vždy len v danom prehliadači. Do iného zariadenia sa prenášajú súborom so zálohou (História → Záloha).
Fotky sa pred uložením zmenšia na najviac 1600 px a prekódujú, čím sa odstráni aj poloha z pôvodného súboru.

Pri pridaní nového súboru do `js`, `css` alebo `assets` ho dopíš aj do zoznamu v `sw.js`, test na to upozorní.

## Čo ďalej

- [x] Fotky krajiny pri hre
- [x] Fungovanie bez internetu
- [ ] Photo mode: návrh bodov z fotky
- [ ] Spoločná história na dvoch telefónoch bez prenášania súboru
