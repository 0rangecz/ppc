# Excel → doplnění parametrů z popisku

Jednoduchá Next.js aplikace běžící čistě v prohlížeči. Umožní nahrát `.xlsx` nebo `.csv`, vložit parametry do textarea a doplnit sloupce pomocí heuristik nad textem (název + popis).

## Instalace a spuštění

```bash
npm install
npm run dev
```

Testy:

```bash
npm test
```

## Vstup do textarea

Každý řádek:
- `Název: hodnota1, hodnota2, ...` → ENUM parametr
- `Rozměry - šířka, výška, hloubka` → speciální rozměry (vytvoří Šířka/Výška/Hloubka)

Příklad:

```text
Rozměry - šířka, výška, hloubka
Způsob otevírání: Dvířka, Zásuvky, Dvířka i zásuvky
Počet polic: 1,2,3
Styl: moderní, skandinávský, tradiční, retro
typ umístění: závěsné, stojací
osvětlení: s osvětlením, bez osvětlení
dekor: dub sonoma, dub, buk, ořech
povrch: lesklý, matný
```

## Demo

V UI použijte tlačítko **Načíst demo**. Aplikace vygeneruje demo workbook v kódu a načte ho do preview.

## Struktura projektu

```text
app/
  globals.css
  layout.tsx
  page.tsx
components/
  TablePreview.tsx
lib/
  parseParamSpec.ts
  textNormalize.ts
  extract/
    dimensions.ts
    enums.ts
    lighting.ts
workers/
  enrich.worker.ts
tests/
  extract.test.ts
```
