'use client';

import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import TablePreview from '../components/TablePreview';
import { normalizeHeader } from '../lib/textNormalize';

const defaultParams = `Rozměry - šířka, výška, hloubka
Způsob otevírání: Dvířka, Zásuvky, Dvířka i zásuvky
Počet polic: 1,2,3
Styl: moderní, skandinávský, tradiční, retro
typ umístění: závěsné, stojací
osvětlení: s osvětlením, bez osvětlení
dekor: dub sonoma, dub, buk, ořech
povrch: lesklý, matný`;

type Row = Record<string, unknown>;

export default function HomePage() {
  const [paramText, setParamText] = useState(defaultParams);
  const [rows, setRows] = useState<Row[]>([]);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState('');
  const [descriptionColumn, setDescriptionColumn] = useState('');
  const [titleColumn, setTitleColumn] = useState('');
  const [needsDescriptionFallback, setNeedsDescriptionFallback] = useState(false);
  const [onlyUncertain, setOnlyUncertain] = useState(false);
  const [loading, setLoading] = useState(false);

  const columns = useMemo(() => (rows[0] ? Object.keys(rows[0]) : []), [rows]);

  const detectColumns = (sample: Row) => {
    const headers = Object.keys(sample);
    const preferredDesc = ['popis', 'description', 'desc', 'produkt_popis'];
    const preferredTitle = ['nazev', 'title', 'name'];

    const desc = headers.find((h) => preferredDesc.includes(normalizeHeader(h)));
    const title = headers.find((h) => preferredTitle.includes(normalizeHeader(h)));
    setDescriptionColumn(desc ?? '');
    setTitleColumn(title ?? '');
    setNeedsDescriptionFallback(!desc);
  };

  const parseWorkbook = (wb: XLSX.WorkBook, sheetName?: string) => {
    const target = sheetName ?? wb.SheetNames[0];
    const ws = wb.Sheets[target];
    const parsed = XLSX.utils.sheet_to_json<Row>(ws, { defval: '' });
    setRows(parsed);
    setSheetNames(wb.SheetNames);
    setActiveSheet(target);
    if (parsed[0]) detectColumns(parsed[0]);
  };

  const onUpload = async (file: File) => {
    const ext = file.name.toLowerCase();
    if (ext.endsWith('.csv')) {
      const text = await file.text();
      const parsed = Papa.parse<Row>(text, { header: true, skipEmptyLines: true });
      setRows(parsed.data);
      setSheetNames(['CSV']);
      setActiveSheet('CSV');
      if (parsed.data[0]) detectColumns(parsed.data[0]);
      return;
    }
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    parseWorkbook(wb);
  };

  const loadDemo = () => {
    const demoRows = [
      { Název: 'Skříň Oslo', Popis: 'Moderní skříň 60×70×15 cm, dvířka a zásuvky, LED osvětlení, dub sonoma, 2 police.' },
      { Název: 'Komoda Retro', Popis: 'Retro komoda 600x700x150 mm, bez osvětlení, zásuvky, povrch matný, tři police.' }
    ];
    const ws = XLSX.utils.json_to_sheet(demoRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Produkty');
    parseWorkbook(wb, 'Produkty');
  };

  const processRows = async () => {
    if (!rows.length || !descriptionColumn) return;
    setLoading(true);
    const worker = new Worker(new URL('../workers/enrich.worker.ts', import.meta.url));
    worker.postMessage({ rows, paramText, descriptionColumn, titleColumn });
    worker.onmessage = (event: MessageEvent<{ rows: Row[] }>) => {
      setRows(event.data.rows);
      setLoading(false);
      worker.terminate();
    };
  };

  const onEdit = (idx: number, key: string, value: string) => {
    setRows((prev) => prev.map((row, i) => (i === idx ? { ...row, [key]: value } : row)));
  };

  const downloadXlsx = () => {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, activeSheet || 'Výsledek');
    XLSX.writeFile(wb, 'doplnene.xlsx');
  };

  const downloadCsv = () => {
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'doplnene.csv';
    a.click();
  };

  return (
    <main>
      <h1>Excel → doplnění parametrů z popisku</h1>
      <div className="card">
        <label>Upload Excel (.xlsx) nebo CSV</label>
        <input type="file" accept=".xlsx,.csv" onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])} />
        <button className="secondary" onClick={loadDemo}>Načíst demo</button>
        {!!sheetNames.length && <p className="small">Listy: {sheetNames.join(', ')} | Aktivní: {activeSheet}</p>}
      </div>

      <div className="card">
        <label>Parametry + příklady</label>
        <textarea value={paramText} onChange={(e) => setParamText(e.target.value)} />
      </div>

      <div className="card">
        {needsDescriptionFallback && (
          <>
            <label>Fallback: vyber sloupec s popisem</label>
            <select value={descriptionColumn} onChange={(e) => setDescriptionColumn(e.target.value)}>
              <option value="">-- vyber --</option>
              {columns.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </>
        )}
        <label>Sloupec názvu (volitelné)</label>
        <select value={titleColumn} onChange={(e) => setTitleColumn(e.target.value)}>
          <option value="">-- žádný --</option>
          {columns.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div>
          <button onClick={processRows} disabled={loading || !rows.length || !descriptionColumn}>Zpracovat</button>
          <button className="secondary" onClick={downloadXlsx} disabled={!rows.length}>Stáhnout doplněný soubor (xlsx)</button>
          <button className="secondary" onClick={downloadCsv} disabled={!rows.length}>Stáhnout doplněný soubor (csv)</button>
        </div>
      </div>

      <div className="card">
        <label>
          <input type="checkbox" checked={onlyUncertain} onChange={(e) => setOnlyUncertain(e.target.checked)} /> Jen nejisté (confidence &lt; 0.7)
        </label>
        <TablePreview rows={rows} onEdit={onEdit} onlyUncertain={onlyUncertain} />
      </div>
    </main>
  );
}
