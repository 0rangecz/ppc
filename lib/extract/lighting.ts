import { normalizeText } from '../textNormalize';

export function extractLighting(text: string): { value?: string; confidence: number; evidence: string } {
  const n = normalizeText(text);
  const neg = /(bez\s+osvetleni)/i.exec(n);
  if (neg) return { value: 'bez osvětlení', confidence: 0.95, evidence: neg[0] };

  const pos = /(led|podsviceni|osvetleni)/i.exec(n);
  if (pos) return { value: 's osvětlením', confidence: 0.75, evidence: pos[0] };

  return { confidence: 0, evidence: '' };
}
