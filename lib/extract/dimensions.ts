import { normalizeText } from '../textNormalize';

export type DimensionResult = {
  width?: number;
  height?: number;
  depth?: number;
  confidence: number;
  evidence: string;
};

const toCm = (value: number, unit: string) => (unit.toLowerCase() === 'mm' ? value / 10 : value);

export function extractDimensions(text: string): DimensionResult {
  const normalized = normalizeText(text);

  const triple = normalized.match(/(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)\s*(mm|cm)?/i);
  if (triple) {
    const unit = triple[4] ?? 'cm';
    const width = toCm(Number(triple[1].replace(',', '.')), unit);
    const height = toCm(Number(triple[2].replace(',', '.')), unit);
    const depth = toCm(Number(triple[3].replace(',', '.')), unit);
    return { width, height, depth, confidence: 0.95, evidence: triple[0] };
  }

  const result: DimensionResult = { confidence: 0, evidence: '' };
  const patterns = [
    { key: 'width', re: /(sirka|s)\s*[:]?\s*(\d+(?:[.,]\d+)?)\s*(mm|cm)/i },
    { key: 'height', re: /(vyska|v)\s*[:]?\s*(\d+(?:[.,]\d+)?)\s*(mm|cm)/i },
    { key: 'depth', re: /(hloubka|h)\s*[:]?\s*(\d+(?:[.,]\d+)?)\s*(mm|cm)/i }
  ] as const;

  for (const p of patterns) {
    const m = normalized.match(p.re);
    if (!m) continue;
    const v = toCm(Number(m[2].replace(',', '.')), m[3]);
    (result as Record<string, number>)[p.key] = v;
    result.evidence += `${m[0]}; `;
  }

  const found = ['width', 'height', 'depth'].filter((k) => (result as Record<string, unknown>)[k] !== undefined).length;
  result.confidence = found >= 2 ? 0.75 : found === 1 ? 0.5 : 0;
  result.evidence = result.evidence.trim();
  return result;
}
