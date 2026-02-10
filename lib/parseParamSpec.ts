import { normalizeText } from './textNormalize';

export type EnumParam = { type: 'enum'; name: string; values: string[] };
export type DimensionsParam = { type: 'dimensions'; fields: string[] };
export type ParsedSpec = { enums: EnumParam[]; dimensions: DimensionsParam | null };

export function parseParamSpec(raw: string): ParsedSpec {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const enums: EnumParam[] = [];
  let dimensions: DimensionsParam | null = null;

  for (const line of lines) {
    const normalized = normalizeText(line);
    if (normalized.startsWith('rozmery')) {
      const list = line.split(/[:-]/)[1] ?? '';
      const fields = list.split(',').map((v) => v.trim()).filter(Boolean);
      dimensions = { type: 'dimensions', fields: fields.length ? fields : ['šířka', 'výška', 'hloubka'] };
      continue;
    }

    const match = line.match(/^([^:]+):\s*(.+)$/);
    if (!match) continue;
    const name = match[1].trim();
    const values = match[2].split(',').map((v) => v.trim()).filter(Boolean);
    if (values.length) enums.push({ type: 'enum', name, values });
  }

  return { enums, dimensions };
}
