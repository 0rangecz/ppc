# Pidibitka

Originální arénová bitka malých tvorů v prohlížeči, inspirovaná klasickými českými „gaučovkami“.

```bash
npm install
npm start        # http://localhost:3000
npm test
```

## Režimy
- **Proti botům** – běží celé v prohlížeči.
- **Dva na jedné klávesnici** – WASD + mezerník a šipky + Enter.
- **Online** – jeden založí místnost, ostatní zadají čtyřmístný kód (max. 8 hráčů, volná místa obsadí boti).

## Ovládání
Pohyb WASD / šipky, palba mezerník nebo myš (myší se i míří), Esc menu, M zvuk. Na mobilu joystick a tlačítko PAL.

## Obsah
- Zbraně: Prskavka, Hrachomet, Rozprašovač, Dělobuch, Lepík (mina)
- Bonusy: lékárnička, štít, zrychlení
- Arény Dvorek a Sklad se střídají, bedny se dají rozstřílet a časem se obnoví
- Kolo končí na 15 fragů nebo po 4 minutách

## Struktura
- `server.js` – web a WebSocket server (simulaci řídí server)
- `public/shared/` – pravidla hry a boti, společné pro server i prohlížeč
- `public/` – vykreslování, zvuk, ovládání

## Nasazení
Libovolný hosting s Node.js 18+ a podporou WebSocketů; port z proměnné `PORT`.
